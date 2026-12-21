import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AVISO_INCOMPLETO } from '../ai/ai';
import { PrismaService } from '../data/repository';

export interface NovaDecisao {
  excecaoId: string; decisao: 'APROVAR' | 'REJEITAR'; motivo?: string; comentario?: string;
  fingerprint: string; snapshot: object; usuarioId: string;
}
export type DecisaoSalva = NovaDecisao & { criadaEm: Date };
export interface NovaMinuta { excecaoId: string; provedor: string; prompt: string; texto: string; alertas: string[]; usuarioId: string; fingerprint: string }

export interface Chamada { usuarioId: string; tipo: 'MINUTA' | 'PERGUNTA'; referencia: string }

/** Segundos até liberar, ou null se ainda cabe. `aceitas` vem em ordem de horário. */
const espera = (aceitas: Date[], maximo: number, agora: Date) =>
  aceitas.length < maximo ? null : Math.ceil((60_000 - (agora.getTime() - aceitas[0].getTime())) / 1000);

export interface Vetor { hash: string; modelo: string; vetor: number[] }

export abstract class AuditStore {
  abstract vetores(hashes: string[]): Promise<Map<string, number[]>>;
  abstract guardarVetores(v: Vetor[]): Promise<void>;
  /** registra o pedido e diz se passou do limite, numa só operação */
  abstract registrarChamada(c: Chamada, maximo: number, agora: Date): Promise<number | null>;
  abstract decisoes(ids: string[]): Promise<DecisaoSalva[]>;
  abstract registrarDecisao(d: NovaDecisao): Promise<DecisaoSalva>;
  abstract registrarMinuta(m: NovaMinuta): Promise<void>;
  /** último rascunho feito pela IA para esta versão dos dados; texto padrão e texto cortado não contam */
  abstract ultimaMinuta(excecaoId: string, fingerprint: string): Promise<NovaMinuta | null>;
}

const aproveitavel = (m: NovaMinuta) => m.provedor !== 'texto-padrao' && !m.texto.includes(AVISO_INCOMPLETO);
const jaDecidida = () => new ConflictException('Este alerta já recebeu uma decisão.');

@Injectable()
export class PrismaAuditStore extends AuditStore {
  constructor(private readonly db: PrismaService) { super(); }
  async decisoes(ids: string[]) {
    return (await this.db.decisao.findMany({ where: { excecaoId: { in: ids } }, orderBy: { id: 'asc' } })) as unknown as DecisaoSalva[];
  }
  async registrarDecisao(d: NovaDecisao) {
    try {
      // o índice único (alerta + versão dos dados) resolve chamadas paralelas no banco, não na memória da API
      return (await this.db.decisao.create({ data: d as Prisma.DecisaoCreateInput })) as unknown as DecisaoSalva;
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') throw jaDecidida();
      throw e;
    }
  }
  async registrarMinuta(m: NovaMinuta) { await this.db.minutaIa.create({ data: m }); }
  async vetores(hashes: string[]) {
    const linhas = await this.db.vetor.findMany({ where: { hash: { in: hashes } }, select: { hash: true, vetor: true } });
    return new Map(linhas.map((l) => [l.hash, l.vetor]));
  }
  async guardarVetores(v: Vetor[]) { await this.db.vetor.createMany({ data: v, skipDuplicates: true }); }
  async registrarChamada(c: Chamada, maximo: number, agora: Date) {
    return this.db.$transaction(async (tx) => {
      // uma fila por usuário: sem a trava, pedidos simultâneos contariam o mesmo total e todos passariam
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${c.usuarioId}))`;
      const recentes = await tx.chamadaIa.findMany({
        where: { usuarioId: c.usuarioId, criadaEm: { gt: new Date(agora.getTime() - 60_000) }, recusada: false },
        orderBy: { criadaEm: 'asc' }, select: { criadaEm: true },
      });
      const segundos = espera(recentes.map((r) => r.criadaEm), maximo, agora);
      await tx.chamadaIa.create({ data: { ...c, recusada: segundos !== null, criadaEm: agora } });
      return segundos;
    });
  }
  async ultimaMinuta(excecaoId: string, fingerprint: string) {
    const lista = await this.db.minutaIa.findMany({ where: { excecaoId, fingerprint }, orderBy: { id: 'desc' }, take: 10 });
    return lista.find(aproveitavel) ?? null;
  }
}

export class MemoryAuditStore extends AuditStore {
  readonly salvas = new Map<string, DecisaoSalva>();
  readonly minutas: NovaMinuta[] = [];
  readonly guardados = new Map<string, number[]>();
  async vetores(hashes: string[]) { return new Map(hashes.flatMap((h) => (this.guardados.has(h) ? [[h, this.guardados.get(h)!] as const] : []))); }
  async guardarVetores(v: Vetor[]) { v.forEach((x) => this.guardados.set(x.hash, x.vetor)); }
  readonly chamadas: (Chamada & { recusada: boolean; criadaEm: Date })[] = [];
  async registrarChamada(c: Chamada, maximo: number, agora: Date) {
    const recentes = this.chamadas.filter((x) => x.usuarioId === c.usuarioId && !x.recusada && agora.getTime() - x.criadaEm.getTime() < 60_000);
    const segundos = espera(recentes.map((x) => x.criadaEm), maximo, agora);
    this.chamadas.push({ ...c, recusada: segundos !== null, criadaEm: agora });
    return segundos;
  }
  async decisoes(ids: string[]) { return [...this.salvas.values()].filter((d) => ids.includes(d.excecaoId)); }
  async registrarDecisao(d: NovaDecisao) {
    const chave = `${d.excecaoId}|${d.fingerprint}`;
    if (this.salvas.has(chave)) throw jaDecidida();
    const s = { ...d, criadaEm: new Date() };
    this.salvas.set(chave, s);
    return s;
  }
  async registrarMinuta(m: NovaMinuta) { this.minutas.push(m); }
  async ultimaMinuta(excecaoId: string, fingerprint: string) {
    return [...this.minutas].reverse().find((m) => m.excecaoId === excecaoId && m.fingerprint === fingerprint && aproveitavel(m)) ?? null;
  }
}

import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { MemoryAuditStore } from '../audit/store';
import { PrismaService } from '../data/repository';
import { Excecao } from '../domain/engine';
import { Codigo } from '../domain/rules';

const ROTULOS: Record<Codigo, string> = {
  FORA_DA_VIGENCIA: 'Fora do prazo do contrato', SERVICO_EM_SUSPENSAO: 'Serviço durante suspensão', APOS_DATA_DE_CORTE: 'Após o encerramento',
  SEM_PRECO_VIGENTE: 'Sem preço no contrato', PRECO_ACIMA_VIGENTE: 'Preço acima do contrato', QTD_ACIMA_MEDIDA: 'Quantidade além da medição',
  SEM_BOLETIM: 'Sem boletim de medição', ESTORNO_SEM_FATURA: 'Estorno maior que a cobrança', TETO_EXCEDIDO: 'Acima do teto do contrato',
  CLAUSULA_NAO_INTERPRETADA: 'Observação a conferir', SLA_ABAIXO_DA_META: 'SLA abaixo da meta',
};

/** Sem acento e em minúsculas: a busca não depende de como a pessoa digita. */
export const normalizar = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
export const textoDeBusca = (e: Excecao) => normalizar(`${e.nrDocMiro} ${e.cdContrato} ${e.achados.map((a) => ROTULOS[a.codigo]).join(' ')}`);

export const ORDENS = ['documento', 'competencia', 'faturado', 'risco', 'situacao'] as const;
export interface Consulta {
  regionais: string[]; busca: string; pendentes: boolean;
  ordem: (typeof ORDENS)[number]; dir: 'asc' | 'desc'; pagina: number; tamanho: number;
}
export type Linha = Omit<Excecao, 'memoria'> & { decisao: string | null; desatualizada: boolean };
export interface Lista {
  itens: Linha[];
  /** quantos passam na busca e no filtro */
  total: number;
  /** números de toda a Regional, sem filtro */
  resumo: { total: number; pendentes: number; riscoPendente: string; maiorPendente: string };
}

/** Alertas já calculados. A lista é resolvida aqui: busca, filtro, ordem e página. */
export abstract class AlertaStore {
  /** troca os alertas destes contratos pelos recém-calculados */
  abstract substituir(cdContratos: string[], alertas: Excecao[]): Promise<void>;
  abstract removerOutros(cdContratos: string[]): Promise<void>;
  abstract retratos(cdContrato: string): Promise<string[]>;
  abstract listar(c: Consulta): Promise<Lista>;
}

const semMemoria = ({ memoria: _, ...e }: Excecao) => e;

// colunas fixas: o que vem da requisição só escolhe a chave, nunca entra no SQL
const COLUNA = {
  documento: Prisma.sql`a."nrDocMiro"`, competencia: Prisma.sql`a.competencia`, faturado: Prisma.sql`a."valorLiquido"`,
  risco: Prisma.sql`a."valorEmRisco"`, situacao: Prisma.sql`CASE d.decisao WHEN 'APROVAR' THEN 'Confirmado' WHEN 'REJEITAR' THEN 'Rejeitado' ELSE 'Pendente' END`,
};

@Injectable()
export class PrismaAlertaStore extends AlertaStore {
  constructor(private readonly db: PrismaService) { super(); }

  async substituir(cdContratos: string[], alertas: Excecao[]) {
    await this.db.$transaction([
      this.db.alerta.deleteMany({ where: { cdContrato: { in: cdContratos } } }),
      this.db.alerta.createMany({
        skipDuplicates: true,
        data: alertas.map((e) => ({
          id: e.id, cdContrato: e.cdContrato, cdRegional: e.cdRegional, nrDocMiro: e.nrDocMiro, competencia: e.competencia,
          valorLiquido: e.valorLiquido, valorEmRisco: e.valorEmRisco, fingerprint: e.fingerprint, busca: textoDeBusca(e),
          dados: semMemoria(e) as unknown as Prisma.InputJsonValue,
        })),
      }),
    ]);
  }
  async removerOutros(cdContratos: string[]) { await this.db.alerta.deleteMany({ where: { cdContrato: { notIn: cdContratos } } }); }
  async retratos(cdContrato: string) {
    return (await this.db.alerta.findMany({ where: { cdContrato }, select: { fingerprint: true } })).map((a) => a.fingerprint);
  }

  async listar(c: Consulta): Promise<Lista> {
    // "d" é a decisão tomada sobre a versão atual dos dados
    const origem = Prisma.sql`FROM app_alertas a LEFT JOIN app_decisoes d ON d."excecaoId" = a.id AND d.fingerprint = a.fingerprint
      WHERE a."cdRegional" IN (${Prisma.join(c.regionais)})`;
    const busca = normalizar(c.busca);
    const filtro = Prisma.sql`${origem}
      ${busca ? Prisma.sql`AND strpos(a.busca, ${busca}) > 0` : Prisma.empty}
      ${c.pendentes ? Prisma.sql`AND d.id IS NULL` : Prisma.empty}`;
    const direcao = c.dir === 'asc' ? Prisma.sql`ASC` : Prisma.sql`DESC`;
    const [linhas, [{ total }], [resumo]] = await Promise.all([
      this.db.$queryRaw<{ dados: Omit<Excecao, 'memoria'>; decisao: string | null; desatualizada: boolean }[]>`
        SELECT a.dados, d.decisao, (d.id IS NULL AND EXISTS (SELECT 1 FROM app_decisoes x WHERE x."excecaoId" = a.id)) AS desatualizada
        ${filtro} ORDER BY ${COLUNA[c.ordem]} ${direcao}, a.id LIMIT ${c.tamanho} OFFSET ${(c.pagina - 1) * c.tamanho}`,
      this.db.$queryRaw<{ total: number }[]>`SELECT count(*)::int AS total ${filtro}`,
      this.db.$queryRaw<Lista['resumo'][]>`
        SELECT count(*)::int AS total, count(*) FILTER (WHERE d.id IS NULL)::int AS pendentes,
          coalesce(sum(a."valorEmRisco") FILTER (WHERE d.id IS NULL), 0)::numeric(18,2)::text AS "riscoPendente",
          coalesce(max(a."valorEmRisco") FILTER (WHERE d.id IS NULL), 0)::numeric(18,2)::text AS "maiorPendente"
        ${origem}`,
    ]);
    return { itens: linhas.map((l) => ({ ...l.dados, decisao: l.decisao, desatualizada: l.desatualizada })), total, resumo };
  }
}

/** Mesmo comportamento em memória, para testar a API sem banco. */
export class MemoryAlertaStore extends AlertaStore {
  private readonly alertas = new Map<string, Excecao>();
  constructor(private readonly audit: MemoryAuditStore) { super(); }

  async substituir(cdContratos: string[], novos: Excecao[]) {
    for (const [id, a] of this.alertas) if (cdContratos.includes(a.cdContrato)) this.alertas.delete(id);
    novos.forEach((a) => this.alertas.set(a.id, a));
  }
  async removerOutros(cdContratos: string[]) {
    for (const [id, a] of this.alertas) if (!cdContratos.includes(a.cdContrato)) this.alertas.delete(id);
  }
  async retratos(cdContrato: string) { return [...this.alertas.values()].filter((a) => a.cdContrato === cdContrato).map((a) => a.fingerprint); }

  async listar(c: Consulta): Promise<Lista> {
    const daRegional = [...this.alertas.values()].filter((a) => c.regionais.includes(a.cdRegional));
    const decisoes = await this.audit.decisoes(daRegional.map((a) => a.id));
    const todas: Linha[] = daRegional.map((a) => {
      const atual = decisoes.find((d) => d.excecaoId === a.id && d.fingerprint === a.fingerprint);
      return { ...semMemoria(a), decisao: atual?.decisao ?? null, desatualizada: !atual && decisoes.some((d) => d.excecaoId === a.id) };
    });
    const busca = normalizar(c.busca);
    const chave = (l: Linha) => ({
      documento: l.nrDocMiro, competencia: l.competencia ?? '', faturado: Number(l.valorLiquido), risco: Number(l.valorEmRisco),
      situacao: l.decisao ?? 'Pendente',
    })[c.ordem];
    const filtradas = todas
      .filter((l) => (!busca || textoDeBusca(this.alertas.get(l.id)!).includes(busca)) && (!c.pendentes || !l.decisao))
      .sort((x, y) => (chave(x) < chave(y) ? -1 : chave(x) > chave(y) ? 1 : 0) * (c.dir === 'asc' ? 1 : -1) || x.id.localeCompare(y.id));
    const pendentes = todas.filter((l) => !l.decisao);
    const valores = pendentes.map((l) => Number(l.valorEmRisco));
    return {
      itens: filtradas.slice((c.pagina - 1) * c.tamanho, c.pagina * c.tamanho), total: filtradas.length,
      resumo: {
        total: todas.length, pendentes: pendentes.length,
        riscoPendente: valores.reduce((s, v) => s + v, 0).toFixed(2), maiorPendente: Math.max(0, ...valores).toFixed(2),
      },
    };
  }
}

import { createHash } from 'node:crypto';
import { Logger } from '@nestjs/common';
import { GoogleGenAI } from '@google/genai';
import { AuditStore } from '../audit/store';
import { AnexoGed } from '../domain/types';
import { buscarClausulas, Clausula, clausulasDosAchados } from './ai';

export interface Embedder {
  modelo: string;
  vetores(textos: string[], tipo: Tarefa): Promise<number[][]>;
}

/** A finalidade do texto muda o vetor: trecho guardado, pergunta de uma pessoa ou consulta do sistema. */
export type Tarefa = 'documento' | 'pergunta' | 'consulta';
const TASK_TYPE: Record<Tarefa, string> = { documento: 'RETRIEVAL_DOCUMENT', pergunta: 'QUESTION_ANSWERING', consulta: 'RETRIEVAL_QUERY' };

// calibrados com perguntas de teste: trechos certos ficaram acima de 0,61 e perguntas fora do assunto abaixo de 0,54
export const SIMILARIDADE_MINIMA = 0.58;
const FOLGA = 0.05; // além do melhor, só entra o que ficou quase tão perto quanto ele
// para citar ao lado de um alerta o corte é mais alto: cláusula errada é pior que nenhuma
export const SIMILARIDADE_ALERTA = 0.72;

// o que cada tipo de alerta precisa provar, dito pela intenção e não por palavras soltas
const INTENCAO: Record<string, string> = {
  FORA_DA_VIGENCIA: 'Cláusula que define o prazo de vigência do contrato e sua prorrogação',
  SERVICO_EM_SUSPENSAO: 'Cláusula que proíbe pagar serviço executado durante suspensão do contrato',
  APOS_DATA_DE_CORTE: 'Cláusula sobre o que pode ser cobrado depois do encerramento e da data de corte',
  SEM_PRECO_VIGENTE: 'Cláusula que define o preço unitário a ser cobrado',
  PRECO_ACIMA_VIGENTE: 'Cláusula que define o preço unitário a ser cobrado',
  QTD_ACIMA_MEDIDA: 'Cláusula sobre medição em boletim de campo e quantidades que podem ser cobradas',
  SEM_BOLETIM: 'Cláusula que exige medição em boletim de campo para pagar',
  ESTORNO_SEM_FATURA: 'Cláusula sobre estorno de valores faturados',
  TETO_EXCEDIDO: 'Cláusula que limita o valor total do contrato',
  SLA_ABAIXO_DA_META: 'Cláusula sobre meta de nível de serviço e desconto por descumprimento',
};

/** O mesmo texto quer dizer coisas diferentes num contrato e num termo de encerramento: o vetor leva a origem. */
const comContexto = (tipoDocumento: string, texto: string) => `Documento: ${tipoDocumento.replace(/_/g, ' ').toLowerCase()}.\n${texto}`;
const trechosDe = (anexos: AnexoGed[]) => anexos.flatMap((a) => a.conteudo_extraido_txt.split(/\n\n+/)
  .map((texto) => ({ arquivo: a.nm_arquivo, texto, comContexto: comContexto(a.tp_documento, texto) })));

const cosseno = (a: number[], b: number[]) => {
  let p = 0, x = 0, y = 0;
  for (let i = 0; i < a.length; i++) { p += a[i] * b[i]; x += a[i] * a[i]; y += b[i] * b[i]; }
  return p / Math.sqrt(x * y);
};

export class GeminiEmbedder implements Embedder {
  constructor(private readonly client: GoogleGenAI, readonly modelo = 'gemini-embedding-001', private readonly limiteMs = 8000) {}

  async vetores(textos: string[], tipo: Tarefa) {
    const r = await this.client.models.embedContent({
      model: this.modelo, contents: textos,
      config: { taskType: TASK_TYPE[tipo], outputDimensionality: 768, abortSignal: AbortSignal.timeout(this.limiteMs) },
    });
    const v = r.embeddings?.map((e) => e.values ?? []) ?? [];
    if (v.length !== textos.length || v.some((x) => !x.length)) throw new Error('resposta de embedding incompleta');
    return v;
  }
}

/**
 * Trechos de um contrato que respondem a uma pergunta: por significado (embeddings) e, se não houver modelo,
 * ele falhar ou nada passar do corte, por palavras. Os vetores dos anexos ficam guardados no banco.
 */
export class BuscaContrato {
  private readonly log = new Logger('Busca');
  constructor(private readonly store: AuditStore, private readonly embedder: Embedder | null) {}

  async buscar(anexos: AnexoGed[], pergunta: string, limite = 3): Promise<Clausula[]> {
    const porPalavras = () => buscarClausulas(anexos, pergunta, limite);
    if (!this.embedder) return porPalavras();
    try {
      const trechos = trechosDe(anexos);
      const docs = await this.guardados(this.embedder, trechos.map((t) => t.comContexto), 'documento');
      const [q] = await this.embedder.vetores([pergunta], 'pergunta'); // a pergunta não é gravada
      const achados = this.proximos(trechos, docs, q, SIMILARIDADE_MINIMA, limite);
      return achados.length ? achados : porPalavras();
    } catch (e) {
      this.avisar(e);
      return porPalavras();
    }
  }

  /**
   * Cláusula que sustenta cada alerta. Trechos e consultas são fixos e ficam guardados, então a IA só é chamada
   * na primeira vez. A tela mostra os números junto, por isso o prazo é curto.
   */
  async dosAchados(anexos: AnexoGed[], achados: { codigo: string }[], prazoMs = 2500): Promise<Clausula[]> {
    const porPalavras = () => clausulasDosAchados(anexos, achados);
    const consultas = [...new Set(achados.map((a) => INTENCAO[a.codigo]).filter(Boolean))];
    const embedder = this.embedder;
    if (!embedder || !consultas.length) return porPalavras();
    try {
      const trechos = trechosDe(anexos);
      let relogio: NodeJS.Timeout | undefined;
      const [docs, qs] = await Promise.race([
        Promise.all([this.guardados(embedder, trechos.map((t) => t.comContexto), 'documento'), this.guardados(embedder, consultas, 'consulta')]),
        new Promise<never>((_, falha) => { relogio = setTimeout(() => falha(new Error('demorou demais')), prazoMs); }),
      ]).finally(() => clearTimeout(relogio));
      const citadas = qs.flatMap((q) => this.proximos(trechos, docs, q, SIMILARIDADE_ALERTA, 1));
      const unicas = citadas.filter((c, i) => citadas.findIndex((o) => o.texto === c.texto) === i);
      return unicas.length ? unicas : porPalavras();
    } catch (e) {
      this.avisar(e);
      return porPalavras();
    }
  }

  private proximos(trechos: (Clausula & { comContexto: string })[], docs: number[][], q: number[], minimo: number, limite: number): Clausula[] {
    const notas = trechos.map((t, i) => ({ t, n: cosseno(q, docs[i]) })).sort((a, b) => b.n - a.n);
    const corte = Math.max(minimo, (notas[0]?.n ?? 0) - FOLGA);
    return notas.filter((x) => x.n >= corte).slice(0, limite).map(({ t }) => ({ arquivo: t.arquivo, texto: t.texto }));
  }

  private avisar(e: unknown) {
    this.log.warn(`busca por significado falhou, usando palavras: ${e instanceof Error ? e.message.slice(0, 200) : 'erro desconhecido'}`);
  }

  /** O hash inclui modelo, finalidade e texto com contexto: qualquer mudança gera vetor novo. */
  private async guardados(embedder: Embedder, textos: string[], tipo: Tarefa) {
    const hashes = textos.map((t) => createHash('sha256').update(`${embedder.modelo}\n${tipo}\n${t}`).digest('hex'));
    const salvos = await this.store.vetores(hashes);
    const faltam = [...new Map(textos.map((texto, i) => [hashes[i], texto]))].filter(([hash]) => !salvos.has(hash)); // sem repetidos
    for (let i = 0; i < faltam.length; i += 100) {
      const lote = faltam.slice(i, i + 100);
      const novos = await embedder.vetores(lote.map(([, texto]) => texto), tipo);
      const linhas = lote.map(([hash], j) => ({ hash, modelo: embedder.modelo, vetor: novos[j] }));
      await this.store.guardarVetores(linhas);
      linhas.forEach((l) => salvos.set(l.hash, l.vetor));
    }
    return hashes.map((h) => salvos.get(h)!);
  }
}

export function criarEmbedder(env: NodeJS.ProcessEnv = process.env): Embedder | null {
  if (env.AI_PROVIDER !== 'gemini' || !env.GEMINI_API_KEY) return null;
  return new GeminiEmbedder(new GoogleGenAI({ apiKey: env.GEMINI_API_KEY }), env.GEMINI_EMBEDDING_MODEL || undefined);
}

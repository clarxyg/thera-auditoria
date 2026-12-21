import { br } from './dates';
import { brl, D, Decimal, money } from './money';
import { EventosJuridicos } from './legal';
import { origemDoPreco } from './pricing';
import { ItemLpu, Medicao } from './types';

export type Codigo =
  | 'SEM_BOLETIM' | 'ESTORNO_SEM_FATURA' | 'SEM_PRECO_VIGENTE' | 'PRECO_ACIMA_VIGENTE'
  | 'QTD_ACIMA_MEDIDA' | 'FORA_DA_VIGENCIA' | 'SERVICO_EM_SUSPENSAO' | 'APOS_DATA_DE_CORTE'
  | 'TETO_EXCEDIDO' | 'SLA_ABAIXO_DA_META' | 'CLAUSULA_NAO_INTERPRETADA';

export interface Achado { codigo: Codigo; descricao: string; valorEmRisco: string; bloqueiaTotal: boolean }

export interface Contexto {
  valorLiquido: Decimal; qtdLiquida: Decimal;
  medicao: Medicao; execucao: string; preco: ItemLpu | null;
  inicio: string; fim: string; eventos: EventosJuridicos;
  /** quanto da quantidade medida ainda não tinha sido faturado antes deste documento */
  saldoMedido: Decimal;
}
export type Regra = (c: Contexto) => Achado | null;

const achado = (codigo: Codigo, descricao: string, valor: Decimal, total = false): Achado =>
  ({ codigo, descricao, valorEmRisco: money(valor), bloqueiaTotal: total });

/** Unidades que o boletim cobre; o excesso é tratado só pela regra de quantidade, para não contar duas vezes. */
const qtdDevida = (c: Contexto) => Decimal.min(c.qtdLiquida, Decimal.max(c.saldoMedido, 0));
const unitarioCobrado = (c: Contexto) => (c.qtdLiquida.gt(0) ? c.valorLiquido.div(c.qtdLiquida) : D(0));

/** Regras que valem para qualquer categoria de contrato. */
export const REGRAS_GERAIS: Regra[] = [
  (c) => (c.execucao < c.inicio || c.execucao > c.fim
    ? achado('FORA_DA_VIGENCIA', `O serviço foi feito em ${br(c.execucao)}, mas o contrato só valia de ${br(c.inicio)} a ${br(c.fim)}.`, c.valorLiquido, true)
    : null),
  (c) => {
    const s = c.eventos.suspensoes.find((x) => c.execucao >= x.de && (!x.ate || c.execucao <= x.ate));
    return s ? achado('SERVICO_EM_SUSPENSAO', `O serviço foi feito em ${br(c.execucao)}, quando o contrato estava suspenso (${s.ate ? `de ${br(s.de)} a ${br(s.ate)}` : `desde ${br(s.de)}`}).`, c.valorLiquido, true) : null;
  },
  // Faturamento residual é legítimo: o que importa é a data de execução, não a da nota.
  (c) => (c.eventos.dataCorte && c.execucao > c.eventos.dataCorte
    ? achado('APOS_DATA_DE_CORTE', `O serviço foi feito em ${br(c.execucao)}, depois do encerramento do contrato em ${br(c.eventos.dataCorte)}.`, c.valorLiquido, true)
    : null),
  (c) => {
    if (!c.preco) return achado('SEM_PRECO_VIGENTE', `O contrato não tinha preço para ${c.medicao.cd_item_servico} em ${br(c.execucao)}, data do serviço.`, c.valorLiquido, true);
    // sobrepreço só nas unidades devidas; lançamento de valor sem quantidade é todo questionado
    const dif = (c.qtdLiquida.gt(0) ? unitarioCobrado(c).minus(D(c.preco.vl_unitario)).times(qtdDevida(c)) : c.valorLiquido).toDecimalPlaces(2);
    const certo = `O preço na data do serviço era ${brl(c.preco.vl_unitario)} (${origemDoPreco(c.preco.nr_aditivo_origem)}).`;
    const cobrado = c.qtdLiquida.gt(0) ? `Cada unidade foi cobrada a ${brl(unitarioCobrado(c))}.` : 'Foi cobrado um valor sem nenhuma unidade de serviço.';
    return dif.gt(0) ? achado('PRECO_ACIMA_VIGENTE', `${cobrado} ${certo}`, dif) : null;
  },
  (c) => {
    const excesso = c.qtdLiquida.minus(Decimal.max(c.saldoMedido, 0));
    if (excesso.lte(0)) return null;
    return achado('QTD_ACIMA_MEDIDA', `${excesso.eq(1) ? 'Foi cobrada 1 unidade' : `Foram cobradas ${excesso} unidades`} além do que o boletim ${c.medicao.id_boletim} permitia cobrar.`, excesso.times(unitarioCobrado(c)));
  },
];

/**
 * Meta de SLA: 98% é o PADRÃO do enunciado e vale para qualquer categoria.
 * O enunciado não define o deflator; premissa: desconto proporcional aos pontos abaixo da meta.
 */
export const META_SLA_PADRAO = 98;
export const metaSla = (meta: number): Regra => (c) => {
  const atingido = D(c.medicao.pct_sla_atingido);
  if (atingido.gte(meta)) return null;
  // o desconto incide sobre o que seria devido (unidades medidas ao preço vigente), nunca sobre o excesso
  const unit = c.preco ? Decimal.min(unitarioCobrado(c), D(c.preco.vl_unitario)) : unitarioCobrado(c);
  const deflator = qtdDevida(c).times(unit).times(D(meta).minus(atingido)).div(100);
  return achado('SLA_ABAIXO_DA_META', `O nível de serviço (SLA) foi de ${atingido}%, abaixo da meta de ${meta}%, e a cobrança veio sem desconto. O valor é uma estimativa de 1% por ponto abaixo da meta: confirme a regra no contrato.`, deflator);
};

/** Só entra aqui a categoria que foge do padrão. Categoria nova ou diferente = uma entrada; o motor não muda. */
export const REGRAS_POR_CATEGORIA: Record<string, Regra[]> = {};
export const regrasDe = (categoria: string): Regra[] =>
  [...REGRAS_GERAIS, ...(REGRAS_POR_CATEGORIA[categoria] ?? [metaSla(META_SLA_PADRAO)])];

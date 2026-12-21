import { toIso } from './dates';

export interface Suspensao { de: string; ate: string | null }
export interface EventosJuridicos { suspensoes: Suspensao[]; dataCorte: string | null; naoInterpretado: string[] }

const DATA = '(\\d{2}/\\d{2}/\\d{4})';
const SUSPENSAO = new RegExp(`suspens[aã]o[^.;]*?de ${DATA}(?: (?:a|até) ${DATA})?`, 'i');
const CORTE = new RegExp(`(?:encerramento|rescis[aã]o)[^.;]*?corte[^.;]*?${DATA}`, 'i');

/**
 * Leitura determinística de ds_obs_juridica. O que não casa com um padrão conhecido
 * NÃO é adivinhado: vai para `naoInterpretado` e vira alerta para um humano.
 */
export function parseObsJuridica(texto: string | null): EventosJuridicos {
  const out: EventosJuridicos = { suspensoes: [], dataCorte: null, naoInterpretado: [] };
  for (const trecho of (texto ?? '').split(/[.;]\s+|[.;]$/).map((t) => t.trim()).filter(Boolean)) {
    const s = SUSPENSAO.exec(trecho);
    const c = CORTE.exec(trecho);
    if (s) out.suspensoes.push({ de: toIso(s[1]), ate: s[2] ? toIso(s[2]) : null });
    if (c) out.dataCorte = toIso(c[1]);
    if (!s && !c && /suspens|encerr|rescis|corte|paralis/i.test(trecho)) out.naoInterpretado.push(trecho);
  }
  return out;
}

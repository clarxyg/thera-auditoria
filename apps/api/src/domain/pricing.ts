import { toIso } from './dates';
import { ItemLpu } from './types';

/**
 * Preço vigente na data de EXECUÇÃO. Como dt_fim_vigencia pode ficar NULL depois de um reajuste,
 * entre os candidatos vence o de início mais recente (empate: aditivo maior, depois id_seq).
 */
export function precoVigente(lpu: ItemLpu[], item: string, dataExecucao: string): ItemLpu | null {
  const candidatos = lpu.filter(
    (p) => p.cd_item_servico === item && toIso(p.dt_inicio_vigencia) <= dataExecucao &&
      (!p.dt_fim_vigencia || toIso(p.dt_fim_vigencia) >= dataExecucao),
  );
  candidatos.sort((a, b) =>
    toIso(b.dt_inicio_vigencia).localeCompare(toIso(a.dt_inicio_vigencia)) ||
    b.nr_aditivo_origem - a.nr_aditivo_origem || b.id_seq - a.id_seq);
  return candidatos[0] ?? null;
}

/** Texto de onde veio o preço: aditivo 0 é o próprio contrato. */
export const origemDoPreco = (nrAditivo: number) => (Number(nrAditivo) === 0 ? 'contrato original' : `aditivo ${nrAditivo}`);

import { br, toIso } from './dates';
import { vigencia } from './engine';
import { parseObsJuridica } from './legal';
import { brl } from './money';
import { origemDoPreco } from './pricing';
import { ContractData } from './types';

export interface Evento { data: string; tipo: string; titulo: string; ate: string | null; vigenteNaCompetencia: boolean }

export function linhaDoTempo(d: ContractData, competencia?: string): Evento[] {
  const { inicio, fimOriginal, fim } = vigencia(d);
  const eventos = parseObsJuridica(d.contrato.ds_obs_juridica);
  const dentro = (de: string, ate: string | null) => !!competencia && competencia >= de && (!ate || competencia <= ate);
  const out: Evento[] = [{ data: inicio, tipo: 'CONTRATO', titulo: `Contrato original, até ${br(fimOriginal)}`, ate: fimOriginal, vigenteNaCompetencia: dentro(inicio, fimOriginal) }];
  if (fim !== fimOriginal) out.push({ data: fimOriginal, tipo: 'PRORROGACAO', titulo: `Prorrogação de prazo até ${br(fim)}`, ate: fim, vigenteNaCompetencia: !!competencia && competencia > fimOriginal && competencia <= fim });

  // Versões de preço por item: cada uma vale até a véspera da seguinte, mesmo com dt_fim NULL.
  const itens = [...new Set(d.lpu.map((p) => p.cd_item_servico))];
  for (const item of itens) {
    const versoes = d.lpu.filter((p) => p.cd_item_servico === item)
      .sort((a, b) => toIso(a.dt_inicio_vigencia).localeCompare(toIso(b.dt_inicio_vigencia)) || a.nr_aditivo_origem - b.nr_aditivo_origem);
    versoes.forEach((v, i) => {
      const de = toIso(v.dt_inicio_vigencia);
      const proxima = versoes[i + 1] ? toIso(versoes[i + 1].dt_inicio_vigencia) : null;
      const ate = v.dt_fim_vigencia ? toIso(v.dt_fim_vigencia) : null;
      out.push({ data: de, tipo: 'PRECO', titulo: `${item}: ${brl(v.vl_unitario)} (${origemDoPreco(v.nr_aditivo_origem)})`, ate,
        vigenteNaCompetencia: dentro(de, ate) && !(proxima && competencia! >= proxima) });
    });
  }
  for (const s of eventos.suspensoes) out.push({ data: s.de, tipo: 'SUSPENSAO', titulo: s.ate ? `Suspensão até ${br(s.ate)}` : 'Suspensão sem data final', ate: s.ate, vigenteNaCompetencia: dentro(s.de, s.ate) });
  if (eventos.dataCorte) out.push({ data: eventos.dataCorte, tipo: 'ENCERRAMENTO', titulo: 'Encerramento antecipado (data de corte)', ate: null, vigenteNaCompetencia: !!competencia && competencia > eventos.dataCorte });
  return out.sort((a, b) => a.data.localeCompare(b.data));
}

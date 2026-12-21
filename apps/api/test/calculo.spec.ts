import { FIXTURES } from '../src/data/fixtures';
import { auditar } from '../src/domain/engine';
import { ContractData } from '../src/domain/types';

const sul = () => structuredClone(FIXTURES[0]) as ContractData;
const doc = (d: ContractData, miro: string) => auditar(d).find((e) => e.nrDocMiro === miro);

describe('valor em risco sem contar duas vezes', () => {
  it('preço e quantidade juntos: risco = cobrado menos (quantidade medida × preço vigente)', () => {
    const d = sul(); // BM-1: 100 medidas, preço vigente 100,00
    Object.assign(d.faturas[0], { qtd_faturada: '110', vl_total_movimento: '12320.00' }); // 110 × 112
    expect(doc(d, '5100000001')?.valorEmRisco).toBe('2320.00'); // 12320 − 10000
  });

  it('SLA incide só sobre o que seria devido, não sobre o excesso de preço', () => {
    const d = sul();
    d.medicoes[0].pct_sla_atingido = '95.0';
    expect(doc(d, '5100000001')?.valorEmRisco).toBe('1500.00'); // 1200 de preço + 3% de 10000
  });
});

describe('estorno retroativo com outro número de documento', () => {
  const comEstorno = () => {
    const d = sul();
    const original = d.faturas[0];
    d.faturas.push({ ...original, id: 90, nr_doc_miro: '5100000090', tp_movimento: 'ESTORNO', dt_emissao_nf: '10/05/2026' });
    d.faturas.push({ ...original, id: 91, nr_doc_miro: '5100000091', dt_emissao_nf: '12/05/2026', vl_unitario_cobrado: '100.00', vl_total_movimento: '10000.00' });
    return d;
  };

  it('anula o original e não acusa o estorno', () => {
    expect(doc(comEstorno(), '5100000001')).toBeUndefined();
    expect(doc(comEstorno(), '5100000090')).toBeUndefined();
  });

  it('a fatura reemitida não é tratada como quantidade em excesso', () => {
    expect(doc(comEstorno(), '5100000091')).toBeUndefined();
  });
});

describe('um documento com lançamentos de boletins diferentes', () => {
  // BM-1: 100 medidas a 100,00 · BM-2: 50 medidas a 112,00
  const doisBoletins = (qtd2 = '50') => {
    const d = sul();
    const [a] = d.faturas;
    d.medicoes[1].dt_execucao_servico = '20/07/2026'; // fora da suspensão
    d.faturas = [
      { ...a, id: 80, nr_doc_miro: 'M', id_boletim_ref: 'BM-1', qtd_faturada: '100', vl_unitario_cobrado: '100.00', vl_total_movimento: '10000.00' },
      { ...a, id: 81, nr_doc_miro: 'M', id_boletim_ref: 'BM-2', qtd_faturada: qtd2, vl_unitario_cobrado: '112.00', vl_total_movimento: String(Number(qtd2) * 112) },
    ];
    return d;
  };

  it('cada boletim tem seu preço e sua quantidade: documento correto não gera alerta', () => {
    expect(doc(doisBoletins(), 'M')).toBeUndefined();
  });

  it('o excesso é apontado só no boletim que o tem', () => {
    const e = doc(doisBoletins('60'), 'M');
    expect(e?.achados.map((a) => a.codigo)).toEqual(['QTD_ACIMA_MEDIDA']);
    expect(e?.valorEmRisco).toBe('1120.00');
  });

  it('parte sem boletim fica em risco sem contaminar a parte válida', () => {
    const d = doisBoletins();
    d.faturas[1].id_boletim_ref = null;
    const e = doc(d, 'M');
    expect(e?.achados.map((a) => a.codigo)).toEqual(['SEM_BOLETIM']);
    expect(e?.valorEmRisco).toBe('5600.00');
  });

  it('estorno sem boletim no mesmo documento abate o lançamento que ele cobre', () => {
    const d = doisBoletins('60');
    d.faturas.push({ ...d.faturas[1], id: 82, id_boletim_ref: null, tp_movimento: 'ESTORNO', qtd_faturada: '10', vl_total_movimento: '1120.00' });
    expect(doc(d, 'M')).toBeUndefined();
  });
});

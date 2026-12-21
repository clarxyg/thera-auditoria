import { FIXTURES } from '../src/data/fixtures';
import { auditar, saldo } from '../src/domain/engine';
import { parseObsJuridica } from '../src/domain/legal';
import { precoVigente } from '../src/domain/pricing';
import { metaSla, REGRAS_POR_CATEGORIA } from '../src/domain/rules';
import { linhaDoTempo } from '../src/domain/timeline';
import { toIso } from '../src/domain/dates';
import { ContractData } from '../src/domain/types';

const sul = () => structuredClone(FIXTURES[0]) as ContractData;
const codigos = (d: ContractData, miro: string) =>
  auditar(d).find((e) => e.nrDocMiro === miro)?.achados.map((a) => a.codigo) ?? [];

describe('preço vigente por competência', () => {
  const { lpu } = sul();
  it.each([['2026-04-30', '100.00'], ['2026-05-01', '112.00']])('em %s usa %s mesmo com dt_fim NULL', (data, preco) => {
    expect(precoVigente(lpu, 'HH-ELETRICA', data)?.vl_unitario).toBe(preco);
  });
  it('não há preço antes do início', () => expect(precoVigente(lpu, 'HH-ELETRICA', '2025-12-31')).toBeNull());
});

describe('auditoria', () => {
  it('reajuste não retroage: cobrar o preço novo em serviço antigo é exceção', () => {
    const e = auditar(sul()).find((x) => x.nrDocMiro === '5100000001')!;
    expect(e.achados.map((a) => a.codigo)).toEqual(['PRECO_ACIMA_VIGENTE']);
    expect(e.valorEmRisco).toBe('1200.00');
  });
  it('serviço durante suspensão bloqueia o valor todo', () => {
    expect(codigos(sul(), '5100000002')).toContain('SERVICO_EM_SUSPENSAO');
  });
  it('faturamento residual: executado antes do corte e faturado depois NÃO é "após o corte"', () => {
    const c = codigos(sul(), '5100000003');
    expect(c).not.toContain('APOS_DATA_DE_CORTE');
    expect(c).toEqual(['SLA_ABAIXO_DA_META']);
  });
  it('executado depois do corte é exceção', () => {
    const d = sul(); d.medicoes[2].dt_execucao_servico = '01/11/2026';
    expect(codigos(d, '5100000003')).toContain('APOS_DATA_DE_CORTE');
  });
  it('prorrogação estende o prazo; além dela é fora de vigência', () => {
    expect(codigos(sul(), '5100000003')).not.toContain('FORA_DA_VIGENCIA');
    const d = sul(); d.medicoes[2].dt_execucao_servico = '02/01/2027';
    expect(codigos(d, '5100000003')).toContain('FORA_DA_VIGENCIA');
  });
  it('fatura sem boletim não tem preço adivinhado', () => expect(codigos(sul(), '5100000004')).toEqual(['SEM_BOLETIM']));
  it('documento totalmente estornado some, e não consome saldo', () => {
    expect(codigos(sul(), '5100000005')).toEqual([]);
    expect(saldo(sul()).consumido).toBe('22400.00');
    expect(saldo(sul()).saldo).toBe('97600.00');
  });
  it('estorno maior que o faturado é sinalizado', () => {
    const d = sul(); d.faturas[5].vl_total_movimento = '900.00';
    expect(codigos(d, '5100000005')).toContain('ESTORNO_SEM_FATURA');
  });
  it('faturar o mesmo boletim duas vezes acusa quantidade acima da medida', () => {
    const d = sul(); d.faturas.push({ ...d.faturas[0], id: 99, nr_doc_miro: '5100000099', dt_emissao_nf: '01/12/2026' });
    expect(codigos(d, '5100000099')).toContain('QTD_ACIMA_MEDIDA');
  });
  it('acusa teto excedido e cláusula não interpretada, sem somar risco acima do líquido', () => {
    const [e] = auditar(FIXTURES[1]);
    expect(e.achados.map((a) => a.codigo)).toEqual(['PRECO_ACIMA_VIGENTE', 'QTD_ACIMA_MEDIDA', 'SLA_ABAIXO_DA_META', 'TETO_EXCEDIDO', 'CLAUSULA_NAO_INTERPRETADA']);
    expect(Number(e.valorEmRisco)).toBeLessThanOrEqual(Number(e.valorLiquido));
  });
  it('a meta de 98% é o padrão: vale para categoria sem regra própria', () => {
    expect(auditar(FIXTURES[1])[0].achados.map((a) => a.codigo)).toContain('SLA_ABAIXO_DA_META');
  });
  it('categoria que declara outra meta substitui o padrão', () => {
    REGRAS_POR_CATEGORIA.CONSULTORIA = [metaSla(90)];
    try {
      expect(auditar(FIXTURES[1])[0].achados.map((a) => a.codigo)).not.toContain('SLA_ABAIXO_DA_META');
    } finally {
      delete REGRAS_POR_CATEGORIA.CONSULTORIA;
    }
  });
});

describe('textos e datas da origem', () => {
  it('interpreta suspensão e corte', () => {
    expect(parseObsJuridica(sul().contrato.ds_obs_juridica)).toEqual({
      suspensoes: [{ de: '2026-08-01', ate: '2026-08-15' }], dataCorte: '2026-10-31', naoInterpretado: [] });
  });
  it('recusa data impossível', () => expect(() => toIso('31/02/2026')).toThrow());
  it('destaca na linha do tempo a versão de preço da competência', () => {
    const vigentes = linhaDoTempo(sul(), '2026-04-10').filter((e) => e.vigenteNaCompetencia && e.tipo === 'PRECO');
    expect(vigentes.map((e) => e.titulo)).toEqual(['HH-ELETRICA: R$ 100,00 (contrato original)']);
  });
});

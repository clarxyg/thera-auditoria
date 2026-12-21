import { ContractData } from '../domain/types';

/**
 * Volume extra de demonstração (só para o seed do banco; os testes usam apenas FIXTURES).
 * Cada contrato gera faturas com problemas diferentes, para a lista ter várias páginas.
 */
const REGIONAIS = ['SUL', 'SUDESTE'] as const;
const CATEGORIAS = ['MANUTENCAO', 'LIMPEZA', 'CONSULTORIA'] as const;
const ITENS = ['HH-MECANICA', 'M2-LIMPEZA', 'HH-CONSULTOR', 'HH-CIVIL'] as const;
const dec = (n: number) => n.toFixed(2);

export function gerarDemo(quantidade = 80): ContractData[] {
  let idSeq = 100, idFatura = 100, idAnexo = 100;
  return Array.from({ length: quantidade }, (_, i) => {
    const cd = `CT-${3001 + i}`;
    const regional = REGIONAIS[i % 2];
    const categoria = CATEGORIAS[i % 3];
    const item = ITENS[i % 4];
    const preco = 80 + (i % 12) * 15;
    const mes = 2 + (i % 6); // fevereiro a julho
    const mm = String(mes).padStart(2, '0');
    const doc = (n: number) => `53${String(i + 1).padStart(2, '0')}0000${String(n).padStart(2, '0')}`;
    const bm = (n: number) => `BM-${i + 1}${n}`;
    const qtd = 40 + (i % 10) * 5;

    return {
      contrato: {
        cd_contrato: cd, cd_categoria: categoria, cd_regional: regional,
        dt_inicio_orig: '01/02/2026', dt_fim_orig: '31/12/2026', dt_prorrogacao_fim: null,
        vl_teto_inicial: dec(150000), vl_aditivo_1: null, vl_aditivo_2: null,
        vl_saldo_calculado: dec(150000), ds_obs_juridica: null,
      },
      lpu: [{ id_seq: idSeq++, cd_contrato: cd, cd_item_servico: item, vl_unitario: dec(preco), dt_inicio_vigencia: '01/02/2026', dt_fim_vigencia: null, nr_aditivo_origem: 0 }],
      medicoes: [1, 2, 3, 4].map((n) => ({
        id_boletim: bm(n), cd_contrato: cd, cd_item_servico: item,
        dt_execucao_servico: `${String(5 + n * 4).padStart(2, '0')}/${mm}/2026`, dt_aprovacao_campo: `${String(8 + n * 4).padStart(2, '0')}/${mm}/2026`,
        qtd_medida: String(qtd), pct_sla_atingido: '99.0',
      })),
      faturas: [
        // 1: preço cobrado acima da LPU vigente
        { id: idFatura++, nr_doc_miro: doc(1), cd_contrato: cd, id_boletim_ref: bm(1), tp_movimento: 'FATURA', dt_emissao_nf: `25/${mm}/2026`, qtd_faturada: String(qtd), vl_unitario_cobrado: dec(preco * 1.1), vl_total_movimento: dec(qtd * preco * 1.1) },
        // 2: quantidade acima da medida
        { id: idFatura++, nr_doc_miro: doc(2), cd_contrato: cd, id_boletim_ref: bm(2), tp_movimento: 'FATURA', dt_emissao_nf: `26/${mm}/2026`, qtd_faturada: String(qtd + 12), vl_unitario_cobrado: dec(preco), vl_total_movimento: dec((qtd + 12) * preco) },
        // 3: sem boletim de medição
        { id: idFatura++, nr_doc_miro: doc(3), cd_contrato: cd, id_boletim_ref: null, tp_movimento: 'FATURA', dt_emissao_nf: `27/${mm}/2026`, qtd_faturada: '10', vl_unitario_cobrado: dec(preco), vl_total_movimento: dec(10 * preco) },
        // 4: correta, não gera exceção
        { id: idFatura++, nr_doc_miro: doc(4), cd_contrato: cd, id_boletim_ref: bm(4), tp_movimento: 'FATURA', dt_emissao_nf: `28/${mm}/2026`, qtd_faturada: String(qtd), vl_unitario_cobrado: dec(preco), vl_total_movimento: dec(qtd * preco) },
      ],
      anexos: [{ id_anexo: idAnexo++, cd_contrato: cd, tp_documento: 'CONTRATO', nm_arquivo: `contrato_${3001 + i}.pdf`, dt_upload: '02/02/2026', conteudo_extraido_txt: 'Cláusula 4 - Preços: os serviços são remunerados conforme a LPU vigente na data de execução.\n\nCláusula 5 - Medição: só podem ser faturadas quantidades constantes do boletim de medição aprovado.' }],
    };
  });
}

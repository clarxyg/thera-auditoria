import { ContractData } from '../domain/types';

/** Dados fictícios que reproduzem as "armadilhas" das tabelas de origem. */
export const FIXTURES: ContractData[] = [
  {
    contrato: { cd_contrato: 'CT-1001', cd_categoria: 'MANUTENCAO', cd_regional: 'SUL', dt_inicio_orig: '01/01/2026', dt_fim_orig: '30/06/2026', dt_prorrogacao_fim: '31/12/2026', vl_teto_inicial: '100000.00', vl_aditivo_1: '20000.00', vl_aditivo_2: null, vl_saldo_calculado: '100000.00', ds_obs_juridica: 'Suspensão temporária de 01/08/2026 a 15/08/2026. Encerramento antecipado com data de corte em 31/10/2026.' },
    lpu: [
      { id_seq: 1, cd_contrato: 'CT-1001', cd_item_servico: 'HH-ELETRICA', vl_unitario: '100.00', dt_inicio_vigencia: '01/01/2026', dt_fim_vigencia: null, nr_aditivo_origem: 0 },
      { id_seq: 2, cd_contrato: 'CT-1001', cd_item_servico: 'HH-ELETRICA', vl_unitario: '112.00', dt_inicio_vigencia: '01/05/2026', dt_fim_vigencia: null, nr_aditivo_origem: 1 },
    ],
    medicoes: [
      { id_boletim: 'BM-1', cd_contrato: 'CT-1001', cd_item_servico: 'HH-ELETRICA', dt_execucao_servico: '10/04/2026', dt_aprovacao_campo: '05/05/2026', qtd_medida: '100', pct_sla_atingido: '99.0' },
      { id_boletim: 'BM-2', cd_contrato: 'CT-1001', cd_item_servico: 'HH-ELETRICA', dt_execucao_servico: '10/08/2026', dt_aprovacao_campo: '20/08/2026', qtd_medida: '50', pct_sla_atingido: '99.0' },
      { id_boletim: 'BM-3', cd_contrato: 'CT-1001', cd_item_servico: 'HH-ELETRICA', dt_execucao_servico: '30/10/2026', dt_aprovacao_campo: '05/11/2026', qtd_medida: '40', pct_sla_atingido: '95.0' },
    ],
    faturas: [
      { id: 1, nr_doc_miro: '5100000001', cd_contrato: 'CT-1001', id_boletim_ref: 'BM-1', tp_movimento: 'FATURA', dt_emissao_nf: '08/05/2026', qtd_faturada: '100', vl_unitario_cobrado: '112.00', vl_total_movimento: '11200.00' },
      { id: 2, nr_doc_miro: '5100000002', cd_contrato: 'CT-1001', id_boletim_ref: 'BM-2', tp_movimento: 'FATURA', dt_emissao_nf: '25/08/2026', qtd_faturada: '50', vl_unitario_cobrado: '112.00', vl_total_movimento: '5600.00' },
      { id: 3, nr_doc_miro: '5100000003', cd_contrato: 'CT-1001', id_boletim_ref: 'BM-3', tp_movimento: 'FATURA', dt_emissao_nf: '10/11/2026', qtd_faturada: '40', vl_unitario_cobrado: '112.00', vl_total_movimento: '4480.00' },
      { id: 4, nr_doc_miro: '5100000004', cd_contrato: 'CT-1001', id_boletim_ref: null, tp_movimento: 'FATURA', dt_emissao_nf: '12/11/2026', qtd_faturada: '10', vl_unitario_cobrado: '112.00', vl_total_movimento: '1120.00' },
      { id: 5, nr_doc_miro: '5100000005', cd_contrato: 'CT-1001', id_boletim_ref: 'BM-1', tp_movimento: 'FATURA', dt_emissao_nf: '14/11/2026', qtd_faturada: '5', vl_unitario_cobrado: '100.00', vl_total_movimento: '500.00' },
      { id: 6, nr_doc_miro: '5100000005', cd_contrato: 'CT-1001', id_boletim_ref: 'BM-1', tp_movimento: 'ESTORNO', dt_emissao_nf: '15/11/2026', qtd_faturada: '5', vl_unitario_cobrado: '100.00', vl_total_movimento: '500.00' },
    ],
    anexos: [
      { id_anexo: 1, cd_contrato: 'CT-1001', tp_documento: 'CONTRATO', nm_arquivo: 'contrato_1001.pdf', dt_upload: '02/01/2026', conteudo_extraido_txt: 'Cláusula 4 - Preços: os serviços são remunerados conforme a LPU vigente na data de execução.\n\nCláusula 9 - Nível de serviço: a meta de SLA é de 98%, aplicando-se deflator em caso de descumprimento.\n\nCláusula 12 - Suspensão: não são devidos serviços executados durante período de suspensão formal.' },
      { id_anexo: 2, cd_contrato: 'CT-1001', tp_documento: 'ENCERRAMENTO', nm_arquivo: 'termo_encerramento.pdf', dt_upload: '20/10/2026', conteudo_extraido_txt: 'Cláusula 2 - Faturamento residual: serviços executados até a data de corte de 31/10/2026 poderão ser faturados posteriormente.' },
    ],
  },
  {
    contrato: { cd_contrato: 'CT-2001', cd_categoria: 'CONSULTORIA', cd_regional: 'SUDESTE', dt_inicio_orig: '01/03/2026', dt_fim_orig: '28/02/2027', dt_prorrogacao_fim: null, vl_teto_inicial: '30000.00', vl_aditivo_1: null, vl_aditivo_2: null, vl_saldo_calculado: '30000.00', ds_obs_juridica: 'Paralisação parcial informada pelo gestor, datas a confirmar.' },
    lpu: [{ id_seq: 3, cd_contrato: 'CT-2001', cd_item_servico: 'HH-CONSULTOR', vl_unitario: '250.00', dt_inicio_vigencia: '01/03/2026', dt_fim_vigencia: null, nr_aditivo_origem: 0 }],
    medicoes: [{ id_boletim: 'BM-9', cd_contrato: 'CT-2001', cd_item_servico: 'HH-CONSULTOR', dt_execucao_servico: '15/09/2026', dt_aprovacao_campo: '20/09/2026', qtd_medida: '120', pct_sla_atingido: '90.0' }],
    faturas: [{ id: 7, nr_doc_miro: '5200000001', cd_contrato: 'CT-2001', id_boletim_ref: 'BM-9', tp_movimento: 'FATURA', dt_emissao_nf: '25/09/2026', qtd_faturada: '130', vl_unitario_cobrado: '260.00', vl_total_movimento: '33800.00' }],
    anexos: [{ id_anexo: 3, cd_contrato: 'CT-2001', tp_documento: 'CONTRATO', nm_arquivo: 'contrato_2001.pdf', dt_upload: '01/03/2026', conteudo_extraido_txt: 'Cláusula 3 - O valor total do contrato não poderá exceder o teto pactuado.' }],
  },
];

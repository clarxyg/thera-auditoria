// Espelho das 5 tabelas de origem (somente leitura). Datas como a origem entrega.
export interface ContratoMestre {
  cd_contrato: string; cd_categoria: string; cd_regional: string;
  dt_inicio_orig: string; dt_fim_orig: string; dt_prorrogacao_fim: string | null;
  vl_teto_inicial: string; vl_aditivo_1: string | null; vl_aditivo_2: string | null;
  vl_saldo_calculado: string; ds_obs_juridica: string | null;
}
export interface ItemLpu {
  id_seq: number; cd_contrato: string; cd_item_servico: string; vl_unitario: string;
  dt_inicio_vigencia: string; dt_fim_vigencia: string | null; nr_aditivo_origem: number;
}
export interface Medicao {
  id_boletim: string; cd_contrato: string; cd_item_servico: string;
  dt_execucao_servico: string; dt_aprovacao_campo: string | null;
  qtd_medida: string; pct_sla_atingido: string;
}
export interface FaturaSap {
  id: number; nr_doc_miro: string; cd_contrato: string; id_boletim_ref: string | null;
  tp_movimento: 'FATURA' | 'ESTORNO'; dt_emissao_nf: string;
  qtd_faturada: string; vl_unitario_cobrado: string; vl_total_movimento: string;
}
export interface AnexoGed {
  id_anexo: number; cd_contrato: string; tp_documento: string; nm_arquivo: string;
  dt_upload: string; conteudo_extraido_txt: string;
}
export interface ContractData {
  contrato: ContratoMestre; lpu: ItemLpu[]; medicoes: Medicao[]; faturas: FaturaSap[]; anexos: AnexoGed[];
}

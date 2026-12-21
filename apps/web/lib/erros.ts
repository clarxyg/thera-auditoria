/** Mensagens de erro: o que houve, o que foi (ou não) alterado e o que fazer. */
export type Causa = 'conexao' | 'tempo' | 'servidor' | 'permissao' | 'conflito' | 'dados' | 'sessao' | 'limite';
export type Contexto = 'lista' | 'detalhe' | 'decisao' | 'pergunta' | 'login' | 'minuta';

export class ErroApi extends Error {
  constructor(public causa: Causa, public status?: number, public detalhe?: string) {
    super(causa);
  }
}

export const causaDoStatus = (status: number): Causa =>
  status === 401 ? 'sessao' : status === 403 ? 'permissao' : status === 409 ? 'conflito' : status === 429 ? 'limite' : status === 504 ? 'tempo' : status === 502 || status === 503 ? 'conexao' : status >= 500 ? 'servidor' : 'dados';

const HOUVE: Record<Causa, string> = {
  conexao: 'Não conseguimos conectar ao servidor de auditoria.',
  tempo: 'O servidor demorou demais para responder.',
  servidor: 'O servidor encontrou um erro interno.',
  permissao: 'Seu perfil não tem permissão para isso.',
  conflito: 'Este alerta mudou desde que você abriu a tela.',
  dados: 'O servidor recusou os dados enviados.',
  sessao: 'Sua sessão expirou.',
  limite: 'Você fez muitos pedidos à IA em pouco tempo.',
};

const EFEITO: Record<Contexto, string> = {
  lista: 'A lista não foi carregada e nada foi alterado.',
  detalhe: 'O alerta não foi carregado e nenhuma decisão foi registrada.',
  decisao: 'Não dá para confirmar se a decisão foi gravada. Recarregue antes de tentar de novo: se ela foi gravada, aparece no lugar dos botões.',
  pergunta: 'Sua pergunta não foi respondida. O restante da tela continua válido.',
  login: 'Você não entrou.',
  minuta: 'O rascunho não foi gerado. O cálculo e as cláusulas desta tela continuam válidos.',
};

const FAZER: Record<Causa, string> = {
  conexao: 'Espere alguns segundos e tente de novo. Se continuar, avise o suporte.',
  tempo: 'Tente de novo. Se continuar, avise o suporte.',
  servidor: 'Tente de novo. Se continuar, avise o suporte informando o código abaixo.',
  permissao: 'Troque de perfil ou peça acesso ao responsável pela Regional.',
  conflito: 'Recarregue para ver a situação atual antes de decidir.',
  dados: 'Revise o que foi preenchido e envie de novo.',
  sessao: 'Entre de novo para continuar.',
  limite: 'Espere um minuto e tente de novo.',
};

export function explicar(causa: Causa, contexto: Contexto, status?: number, detalhe?: string) {
  // conflito, permissão e recusa: a ação certamente não aconteceu, e a API costuma dizer o motivo
  const recusada = causa === 'conflito' || causa === 'permissao' || causa === 'dados' || causa === 'sessao' || causa === 'limite';
  const houve = (causa === 'conflito' || causa === 'permissao' || causa === 'limite') && detalhe ? detalhe : HOUVE[causa];
  const efeito = recusada && contexto === 'decisao' ? 'Sua decisão não foi registrada.' : EFEITO[contexto];
  // no limite, a API já diz quantos segundos esperar
  const fazer = causa === 'limite' && detalhe ? 'Depois disso, tente de novo.' : FAZER[causa];
  return { houve, texto: `${efeito} ${fazer}`, codigo: status && causa === 'servidor' ? `Código ${status}` : undefined };
}

export function frase(causa: Causa, contexto: Contexto, status?: number, detalhe?: string) {
  const e = explicar(causa, contexto, status, detalhe);
  return [e.houve, e.texto, e.codigo && `(${e.codigo})`].filter(Boolean).join(' ');
}

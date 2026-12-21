import { z } from 'zod';

// Usados na tela (React Hook Form) e de novo nas server actions, que podem ser chamadas sem passar pela tela.
export const PERFIS = ['ana', 'bruno', 'carla'] as const;
export const loginSchema = z.object({ usuario: z.enum(PERFIS, 'Escolha um perfil.') });
export type Login = z.infer<typeof loginSchema>;

export const MOTIVOS = {
  PRECO_RENEGOCIADO: 'O preço foi renegociado',
  DOCUMENTO_AUSENTE_NA_BASE: 'Falta um documento no sistema',
  REGRA_NAO_SE_APLICA: 'A regra não vale para este caso',
  ERRO_NOS_DADOS_DE_ORIGEM: 'Os dados recebidos estão errados',
  OUTRO: 'Outro motivo',
} as const;
type Motivo = keyof typeof MOTIVOS;

export const rejeicaoSchema = z.object({
  motivo: z.enum(Object.keys(MOTIVOS) as [Motivo, ...Motivo[]], 'Escolha um motivo.'),
  comentario: z.string().trim()
    .min(10, 'Explique com pelo menos 10 caracteres.')
    .max(1000, 'Use no máximo 1000 caracteres.'),
});
export type Rejeicao = z.infer<typeof rejeicaoSchema>;

export const decisaoSchema = z.discriminatedUnion('decisao', [
  z.object({ decisao: z.literal('APROVAR') }),
  rejeicaoSchema.extend({ decisao: z.literal('REJEITAR') }),
]);
export type DecisaoEnviada = z.infer<typeof decisaoSchema>;

export const perguntaSchema = z.object({
  pergunta: z.string().trim()
    .min(3, 'Escreva uma pergunta com pelo menos 3 caracteres.')
    .max(300, 'Use no máximo 300 caracteres.'),
});
export type Pergunta = z.infer<typeof perguntaSchema>;

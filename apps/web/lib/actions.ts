'use server';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { api, chamar } from './api';
import { DecisaoEnviada, decisaoSchema, Login, loginSchema, Pergunta, perguntaSchema } from './schemas';
import { causaDoStatus, Contexto, ErroApi, frase } from './erros';

// redirect e notFound do Next não são ErroApi: seguem subindo
function texto(e: unknown, contexto: Contexto) {
  if (e instanceof ErroApi) return frase(e.causa, contexto, e.status, e.detalhe);
  throw e;
}

export async function entrar(dados: Login): Promise<string> {
  const lido = loginSchema.safeParse(dados);
  if (!lido.success) return lido.error.issues[0].message;
  let sessao: { token: string; usuario: unknown };
  try {
    const res = await chamar('/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(lido.data) });
    if (!res.ok) return res.status === 401 ? 'Perfil não reconhecido. Escolha um da lista.' : frase(causaDoStatus(res.status), 'login', res.status);
    sessao = await res.json();
  } catch (e) {
    return texto(e, 'login');
  }
  const jar = await cookies();
  const opts = { httpOnly: true, sameSite: 'strict' as const, path: '/', secure: process.env.COOKIE_SECURE === 'true' };
  jar.set('token', sessao.token, opts);
  jar.set('usuario', JSON.stringify(sessao.usuario), opts);
  redirect('/');
}

export async function decidir(id: string, fingerprint: string, dados: DecisaoEnviada): Promise<string> {
  const lido = decisaoSchema.safeParse(dados);
  if (!lido.success) return lido.error.issues[0].message;
  try {
    await api(`/excecoes/${encodeURIComponent(id)}/decisao`, { method: 'POST', body: JSON.stringify({ ...lido.data, fingerprint }) });
  } catch (e) {
    return texto(e, 'decisao');
  }
  revalidatePath('/', 'layout');
  return '';
}

export interface Resposta { resposta: string; citacoes: { arquivo: string; texto: string }[]; erro?: string }
export async function perguntar(contrato: string, dados: Pergunta): Promise<Resposta> {
  const lido = perguntaSchema.safeParse(dados);
  if (!lido.success) return { resposta: '', citacoes: [], erro: lido.error.issues[0].message };
  try {
    return await api<Resposta>(`/contracts/${encodeURIComponent(contrato)}/ask`, { method: 'POST', body: JSON.stringify(lido.data) });
  } catch (e) {
    return { resposta: '', citacoes: [], erro: texto(e, 'pergunta') };
  }
}

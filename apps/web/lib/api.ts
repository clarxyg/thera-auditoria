import { cookies } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { causaDoStatus, ErroApi } from './erros';

export const API = process.env.API_URL ?? 'http://127.0.0.1:3001';
export interface Usuario { id: string; nome: string; papel: 'ANALISTA' | 'LEITOR'; regionais: string[] }
export interface Achado { codigo: string; descricao: string; valorEmRisco: string }
export interface Excecao {
  id: string; cdContrato: string; cdRegional: string; nrDocMiro: string; competencia: string | null;
  valorLiquido: string; valorEmRisco: string; achados: Achado[]; memoria: string[]; fingerprint: string; decisao?: string | null; desatualizada?: boolean;
}
export interface Lista {
  itens: Excecao[]; total: number;
  resumo: { total: number; pendentes: number; riscoPendente: string; maiorPendente: string };
}
export interface Detalhe {
  excecao: Excecao;
  saldo: { teto: string; consumido: string; saldo: string; saldoInformadoNaOrigem: string };
  linhaDoTempo: { data: string; tipo: string; titulo: string; vigenteNaCompetencia: boolean }[];
  clausulas: { arquivo: string; texto: string }[];
  decisaoAnterior?: { decisao: string; usuarioId: string; criadaEm: string; valorEmRisco: string } | null;
  decisao: { decisao: string; motivo?: string; comentario?: string; usuarioId: string; criadaEm: string } | null;
}

export async function sessao() {
  const jar = await cookies();
  const token = jar.get('token')?.value;
  const usuario = jar.get('usuario')?.value;
  if (!token || !usuario) redirect('/login');
  return { token, usuario: JSON.parse(usuario) as Usuario };
}

/** fetch com limite de tempo; falhas de rede viram ErroApi. */
export async function chamar(path: string, init: RequestInit = {}) {
  try {
    return await fetch(`${API}${path}`, { cache: 'no-store', signal: AbortSignal.timeout(15_000), ...init });
  } catch (e) {
    throw new ErroApi(e instanceof Error && e.name === 'TimeoutError' ? 'tempo' : 'conexao');
  }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { token } = await sessao();
  const res = await chamar(path, { ...init, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } });
  if (res.status === 401) redirect('/login');
  if (res.status === 404) notFound();
  if (!res.ok) {
    const msg = (await res.json().catch(() => null))?.message;
    throw new ErroApi(causaDoStatus(res.status), res.status, typeof msg === 'string' ? msg : undefined);
  }
  return res.json() as Promise<T>;
}

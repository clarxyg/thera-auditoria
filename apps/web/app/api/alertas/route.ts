import { cookies } from 'next/headers';
import { chamar } from '@/lib/api';
import { ErroApi } from '@/lib/erros';

// O token fica em cookie httpOnly: o navegador pede as páginas da lista a esta rota, que repassa à API.
export async function GET(req: Request) {
  const token = (await cookies()).get('token')?.value;
  if (!token) return Response.json(null, { status: 401 });
  try {
    const res = await chamar(`/excecoes${new URL(req.url).search}`, { headers: { Authorization: `Bearer ${token}` } });
    return new Response(res.body, { status: res.status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  } catch (e) {
    return Response.json(null, { status: e instanceof ErroApi && e.causa === 'tempo' ? 504 : 502 });
  }
}

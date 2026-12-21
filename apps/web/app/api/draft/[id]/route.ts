import { cookies } from 'next/headers';
import { chamar } from '@/lib/api';
import { ErroApi } from '@/lib/erros';

// O token fica em cookie httpOnly: o navegador fala com esta rota, e ela repassa o stream da API.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const token = (await cookies()).get('token')?.value;
  // aqui não se redireciona: o fetch seguiria para o login e o HTML apareceria dentro da minuta
  if (!token) return new Response('Sessão expirada.', { status: 401 });
  const regerar = new URL(req.url).searchParams.get('regerar') === '1';
  try {
    const res = await chamar(`/excecoes/${encodeURIComponent(decodeURIComponent(id))}/minuta`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ regerar }), signal: AbortSignal.timeout(60_000) });
    return new Response(res.body, { status: res.status, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-cache, no-transform' } });
  } catch (e) {
    return new Response(null, { status: e instanceof ErroApi && e.causa === 'tempo' ? 504 : 502 });
  }
}

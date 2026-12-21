import { cookies } from 'next/headers';
import type { ReactNode } from 'react';
import { Provider } from '@/components/Provider';
import { Shell } from '@/components/ui';
import type { Usuario } from '@/lib/api';

export const metadata = { title: 'Cockpit de Auditoria Contratual' };

export default async function Layout({ children }: { children: ReactNode }) {
  let usuario: Usuario | null = null;
  try {
    const bruto = (await cookies()).get('usuario')?.value;
    if (bruto) usuario = JSON.parse(bruto) as Usuario;
  } catch { /* cookie inválido: segue como visitante */ }
  return (
    <html lang="pt-BR" className="light" style={{ colorScheme: 'light' }} suppressHydrationWarning>
      <body><Provider><Shell usuario={usuario}>{children}</Shell></Provider></body>
    </html>
  );
}

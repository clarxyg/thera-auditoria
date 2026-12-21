import { Falha } from '@/components/Falha';
import { ErroApi, explicar } from '@/lib/erros';
import { TabelaExcecoes } from '@/components/TabelaExcecoes';
import { Cartao, Discreto, Numeros, Painel, Pagina, Titulo } from '@/components/ui';
import { api, Lista, sessao } from '@/lib/api';
import { brl } from '@/lib/format';

export default async function Excecoes() {
  const { usuario } = await sessao();
  let lista: Lista;
  try {
    lista = await api<Lista>('/excecoes');
  } catch (e) {
    // tratado aqui porque, em produção, o error.tsx não recebe a causa
    if (!(e instanceof ErroApi)) throw e;
    const m = explicar(e.causa, 'lista', e.status, e.detalhe);
    return <Falha titulo={m.houve} texto={m.texto} codigo={m.codigo} repetivel />;
  }
  const { total, pendentes, riscoPendente, maiorPendente } = lista.resumo;
  const decididas = total - pendentes;
  return (
    <Pagina>
      <Painel>
      <Titulo sub={`O sistema comparou as cobranças com os contratos da Regional ${usuario.regionais.join(' e ')} e encontrou estas diferenças. Nada é enviado ao fornecedor automaticamente.`}>
        Alertas para revisar
      </Titulo>
      <Numeros itens={[
        { rotulo: 'Alertas pendentes', valor: String(pendentes), nota: `${decididas} já ${decididas === 1 ? 'decidido' : 'decididos'}` },
        { rotulo: 'Valor questionado nos pendentes', valor: brl(riscoPendente), risco: true },
        { rotulo: 'Maior valor entre os pendentes', valor: brl(maiorPendente) },
      ]} />
      {total ? <TabelaExcecoes inicial={lista} usuario={usuario.id} /> : <Cartao><Discreto>Nenhum alerta para esta Regional.</Discreto></Cartao>}
      </Painel>
    </Pagina>
  );
}

import { Falha } from '@/components/Falha';
import { ErroApi, explicar } from '@/lib/erros';
import { TabelaExcecoes } from '@/components/TabelaExcecoes';
import { Cartao, Discreto, Numeros, Painel, Pagina, Titulo } from '@/components/ui';
import { api, Excecao, sessao } from '@/lib/api';
import { brl } from '@/lib/format';

export default async function Excecoes() {
  const { usuario } = await sessao();
  let lista: Excecao[];
  try {
    lista = await api<Excecao[]>('/excecoes');
  } catch (e) {
    // tratado aqui porque, em produção, o error.tsx não recebe a causa
    if (!(e instanceof ErroApi)) throw e;
    const m = explicar(e.causa, 'lista', e.status, e.detalhe);
    return <Falha titulo={m.houve} texto={m.texto} codigo={m.codigo} repetivel />;
  }
  const pendentes = lista.filter((e) => !e.decisao);
  const risco = pendentes.reduce((s, e) => s + Number(e.valorEmRisco), 0);
  const maior = pendentes.reduce((m, e) => Math.max(m, Number(e.valorEmRisco)), 0);
  const decididas = lista.length - pendentes.length;
  return (
    <Pagina>
      <Painel>
      <Titulo sub={`O sistema comparou as cobranças com os contratos da Regional ${usuario.regionais.join(' e ')} e encontrou estas diferenças. Nada é enviado ao fornecedor automaticamente.`}>
        Alertas para revisar
      </Titulo>
      <Numeros itens={[
        { rotulo: 'Alertas pendentes', valor: String(pendentes.length), nota: `${decididas} já ${decididas === 1 ? 'decidido' : 'decididos'}` },
        { rotulo: 'Valor questionado nos pendentes', valor: brl(String(risco)), risco: true },
        { rotulo: 'Maior valor entre os pendentes', valor: brl(String(maior)) },
      ]} />
      {lista.length ? <TabelaExcecoes lista={lista} usuario={usuario.id} /> : <Cartao><Discreto>Nenhum alerta para esta Regional.</Discreto></Cartao>}
      </Painel>
    </Pagina>
  );
}

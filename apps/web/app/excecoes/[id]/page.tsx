import { Falha } from '@/components/Falha';
import { ErroApi, explicar } from '@/lib/erros';
import { Assistente } from '@/components/Assistente';
import { BarraDecisao, Decisao, ProximoPendente } from '@/components/Decisao';
import { Resumo } from '@/components/Resumo';
import { Minuta } from '@/components/Minuta';
import { Aviso, Cartao, Citacao, Coluna, Discreto, Folha, LinhaDoTempo, Memoria, Migalhas, Painel, Pagina, Situacao, Titulo } from '@/components/ui';
import { api, Detalhe, Excecao, sessao } from '@/lib/api';
import { brl, data } from '@/lib/format';

export default async function Workspace({ params }: { params: Promise<{ id: string }> }) {
  const id = decodeURIComponent((await params).id);
  const { usuario } = await sessao();
  let d: Detalhe;
  try {
    d = await api<Detalhe>(`/excecoes/${encodeURIComponent(id)}`);
  } catch (e) {
    if (!(e instanceof ErroApi)) throw e;
    const m = explicar(e.causa, 'detalhe', e.status, e.detalhe);
    return <Falha titulo={m.houve} texto={m.texto} codigo={m.codigo} repetivel voltar />;
  }
  const e = d.excecao;
  // fila de pendentes na mesma ordem da lista (maior risco primeiro); se falhar, a tela funciona sem ela
  const fila = await api<Excecao[]>('/excecoes')
    .then((l) => l.filter((x) => !x.decisao && x.id !== e.id).sort((a, b) => Number(b.valorEmRisco) - Number(a.valorEmRisco)))
    .catch(() => [] as Excecao[]);
  const proximo = fila[0] ? `/excecoes/${encodeURIComponent(fila[0].id)}` : null;
  const analista = usuario.papel === 'ANALISTA';
  return (
    <Pagina>
      <Painel>
      <Migalhas itens={[{ rotulo: 'Alertas', href: '/' }, { rotulo: `Documento ${e.nrDocMiro}` }]} />
      <Titulo
        sub={<>Contrato {e.cdContrato}, Regional {e.cdRegional}. {e.competencia ? `Serviço feito em ${data(e.competencia)}.` : 'Data do serviço não identificada.'}</>}
        direita={<ProximoPendente href={proximo} />}
      >
        Documento {e.nrDocMiro} <Situacao decisao={d.decisao?.decisao} mudou={!!d.decisaoAnterior} />
      </Titulo>

      {d.decisaoAnterior && (
        <Aviso titulo="Os dados mudaram depois da última decisão. Confira e decida de novo.">
          {d.decisaoAnterior.usuarioId} {d.decisaoAnterior.decisao === 'APROVAR' ? 'confirmou' : 'rejeitou'} este alerta em {new Date(d.decisaoAnterior.criadaEm).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}. {d.decisaoAnterior.valorEmRisco === e.valorEmRisco
            ? `O valor questionado continua ${brl(e.valorEmRisco)}, mas os dados por trás dele mudaram.`
            : `O valor questionado era ${brl(d.decisaoAnterior.valorEmRisco)} e agora é ${brl(e.valorEmRisco)}.`}
        </Aviso>
      )}

      <Resumo achados={e.achados} faturado={e.valorLiquido} emRisco={e.valorEmRisco}
        teto={d.saldo.teto} saldo={d.saldo.saldo} saldoNaOrigem={d.saldo.saldoInformadoNaOrigem} />

      <Folha>
        <Coluna titulo="Como chegamos no valor" dica="Conta feita pelo sistema, sem IA.">
          <Memoria linhas={e.memoria} />
        </Coluna>
        <Coluna titulo="O que o contrato diz" dica="Trechos copiados dos documentos do contrato.">
          {d.clausulas.length
            ? d.clausulas.map((c, i) => <Citacao key={i} texto={c.texto} fonte={c.arquivo} />)
            : <Discreto>Nenhum documento deste contrato trata deste assunto. Consulte o contrato antes de decidir.</Discreto>}
        </Coluna>
        <Coluna titulo="Aviso ao fornecedor" dica="Rascunho escrito pela IA. Revise antes de usar.">
          {analista ? <Minuta key={e.id} id={e.id} /> : <Discreto>Disponível apenas para analistas.</Discreto>}
        </Coluna>
      </Folha>

      <Cartao titulo={e.competencia ? `O que valia em ${data(e.competencia)}` : 'Histórico do contrato'} dica={e.competencia ? 'Prazos, preços e suspensões do contrato, do mais antigo ao mais novo.' : 'A data do serviço não foi identificada, então não dá para dizer o que valia nela.'} mt="4">
        <LinhaDoTempo eventos={d.linhaDoTempo} competencia={e.competencia} />
      </Cartao>

      <Assistente key={e.cdContrato + e.id} contrato={e.cdContrato} />
      </Painel>

      {d.decisao ? (
        <BarraDecisao>
          <Discreto>
            {d.decisao.decisao === 'APROVAR' ? 'Alerta confirmado' : 'Alerta rejeitado'} por {d.decisao.usuarioId} em {new Date(d.decisao.criadaEm).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}.
            {d.decisao.comentario ? ` Justificativa: ${d.decisao.comentario}` : ''}
          </Discreto>
          <ProximoPendente href={proximo} />
        </BarraDecisao>
      ) : analista
        ? <Decisao key={e.id} id={e.id} fingerprint={e.fingerprint} />
        : <BarraDecisao><Discreto>Seu perfil só consulta. Quem decide é um analista da Regional.</Discreto></BarraDecisao>}
    </Pagina>
  );
}

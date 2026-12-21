// API falsa: o token diz qual falha provocar. Serve para ver na tela o que a API real quase nunca faz.
import { createServer } from 'node:http';

const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const excecao = {
  id: 'CT-1:1', cdContrato: 'CT-1', cdRegional: 'SUL', nrDocMiro: '1', competencia: '2026-08-10', valorLiquido: '100.00', valorEmRisco: '10.00',
  achados: [{ codigo: 'PRECO_ACIMA_VIGENTE', descricao: 'Cobrado acima do preço.', valorEmRisco: '10.00' }], memoria: ['1 × R$ 100,00'], fingerprint: 'abc', decisao: null,
};
const lista = (itens) => ({ itens, total: itens.length, resumo: { total: itens.length, pendentes: itens.length, riscoPendente: '10.00', maiorPendente: '10.00' } });
const detalhe = {
  excecao, saldo: { teto: '1000.00', consumido: '100.00', saldo: '900.00', saldoInformadoNaOrigem: '900.00' },
  linhaDoTempo: [{ data: '2026-01-01', tipo: 'CONTRATO', titulo: 'Contrato original', vigenteNaCompetencia: true }], clausulas: [], decisao: null,
};

createServer(async (req, res) => {
  const cenario = (req.headers.authorization ?? '').replace('Bearer ', '');
  const json = (status, corpo) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(corpo)); };
  const url = req.url ?? '';
  req.resume();
  const ehLista = url === '/excecoes' || url.startsWith('/excecoes?');

  if (url === '/auth/login') return req.socket.destroy();
  if (url.endsWith('/minuta')) {
    if (cenario === 'minuta-500') return json(500, {});
    res.writeHead(201, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.write('Prezado fornecedor,');
    if (cenario === 'minuta-cai') { await espera(500); return req.socket.destroy(); }
    return res.end();
  }
  if (url.endsWith('/decisao')) {
    if (cenario === 'conflito') return json(409, { message: 'Este alerta já recebeu uma decisão.' });
    return req.socket.destroy();
  }
  if (url.endsWith('/ask')) {
    if (cenario === 'limite') return json(429, { message: 'Você fez muitos pedidos à IA em pouco tempo. Espere 42 segundos.' });
    return json(500, {});
  }

  if (cenario === 'cai') return req.socket.destroy();
  if (cenario === 'trava') return; // nunca responde
  if (cenario === 'erro-500') return json(500, {});
  if (cenario === 'sessao') return json(401, {});
  if (cenario === 'lenta') await espera(2000);
  if (cenario === 'mudou') {
    const decisaoAnterior = { decisao: 'APROVAR', usuarioId: 'ana', criadaEm: '2026-12-01T12:00:00Z', valorEmRisco: '7.00' };
    return json(200, ehLista ? lista([{ ...excecao, desatualizada: true }]) : { ...detalhe, decisaoAnterior });
  }
  json(200, ehLista ? lista([excecao]) : detalhe);
}).listen(3102, '127.0.0.1');

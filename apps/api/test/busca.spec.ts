import { BuscaContrato, Embedder } from '../src/ai/busca';
import { MemoryAuditStore } from '../src/audit/store';
import { AnexoGed } from '../src/domain/types';

const anexos = [{ nm_arquivo: 'contrato.pdf', tp_documento: 'CONTRATO', conteudo_extraido_txt: 'Cláusula 1 - Suspensão das obras.\n\nCláusula 2 - Preços da LPU.' }] as AnexoGed[];

// vetor de mentira: [fala de parada, fala de dinheiro]
const vetor = (t: string) => [/suspens|paralisa/i.test(t) ? 1 : 0.01, /preç|custa/i.test(t) ? 1 : 0.01];
function falso() {
  const chamadas: string[] = [];
  const embedder: Embedder = { modelo: 'falso', vetores: async (textos, tipo) => { chamadas.push(tipo); return textos.map(vetor); } };
  return { embedder, chamadas };
}

describe('busca no contrato', () => {
  it('acha por significado o que não repete a palavra', async () => {
    const r = await new BuscaContrato(new MemoryAuditStore(), falso().embedder).buscar(anexos, 'E se houver paralisação?');
    expect(r.map((c) => c.texto)).toEqual(['Cláusula 1 - Suspensão das obras.']);
  });
  it('guarda os vetores dos trechos e não calcula de novo', async () => {
    const store = new MemoryAuditStore();
    const { embedder, chamadas } = falso();
    const busca = new BuscaContrato(store, embedder);
    await busca.buscar(anexos, 'quanto custa?');
    await busca.buscar(anexos, 'quanto custa?');
    expect(chamadas).toEqual(['documento', 'pergunta', 'pergunta']);
    expect(store.guardados.size).toBe(2);
  });
  it('cita no alerta a cláusula pela intenção e reaproveita os vetores', async () => {
    const { embedder, chamadas } = falso();
    const busca = new BuscaContrato(new MemoryAuditStore(), embedder);
    const achados = [{ codigo: 'SERVICO_EM_SUSPENSAO' }];
    const r = await busca.dosAchados(anexos, achados);
    await busca.dosAchados(anexos, achados);
    expect(r.map((c) => c.texto)).toEqual(['Cláusula 1 - Suspensão das obras.']);
    expect(chamadas).toEqual(['documento', 'consulta']); // a segunda vez não chama o modelo
  });
  it('se o modelo demorar, a tela não espera: usa as palavras', async () => {
    const lento: Embedder = { modelo: 'lento', vetores: () => new Promise(() => {}) };
    const r = await new BuscaContrato(new MemoryAuditStore(), lento).dosAchados(anexos, [{ codigo: 'SERVICO_EM_SUSPENSAO' }], 20);
    expect(r.map((c) => c.texto)).toEqual(['Cláusula 1 - Suspensão das obras.']);
  });
  it('se o embedding falhar, cai na busca por palavras', async () => {
    const quebrado: Embedder = { modelo: 'x', vetores: async () => { throw new Error('503'); } };
    const r = await new BuscaContrato(new MemoryAuditStore(), quebrado).buscar(anexos, 'quais os preços?');
    expect(r.map((c) => c.texto)).toEqual(['Cláusula 2 - Preços da LPU.']);
  });
  it('sem modelo configurado, usa as palavras', async () => {
    const r = await new BuscaContrato(new MemoryAuditStore(), null).buscar(anexos, 'suspensão');
    expect(r).toHaveLength(1);
  });
});

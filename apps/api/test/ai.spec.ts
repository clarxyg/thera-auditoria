import { FIXTURES } from '../src/data/fixtures';
import { AVISO_INCOMPLETO, AVISO_SEM_IA, buscarClausulas, ClienteGemini, clausulasDosAchados, criarProvider, GeminiProvider, Origem, conferirValores } from '../src/ai/ai';

type Roteiro = 'ok' | 'erro' | 'vazio' | 'cai-no-meio';

function cliente(roteiro: Roteiro[]) {
  const chamadas: string[] = [];
  const c: ClienteGemini = {
    models: {
      async generateContentStream({ model }) {
        const passo = roteiro[chamadas.push(model) - 1];
        if (passo === 'erro') throw new Error('503');
        return (async function* () {
          if (passo === 'vazio') return;
          yield { text: `texto de ${model}` };
          if (passo === 'cai-no-meio') throw new Error('conexão caiu');
        })();
      },
    },
  };
  return { c, chamadas };
}

async function gerar(roteiro: Roteiro[]) {
  const { c, chamadas } = cliente(roteiro);
  const provedor = new GeminiProvider(c, { principal: 'principal', reserva: 'reserva' }, { limiteMs: 1000, pausaMs: 0 });
  const origem: Origem = {};
  let texto = '';
  for await (const parte of provedor.stream('prompt', 'PADRÃO', origem)) texto += parte;
  return { texto, chamadas, provedor: origem.provedor };
}

describe('fallback da IA', () => {
  it('usa o modelo principal quando ele responde', async () => {
    expect(await gerar(['ok'])).toEqual({ texto: 'texto de principal', chamadas: ['principal'], provedor: 'gemini:principal' });
  });

  it('passa ao modelo reserva depois de duas falhas', async () => {
    const r = await gerar(['erro', 'vazio', 'ok']);
    expect(r.chamadas).toEqual(['principal', 'principal', 'reserva']);
    expect(r.provedor).toBe('gemini:reserva');
  });

  it('entrega o texto padrão, avisando, quando tudo falha', async () => {
    const r = await gerar(['erro', 'erro', 'erro']);
    expect(r.texto).toBe(`${AVISO_SEM_IA}\n\nPADRÃO`);
    expect(r.provedor).toBe('texto-padrao');
  });

  it('não mistura modelos se a conexão cair no meio do texto', async () => {
    const r = await gerar(['cai-no-meio']);
    expect(r.chamadas).toEqual(['principal']);
    expect(r.texto).toContain(AVISO_INCOMPLETO);
  });

  it('sem chave, usa o mock', () => {
    expect(criarProvider({ AI_PROVIDER: 'gemini' }).nome).toBe('mock');
  });
});

describe('cláusulas da minuta', () => {
  const { anexos } = FIXTURES[0];

  it.each([
    ['SERVICO_EM_SUSPENSAO', 'Cláusula 12'],
    ['PRECO_ACIMA_VIGENTE', 'Cláusula 4'],
    ['SLA_ABAIXO_DA_META', 'Cláusula 9'],
    ['APOS_DATA_DE_CORTE', 'Cláusula 2'],
  ])('%s cita a %s e só ela', (codigo, clausula) => {
    const r = clausulasDosAchados(anexos, [{ codigo }]);
    expect(r).toHaveLength(1);
    expect(r[0].texto.startsWith(clausula)).toBe(true);
  });

  it('não cita nada quando o contrato não trata do assunto', () => {
    expect(clausulasDosAchados(anexos, [{ codigo: 'SEM_BOLETIM' }])).toEqual([]);
  });

  it('a pergunta acha a cláusula mesmo com outra forma da palavra', () => {
    const r = buscarClausulas(anexos, 'Posso faturar depois do encerramento?', 3);
    expect(r.map((c) => c.arquivo)).toContain('termo_encerramento.pdf');
  });
});

describe('conferência dos totais da minuta', () => {
  const prompt = 'Valor líquido: R$ 33.800,00. Valor questionado: R$ 10.000,00.';
  it('acusa total que existe no material mas está no rótulo errado', () => {
    const texto = 'com valor líquido de R$ 33.800,00 e valor questionado de R$ 33.800,00, apontamos';
    expect(conferirValores(texto, prompt)).toEqual(['O texto informa R$ 33.800,00 como valor questionado, mas o correto é R$ 10.000,00.']);
  });
  it('aceita os totais certos', () => {
    expect(conferirValores('Fica questionado o montante de R$ 10.000,00, do valor líquido de R$ 33.800,00.', prompt)).toEqual([]);
  });
});

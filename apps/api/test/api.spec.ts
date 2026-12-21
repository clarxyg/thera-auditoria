import 'reflect-metadata';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AiProvider, conferirValores, MockProvider } from '../src/ai/ai';
import { AppModule, configurar } from '../src/app.module';
import { AuditStore, MemoryAuditStore } from '../src/audit/store';
import { LimiteIa } from '../src/ai/limite';
import { AlertaStore, MemoryAlertaStore } from '../src/alertas/store';
import { PrismaService, SourceRepository } from '../src/data/repository';
import { FIXTURES } from '../src/data/fixtures';

let app: INestApplication;
const store = new MemoryAuditStore();
const ID_SUL = 'CT-1001:5100000001';

beforeAll(async () => {
  process.env.JWT_SECRET = 'teste';
  const repo: SourceRepository = {
    ids: async () => FIXTURES.map((f) => f.contrato.cd_contrato),
    porIds: async (ids) => FIXTURES.filter((f) => ids.includes(f.contrato.cd_contrato)),
    findById: async (id) => FIXTURES.find((f) => f.contrato.cd_contrato === id) ?? null,
  };
  const mod = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PrismaService).useValue({})
    .overrideProvider(SourceRepository).useValue(repo)
    .overrideProvider(AuditStore).useValue(store)
    .overrideProvider(AlertaStore).useValue(new MemoryAlertaStore(store))
    .overrideProvider(AiProvider).useValue(new MockProvider(0))
    .compile();
  app = configurar(mod.createNestApplication());
  await app.init();
});
afterAll(() => app.close());

const http = () => request(app.getHttpServer());
const como = async (usuario: string) => `Bearer ${(await http().post('/auth/login').send({ usuario })).body.token}`;

describe('isolamento e papéis', () => {
  it('sem token: 401', () => http().get('/excecoes').expect(401));
  it('cada analista só lista a própria Regional', async () => {
    const res = await http().get('/excecoes').set('Authorization', await como('bruno')).expect(200);
    expect(new Set(res.body.itens.map((e: { cdRegional: string }) => e.cdRegional))).toEqual(new Set(['SUDESTE']));
  });
  it.each([
    ['get', `/excecoes/${ID_SUL}`], ['get', '/contracts/CT-1001/timeline'],
    ['post', '/contracts/CT-1001/ask'], ['post', `/excecoes/${ID_SUL}/minuta`], ['post', `/excecoes/${ID_SUL}/decisao`],
  ] as const)('outra Regional recebe 404 em %s %s', async (metodo, url) => {
    await http()[metodo](url).set('Authorization', await como('bruno')).send({ pergunta: 'suspensão' }).expect(404);
  });
  it('leitor não decide', async () => {
    await http().post(`/excecoes/${ID_SUL}/decisao`).set('Authorization', await como('carla')).send({ decisao: 'APROVAR', fingerprint: 'x' }).expect(403);
  });
});

describe('decisão humana', () => {
  const fingerprint = async (auth: string) => (await http().get(`/excecoes/${ID_SUL}`).set('Authorization', auth)).body.excecao.fingerprint;

  it('rejeitar exige motivo e comentário', async () => {
    const auth = await como('ana');
    await http().post(`/excecoes/${ID_SUL}/decisao`).set('Authorization', auth).send({ decisao: 'REJEITAR', fingerprint: await fingerprint(auth) }).expect(400);
  });
  it('recusa decisão tomada sobre dados desatualizados', async () => {
    await http().post(`/excecoes/${ID_SUL}/decisao`).set('Authorization', await como('ana')).send({ decisao: 'APROVAR', fingerprint: 'antigo' }).expect(409);
  });
  it('em chamadas paralelas só uma decisão vale', async () => {
    const auth = await como('ana');
    const body = { decisao: 'APROVAR', fingerprint: await fingerprint(auth) };
    const status = await Promise.all(Array.from({ length: 5 }, () => http().post(`/excecoes/${ID_SUL}/decisao`).set('Authorization', auth).send(body).then((r) => r.status)));
    expect(status.sort()).toEqual([201, 409, 409, 409, 409]);
  });
});

describe('IA', () => {
  it('gera a minuta, confere os valores e registra o prompt', async () => {
    const res = await http().post(`/excecoes/${ID_SUL}/minuta`).set('Authorization', await como('ana')).expect(201);
    expect(res.text).toContain('R$ 1.200,00');
    expect(res.text).not.toContain('⚠');
    expect(store.minutas.at(-1)?.prompt).toContain('não calcule');
  });
  it('sinaliza valor que o modelo inventou', () => {
    expect(conferirValores('Cobrar R$ 9.999,00', 'Valor R$ 10,00')).toHaveLength(1);
  });
  it('Q&A cita o trecho literal', async () => {
    const res = await http().post('/contracts/CT-1001/ask').set('Authorization', await como('ana')).send({ pergunta: 'O que acontece na suspensão?' }).expect(201);
    expect(res.body.citacoes[0].texto).toContain('Suspensão');
  });
});

describe('rascunho guardado', () => {
  it('não chama a IA de novo, a não ser que peçam para regerar', async () => {
    const auth = await como('ana');
    const url = `/excecoes/CT-1001:5100000002/minuta`;
    const antes = store.minutas.length;
    const primeira = await http().post(url).set('Authorization', auth).expect(201);
    const segunda = await http().post(url).set('Authorization', auth).send({}).expect(201);
    expect(segunda.text).toBe(primeira.text);
    expect(store.minutas.length).toBe(antes + 1);
    await http().post(url).set('Authorization', auth).send({ regerar: true }).expect(201);
    expect(store.minutas.length).toBe(antes + 2);
  });
});

describe('dados que mudam depois da decisão', () => {
  it('avisa, mantém o histórico e aceita uma nova decisão', async () => {
    const auth = await como('ana');
    const id = 'CT-1001:5100000003';
    await store.registrarDecisao({ excecaoId: id, decisao: 'APROVAR', fingerprint: 'versao-antiga', snapshot: { valorEmRisco: '1.00' }, usuarioId: 'ana' });
    const d = await http().get(`/excecoes/${id}`).set('Authorization', auth).expect(200);
    expect(d.body.decisao).toBeNull();
    expect(d.body.decisaoAnterior).toMatchObject({ usuarioId: 'ana', valorEmRisco: '1.00' });
    const nova = { decisao: 'APROVAR', fingerprint: d.body.excecao.fingerprint };
    await http().post(`/excecoes/${id}/decisao`).set('Authorization', auth).send(nova).expect(201);
    await http().post(`/excecoes/${id}/decisao`).set('Authorization', auth).send(nova).expect(409);
    expect((await store.decisoes([id])).length).toBe(2);
  });
});

describe('limite de chamadas à IA', () => {
  it('conta por usuário, registra até o que recusa e libera depois de um minuto', async () => {
    let t = 0;
    const registro = new MemoryAuditStore();
    const limite = new LimiteIa(registro, 2, () => t);
    const pedir = (u: string) => limite.consumir(u, 'PERGUNTA', 'CT-1001');
    await pedir('ana');
    await pedir('ana');
    await expect(pedir('ana')).rejects.toThrow('Espere 60 segundos');
    await pedir('bruno');
    t = 60_000;
    await expect(pedir('ana')).resolves.toBeUndefined();
    expect(registro.chamadas.map((c) => c.recusada)).toEqual([false, false, true, false, false]);
  });
  it('a pergunta ao contrato responde 429 quando passa do limite', async () => {
    const auth = await como('carla');
    let status = 0;
    for (let i = 0; i < 11; i++) status = (await http().post('/contracts/CT-1001/ask').set('Authorization', auth).send({ pergunta: 'O que diz a suspensão?' })).status;
    expect(status).toBe(429);
  });
});

describe('lista paginada no servidor', () => {
  const listar = async (query: string, usuario = 'carla') => (await http().get(`/excecoes?${query}`).set('Authorization', await como(usuario)).expect(200)).body;

  it('devolve só a página pedida, com o total e o resumo da Regional', async () => {
    const um = await listar('tamanho=2');
    const dois = await listar('tamanho=2&pagina=2');
    expect(um.itens).toHaveLength(2);
    expect(um.total).toBeGreaterThan(2);
    expect(um.resumo.total).toBe(um.total);
    expect(dois.itens[0].id).not.toBe(um.itens[0].id);
    expect(Number(um.itens[0].valorEmRisco)).toBeGreaterThanOrEqual(Number(dois.itens[0].valorEmRisco));
    expect(um.itens[0]).not.toHaveProperty('memoria');
  });
  it('busca sem depender de acento, sem sair da Regional', async () => {
    expect((await listar('busca=suspensao', 'ana')).itens.map((e: { cdContrato: string }) => e.cdContrato)).toContain('CT-1001');
    expect((await listar('busca=CT-1001', 'bruno')).total).toBe(0);
  });
  it('recusa parâmetro fora do permitido', async () => {
    const auth = await como('ana');
    await http().get('/excecoes?tamanho=5000').set('Authorization', auth).expect(400);
    await http().get('/excecoes?ordem=senha').set('Authorization', auth).expect(400);
  });
});

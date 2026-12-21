import { expect, Locator, Page, test } from '@playwright/test';

const DETALHE = '/excecoes/CT-1%3A1';
async function abrir(page: Page, cenario: string, rota: string) {
  const usuario = encodeURIComponent(JSON.stringify({ id: 'ana', nome: 'Ana', papel: 'ANALISTA', regionais: ['SUL'] }));
  await page.context().addCookies([
    { name: 'token', value: cenario, url: 'http://localhost:3121' }, { name: 'usuario', value: usuario, url: 'http://localhost:3121' },
  ]);
  await page.goto(rota, { waitUntil: 'commit' });
}
// O HTML chega antes do JavaScript: só interage depois que o React ligou o elemento.
const pronto = (alvo: Locator) => expect.poll(() => alvo.evaluate((el) => Object.keys(el).some((k) => k.startsWith('__reactProps'))), { timeout: 15_000 }).toBe(true);
async function clicar(botao: Locator) {
  await pronto(botao);
  await botao.click();
}

test.describe('carregamento', () => {
  test('lista mostra o skeleton e depois os dados', async ({ page }) => {
    await abrir(page, 'lenta', '/');
    await expect(page.getByRole('status', { name: 'Carregando alertas' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Alertas para revisar' })).toBeVisible();
    await expect(page.getByRole('status', { name: 'Carregando alertas' })).toBeHidden();
  });
  test('detalhe mostra o skeleton e depois os dados', async ({ page }) => {
    await abrir(page, 'lenta', DETALHE);
    await expect(page.getByRole('status', { name: 'Carregando alerta', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Documento 1/ })).toBeVisible();
  });
});

test.describe('falha ao carregar', () => {
  for (const [tela, rota] of [['lista', '/'], ['detalhe', DETALHE]]) {
    test(`${tela}: sem conexão`, async ({ page }) => {
      await abrir(page, 'cai', rota);
      await expect(page.getByRole('heading', { name: 'Não conseguimos conectar ao servidor de auditoria' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Tentar de novo' })).toBeVisible();
    });
    test(`${tela}: erro interno mostra o código`, async ({ page }) => {
      await abrir(page, 'erro-500', rota);
      await expect(page.getByRole('heading', { name: 'O servidor encontrou um erro interno' })).toBeVisible();
      await expect(page.getByText('Código 500')).toBeVisible();
    });
  }
  test('servidor que não responde vira aviso de demora', async ({ page }) => {
    await abrir(page, 'trava', '/');
    await expect(page.getByRole('heading', { name: 'O servidor demorou demais para responder' })).toBeVisible({ timeout: 20_000 });
  });
  test('sessão expirada volta ao login', async ({ page }) => {
    await abrir(page, 'sessao', '/');
    await expect(page).toHaveURL(/\/login$/);
  });
  test('"Tentar de novo" recupera a tela', async ({ page }) => {
    await abrir(page, 'cai', '/');
    const botao = page.getByRole('button', { name: 'Tentar de novo' });
    await expect(botao).toBeVisible();
    await page.context().addCookies([{ name: 'token', value: 'normal', url: 'http://localhost:3121' }]);
    await clicar(botao);
    await expect(page.getByRole('heading', { name: 'Alertas para revisar' })).toBeVisible();
  });
});

test.describe('falha em uma parte não derruba a tela', () => {
  test('login sem servidor', async ({ page }) => {
    await page.goto('/login');
    await clicar(page.getByRole('button', { name: 'Entrar' }));
    await expect(page.getByRole('alert').filter({ hasText: 'Você não entrou' })).toBeVisible();
  });
  test('minuta com erro interno mantém o cálculo', async ({ page }) => {
    await abrir(page, 'minuta-500', DETALHE);
    await expect(page.getByText('O rascunho não foi gerado')).toBeVisible();
    await expect(page.getByText('1 × R$ 100,00')).toBeVisible();
  });
  test('minuta interrompida avisa que o texto está incompleto', async ({ page }) => {
    await abrir(page, 'minuta-cai', DETALHE);
    await expect(page.getByText('A conexão caiu no meio da geração')).toBeVisible();
    await expect(page.getByText('Prezado fornecedor,')).toBeVisible();
  });
  test('pergunta com erro', async ({ page }) => {
    await abrir(page, 'normal', DETALHE);
    const campo = page.getByLabel('Pergunta sobre o contrato');
    await pronto(campo);
    await campo.fill('Qual a meta de SLA?');
    await clicar(page.getByRole('button', { name: 'Perguntar' }));
    await expect(page.getByText('Sua pergunta não foi respondida')).toBeVisible();
    await expect(page.getByRole('heading', { name: /Documento 1/ })).toBeVisible();
  });
  test('decisão sem resposta não afirma que falhou nem que gravou', async ({ page }) => {
    await abrir(page, 'normal', DETALHE);
    await clicar(page.getByRole('button', { name: 'Sim, está certo' }));
    await clicar(page.getByRole('button', { name: 'Confirmar alerta' }));
    await expect(page.getByText('Não dá para confirmar se a decisão foi gravada')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Recarregar dados' })).toBeVisible();
  });
  test('conflito mostra o motivo da API', async ({ page }) => {
    await abrir(page, 'conflito', DETALHE);
    await clicar(page.getByRole('button', { name: 'Sim, está certo' }));
    await clicar(page.getByRole('button', { name: 'Confirmar alerta' }));
    await expect(page.getByText('Este alerta já recebeu uma decisão. Sua decisão não foi registrada.')).toBeVisible();
  });
});

test('dados que mudaram depois da decisão geram aviso e nova decisão', async ({ page }) => {
  await abrir(page, 'mudou', DETALHE);
  await expect(page.getByRole('alert').filter({ hasText: 'Os dados mudaram' })).toContainText('ana confirmou');
  await expect(page.getByRole('button', { name: 'Sim, está certo' })).toBeVisible();
  await page.goto('/');
  await expect(page.getByText('Dados mudaram')).toBeVisible();
});

test('limite de pedidos à IA diz quanto esperar', async ({ page }) => {
  await abrir(page, 'limite', DETALHE);
  const campo = page.getByLabel('Pergunta sobre o contrato');
  await pronto(campo);
  await campo.fill('Qual a meta de SLA?');
  await clicar(page.getByRole('button', { name: 'Perguntar' }));
  await expect(page.getByText('Espere 42 segundos.')).toBeVisible();
});

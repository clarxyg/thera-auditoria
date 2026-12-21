import { expect, Locator, Page, test } from '@playwright/test';

async function entrar(page: Page, nome: 'Ana' | 'Bruno' | 'Carla') {
  await page.goto('/login');
  const botao = page.getByRole('button', { name: 'Entrar' });
  await pronto(botao); // escolher o perfil antes disso seria desfeito quando o React assumisse a tela
  await page.getByText(nome, { exact: true }).click();
  await botao.click();
  await expect(page.getByRole('heading', { name: 'Alertas para revisar' })).toBeVisible();
}
// espera o React ligar o botão antes de clicar (o HTML chega antes do JavaScript)
const pronto = (alvo: Locator) => expect.poll(() => alvo.evaluate((el) => Object.keys(el).some((k) => k.startsWith('__reactProps'))), { timeout: 15_000 }).toBe(true);
async function clicar(botao: Locator) {
  await pronto(botao);
  await botao.click();
}
const linhas = (page: Page) => page.locator('tbody tr[data-index]');
// a página pedida ao servidor já chegou
const carregada = (page: Page) => expect(page.getByLabel('Buscando')).toBeHidden();
const detalhe = (contrato: string, doc: string) => `/excecoes/${contrato}%3A${doc}`;

test.describe('acesso', () => {
  test('sem sessão, vai para o login', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/login$/);
  });
  test('analista do Sudeste não vê nem abre contrato do Sul', async ({ page }) => {
    await entrar(page, 'Bruno');
    await page.getByLabel('Buscar nos alertas').fill('CT-2001'); // o dele aparece: a busca por contrato funciona
    await expect(linhas(page).first()).toContainText('CT-2001');
    await page.getByLabel('Buscar nos alertas').fill('CT-1001');
    await expect(page.getByText(/Nenhum alerta encontrado/)).toBeVisible();
    await page.goto(detalhe('CT-1001', '5100000002'));
    await expect(page.getByRole('heading', { name: 'Alerta não encontrado' })).toBeVisible();
  });
  test('leitora consulta, mas não decide nem gera minuta', async ({ page }) => {
    await entrar(page, 'Carla');
    await page.goto(detalhe('CT-1001', '5100000002'));
    await expect(page.getByText('Seu perfil só consulta')).toBeVisible();
    await expect(page.getByText('Disponível apenas para analistas.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sim, está certo' })).toHaveCount(0);
  });
  test('"Trocar perfil" fica no menu da bolinha', async ({ page }) => {
    await entrar(page, 'Ana');
    await expect(page.getByRole('menuitem', { name: 'Trocar perfil' })).toBeHidden();
    await page.getByRole('button', { name: /^Menu de Ana/ }).click();
    await page.getByRole('menuitem', { name: 'Trocar perfil' }).click();
    await expect(page).toHaveURL(/\/login$/);
  });
});

test.describe('lista', () => {
  test('pagina, começando pelo maior risco', async ({ page }) => {
    await entrar(page, 'Ana');
    await expect(linhas(page)).toHaveCount(8);
    await expect(linhas(page).first()).toContainText('5100000002');
    await page.getByRole('button', { name: '2', exact: true }).click();
    await expect(page.getByRole('button', { name: '2', exact: true })).toHaveAttribute('aria-current', 'page');
    await expect(linhas(page).first()).not.toContainText('5100000002');
  });
  test('busca aplica depois do debounce', async ({ page }) => {
    await entrar(page, 'Ana');
    await page.getByLabel('Buscar nos alertas').fill('suspensão');
    await expect(page.getByLabel('Buscando')).toBeVisible();
    await expect(linhas(page)).toHaveCount(1);
    await expect(page.getByLabel('Buscando')).toBeHidden();
  });
  test('voltar do detalhe mantém busca, filtro e página', async ({ page }) => {
    await entrar(page, 'Ana');
    await page.getByLabel('Buscar nos alertas').fill('CT-3');
    await page.getByRole('button', { name: 'Só pendentes' }).click();
    await expect(page.getByLabel('Buscando')).toBeHidden();
    await page.getByRole('button', { name: '2', exact: true }).click();
    await carregada(page);
    const primeira = await linhas(page).first().innerText();
    await linhas(page).first().getByRole('link', { name: 'Abrir' }).click();
    await expect(page.getByLabel('Resumo do alerta')).toBeVisible();
    await page.getByRole('link', { name: 'Alertas', exact: true }).click();
    await expect(page.getByLabel('Buscar nos alertas')).toHaveValue('CT-3');
    await expect(page.getByRole('button', { name: 'Só pendentes' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: '2', exact: true })).toHaveAttribute('aria-current', 'page');
    await expect.poll(() => linhas(page).first().innerText()).toBe(primeira);
  });
  test('busca sem resultado oferece limpar', async ({ page }) => {
    await entrar(page, 'Ana');
    await page.getByLabel('Buscar nos alertas').fill('nada-disso');
    await page.getByRole('button', { name: 'Limpar busca e filtro' }).click();
    await expect(linhas(page)).toHaveCount(8);
  });
  test('o servidor devolve só a página pedida', async ({ page }) => {
    await entrar(page, 'Ana');
    const resposta = page.waitForResponse((r) => r.url().includes('/api/alertas'));
    await page.getByRole('button', { name: '2', exact: true }).click();
    const corpo = await (await resposta).json();
    expect(corpo.itens).toHaveLength(8);
    expect(corpo.total).toBeGreaterThan(100);
  });
  test('com 100 por página, virtualiza: poucas linhas no DOM e a última alcançável', async ({ page }) => {
    await entrar(page, 'Ana');
    await page.getByLabel('Linhas por página').selectOption('100');
    await expect(page.locator('table')).toHaveAttribute('aria-rowcount', '101');
    expect(await linhas(page).count()).toBeLessThan(40);
    await page.locator('table').evaluate((t) => { t.parentElement!.scrollTop = t.parentElement!.scrollHeight; });
    await expect(page.locator('tr[data-index="99"]')).toBeVisible();
  });
});

test.describe('alerta', () => {
  test('dados financeiros aparecem antes de a IA terminar', async ({ page }) => {
    await entrar(page, 'Ana');
    await page.goto(detalhe('CT-1001', '5100000002'));
    await expect(page.getByText('A IA está escrevendo')).toBeVisible();
    await expect(page.getByLabel('Resumo do alerta')).toContainText('R$ 5.600,00');
    await expect(page.getByText(/Cláusula 12 - Suspensão/).first()).toBeVisible();
    await expect(page.getByText('A IA está escrevendo')).toBeVisible(); // ainda gerando
    await expect(page.getByRole('button', { name: 'Copiar texto' })).toBeVisible({ timeout: 10_000 });
  });
  test('linha do tempo diz o que valia na data do serviço', async ({ page }) => {
    await entrar(page, 'Ana');
    await page.goto(detalhe('CT-1001', '5100000001'));
    const itens = page.getByLabel('Linha do tempo do contrato').getByRole('listitem');
    await expect(itens.filter({ hasText: 'Serviço feito' })).toHaveCount(1);
    // um único preço por item pode estar valendo na data
    await expect(itens.filter({ hasText: /HH-ELETRICA.*Valia$/ })).toHaveCount(1);
  });
  test('o rascunho é guardado e só muda pelo botão Regerar', async ({ page }) => {
    await entrar(page, 'Ana');
    await page.goto(detalhe('CT-3007', '5307000001'));
    await expect(page.getByRole('button', { name: 'Copiar texto' })).toBeVisible({ timeout: 10_000 });
    await page.reload();
    await expect(page.getByRole('button', { name: 'Copiar texto' })).toBeVisible({ timeout: 2000 }); // a IA levaria 4 s
    await clicar(page.getByRole('button', { name: 'Regerar' }));
    await expect(page.getByText('A IA está escrevendo')).toBeVisible();
  });
  test('confirmar exige um segundo passo e fica registrado', async ({ page }) => {
    await entrar(page, 'Ana');
    await page.goto(detalhe('CT-3001', '5301000001'));
    await clicar(page.getByRole('button', { name: 'Sim, está certo' }));
    await expect(page.getByText('Confirmar este alerta?')).toBeVisible();
    await page.reload(); // o primeiro clique não pode ter gravado nada
    await clicar(page.getByRole('button', { name: 'Sim, está certo' }));
    await page.getByRole('button', { name: 'Confirmar alerta' }).click();
    await expect(page.getByText(/Alerta confirmado por ana/)).toBeVisible();
    await page.reload();
    await expect(page.getByText(/Alerta confirmado por ana/)).toBeVisible();
  });
  test('rejeitar valida os campos e guarda a justificativa', async ({ page }) => {
    await entrar(page, 'Ana');
    await page.goto(detalhe('CT-3003', '5303000001'));
    await clicar(page.getByRole('button', { name: 'Não, está errado' }));
    await page.getByRole('button', { name: 'Rejeitar alerta' }).click();
    await expect(page.getByText('Escolha um motivo.')).toBeVisible();
    await expect(page.getByText('Explique com pelo menos 10 caracteres.')).toBeVisible();
    await page.getByLabel('Motivo').selectOption('PRECO_RENEGOCIADO');
    await page.getByLabel('Explique o que está errado').fill('Preço renegociado em ata assinada.');
    await page.getByRole('button', { name: 'Rejeitar alerta' }).click();
    await expect(page.getByText(/Alerta rejeitado por ana.*Preço renegociado em ata assinada\./)).toBeVisible();
  });
  test('duas telas abertas: a segunda decisão é recusada', async ({ page, context }) => {
    await entrar(page, 'Ana');
    const outra = await context.newPage();
    for (const p of [page, outra]) {
      await p.goto(detalhe('CT-3005', '5305000001'));
      await clicar(p.getByRole('button', { name: 'Sim, está certo' }));
    }
    await page.getByRole('button', { name: 'Confirmar alerta' }).click();
    await expect(page.getByText(/Alerta confirmado por ana/)).toBeVisible();
    await outra.getByRole('button', { name: 'Confirmar alerta' }).click();
    await expect(outra.getByText('Este alerta já recebeu uma decisão.')).toBeVisible();
  });
  test('pergunta ao contrato valida e cita a fonte', async ({ page }) => {
    await entrar(page, 'Ana');
    await page.goto(detalhe('CT-1001', '5100000001'));
    await clicar(page.getByRole('button', { name: 'Perguntar' }));
    await expect(page.getByText('Escreva uma pergunta com pelo menos 3 caracteres.')).toBeVisible();
    await page.getByLabel('Pergunta sobre o contrato').fill('Posso faturar depois do encerramento?');
    await clicar(page.getByRole('button', { name: 'Perguntar' }));
    await expect(page.getByText('termo_encerramento.pdf').first()).toBeVisible({ timeout: 10_000 });
  });
});

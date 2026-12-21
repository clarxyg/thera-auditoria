import { defineConfig } from '@playwright/test';

// Portas e banco próprios: não tocam no ambiente de desenvolvimento.
const BANCO = 'postgresql://auditoria:auditoria_local@localhost:5439/auditoria_e2e';
const web = (porta: number, api: number) => ({
  command: `npx next start -p ${porta}`, cwd: 'apps/web', url: `http://localhost:${porta}/login`,
  env: { API_URL: `http://127.0.0.1:${api}` }, reuseExistingServer: false,
});

export default defineConfig({
  testDir: 'e2e',
  workers: 4,
  timeout: 30_000,
  reporter: 'list',
  use: { channel: 'chrome', locale: 'pt-BR', trace: 'retain-on-failure' },
  projects: [
    { name: 'fluxos', testMatch: 'fluxos.spec.ts', use: { baseURL: 'http://localhost:3120' } },
    { name: 'falhas', testMatch: 'falhas.spec.ts', fullyParallel: true, use: { baseURL: 'http://localhost:3121' } },
  ],
  webServer: [
    {
      command: 'npm run db:setup && node apps/api/dist/main.js', port: 3101, timeout: 60_000, reuseExistingServer: false,
      env: { DATABASE_URL: BANCO, PORT: '3101', JWT_SECRET: 'segredo-so-dos-testes', AI_PROVIDER: 'mock', AI_MOCK_LATENCY_MS: '4000', AI_LIMITE_POR_MINUTO: '1000' },
    },
    { command: 'node e2e/api-falsa.mjs', port: 3102, reuseExistingServer: false },
    web(3120, 3101),
    web(3121, 3102),
  ],
});

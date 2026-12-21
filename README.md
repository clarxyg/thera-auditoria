# Auditoria Contratual

Confere se o que o fornecedor cobrou bate com o contrato. Quando não bate, mostra a conta e a cláusula, e uma pessoa decide.

![Lista de alertas](docs/lista.png)

## Como funciona

1. O sistema compara as cobranças com o contrato e cria um **alerta** para cada diferença.
2. O analista abre o alerta e vê **o cálculo, a cláusula e um aviso ao fornecedor** escrito pela IA.
3. O analista diz se o alerta está **certo ou errado**. Nada é enviado sozinho.

A IA só escreve texto. Os valores são calculados pelo sistema.

## Como rodar

Você precisa de **Node 20.9 ou mais novo** e **Docker**.

```bash
npm install
cp apps/api/.env.example apps/api/.env
npm run db:up
npm run db:setup    # carrega dados fictícios e apaga decisões anteriores
npm run dev:api     # deixe rodando
npm run dev:web     # em outro terminal
```

Abra http://localhost:3000 e escolha um perfil, sem senha:

- **Ana**: Regional Sul
- **Bruno**: Regional Sudeste
- **Carla**: as duas regionais, só para consulta

## IA

Não precisa de chave: por padrão, a IA é simulada. Para usar o Gemini, edite `apps/api/.env`:

```bash
AI_PROVIDER=gemini
GEMINI_API_KEY=sua-chave
```

Com o Gemini, a busca no contrato entende o significado (embeddings). Sem chave ou se ele falhar, busca por palavras.

Na camada gratuita, o Google pode usar o que é enviado. **Não use contratos reais.**

## Testes

```bash
npm test            # cálculo e API
npm run test:e2e    # telas (precisa do Google Chrome e do banco ligado)
```

## Mais detalhes

Feito com Next.js, NestJS e PostgreSQL (Trilha B, Full Stack Pleno).

- [DECISIONS.md](DECISIONS.md): regras de cálculo, segurança e limites
- [PROMPTS.md](PROMPTS.md): como a IA foi usada no desenvolvimento

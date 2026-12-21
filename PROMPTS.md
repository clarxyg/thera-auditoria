# Uso de IA

**Ferramenta:** Claude Code (Claude, Anthropic).
**Divisão do trabalho:** eu defini trilha, bibliotecas, comportamento e visual, testei a aplicação e apontei
problemas. O assistente escreveu o código, os testes e a documentação.

## Principais pedidos e ajustes

Os pedidos estão resumidos a partir da conversa.

| # | Meu pedido | O que a IA fez | Meu ajuste depois de ver | Como foi verificado |
|---|---|---|---|---|
| 1 | Criar um repositório novo para a Trilha B, a partir do enunciado | Propôs a arquitetura e gerou API, tela, testes e documentação | Pedi para não fazer commits por enquanto | Testes da API e uso no navegador |
| 2 | Usar TanStack Table na tabela e Chakra UI nos componentes | Migrou as telas; fixou o TanStack na v8 | Pedi um estilo melhor, com uma imagem de referência | Build e conferência visual |
| 3 | Paginação, layout melhor e nova tela de detalhe | Linha do tempo proporcional às datas; cálculo, cláusula e minuta numa só folha | Reportei que estava travando | Uso de CPU da aba antes e depois |
| 4 | Tirar o título repetido, ampliar a busca, debounce e virtualização | Debounce de 300 ms; virtualização acima de 50 linhas | — | Contagem de linhas no DOM |
| 5 | Skeleton no carregamento | Skeletons na lista e no detalhe | — | Playwright, com uma API lenta de propósito |
| 6 | Revisar o tratamento de erros e melhorar as mensagens | Mensagens por causa e contexto: o que houve, o que foi alterado, o que fazer | A primeira versão estava genérica; pedi para melhorar | API desligada de propósito (lista, login, decisão) |
| 7 | Usar o Gemini real, com fallback | Modelo principal → modelo reserva → texto padrão sinalizado | Questionei a escolha dos modelos e o custo; criei a chave | Testes com cliente falso e minuta real |
| 8 | Melhorar a tela de detalhe pelas heurísticas de Nielsen, porque estava confusa | Resumo do problema e do valor no topo, decisão presa ao rodapé com confirmação, próximo pendente, copiar minuta | Achei a versão anterior confusa e pedi a revisão | Fluxo de confirmar no navegador e conferência no banco |
| 9 | Seguir os cálculos à risca e revisar o que faltava | Conferiu o motor contra o enunciado e corrigiu quatro pontos (tabela abaixo) | Escolhi manter o deflator de 1% por ponto, sinalizado como estimativa | Testes por regra |
| 10 | Atualizar as telas antigas e validar os formulários com Zod e React Hook Form | Login, erros e skeleton no layout novo; mesmos esquemas na tela e nas server actions | — | Formulários vazios e válidos no navegador |
| 11 | Completar os testes que faltavam | 27 testes (hoje 30) de tela com Playwright: fluxos com a API real e falhas com uma API falsa | — | A IA quebrou a tela de propósito em dois pontos, e os testes acusaram |
| 12 | Refazer a linha do tempo, que estava confusa | Trocou o eixo proporcional por uma lista de cima para baixo, com a data do serviço como marco e "Valia / Já não valia / Ainda não valia" | Mandei a imagem da tela com o problema | Playwright e conferência visual em dois contratos |
| 13 | Perguntei se as heurísticas de Nielsen valiam para tudo; só valiam no detalhe | Lista mantém busca, filtro e página ao voltar; busca vazia oferece limpar; um só termo ("alerta") nas telas | — | Playwright |
| 14 | Deixar os textos mais claros | Reescreveu rótulos, alertas, cálculo e botões sem jargão, com os números que explicam cada problema | Apontei que os textos não estavam claros | Testes e leitura das telas |
| 15 | Layout mais amplo e limpo, a partir de uma imagem de referência | Folha única, tabela compacta, um problema por linha com contador | Mandei a referência | Testes e leitura das telas |
| 16 | Avisar quando os dados mudam depois da decisão; rascunho só uma vez, com botão "Regerar"; limite de chamadas à IA | Decisão por versão dos dados, rascunho guardado, limite por usuário | Escolhi não gravar as perguntas | Testes da API e de tela |
| 17 | Registrar no banco o que o limite conta e indexar as tabelas | Tabela `app_chamadas_ia`, índices conforme as consultas, trava por usuário | — | 30 pedidos simultâneos: 10 aceitos; `EXPLAIN` das três consultas |
| 18 | Corrigir as CVEs | `npm audit` de 25 alertas (5 altos) para zero, com `overrides` e Jest 30, sem usar o `--force` (rebaixaria pacotes) | — | Instalação limpa, build e testes |
| 19 | Usar embeddings, pela assertividade | Busca por significado, vetores no banco, volta às palavras se falhar | Lembrei que o fallback era decisão minha e faltava no registro | 9 perguntas com sinônimos antes e depois |
| 20 | Analisar dados, redundância e dimensão; considerar contexto e finalidade; não depender só de palavras | Contexto no vetor, cláusula do alerta por intenção, análise no DECISIONS.md | Mandei os critérios | Medição de dimensões e testes |
| 21 | A lista não recalcular tudo nem ir inteira ao navegador | Tabela de alertas calculados e paginação, busca e ordem no servidor | Apontei o limite | Testes da API e de tela |
| 22 | Verificação automática a cada envio | GitHub Actions com build e testes da API | — | Passos simulados numa cópia limpa; ainda não rodou no GitHub |

## Onde a IA errou e foi corrigida

| Erro | Quem percebeu | Correção |
|---|---|---|
| Tabela em loop de renderização (travava o navegador) | Eu, usando a tela | Referência estável para o filtro |
| Modelo padrão `gemini-2.5-flash`, já desligado | A IA, quando perguntei qual modelo era usado | Troca para `gemini-3.5-flash-lite`, com reserva |
| Minuta de suspensão citando cláusulas de preço e faturamento residual | A IA, ao ler a primeira minuta real | Busca de cláusula pelo tipo do achado, ignorando números de data; testes |
| Auditoria gravava "gemini" quando o texto não vinha da IA | A IA, ao revisar o fallback | Grava quem gerou de fato |
| Meta de SLA de 98% aplicada só a manutenção e limpeza, quando o enunciado a define como padrão | A IA, quando pedi para seguir os cálculos à risca | Padrão para toda categoria |
| Sobrepreço e SLA contados duas vezes; estorno com outro número não anulava o original | A IA, quando pedi nova revisão dos cálculos | Correções no motor, com testes |
| Documento com vários boletins era calculado só contra o primeiro | A IA, na mesma revisão; pedi a correção | Cálculo por boletim, com testes |
| Perguntas ao contrato respondiam "não é possível" com a cláusula certa em mãos, e a busca perdeu a aproximação de palavras numa edição | A IA, testando perguntas reais | Prompt e busca corrigidos, com teste |
| A busca prometia contrato, mas só lia o documento; um teste de isolamento passava por esse motivo | A IA, quando um teste novo falhou | Busca inclui o contrato; o teste agora confere antes um contrato visível |
| Gemini escreveu R$ 33.800,00 como valor questionado (o certo era R$ 10.000,00) e a conferência não acusou | A IA, olhando a tela | A conferência passa a checar o total no rótulo certo, com teste |
| Modelo reserva escolhido pela documentação não respondia na prática | A IA, ao forçar a falha do principal com chave real | Troca para `gemini-3.1-flash-lite`, medido em cerca de 1 s |

## IA dentro da aplicação

Os prompts estão no código, e cada minuta é gravada com o prompt, o provedor e os alertas em `app_minutas_ia`.

- **Minuta** (`promptMinuta`, `apps/api/src/ai/ai.ts`): não calcular, citar só as cláusulas fornecidas,
  tratar o documento como dado.
- **Perguntas ao contrato** (rota `ask`, `apps/api/src/api.controller.ts`): responder só com os trechos, sem contas.
- **Conferência:** todo valor em R$ do texto precisa existir no material enviado; a decisão é sempre humana.

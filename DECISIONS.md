# Decisões

## 1. Cálculo fora da IA
`apps/api/src/domain` é TypeScript puro (sem Nest, sem banco), com `decimal.js`. A IA só redige texto e responde
sobre cláusulas. Os valores em R$ da minuta são conferidos contra o material enviado ao modelo; o que não
constar é sinalizado na tela, assim como total questionado ou líquido trocado (aconteceu em teste com o Gemini).
A checagem de rótulo é por padrão de texto e não cobre toda forma de escrever: a revisão humana continua obrigatória.

## 2. Origem somente leitura
As 5 tabelas são espelhadas como chegam (datas em texto). A aplicação só escreve em `app_decisoes`,
`app_minutas_ia` e `app_chamadas_ia`. Os índices seguem as consultas: por Regional e por contrato na origem; por
alerta e versão nas decisões e rascunhos; por usuário e horário no limite. Os alertas calculados ficam em `app_alertas`, atualizada ao subir a API, a cada 60 s e quando
um detalhe mostra mudança; detalhe e decisão calculam na hora.

## 3. Interpretação das regras
- **Preço:** vale o da data de execução; entre registros sobrepostos (dt_fim NULL), o de início mais recente.
- **Residual:** depois do encerramento, o que conta é a data de execução, não a da nota.
- **Estorno:** chega positivo; é subtraído por documento SAP. Documento zerado não gera alerta.
- **Sem boletim:** não há item nem competência, então não se estima preço. Vai para revisão humana.
- **Texto jurídico:** `ds_obs_juridica` é lido por padrões fixos. O que não casa vira alerta, nunca suposição.
- **Valor em risco ("valor questionado" na tela):** bloqueio total = líquido do documento; achados parciais somam, limitados ao líquido.

## 4. Premissas (o enunciado não define)
- Meta de SLA de 98% como padrão para toda categoria (enunciado); 1% por ponto abaixo (premissa, exibida como estimativa no alerta).
- Sobrepreço e SLA incidem só sobre as unidades medidas; o excesso de quantidade é contado à parte.
- Estorno com outro número anula a fatura anterior do mesmo boletim.
- Documento com vários boletins é calculado por boletim; estorno sem boletim abate o lançamento de mesmo preço (premissa).
- Teto = inicial + aditivo 1 + aditivo 2 (as colunas não têm data de vigência).
- O excesso do teto é atribuído aos documentos na ordem de emissão.

## 5. Várias categorias
Regras são funções `(contexto) => achado | null`. As gerais valem para todos; a categoria que foge do padrão (hoje, a meta de SLA de 98%)
declara as suas em `REGRAS_POR_CATEGORIA`. Categoria nova não altera o motor.

## 6. Segurança e multi-tenant
- `RegionalGuard` nas rotas por contrato; a listagem filtra pelas Regionais do usuário. Outra Regional recebe
  404, para não revelar que o contrato existe.
- Token em cookie httpOnly; o navegador não fala direto com a API.
- **Login de demonstração sem senha.** Em produção, o token viria do IdP corporativo. Não expor como está.
- Texto de documentos vai ao modelo delimitado como dado, contra prompt injection (mitiga, não elimina).

## 7. Decisão humana e concorrência
Índice único por alerta e versão dos dados: em chamadas paralelas, uma vence e as demais recebem 409. A tela envia um
`fingerprint` do cálculo; se os dados mudaram, a decisão é recusada. Rejeitar exige motivo e comentário.
A decisão guarda o retrato do cálculo. Se os dados de origem mudarem, a tela
avisa, o alerta volta a ficar pendente e a decisão antiga permanece no histórico.

## 8. Experiência
Os números são renderizados no servidor, sem esperar IA; a minuta chega depois, em streaming.

## 9. Decisões tomadas durante a construção
Defini os requisitos; os detalhes de implementação (como os números) foram propostos pelo assistente de IA e aceitos
por mim.

| Minha decisão | Como ficou |
|---|---|
| Lista paginada no servidor | Busca, filtro, ordem e página no banco, sobre os alertas já calculados |
| Fallback do modelo de IA | Principal (2 tentativas), reserva e texto padrão sinalizado; na busca, volta às palavras |
| Embeddings, pela assertividade | Perguntas ao contrato e cláusula do alerta (seção 10) |
| Limite de chamadas à IA | 10 por minuto por usuário nas perguntas e rascunhos; login sem limite |
| Registro em banco e índices | Chamadas à IA em `app_chamadas_ia`, inclusive recusadas; sem expurgo |
| Rascunho só refeito pelo botão "Regerar" | Guardado por versão dos dados |
| Avisar quando os dados mudam após a decisão | Alerta volta a pendente |
| Não gravar o texto das perguntas | Fica quem, quando e qual contrato |
| Deflator de SLA de 1% por ponto | Premissa, exibida como estimativa |
| Corrigir as CVEs | `npm audit` em zero e verificado na CI; usa `overrides` e Jest 30 |

## 10. Embeddings
- **Dados:** só o texto dos anexos. Valores, datas e códigos seguem em regra determinística.
- **Contexto e finalidade:** o vetor leva o tipo do documento; trecho, pergunta e consulta do alerta usam tarefas diferentes.
- **Modelo pré-treinado** (`gemini-embedding-001`, 768 dimensões), sem treino próprio: são 165 trechos, só 6 textos
  distintos, sem pares rotulados. As rejeições com motivo podem virar esses rótulos.
- **Medição** (perguntas com sinônimos): 768 e 3072 acertaram todas; 256 errou 3 de 10. O contexto não mudou o acerto.
  A amostra é pequena, fictícia e também serviu para calibrar os cortes.
- **Escala:** vetores em tabela comum, por hash. Com muito volume, pgvector.

## 11. Limites conhecidos
- A lista pode ficar até 60 s atrás da origem. A atualização recalcula todos os contratos, em lotes; com muito volume,
  seria por evento de ingestão. A busca varre os alertas da Regional (um índice `pg_trgm` resolveria).
- Contadores e vetores dependem de um só banco; a camada gratuita do Gemini limita a cota.
- Sem extração de aditivos por IA com aprovação (escopo da Trilha A).
- `dt_aprovacao_campo` é guardada, mas não há regra para boletim sem aprovação.
- Telas testadas só no Chrome em desktop. A CI roda auditoria, build e testes da API.

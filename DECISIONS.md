# Decisões

## 1. Cálculo fora da IA
`apps/api/src/domain` é TypeScript puro (sem Nest, sem banco), com `decimal.js`. A IA só redige texto e responde
sobre cláusulas. Os valores em R$ da minuta são conferidos contra o material enviado ao modelo; o que não
constar é sinalizado na tela, assim como total questionado ou líquido trocado (aconteceu em teste com o Gemini).
A checagem de rótulo é por padrão de texto e não cobre toda forma de escrever: a revisão humana continua obrigatória.

## 2. Origem somente leitura
As 5 tabelas são espelhadas como chegam (datas em texto). A aplicação só escreve em `app_decisoes`,
`app_minutas_ia` e `app_chamadas_ia`. Os índices seguem as consultas: por Regional e por contrato na origem; por
alerta e versão nas decisões e rascunhos; por usuário e horário no limite. A consolidação é calculada na leitura: simples e sempre coerente para este volume. Em escala,
o passo seguinte é materializar as exceções por evento de ingestão.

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
Defini os requisitos; os detalhes de implementação (como o limite de 10 chamadas por minuto) foram propostos pelo
assistente de IA e aceitos por mim.

| Decisão | Por quê | O que fica de fora |
|---|---|---|
| Limite de chamadas à IA | Controlar custo e cota | 10 por minuto por usuário, contados no banco (`app_chamadas_ia`), que registra também as recusadas. Login sem limite |
| Rascunho gerado uma vez, refeito só pelo botão "Regerar" | Não gastar chamada a cada visita | Dados novos geram rascunho novo |
| Avisar quando os dados mudam depois da decisão | A decisão antiga não vale para valores novos | — |
| Não gravar o texto das perguntas | Só o rascunho e a decisão precisam de trilha | Fica registrado quem perguntou, quando e sobre qual contrato |
| Manter o deflator de SLA de 1% por ponto | O enunciado não define a fórmula | Aparece como estimativa a confirmar |
| Corrigir as vulnerabilidades conhecidas e deixar a CI de vigia | `npm audit` em zero; a CI falha se surgir nova | Versões forçadas via `overrides` no `package.json` (e Jest 30): revisar a cada atualização |
| Banco com registro das chamadas à IA e índices | O que o sistema faz precisa ser auditável e as consultas, rápidas | Sem rotina de expurgo do registro |

## 10. Limites conhecidos
- A lista recalcula todos os contratos da Regional a cada acesso e vai inteira ao navegador. Para volume, o passo é
  materializar os alertas na ingestão e paginar no servidor.
- IA com cadeia de fallback: modelo principal, modelo reserva e texto padrão sinalizado; a auditoria grava quem gerou.
- Principal e reserva do Gemini testados com chave real. O reserva é outro modelo leve: os Flash maiores davam 503 ou levavam de 9 a 20 s.
- A busca de cláusulas é por palavras-chave do tipo de achado; em contratos reais, usaria busca semântica.
- Sem extração de aditivos por IA com aprovação (escopo da Trilha A).
- `dt_aprovacao_campo` é guardada, mas não há regra para boletim sem aprovação.
- Testes de tela com Playwright, só no Chrome em desktop; celular e outros navegadores não foram testados. A CI roda auditoria de dependências, build e testes da API.

# Plano para reduzir consumo de compute do Neon

## Contexto

O endpoint `/api/cron` era chamado a cada minuto e executava o agregador `runScheduledJobs()`. Mesmo sem trabalho pendente, as rotinas abriam conexões e consultavam PostgreSQL. Como o compute Neon suspende após um período sem consultas, a frequência atual impedia períodos longos de suspensão e consumia a cota Free.

## Mudança imediata

- [x] Reduzir o cron global de 1 minuto para 15 minutos em `vercel.json`.
- [x] Documentar que tarefas agendadas podem atrasar até aproximadamente 15 minutos.
- [ ] Após a cota renovar, acompanhar compute do projeto Neon durante pelo menos 7 dias e comparar com a média anterior.

Essa mudança é global: por enquanto, publicação social, renovação de tokens, métricas e as demais rotinas ainda são chamadas a cada passagem de 15 minutos. O próximo trabalho separa suas frequências e condições.

## Etapa 1 — Dar a cada rotina sua própria frequência

- Publicações sociais: consultar destinos vencidos a cada 15 minutos enquanto o sistema permanecer no cron global. Manter o worker idempotente e protegido por trava.
- Tokens do Instagram: passar para uma passagem diária; selecionar apenas conexões ativas próximas do vencimento. Não consultar conexões sem contas ativas.
- Limpeza de uploads: passar para uma execução diária, pois tickets abandonados têm validade longa e não precisam de limpeza frequente.
- Recompensas e séries financeiras: executar após a virada do dia ou em frequência diária, condicionadas a dados elegíveis; manter as operações idempotentes.

Critério: nenhuma rotina rara é chamada a cada passagem da publicação social; falhas podem ser repetidas sem duplicar lançamentos nem efeitos externos.

## Etapa 2 — Métricas sociais sob demanda

- Retirar `runSocialMetrics()` do agregador periódico.
- Coletar métricas quando um administrador abrir ou solicitar atualização da área de métricas, respeitando cache/intervalo mínimo por conta.
- Só consultar contas conectadas com permissão de insights e publicações elegíveis.
- Se a agência decidir usar relatórios automáticos, reintroduzir uma rotina diária condicionada a contas elegíveis e deixar isso visível na configuração.

Critério: sem contas elegíveis ou sem solicitação de atualização, nenhuma chamada periódica à Meta ocorre para métricas.

## Etapa 3 — Rodar automações e power-ups apenas quando há trabalho

- Consultar primeiro se existem automações habilitadas com próximo disparo vencido; executar somente essas regras.
- Manter cadências vinculadas a contatos ativos e ao próximo passo vencido.
- Fechar recompensas apenas quando houver um dia aberto que precise ser encerrado.
- Acionar power-ups ligados a publicação/conclusão no evento que produz esse estado, quando seguro; preservar reconciliação periódica para recuperar eventos perdidos.
- Preferências desligadas ou módulos sem dados elegíveis devem retornar antes de carregar conjuntos de registros.

Critério: cada rotina verifica pendências com consultas indexadas e não varre clientes, contas ou regras que não estão ativas.

## Etapa 4 — Medir e ajustar sem custo

- Após a renovação da cota em 1º de janeiro de 2027, registrar CU-horas diárias no Neon e o número de invocações do cron na Vercel.
- Comparar períodos equivalentes com e sem acesso de equipe, porque requisições normais da aplicação também usam compute.
- Se o consumo continuar alto, usar as métricas do Neon para localizar o horário e ramo de maior uso antes de alterar frequências.
- Não criar novas variáveis, serviços pagos ou provedores de fila como parte deste plano.

## Limites e comportamento esperado

- A Vercel usa cron estático: o app não cria/remove um job automaticamente quando um usuário agenda ou cancela uma publicação.
- Com 15 minutos de intervalo, uma publicação social pode sair até aproximadamente 15 minutos depois do horário planejado.
- Reduzir verificações pode atrasar métricas, automações e atualizações recorrentes; nenhuma publicação é disparada quando não há destino agendado vencido.
- O tráfego interativo continua consumindo compute enquanto usuários acessam áreas que consultam PostgreSQL.

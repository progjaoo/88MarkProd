# Plano: publicações sociais com Vercel Schedules e Queues

**Status:** Implementação local concluída em 16/12/2026; aguardando revisão e decisão sobre migration/deploy.  
**Escopo:** reduzir consultas periódicas ao Neon no Marketing88Pro hospedado na Vercel. VPS fica fora desta tarefa. Não migrar o banco, não usar QStash nem Redis. Nenhum commit, push, PR ou deploy nesta fase.

## 1. Diagnóstico do código atual

### Entrada agendada

- `vercel.json` declara um Cron Job `*/15 * * * *` para `/api/cron`.
- `api/cron.js` exige `Authorization: Bearer $CRON_SECRET`, aceita `GET` e chama `runScheduledJobs()`.
- `server/scheduledJobs.js` abre uma transação para obter o advisory lock `884498`, localizar um administrador e chamar recompensas, automações, cadências, séries financeiras, limpeza e power-ups. Depois dessa transação chama publicação social, métricas e renovação de tokens.
- O intervalo de um minuto foi reduzido anteriormente para 15 minutos, mas esse agregador ainda consulta o banco e chama as rotinas mesmo sem trabalho.
- Além do caminho Vercel, `server/index.js` cria um `setInterval` de 60 segundos quando o servidor é iniciado diretamente. Esse caminho não é o handler da Function Vercel; mesmo assim, manteria o polling em uma execução direta/Docker e precisa ser retirado ou substituído pelo runner local documentado quando a mudança for implementada.

### Rotinas encontradas

| Rotina | Implementação atual e condição | Destino planejado |
|---|---|---|
| Publicações sociais | `server/socialPublishing.js:runSocialPublications` remove tokens temporários vencidos, marca destinos `Agendado` com mais de seis horas como falhos e busca destinos `Agendado` vencidos ou locks expirados. A comparação já é **`scheduled_at <= now()`**, não igualdade. O worker seleciona vários destinos por passagem. | Uma schedule dinâmica por destino/conta, direcionada ao tópico de publicação; manter reconciliação diária de segurança para destinos vencidos que continuem `Agendado`. |
| Métricas sociais | `server/scheduledJobs.js` chama `runSocialMetrics`; esta apaga avisos com mais de 90 dias e inicia `runSocialCollection()`. A coleta percorre histórias a cada 4 h e métricas por conta a cada 20 h. `POST /api/social/accounts/:id/sync` já oferece coleta sob demanda; `GET /api/social/metrics` lê métricas armazenadas. | Remover coleta da rotina recorrente. Usar a coleta explícita existente no atualizar e, se a interface atualizar ao abrir, fazê-lo somente quando os dados estiverem vencidos e com limite por conta. Decidir separadamente se a retenção de avisos continua junto a uma rotina diária. |
| Renovação de tokens do Instagram | `refreshInstagramTokens()` tenta uma conexão por chamada, apenas para conta conectada, vencendo em menos de 20 dias e sem tentativa nas últimas 6 h. | Uma execução diária, com retorno cedo se nenhuma conexão estiver elegível. |
| Automações de CRM | `runAutomations()` carrega regras `Ativa` e leads não fechados/perdidos, compara dias desde contato/entrada na etapa e grava `automation_runs` para evitar repetição por regra, lead e versão. Também existe `POST /api/automations/run` explícito. | Priorizar disparos por eventos de alteração de lead/contato. Manter verificação recorrente somente se ainda houver regra temporal ativa que dependa dela; no máximo a cada 15 min e com consulta indexada de vencimento antes de carregar leads. |
| Cadências | `runCadences()` seleciona inscrições `Ativa` cujo `next_run_at <= now()`, em lotes de 100 com `FOR UPDATE SKIP LOCKED`. | Preferir uma schedule dinâmica de uma ocorrência por próximo passo da inscrição, atualizada ao avançar a cadência. Se algum caso exigir varredura de recuperação, fazê-la no máximo a cada 15 min e sair cedo sem inscrições vencidas. |
| Recompensas | `closeRewardDay()` reconcilia tempo e encerra somente quando o relógio de São Paulo é exatamente `23:59`. Uma schedule diária pode não coincidir com esse minuto; essa condição precisa ser convertida em fechamento idempotente por data, após a virada do dia. O ledger já usa chave diária para evitar crédito duplicado. | Rodar diariamente após a virada, com processamento da data anterior e idempotência; retornar sem trabalho quando não houver regra habilitada elegível. |
| Séries financeiras | `generateOpenEndedSeries()` retorna sem ação sem administrador e consulta séries abertas cujo último vencimento está dentro de 60 dias. | Rodar diariamente; antes de iniciar processamento, verificar se existe série aberta elegível. |
| Limpeza de uploads | `cleanAbandonedUploads()` retorna se Blob não estiver habilitado; busca no máximo 100 tickets expirados há mais de um dia e remove arquivos sem referência. | Rodar diariamente; retornar cedo se Blob estiver desabilitado ou sem tickets candidatos. |
| Power-ups temporais | `runTimedPowerUps()` consulta quadros com regras, filtra regras habilitadas temporais e examina tarefas para vencimento, atraso, inatividade ou publicação. Outras regras já podem ser acionadas por evento no fluxo de tarefa. | Acionar regras ligadas a eventos no próprio evento. Para temporais, preferir schedules de ocorrência única para próximos vencimentos. Se a verificação agrupada continuar necessária, ativá-la apenas enquanto houver regra habilitada com trabalho pendente, no máximo a cada 15 min e com retorno cedo. |

## 2. Decisões e limites confirmados na documentação

- Usar `@vercel/schedules` para schedules dinâmicas e `@vercel/queue` para produtor/consumidor. Uma schedule dinâmica pode ter expressão única (`type: 'single'`), timezone, namespace, tópico e payload; o consumidor usa `handleCallback` e o gatilho `queue/v2beta`.
- Uma schedule estática vai em `vercel.json`. Para as rotinas raras, usar destino de tópico (com consumidor) para ter retry; não reutilizar uma rota pública com `CRON_SECRET` para novos schedules. A migração remove a entrada antiga `crons` na mesma alteração para não executar ambas.
- O SDK usa OIDC da deployment automaticamente em Vercel. Para o desenvolvimento local, a documentação pede projeto ligado e `vercel env pull` para `.env.local`; essa credencial não deve ser commitada. **Não há variável nova de aplicação planejada.** `CRON_SECRET` deixa de ser necessário quando `/api/cron` e o cron antigo forem removidos, após confirmar que nenhum outro consumidor o usa.
- Vercel Schedules e Queues estão em beta. O titular confirmou que o plano é **Pro**. A documentação atual informa no Hobby até 500 schedules dinâmicas criadas e 5.000 execuções por período de cobrança; uma ocorrência única deixa de contar para o limite simultâneo após o dispatch. Conferir cotas e eventuais custos de uso de Queues antes de ativar em produção.
- Com o plano Pro confirmado, o código define jitter de 1 minuto para schedules dinâmicas e estáticas. Isso reduz o atraso de distribuição, mas não garante execução no minuto exato. A plataforma ainda pode atrasar uma entrega.
- Execução de queue é pelo menos uma vez. Consumidor precisa ser idempotente e tolerar duplicatas. Schedules dirigidas diretamente a Function ou Path não têm retry; por isso o envio social deve ir para tópico de fila.
- Criar/editar/cancelar uma schedule dinâmica ocorre fora da transação PostgreSQL. O plano usa uma caixa de saída transacional para preservar a intenção junto ao post, tenta sincronizar a schedule imediatamente após salvar e mantém uma tentativa explícita de reparo. A rotina diária de segurança também reconcilia operações pendentes.

## 3. Plano de implementação após aprovação

### Fase 1 — Publicar cada destino pelo próprio horário

1. Adicionar `@vercel/schedules` e `@vercel/queue` nas dependências do servidor; confirmar a versão de Node do projeto e os paths finais gerados pelo Build Output antes de declarar triggers.
2. Em `server/socialPublishing.js`, no fluxo de criar/editar um post, persistir no mesmo commit a intenção de schedule de cada `social_targets` agendado. Um post com múltiplas contas terá uma ocorrência por destino, isolada por namespace de cliente/conta e nome estável derivado do id do destino. Converter o instante armazenado para a data/hora local de `America/Sao_Paulo` exigida por `expression: {type: 'single', at}`; incluir no payload o instante canônico ISO do Postgres para a comparação atômica, e testar conversões/limites de precisão.
3. Adicionar uma migration idempotente **versão 42** (a versão 41 é a atual no código lido): metadados da schedule no destino e uma tabela de caixa de saída para criar, substituir e apagar schedules com estado/erro. A migration será aditiva; nenhuma migration será aplicada em produção sem aprovação posterior específica.
4. Após o commit, sincronizar a caixa de saída imediatamente com `Schedules.create`, `Schedules.update` ou `Schedules.delete` conforme as APIs documentadas; incluir payload mínimo com id do destino e horário ISO guardado. Tratar `schedule_already_exists` como operação idempotente e erro de limitação com retry respeitando `retryAfter`. Se a criação falhar, registrar estado/erro visível e permitir nova tentativa; a recuperação diária cobre falha transitória que tenha interrompido a Function.
5. Adicionar consumidor, planejado como `api/queues/social-publish.js`, configurado com o tópico dedicado. Seu handler usa `handleCallback` e a mensagem de Schedule da API documentada.
6. Antes de chamar a Meta, reclamar o destino com um único `UPDATE ... WHERE id = ? AND status = 'Agendado' AND scheduled_at = horário_do_payload RETURNING`. Se não retornar linha, não publicar. Isso cobre cancelamento, alteração de horário e entrega repetida.
7. Depois da reclamação, reusar o publicador existente. Em sucesso, gravar `Publicado`, `published_at`, id e permalink do provedor. Em falha temporária confirmada antes de qualquer efeito externo, devolver o destino ao estado elegível e propagar a falha para retry da fila. Se o resultado externo for incerto, não repetir cegamente: gravar estado `Resultado incerto` para a conferência já suportada pelo sistema.
8. Ao editar horário, atualizar/recriar a schedule e invalidar o horário anterior; ao cancelar/excluir, apagar a schedule. Mesmo que uma execução antiga chegue depois, o `UPDATE` condicional a descarta.
9. Manter a rota pública atual apenas durante a transição; remover a chamada a publicação social do agregador periódico depois de validar que os posts novos e os existentes estão cobertos. Para o caminho local/Docker iniciado diretamente, remover o `setInterval` de 60 s e usar `vercel dev` como scheduler de desenvolvimento descrito pela documentação.

### Fase 2 — Substituir o cron geral por rotinas de baixa frequência

1. Substituir `crons` em `vercel.json` por schedules estáticos nomeados que apontam para tópicos de manutenção; configurar Functions consumidoras com `queue/v2beta`.
2. Uma execução diária agrupada, em `America/Sao_Paulo`, cuida de tokens, limpeza, recompensas, séries financeiras e reconciliação diária de posts e caixa de saída. Cada rotina verifica trabalho elegível antes de fazer varredura ou chamar serviços externos.
3. Métricas deixam de ter execução recorrente. A ação de atualizar métricas já existente continua sob demanda; opcionalmente, a abertura da tela pode pedir atualização só quando o cache estiver vencido, sem provocar uma coleta em cada renderização.
4. Automações, cadências e power-ups passam para eventos ou schedules únicas por vencimento sempre que a regra tiver próximo horário determinável. Manter no máximo uma verificação agrupada a cada 15 min para casos temporais não representáveis como evento/schedule individual, ativada apenas enquanto houver trabalho habilitado pendente.
5. Preservar as travas/advisory locks do Postgres para jobs que ainda possam sobrepor-se e adicionar índices necessários às buscas `next_run_at`/estado caso a análise do plano de execução confirme necessidade.
6. Remover `/api/cron` e o uso exclusivo de `CRON_SECRET` depois que nenhum schedule legado ainda depender deles.

## 4. Arquivos previstos

| Arquivo | Mudança planejada |
|---|---|
| `package.json` / lockfile | Adicionar os SDKs oficiais de Schedules e Queues; sem instalar Redis/QStash. |
| `vercel.json` | Declarar gatilhos de consumidores, schedules estáticos e remover `crons`. |
| `server/socialPublishing.js` | Criar/editar/cancelar schedules, sincronização e lógica idempotente de destino. |
| `server/scheduledJobs.js` | Separar responsabilidades do antigo agregador; manter recuperação diária e rotinas restantes por frequência. |
| `server/db.js`, `server/schema.sql` ou schema social correspondente | Migration 42 aditiva: metadados/outbox e índices, conforme definido no código final. |
| `api/queues/social-publish.js` | Consumidor do tópico de publicação. |
| `api/queues/maintenance.js` | Consumidor para as rotinas raras. |
| `api/schedules/` | Entrypoints/agregadores estáticos se forem necessários no Build Output; confirmar nomes finais após build. |
| `server/index.js` | Remover o `setInterval` no modo servidor direto; desenvolvimento passa a usar `vercel dev`. |
| `server/socialInsights.js`, `server/socialLibrary.js` | Remover coleta recorrente e preservar atualização sob demanda; alterar apenas se necessário para stale-on-open limitado. |
| `server/rewards.js`, `server/finance.js`, `server/powerUps.js`, `server/cadences.js`, `server/workflows.js`, `server/blobStorage.js`, `server/socialInstagram.js` | Condições de elegibilidade, idempotência por período/evento e early return. |
| `tests/api.test.js` e novos testes focados de scheduling | Ciclos criar/editar/cancelar, consumer e manutenção, com fila e Meta simuladas. |
| `PROGRESS.MD` | Anotar decisão, limitações beta, testes e resultado da validação local. |

Os arquivos de handlers auxiliares e o desenho exato da migration podem mudar após confirmar o Build Output/API e a forma de integração da biblioteca Express já usada pelo projeto; não serão inventados endpoints públicos.

## 5. Testes

### Automatizados

- Criar agendamento grava intenção e cria uma schedule uma única vez.
- Alterar horário atualiza a schedule e mensagem antiga não publica.
- Cancelar apaga a schedule; entrega atrasada não publica.
- Consumidor não publica se o destino estiver cancelado, se o horário do payload estiver desatualizado ou se outro worker já o reclamou.
- Duas entregas simultâneas resultam em uma única reclamação e um único envio.
- Erro temporário reabre o destino de forma segura para retry; resultado externo ambíguo vai para conferência e não duplica publicação.
- Operação pendente do outbox é reparada pela rotina diária sem duplicar schedules.
- Rotinas diárias e métricas não fazem trabalho quando não há feature/trabalho elegível.
- Recompensa diária processada após meia-noite de São Paulo fecha a data anterior uma única vez.

### Desenvolvimento local

- Usar `vercel dev`; ele inicia o scheduler local e não altera schedules de produção. Usar `vercel schedules invoke <nome> --local` em outro terminal para gatilhos estáticos e `--local` para inspecionar/simular schedules locais.
- A autenticação local OIDC vem de `vercel env pull` para `.env.local`, arquivo ignorado pelo Git. Nunca imprimir seus valores.
- O consumidor de publicação terá publicador simulado, que registra a tentativa sem chamar a Meta e sem publicar em contas reais.

### Visual no BrowserOS Neo (Fase 3, somente após aprovação das fases anteriores)

1. Abrir o Marketing88Pro local com conta/cliente de teste e publicador simulado; registrar screenshot antes do horário.
2. Agendar para 2–3 minutos à frente; confirmar a atualização do status e capturar screenshot após a execução.
3. Repetir editando o horário após a primeira criação; confirmar que somente a nova ocorrência publica.
4. Repetir cancelando antes do horário; confirmar que não há publicação simulada.
5. Nunca usar contas Meta reais de clientes para estes testes. A MCP do Vercel não aparece entre os conectores disponíveis nesta sessão; conferência da Vercel, se necessária, será pela CLI autenticada ou BrowserOS Neo após autorização e disponibilidade do painel.

## 6. Frequência alvo e custo de conexões

| Trabalho | Frequência final pretendida |
|---|---|
| Publicação social | Uma execução por destino/post no horário pedido; retry via queue em falha temporária; uma reconciliação diária de segurança. |
| Tokens Instagram e limpeza de uploads | Uma execução diária, sem chamada externa/varredura ampla se não houver item elegível. |
| Recompensas e séries financeiras | Uma execução diária após a virada, somente se habilitadas/elegíveis. |
| Métricas | Somente quando alguém pedir atualização ou abrir dados vencidos com proteção contra repetição; coleta recorrente desligada. |
| Automações, cadências e power-ups | Preferencialmente evento/ocorrência única; eventual verificação residual até uma vez a cada 15 min enquanto houver configuração elegível. |

Estimativa por dia sem acesso interativo na implementação atual: **1 execução diária de manutenção + até 96 execuções do verificador de regras** (a Schedule estática de 15 minutos fica ativa continuamente), além de aproximadamente **1 execução por destino/post agendado** e retries. O verificador abre acesso ao Neon mesmo quando não há regras elegíveis; o early return reduz o trabalho, mas não evita esse despertar. Métricas recorrentes adicionam **0** execuções. Para eliminar as 96 ativações quando não houver regras, a próxima evolução deve substituir o gatilho estático por schedules únicas ativadas/desativadas conforme a próxima regra vencida, após modelar os próximos vencimentos de automações, cadências e power-ups. Acesso normal do usuário e OAuth também acordam o banco; a conta não é total de conexões nem promessa de consumo Neon zero.

## 7. Risco beta e resposta a falha

- Schedules/Queues estão em beta e podem mudar limites ou comportamento. Antes de ativar, verificar a cota do plano Vercel e a quantidade mensal prevista de posts agendados. No Hobby, bloquear novos agendamentos que excedam quota deve virar erro compreensível, sem gravar post como agendado sem schedule.
- A fila garante entrega pelo menos uma vez, não exatamente uma vez. A trava SQL e o estado da publicação evitam duplicatas; resultado externo ambíguo fica para conferência humana.
- Se uma schedule falhar/for perdida, a manutenção diária procura destinos `Agendado` vencidos usando `scheduled_at <= now()` e os processa como recuperação. Assim, pode haver atraso de até um dia em falha do scheduler beta. Manter painel/log de erro e alerta administrativo para recovery pendente.
- O horário planejado em Hobby pode atrasar até a janela de jitter. Confirmar a tolerância de publicação com a agência antes de transformar isso em requisito de produção.
- Nenhuma alteração é aplicada em produção, migration, Vercel ou contas Meta sem aprovação para a próxima fase; nenhuma postagem real será usada nos testes.

## 8. Fontes técnicas consultadas

- Skill instalada: `.agents/skills/vercel-schedules/SKILL.md` (`npx skills add vercel/vercel-plugin --skill vercel-schedules`).
- [Vercel Schedules](https://vercel.com/docs/schedules), [SDK de Schedules](https://vercel.com/docs/schedules/sdk), [desenvolvimento local](https://vercel.com/docs/schedules/local-development), [conceitos e jitter](https://vercel.com/docs/schedules/concepts), [limites](https://vercel.com/docs/schedules/limits).
- [Vercel Queues](https://vercel.com/docs/queues), [Quickstart de Queues](https://vercel.com/docs/queues/quickstart).

## 9. Estado da implementação local

- Implementados SDKs oficiais, schedule única por destino social com namespace cliente/conta, payload com target id + instante UTC, caixa de saída, sincronização create/update/delete, consumidor com reclamação PostgreSQL condicional e recuperação diária. A troca do identificador do outbox em cada atualização protege operações novas de serem removidas por uma sincronização concorrente antiga.
- `vercel.json` agora declara schedules estáticas diárias de manutenção e a verificação residual de regras a cada 15 minutos, com jitter de 1 minuto para Pro. O cron HTTP e o timer local de um minuto foram removidos; métricas recorrentes saíram do agregador.
- Migration 42 está somente no código local e foi validada pela suíte no banco de teste descartável. **Não foi aplicada no Neon de produção.**
- Validação local: `npm run build` passou; suíte completa **309/309** passou usando Postgres descartável; `npm run check:package` passou. Nenhuma publicação real foi feita.
- Cenários automatizados também verificam que payload com horário antigo e entrega após cancelamento não iniciam publicação.
- BrowserOS Neo abriu o formulário local `/app/social/novo` e confirmou cliente, formato, data e horário; não houve submissão nem publicação. O despacho da fila não foi confirmado via `vercel dev`.
- Não foi feito commit, push, PR ou deploy. Antes de produção ainda é necessário aprovar/aplicar migration 42 e publicar o código; a produção não recebe schedules até esse deploy.
- Reteste posterior: build passou; o teste integrado da API registrou 161 aprovados e 1 subteste falho, referente ao redirecionamento de link Canva (fora dos schedules; em `tests/api.test.js:1080`). Os cenários de schedule passaram. `npm run check:package` foi bloqueado pela pasta local `uploads/`; seus arquivos foram preservados. Também surgiram alterações concorrentes de portal/aprovação/UI durante a validação e foram deixadas intactas.

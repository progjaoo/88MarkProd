# API do 88MarkPro

Base: `/api`. JSON UTF-8, cookies na mesma origem. Erros: `{ "error": "mensagem" }`. Status principais: 401 sessão ausente, 403 sem permissão, 404 não encontrado, 409 conflito/vínculo/versão, 410 link/recurso inativo, 422 validação.

## Autenticação

| Método | Caminho | Efeito |
|---|---|---|
| GET | `/health` | Confirma processo e banco |
| GET | `/auth/status` | Informa necessidade de configuração inicial |
| POST | `/auth/setup` | Primeiro administrador: name, agency, email, password (12+) |
| POST | `/auth/login` | email, password; cookie HttpOnly |
| POST | `/auth/forgot-password` | email; resposta 202 genérica, link enviado via Resend quando configurado |
| POST | `/auth/reset-password` | token, password (12–200); uso único, validade 30 min e revogação de sessões |
| GET | `/auth/me` | Pessoa autenticada, sem hash |
| POST | `/auth/logout` | Revoga sessão |
| POST | `/auth/password` | current, password; encerra outras sessões |
| GET | `/bootstrap` | Estado autorizado dos módulos, usuários, configurações, horas e avisos |

## Recursos

`GET /records/:resource?q=texto&limit=100&offset=0` lista os registros autorizados. O limite da consulta é 1.000; a paginação é por offset. O bootstrap interno carrega os cadastros autorizados para os indicadores e relacionamentos da instalação.

`GET /records/:resource/:id` consulta individual. `POST /records/:resource` cria; `PUT /records/:resource/:id` substitui campos editáveis com `version`; `DELETE /records/:resource/:id` recebe `{version}`. Os campos e enums de cada recurso estão em `shared/catalog.js`, e a API rejeita campos desconhecidos.

Recursos: clients, boards, tasks, events, ideas, socialPosts, proposals, contracts, transactions, accounts, categories, mediaPlans, mindMaps, funnels, leads, projects, services, squads, onboardings, notes, checklists, forms, textBank, scripts, editorialPlans, conversations, cadences, automations.

Exemplo de demanda:

```json
{
  "title": "Revisar campanha",
  "status": "Aberta",
  "kind": "Demanda",
  "boardId": "UUID do quadro",
  "clientId": "UUID do cliente",
  "ownerId": "UUID do responsável",
  "column": "A fazer",
  "priority": "Normal",
  "dueDate": "2026-11-12",
  "description": "Revisar roteiro e peças."
}
```

Datas sem horário usam YYYY-MM-DD. Instantes usam ISO 8601 com offset; a interface edita/exibe em America/Sao_Paulo. Valores monetários são números finitos não negativos; lançamentos exigem valor positivo.

Etiquetas usam `tags:[{name,color}]`; cores são escolhidas da paleta fixa da interface. Registros antigos com texto separado por vírgula são normalizados ao salvar.

Para criar e enviar demandas em uma transação, `POST /demand-approval-batches` lê o campo multipart `batch` com `requestId`, `clientId`, `items` e `boardId` opcional, além dos arquivos de cada item. Com `mode:"single"`, aceita um item e cria uma rodada individual visível em Aprovação de demandas e no histórico de rodadas. O `requestId` permite repetir a mesma solicitação com segurança.

## Fluxos e suporte

| Método | Caminho | Dados / efeito |
|---|---|---|
| GET | `/records/:resource/:id/detail` | Comentários, anexos, histórico; respostas quando formulário |
| POST | `/records/:resource/:id/comments` | body |
| POST | `/records/:resource/:id/attachments` | multipart, campo file, até 20 MB |
| GET | `/attachments/:id` | Download autenticado |
| POST | `/records/:resource/:id/convert` | Ideia/planejamento → demanda; proposta aceita → contrato |
| POST / DELETE | `/records/:resource/:id/share` | Cria/renova ou revoga link para forms/proposals/services |
| POST | `/ideas/:id/vote` | Alterna voto do usuário |
| POST | `/tasks/:id/approval` | Cria rodada e retorna link. Corpo opcional `{changeNote}` (até 2.000) registra o que foi ajustado; só é gravado a partir da rodada 2 |
| POST | `/approvals/:id/decision` | name, decision (Aprovado/Alterações/Reprovado), reason |
| POST | `/approvals/:id/link` | Renova; `{revoke:true}` revoga |
| POST | `/timer/start` | taskId |
| POST | `/timer/stop` | Pausa e grava intervalo uma única vez |
| POST | `/contracts/:id/activate` | Gera projeto e primeira receita de contrato já assinado |
| POST | `/automations/run` | Executa regras elegíveis e etapas de cadência vencidas; administrador |
| GET | `/leads/:id/cadences` | Lista cadências ativas elegíveis e inscrições/histórico desta oportunidade; requer CRM |
| POST | `/leads/:id/cadences` | `{cadenceId}` inicia a cadência uma vez para a oportunidade; duplicatas ativas retornam a inscrição existente |
| DELETE | `/leads/:id/cadences/:enrollmentId` | Cancela uma inscrição ativa e impede novas etapas |
| POST | `/notifications/read` | Marca avisos próprios como lidos |
| GET / POST | `/conversations/:id/messages` | Participantes autorizados; POST recebe body |
| POST | `/import/clients` ou `/import/leads` | rows, duplicates (skip/error); transação integral |
| POST | `/migration/craft` | Conjunto legado clients/tasks/propostas, sem dados de autenticação |
| GET | `/audit` | Últimos 500 eventos; administrador |
| PUT | `/settings/agency` | Identificação da agência |
| PUT | `/settings/approvalDestinations` | Colunas por resultado; vazio = não mover |
| POST / PATCH | `/users` e `/users/:id` | Cadastro, perfil, ativação e redefinição de senha |

## Financeiro

- `GET /finance/recurring-forecast`: totais mensais de ocorrências futuras de séries ativas, ainda sem lançamento. Respeita a carteira do usuário e não grava no financeiro.
- `GET /finance/client-churn?asOf=AAAA-MM-DD`: carteira no começo da janela, saídas, taxa e cobertura do histórico. Exige Financeiro, CRM e acesso à carteira. A taxa fica vazia quando não há base comparável.

- `POST /finance/series`: transactionId, version, count (2–120), frequency (Mensal/Semanal/Diária), mode (Parcelar total/Repetir valor), operationId e, opcionalmente, `openEnded:true`. A recorrência sem data final repete valor e mantém um horizonte móvel de ocorrências.
- `POST /finance/series/:id/stop`: encerra novas ocorrências de uma recorrência sem data final e preserva as já criadas.
- `POST /finance/transfer`: from, to, amount, date, description, operationId.
- `GET /finance/bank-imports`: extrato importado.
- `POST /finance/bank-imports`: accountId, rows[{reference,date,title,amount}]. Entrada positiva; saída negativa. A interface importa CSV ou OFX e converte ambos para este formato.
- `POST /finance/bank-imports/:id/reconcile`: `{transactionId}`, `{create:true}`, `{ignore:true}` ou `{undo:true}`.

## Reservas públicas

- `GET /public/agenda/:token?day=AAAA-MM-DD`: horários disponíveis da agenda pública.
- `POST /public/agenda/:token`: reserva o horário. O navegador envia `requestId` para repetição segura e uma `managementKey` aleatória de 32 bytes em hexadecimal. O retorno indica o endereço privado do visitante em `manageUrl`. A chave de gestão fica armazenada apenas como hash.
- `GET /public/agenda-reservations/:key?day=AAAA-MM-DD`: situação, versão, horários e ações disponíveis. A resposta não devolve os dados de contato do visitante.
- `POST /public/agenda-reservations/:key`: aceita `{action:"cancel",version}` ou `{action:"reschedule",version,startAt}`. A remarcação confirma a disponibilidade antes de mover o evento. Alteração concorrente devolve 409. O cancelamento libera o horário e preserva o registro.

## Cadências do CRM

Cadências são registros de `cadences`, acessíveis por membros com permissão de CRM. Cada etapa contém `id`, `afterDays`, `action` (`Criar tarefa`, `Avisar responsável` ou `Marcar perdido`) e `title`. O prazo da primeira etapa conta da inscrição; cada etapa seguinte conta da execução anterior. O servidor processa etapas vencidas a cada minuto, preserva um snapshot da cadência usada e impede execução duplicada. Ao fechar/perder uma oportunidade, inscrições ativas são encerradas automaticamente. As ações são internas; nenhum e-mail ou mensagem externa é enviado.

## Links públicos

- `GET /public/approval/:token`: snapshot e situação da rodada. Em rodada antiga, `latestPath` aponta para a rodada atual da mesma demanda enquanto o link dela estiver ativo (nulo se revogado ou expirado).
- `POST /public/approval/:token`: decisão e justificativa.
- `GET /public/approval/:token/files/:id`: anexo pertencente ao snapshot.
- `GET /public/share/:token`: campos públicos explícitos.
- `POST /public/share/:token/responses`: version, submissionKey, answers por ID de pergunta.
- `POST /public/share/:token/decision`: name, version, decision (Aceita/Recusada), reason.

Links de aprovação e compartilhamento expiram em 30 dias e podem ser revogados. Não compartilhe tokens em logs ou código-fonte.

## Drive local

- `GET /drive?folderId=&q=`: itens da pasta atual ou busca global dentro do escopo permitido.
- `GET /drive/folders`: pastas autorizadas para mover itens.
- `POST /drive/folders`: name, parentId opcional e clientId opcional.
- `PATCH /drive/folders/:id`: name, parentId e version; a API impede ciclos e pastas ocupadas não podem ser removidas.
- `DELETE /drive/folders/:id`: version; somente pasta vazia.
- `POST /drive/files`: multipart com file, folderId opcional e clientId opcional; limite 20 MB.
- `GET /drive/files/:id/download`: download autenticado.
- `PATCH /drive/files/:id`: name, folderId e version.
- `DELETE /drive/files/:id`: version; também revoga os links do arquivo.
- `GET/POST /drive/files/:id/shares`: lista links ou cria link de download temporário; POST recebe expiresInDays (1–365) e retorna o token uma única vez.
- `DELETE /drive/shares/:id`: revoga um link.
- `GET /public/drive/:token`: download público do arquivo enquanto o link estiver ativo.

## Conta e documentos — adições de 12/11/2026

Rotas administrativas com prefixo `/api`:

- `GET /auth/sessions`: criação, validade e indicação da sessão atual, apenas da própria conta; sem tokens/hashes.
- `POST /auth/sessions/revoke-others`: `{currentPassword}`; confirma senha, preserva sessão atual e audita a quantidade revogada.
- `GET /auth/access-history?page=1`: eventos próprios; páginas de 20 registros, até página 10000.
- Perfil aceita `document`, `department` e `avatarDataUrl` PNG/JPEG/WebP até 250 KB, com assinatura validada no servidor.
- `GET /workspace-folders/:resource`: pastas próprias, recurso `notes` ou `checklists`.
- `POST /workspace-folders/:resource`: `{name}`; nome único por usuário/recurso sem diferenciar caixa.
- `PATCH /workspace-folders/:resource/:id`: `{name,version}`; renomeação e atualização das referências próprias na mesma transação.
- `DELETE /workspace-folders/:resource/:id`: `{version}`; desassocia documentos, preservando conteúdo.

Notas aceitam `blocks` até 300, com UUID, tipo, texto e marcação opcional; itens de checklist aceitam período Manhã/Tarde/Noite. Ambos aceitam `sharedWith` de usuários internos. Participantes autorizados editam conteúdo; criador/administrador controlam compartilhamento, propriedade e exclusão, respeitando capacidade e escopo de cliente.

## Portal — rotas existentes

Gestão autenticada: `GET/PUT /clients/:id/portal`; PUT recebe email, slug, enabled, areas. Áreas: aprovações, agenda, andamento, mensagens, arquivos, serviços, faturas. Retorna convite quando habilitado. Mensagens da agência: `POST /clients/:id/portal/messages` com body.

Público: `GET/POST /portal/invite/:token` (POST recebe password), `POST /portal/login` (email/password), `POST /portal/logout`. Com cookie próprio: `GET /portal/data`, `POST /portal/messages`, `POST /portal/approvals/:id/decision` e `GET /portal/files/:id`. Cada acesso verifica cliente ativo e áreas autorizadas.


## Produção e paridade — adições de 14/11/2026

Prefixo `/api`:

- `GET/POST /records/taskTypes`, `GET/PUT/DELETE /records/taskTypes/:id`: cadastro de tipos de demanda, com `title` (até 80), `color` hexadecimal e versão na edição/exclusão. Requer capacidade production ou approval para consulta/gestão, observadas as permissões de escrita do papel. Nome duplicado ou edição antiga recebe 409; tipo em uso não pode ser excluído.
- Registros `tasks` aceitam `workTypeId` UUID ou vazio. A relação é validada pelo servidor e por chave estrangeira no PostgreSQL. Não substituir `kind` por esse campo.
- Configuração de `/views` aceita `kind` (Post/Demanda/vazio), `sort` (board/client/title/due/scheduled) e `workTypeId` (UUID/vazio), além dos filtros existentes. A configuração continua pertencendo ao usuário.
- Projetos aceitam `color` hexadecimal e `icon` do repertório em `shared/projectAppearance.js`; a capa anterior continua compatível. Squads usam o repertório ampliado de ícones sem descartar valores antigos.
- `/portal/data` mantém projeção de `calendarPosts` separada da revisão: permissão agenda sozinha não devolve descrição/anexos de aprovação. Visões Mês/Semana/Lista são calculadas no frontend a partir desses dados autorizados.
- O formulário de pedido do portal limita novas descrições a 2000 caracteres na UI; o contrato existente de `/portal/requests` permanece compatível com até 10000. Reenvio usa a mesma chave UUID para evitar duplicatas.


## Continuação: gestão do portal — 14/11/2026

`POST /clients/:id/portal/revoke-sessions` encerra sessões após autorizar capacidade clientData e acesso ao cliente. `GET /clients/:id/portal` acrescenta activeSessions e campos de estado/datas, sem hashes. Login aceita remember; troca de senha preserva a persistência. Durante primeiro acesso, /portal/data retorna identidade mínima e mustChangePassword; demais rotas protegidas, exceto /portal/password, recebem 428. Senha provisória definida pela agência marca a pendência; ativação por convite define senha pessoal. Propostas aceitam archived boolean; /share recusa arquivadas e link público retorna410 enquanto arquivadas. Detalhes e limites: GESTAO_PORTAL_PRIMEIRO_ACESSO_2026-11-14.md.

## Pessoas, onboarding e PDFs — continuação de 14/11

Contrato detalhado e limites: pessoas/onboarding/comercial (histórico no workspace de origem; conferir código atual).

- `GET/POST /clients/:id/portal/people`; `PATCH /clients/:id/portal/people/:personId`; `POST /clients/:id/portal/people/:personId/invite`. Escrita exige clientData, escopo do cliente e papel autorizado; editar/gerar convite exige version. Payload: name, email, enabled, areas e password opcional. Cadastro sem senha pode retornar convite de uso único; não persistir o token em logs.
- `/portal/data` acrescenta personName. Áreas são intersectadas com o painel principal; notas privadas pertencem à identidade; mensagens têm autoria individual.
- CRUD `/records/onboardingTemplates` e `/records/onboardings` com templateId e etapas copiadas. Itens aceitam ownerId/dueDate; modelos guardam sectors.
- Contratos aceitam sourceMode Modelo/PDF e sourcePdfId validado contra o anexo do próprio registro. `GET /portal/contracts/:id/pdf` exige sessão, área serviços, cliente correspondente e situação elegível.
- Modelos de proposta aceitam headerContent/content/footerContent, sanitizados; composição não inclui notes interno.

## Links e configurações — 16/11/2026

- `POST /records/:resource/:id/share` reutiliza o endereço válido por padrão. `rotate:true` solicita troca explícita; `DELETE` revoga. Recursos permitidos são definidos no servidor, incluindo roteiros e planejamento editorial; isso não abre compartilhamento arbitrário de qualquer módulo.
- A listagem de aprovações (bootstrap) inclui `decidedByTeam`, verdadeiro quando a decisão foi registrada por um usuário da equipe (Aprovar pela agência).
- `POST /approvals/:id/link/copy` recupera o link existente; `/link` mantém renovação explícita. Tokens recuperáveis são cifrados; a consulta pública usa hash.
- `POST /public/share/:token/review`: roteiro/planejamento, `version`, `name`, `decision` e `reason` quando houver ajustes. Mudança de resposta usa `previousDecisionId`; conflito retorna409. `GET /records/:resource/:id/reviews` fornece histórico autorizado.
- `GET/PUT /workspace-settings/:key`: `brand`, `agencyAutomation`, `captionDefaults`, `teamStructure`, `clientManual`; escrita administrativa e controle `version`. Ver MAPA_CONFIGURACOES_2026-11-16.md.
- `PATCH /users/:id/employment`: setor/cargo e datas de admissão/aniversário, administrativo.
- `GET /settings/export?clientId=`: projeção de dados de negócio e manifesto de anexos, sem tabelas de autenticação/cofre; frontend monta ZIP JSON/CSV.
- `GET /auth/two-factor`; `POST /auth/two-factor/setup` com senha; `/confirm` com código; `DELETE /auth/two-factor` com senha e fator. Login aceita `otp`. TOTP/backup não devem aparecer em logs.
- Aceite de proposta pode devolver `entryFormUrl`, gerado de cópia independente do formulário ativo configurado pela agência. Nenhum envio externo é implícito.

## Recompensas, planejamento e consulta de contrato — 16/11

Referência detalhada: entrega e limites (histórico no workspace de origem; conferir código atual).

- GET `/rewards`; PUT `/rewards/config` administrativo e versionado; POST `/rewards/redeem` com prizeId/requestId; PATCH `/rewards/redemptions/:id` administrativo com version/status. Replays do mesmo requestId precisam da mesma pessoa/prêmio; pontos, saldo, estoque e devoluções são calculados no servidor.
- `editorialPlans.planning` validado por planningSchema; `planningDefaults` administrativo e versionado. Apresentação pública remove seções/ideias privadas e ownerId.
- `/records/contracts/:id/share` habilitado para contrato disponibilizado ao cliente. Consulta pública usa projeção de campos; GET `/public/share/:token/document` verifica token, estado do contrato e PDF vinculado. Não há assinatura pública neste endpoint.
- Contrato com includeManual copia título/conteúdo da configuração no início da inclusão; edição posterior do modelo não altera o documento já criado.

## Etiquetas, eventos e assinatura por link — continuação de16/11

Detalhamento e limites: relatório da rodada (histórico no workspace de origem; conferir código atual).

- GET/POST `/labels/:resource`; PUT `/labels/:resource/:id` com name/color/version. Módulo precisa possuir campo tagList; escrita exige autorização de edição do recurso. Catálogo compartilhado por módulo, independente da classificação já salva em registros. Não faz migração global silenciosa de nomes.
- Solicitação: GET/POST/DELETE `/contracts/:id/signing`. POST usa version, clientName, clientEmail e agencyUserId; bloqueia mudança do documento enquanto ativo. DELETE cancela somente solicitações ativas.
- Agência: POST `/contracts/:id/signing/agency`, exige sessão do usuário indicado. Cliente: GET/POST `/public/contract-sign/:token`. POST usa name/email/document/consent=true/documentHash/requestId. GET `/public/contract-sign/:token/document` entrega PDF pertencente ao snapshot e com hash correspondente.
- Assinado no sistema é estado gerado pelo servidor quando as duas partes registram consentimento; CRUD direto não pode atribuí-lo. Não há verificação por código nesta modalidade. Exigência de código configurada impede fallback com503.
- Revisão de planejamento: sectionKey opcional no POST `/public/share/:token/review`. Respostas são isoladas por seção e versão; seção oculta é recusada. Histórico autenticado inclui sectionKey.
- Entradas estruturadas do planejamento aceitam percent opcional0–100; identificadores duplicados na seção são recusados.
# Gestão de pessoas pelo cliente (17/11/2026)

Sessão independente do portal, autenticada por senha, permissão efetiva `acessos` e primeiro acesso concluído. Links diretos não autorizam estes endpoints.

| Método/rota | Contrato |
|---|---|
| GET `/api/portal/people` | Pessoas adicionais, áreas concedíveis e disponibilidade de e-mail; sem senhas ou tokens armazenados |
| POST `/api/portal/people` | `name`, `jobTitle`, `email`, `enabled`, `areas`; retorna pessoa e convite de uso único |
| PATCH `/api/portal/people/:id` | Mesmo formulário mais `version`; revoga sessões e convites pendentes do destinatário |
| DELETE `/api/portal/people/:id` | `{version}`; remoção lógica, preservando autoria histórica |
| POST `/api/portal/people/:id/invite` | `{version,sendEmail?}`; rotaciona convite, envio opcional somente com Resend configurado |

Erros: 403 para senha/escopo insuficiente; 404 para pessoa alheia/titular; 409 para versão antiga ou convite de pessoa inativa; 422 para limite de 30 pessoas; 503 para envio externo indisponível. Mutação revalida autoridade sob transação. Não registrar URLs bearer retornadas.

## Nota de apontamento de horas — 17/11/2026

`PATCH /api/time-entries/:id` mantém `startedAt`, `endedAt`, `reason` e aceita `note` opcional (texto até2000 caracteres). Ausência preserva nota; string vazia limpa. Mesma autorização de correção de horas: sessão administrativa/membro com capacidade Timesheet, dono do apontamento ou administrador, nunca perfil somente leitura. Antes/depois inclui nota em `time_entry_history`; validação de intervalo permanece. Migração32 acrescenta coluna sem apagar registros. Bootstrap projeta nota nos apontamentos já autorizados; CSV local a inclui.

## Confirmar a senha de uma sessão por link

`POST /api/portal/confirm-password`, corpo estrito `{password}` até200 caracteres. Exige sessão direta ativa e senha pessoal da mesma conta, aplica limite de tentativas, troca cookie/session token e mantém a duração configurada. Não aceita e-mail/ID de destino. Erros:401 para senha/sessão inválida,409 se já autenticada por senha,428 para primeiro acesso pendente,422 para payload inválido. A área liberada continua limitada às permissões atuais do titular e da pessoa. Auditoria `portal_password_confirmed` sem senha ou token.

## Datas da agência

`GET/POST /api/records/specialDates` lista e cria datas. `GET/PUT/DELETE /api/records/specialDates/:id` consulta, edita ou remove um cadastro. Edição e exclusão exigem a versão atual. O recurso usa a capacidade `holidays` e integra o bootstrap dos perfis autorizados. Perfis somente leitura não gravam.

Campos editáveis incluem `title` até 160 caracteres, `date` em AAAA-MM-DD, `repeat` com os valores `Nenhuma`, `Semanal`, `Mensal`, `Anual`, `repeatUntil` opcional e `notes` até 2.000 caracteres. O limite final é inclusivo e igual ou posterior ao início. Ocorrências são calculadas a partir do cadastro da série.

## Drive da equipe no Google (01/12/2026)

Rotas em `server/agencyDrive.js`, descritas em [Google Workspace](GOOGLE_WORKSPACE.md). Respostas de erro:

- 403: sem capacidade `drive`, perfil somente leitura numa escrita, ou quem não é administrador tentando conectar ou desconectar.
- 409: Drive da agência não conectado, ou acesso expirado.
- 503: credenciais OAuth ou do seletor ausentes.
- 404: item fora da pasta do app.
- 422: identificador ou corpo inválido.

`GET /api/integrations/google` passou a trazer `agencyDrive: {configured, connected, expired, email, rootName, connectedAt}`. Em `GET /api/storage/usage`, `largest[]` ganhou `origin` (`attachment` ou `drive`); para o Drive, `recordId` é a pasta, usada no link "Abrir" (`/app/arquivos?pasta=`).

## Social · Meta (01/12/2026, fase 1)

Rotas em `server/socialMeta.js`. Os tokens nunca saem do servidor e ficam cifrados com AES-256-GCM, cada um com seu contexto.

| Método/rota | Finalidade |
|---|---|
| GET /api/social/config | Se a Meta está configurada, versão e permissões por fase. Administrador vê o redirect e o que falta |
| POST /api/social/oauth/meta/start | `{clientId, mode: meta\|facebook}`. Devolve a URL do diálogo da Meta com `config_id` e estado de uso único (10 min, ligado à sessão) |
| GET /api/social/oauth/meta/callback | Valida o estado, troca o código no servidor, pede o token longo, confere permissões e descobre Páginas e Instagram. Redireciona para `/app/social?aba=contas&meta=…` |
| GET /api/social/connections/:id/assets | Páginas e Instagram da autorização (sem tokens), com o cliente que já usa cada ativo |
| POST /api/social/accounts | `{connectionId, items:[{network, id}]}` liga os ativos ao cliente. 409 se o ativo é de outro cliente; 422 se não veio na autorização |
| GET /api/social/accounts | Contas dos clientes visíveis, sem credenciais |
| POST /api/social/accounts/:id/check | Verifica perfil, cota de publicação e permissões na Graph API (`appsecret_proof`); 190 vira "Reconectar" |
| DELETE /api/social/accounts/:id | Desconecta (409 se houver publicação agendada). Sem contas, a conexão e o token são apagados |
| POST /api/social/meta/deauthorize | Público, `signed_request` assinado com o segredo do app: marca as contas como "Reconectar" e apaga os tokens |
| POST /api/social/meta/data-deletion | Público, `signed_request`: apaga conexões e contas e devolve `{url, confirmation_code}` |
| GET /api/public/social/deletion/:code | Situação do pedido de exclusão |
| GET /api/public/agency-privacy | Nome e e-mail da agência para `/privacidade` |

## Social · publicação, métricas e comentários (02/12/2026, fases 2 a 4)

Rotas em `server/socialPublishing.js` e `server/socialInsights.js`; regras por rede em `shared/socialRules.js`. Conferidas com a Graph API simulada; nenhuma chamada real à Meta foi feita.

| Rota | O que faz |
|---|---|
| GET /api/social/assets?clientId= · POST /api/social/assets/:clientId · GET /api/social/assets/:id/file · DELETE /api/social/assets/:id | Mídia do cliente: JPEG ou PNG até 10 MB e MP4 até 20 MB, com o conteúdo conferido. Não apaga mídia usada em publicação |
| GET /api/social/posts · GET /api/social/posts/:id | Publicações com destinos, mídia e avisos de comentários |
| POST /api/social/posts | `{clientId, accountIds, caption, captions, format, media:[{id,alt}], firstComment, collaborators, scheduledAt}`. `scheduledAt` nulo publica agora. Com `postId` e `version`, salva alterações do que ainda não saiu |
| POST /api/social/targets/:id/publish-now · cancel · reschedule · resolve | Ações por conta. `resolve` (`published` ou `failed`) só vale para "Resultado incerto" |
| GET /api/public/social/media/:token | Entrega a mídia à Meta: token aleatório, guardado como hash, válido por 2 horas |
| GET /api/social/metrics?accountId=&days= · POST /api/social/accounts/:id/sync | Série diária e por publicação; atualização sob demanda (uma a cada 2 minutos) |
| GET /api/social/targets/:id/comments · POST …/comments/:comment/:action | Lê na Meta; `reply`, `hide`, `show` e `delete` só em comentários daquela publicação |
| POST /api/social/accounts/:id/subscribe | Inscreve a Página nos avisos de comentários |
| GET e POST /api/social/meta/webhook | Verificação por `META_WEBHOOK_VERIFY_TOKEN` e eventos assinados (`X-Hub-Signature-256`), sem repetição. Guarda só identificadores |

Estados do destino: Agendado → Em processamento → Publicado, Falhou, Resultado incerto ou Cancelado.
- A marca de envio é gravada **antes** do pedido de publicar. Rede fora, 5xx, resposta sem identificador ou interrupção viram "Resultado incerto", sem nova tentativa automática.
- Falha passageira antes do envio volta para a fila (até 5 passagens).
- Horário perdido por mais de 6 horas vira "Falhou": não sai atrasado sozinho.
- O registro em Social não muda de status, de cliente nem é excluído com destino agendado ou incerto.

`GET /api/health` passa a informar `storage` (`ok` ou `unavailable`).

## Social · login do próprio Instagram (02/12/2026)

Em `server/socialInstagram.js`. Usa `graph.instagram.com` e não precisa de Página.

| Rota | O que faz |
|---|---|
| POST /api/social/oauth/instagram/start | `{clientId}`. Devolve a URL de `www.instagram.com/oauth/authorize`, com `force_reauth`, estado de uso único (10 min) e quatro permissões `instagram_business_*` |
| GET /api/social/oauth/instagram/callback | Troca o código, pede o token de 60 dias e liga a conta ao cliente. Volta com `meta=instagram`, `taken`, `scope`, `cancelled`, `invalid` ou `failed` |

O token fica cifrado na conta e é renovado pelo agendador a 20 dias do vencimento; se vencer, a conta vira "Reconectar". Publicação, métricas, comentários, avisos e exclusão de dados usam as rotas já existentes.

Com `INSTAGRAM_CONFIG_ID`, `start` abre o **login unificado** da Meta (`facebook.com/dialog/oauth`, `prompt=login`) e o retorno leva ao seletor de contas (`meta=connected`). Sem ele, vale o login direto descrito acima.

## Social · biblioteca e métricas por postagem (02/12/2026)

| Rota | O que faz |
|---|---|
| GET /api/social/library?accountId=&days= | Postagens da conta (do sistema e de fora) com a última medição, público e resultado da última coleta |
| GET /api/social/items/:id | Uma postagem com a evolução por dia |
| GET /api/social/items/:id/comments e POST …/:comment/:action | Comentários de qualquer postagem da biblioteca |

## Autenticação · login (03/12/2026)

`POST /api/auth/login` aceita `{email, password, otp?, remember?}`. Resposta 401 com `needsCode: true` pede o código do autenticador.

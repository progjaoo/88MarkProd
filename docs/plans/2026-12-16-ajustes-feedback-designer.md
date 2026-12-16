# Ajustes do feedback do designer — Implementation Plan

> **Para o executor:** REQUIRED SUB-SKILL: usar `superpowers:executing-plans` para implementar tarefa por tarefa, com TDD e revisão entre tarefas.

**Goal:** Corrigir os 5 comportamentos relatados pelo designer: fechamento de post caindo em Demandas, Agenda abrindo em Minha agenda, filtro de clientes escondido no menu, capa do Canva não usada como imagem do post e descrição aparecendo na aprovação do cliente.

**Architecture:** Ajustes pontuais em roteamento/estado de UI, apresentação da Agenda, sanitização de aprovação no servidor/portal e resolução de capa de link no servidor. Sem alterar identidade visual, tokens ou regras de negócio fora dos fluxos citados.

**Tech Stack:** React 19 + TypeScript + React Router, Express/PostgreSQL, `node:test`, BrowserOS Neo, Docker local (`127.0.0.1:8089`).

---

## Brainstorming — entendimento e decisões

**Entendimento**
- Posts são tarefas (`kind === 'Post'`) e aprovações de posts são revisadas em `/app/aprovacoes`.
- Links externos/notificações de tarefas apontam para `/app/demandas?item=<taskId>`; ao abrir um post por esse caminho, fechar o modal remove só `item` e revela Demandas.
- A Agenda usa `?escopo=agencia` para o escopo da agência; sem parâmetro cai em Minha agenda.
- O filtro de cliente existe, mas só é renderizado quando `filters` é ativado pelo menu “Mais opções da agenda”.
- A `Arte pronta` aceita imagens e links; links não entram em `previewId` nem em `approvalPreviewFile`, por isso o post com link do Canva fica “Sem prévia de mídia”.
- O snapshot de aprovação guarda `description` e `caption`; as telas do cliente exibem os dois.

**Assumptions**
- QA apenas no Docker local e dados fictícios (`Post QA — lançamento no Instagram`, `Cliente Fictício QA`); produção apenas leitura no BrowserOS.
- Nada é publicado/deployado nem migrado em produção sem pedido explícito.
- A descrição interna continua visível para a equipe; a restrição é somente no material do cliente.
- Preservar tokens, Geist, Lucide, componentes (`SelectMenu`, etc.) e layout existente.

**Decision Log**
1. **Post em contexto próprio:** links/notificações de tarefas `Post` passam a abrir em `/app/aprovacoes?post=<taskId>`; fechar limpa `post` e permanece em Aprovação Social. Em Demandas, `close()` devolve à rota de origem quando há `location.state.from`. Links copiados de post também viram `/app/aprovacoes?post=`.
2. **Agenda:** sem `escopo` explícito o padrão é `agencia`; “Minha agenda” grava `escopo=pessoal`. O filtro “Filtrar por cliente” fica sempre visível em `.ag-filters`; o menu passa a controlar só a busca textual.
3. **Aprovação do cliente:** `kind === 'Post'` mostra somente título, mídia/links e **Legenda**; `description` é removida também nas respostas públicas/portal para não trafegar briefing interno. Aprovações de `Demanda` mantêm o comportamento atual.
4. **Capa do Canva:** `POST /api/records/tasks/:id/attachment-links` (role `final`) tenta resolver a capa e gravá-la como anexo de imagem `role='final'`, ligado ao link por `source_attachment_id`. `createApprovalRound` também resolve capas pendentes antes do snapshot. Como o fetch direto do Canva retornou **HTTP 403/challenge** no spike (tanto `canva.link` quanto `/screen`), haverá fallback: provedor opcional `LINK_COVER_ENDPOINT` e, sem ele, aviso claro mantendo o link e permitindo usar “Adicionar capa”. A capa importada entra na prévia do card e no material de aprovação.

---

## Evidências (BrowserOS + código)

| # | Evidência | Causa localizada |
|---|---|---|
| 1 | Produção e local: `/app/aprovacoes` fecha normal, mas abrir via `/app/demandas?item=<post>` e fechar deixa `/app/demandas` (medido `scrollY=325`, origem `449`). Notificações locais/produção usam `href="/app/demandas?item=..."`. | `server/records.js`, `comments.js`, `portal.js`, `powerUps.js` geram link de Demandas; `Demands.close()` só remove `item`; `Approvals` não lê `?post=`. |
| 2 | Produção e local: botão “Minha agenda” com `aria-pressed="true"` e “Agência” `false` em `/app/agenda`. | `Agenda.tsx`: `const agency=params.get('escopo')==='agencia'`. |
| 3 | Produção e local: `Filtrar por cliente` ausente do DOM; só existe `Mais opções da agenda`. | `Agenda.tsx`: `SelectMenu` do cliente está dentro de `{filters&&...}`; toggle “Buscar e filtrar” no `ActionMenu`. |
| 4 | Produção: post “Elaine de Jesus” tem `files: []`, `links: ["https://canva.link/ttreyeftfznqdtj"]`, card “Sem prévia de mídia”. Local: “Post QA” `files: []`, `links: ["https://example.com/arte-post-qa.png"]`. | `workflows.js` e SQL de `previewId` ignoram anexos com `url`; `approvalPreviewFile` só olha `snapshot.files`. |
| 5 | Local: `/portal/revisao/...` mostra `Arte 1080x1350 com a foto do produto.` antes de `Legenda Chegou a nova coleção!...`. Produção: snapshot de “Elaine de Jesus” tem `description` preenchida. | `PublicApproval.tsx`, `PortalApprovals.tsx`, `PublicLink.tsx` renderizam `snapshot.description`; `publicSnapshot` e query do portal repassam o campo. |

---

### Task 1: Abrir post em Aprovação Social e fechar sem cair em Demandas

**Files:**
- Modify: `app/src/pages/Approvals.tsx`
- Modify: `app/src/pages/Notifications.tsx`
- Modify: `app/src/pages/Demands.tsx`
- Modify: `app/src/components/TaskEditor.tsx` (ação “Copiar link da demanda”)
- Test: `tests/ui-guidelines.test.js`

**Step 1: Teste de fonte (falhando)**

Adicionar em `tests/ui-guidelines.test.js`:
```js
sourceTest('post profundo abre em Aprovação Social e fecha sem cair em Demandas', async () => {
  const approvals = await readFile(new URL('app/src/pages/Approvals.tsx', root), 'utf8');
  assert.match(approvals, /params\.get\('post'\)/, 'Approvals não lê ?post=');
  const notifications = await readFile(new URL('app/src/pages/Notifications.tsx', root), 'utf8');
  assert.match(notifications, /\/app\/aprovacoes\?post=/, 'notificação de post ainda aponta para Demandas');
  const demands = await readFile(new URL('app/src/pages/Demands.tsx', root), 'utf8');
  assert.match(demands, /location\.state\?\.from|location\.state\.from/, 'Demands.close não devolve à origem');
});
```

**Step 2:** Rodar `node --test tests/ui-guidelines.test.js` → FAIL.

**Step 3: Implementar**
- `Approvals.tsx`:
  - trocar `const [params]=useSearchParams();` por `const [params,setParams]=useSearchParams();`.
  - criar `closeEditing`: `setEditing(null); if(params.has('post')) setParams(p=>{const n=new URLSearchParams(p);n.delete('post');return n;},{replace:true});`.
  - criar efeito que, quando `params.get('post')` existir e `editing` estiver vazio, acha a task `kind==='Post'` em `data.records.tasks`; se houver aprovação da task abre via `edit(approval)` (caminho `ApprovalPostEditor`), senão `setEditing(task)` (caminho `RecordModal`). Se a task não existir, apenas remove `post`.
  - usar `onClose={closeEditing}` nos dois modais de edição.
- `Notifications.tsx`: importar `useLocation`; em `useNoticeActions` ler `location`. Em `open(n)`: capturar `taskId` de `/app/demandas?item=...`; se a task em `data.records.tasks` tiver `kind === 'Post'`, navegar para `/app/aprovacoes?post=<id>` (sem state.from); para os demais links, `navigate(n.href,{state:{from:location.pathname+location.search}})`.
- `Demands.tsx`: importar `useLocation`/`useNavigate`; em `close()`, se `location.state?.from` existir, `navigate(location.state.from,{replace:true})`; senão manter remoção de `item`.
- `TaskEditor.tsx`: em “Copiar link da demanda”, gerar `/app/aprovacoes?post=<id>` quando `saved.kind==='Post'`, mantendo `/app/demandas?item=<id>` para demandas.

**Step 4:** `node --test tests/ui-guidelines.test.js` → PASS.

**Step 5: BrowserOS**
- Local: abrir `/app/aprovacoes?post=66e664ec-964e-46aa-a266-4d5a1898cd7f`, fechar pelo X/Cancelar → URL final `/app/aprovacoes`, sem `/app/demandas`, sem salto de scroll.
- Clicar em notificação local de tarefa comum (se houver) a partir de outra tela e fechar → volta à rota de origem.
- Commit: `fix: keep post editor in approvals context`.

---

### Task 2: Agenda com Agência como padrão e filtro de clientes fixo

**Files:**
- Modify: `shared/agenda.js`
- Modify: `app/src/pages/Agenda.tsx`
- Modify: `app/src/agenda.css` (somente se necessário para wrap/alinhamento)
- Test: `tests/agenda.test.js`, `tests/ui-guidelines.test.js`

**Step 1: Testes (falhando)**

Em `tests/agenda.test.js`, importar `agendaScopeFromSearch` de `../shared/agenda.js` e testar:
```js
assert.equal(agendaScopeFromSearch(new URLSearchParams('')), 'agencia');
assert.equal(agendaScopeFromSearch(new URLSearchParams('escopo=agencia')), 'agencia');
assert.equal(agendaScopeFromSearch(new URLSearchParams('escopo=pessoal')), 'pessoal');
```
Em `tests/ui-guidelines.test.js`:
```js
sourceTest('agenda tem filtro de cliente fixo e escopo padrão agência', async () => {
  const agenda = await readFile(new URL('app/src/pages/Agenda.tsx', root), 'utf8');
  assert.match(agenda, /agendaScopeFromSearch/);
  assert.match(agenda, /Filtrar por cliente/);
  assert.doesNotMatch(agenda, /filters&&<><input[^]*?Filtrar por cliente/, 'filtro de cliente ainda está dentro do toggle');
});
```

**Step 2:** Rodar os dois testes → FAIL (função inexistente / padrão atual).

**Step 3: Implementar**
- `shared/agenda.js`:
```js
export function agendaScopeFromSearch(params){
  return params.get('escopo')==='pessoal'?'pessoal':'agencia';
}
```
- `Agenda.tsx`: `const scope=agendaScopeFromSearch(params); const agency=scope==='agencia';`
  - botão “Minha agenda”: `aria-pressed={scope==='pessoal'}` e `onClick={()=>update({escopo:'pessoal',pessoa:''})}`.
  - botão “Agência”: `aria-pressed={agency}` e `onClick={()=>update({escopo:'agencia'})}`.
  - menu “Mais opções da agenda”: manter toggle só da busca (rótulo `Buscar na agenda` / `Ocultar busca`), removendo “Buscar e filtrar” como esconderijo do filtro.
  - `.ag-filters`: renderizar sempre, com `<SelectMenu label="Filtrar por cliente" .../>` fixo para os dois escopos; em Agência acrescentar “Filtrar por pessoa”; o input de busca só entra quando `filters` estiver ligado.
- `agenda.css`: manter `.ag-filters{display:flex;gap:10px;flex-wrap:wrap}`; adicionar apenas ajuste de largura/empilhamento se o select quebrar no mobile.

**Step 4:** `node --test tests/agenda.test.js tests/ui-guidelines.test.js` → PASS.

**Step 5: BrowserOS**
- Produção (leitura) antes/depois via local: em `/app/agenda`, “Agência” `aria-pressed=true` por padrão; `Filtrar por cliente` visível sem abrir menu; clicar “Minha agenda” mostra `escopo=pessoal`; filtro continua funcionando.
- Commit: `fix: default agenda to agency and keep client filter visible`.

---

### Task 3: Cliente vê apenas a legenda (sem descrição) em aprovação de post

**Files:**
- Modify: `shared/approvalPresentation.js`
- Modify: `app/src/components/PublicApproval.tsx`
- Modify: `app/src/components/PortalApprovals.tsx`
- Modify: `app/src/pages/PublicLink.tsx`
- Modify: `server/index.js` (`publicSnapshot`)
- Modify: `server/portal.js` (query de approvals)
- Test: `tests/approval-presentation.test.js`, `tests/api.test.js`, `tests/ui-guidelines.test.js`

**Step 1: Testes (falhando)**

Em `tests/approval-presentation.test.js`, importar `approvalClientDescription`:
```js
assert.equal(approvalClientDescription({kind:'Post',description:'briefing interno'}), '');
assert.equal(approvalClientDescription({kind:'Demanda',description:'conteúdo da demanda'}), 'conteúdo da demanda');
```
Em `tests/ui-guidelines.test.js`, verificar que `PublicApproval.tsx`, `PortalApprovals.tsx` e `PublicLink.tsx` usam `approvalClientDescription` (ou helper equivalente) em vez de renderizar `snapshot.description` cru.
Em `tests/api.test.js`, no teste de aprovação existente, cobrir:
- Post com `description` + `caption` → GET público (`/public/approval/<token>`) e resposta do portal retornam snapshot sem `description` e com `caption`.
- Demanda com `description` → `description` permanece.

**Step 2:** Rodar `node --test tests/approval-presentation.test.js` e `node --test --test-name-pattern=aprovação tests/api.test.js` → FAIL.

**Step 3: Implementar**
- `shared/approvalPresentation.js`:
```js
export function approvalClientDescription(snapshot={}){
  return (snapshot.kind||'Demanda')==='Post'?'':(snapshot.description||'');
}
```
- `PublicApproval.tsx`: substituir `<RichContent value={snapshot.description}/>` por `const description=approvalClientDescription(snapshot); ... {description&&<RichContent value={description}/>}`; manter bloco de Legenda apenas quando `snapshot.caption`.
- `PortalApprovals.tsx`: usar `approvalClientDescription(selected.snapshot)` no lugar de `selected.snapshot.description`.
- `PublicLink.tsx`: no bloco de fallback de aprovação, usar o mesmo helper (não renderizar descrição de Post).
- `server/index.js`: em `publicSnapshot`, após remover `responseDestinations`, adicionar `if(publicSnapshot.kind==='Post') delete publicSnapshot.description;`.
- `server/portal.js`: na query de `out.approvals`, trocar `a.snapshot-'responseDestinations' AS snapshot` por `CASE WHEN a.snapshot->>'kind'='Post' THEN a.snapshot-'responseDestinations'-'description' ELSE a.snapshot-'responseDestinations' END AS snapshot` (manter Demanda inalterada).

**Step 4:** `node --test tests/approval-presentation.test.js tests/ui-guidelines.test.js` → PASS; suíte de API relevante → PASS.

**Step 5: BrowserOS**
- Local `/portal/direto/<token>` → `/portal/aprovacoes` → revisão do “Post QA”: não aparece “Arte 1080x1350 com a foto do produto.”; aparece só “Legenda Chegou a nova coleção!…”, mídia e ações.
- Conferir que aprovação de Demanda fictícia ainda mostra o conteúdo/descrição.
- Commit: `feat: hide internal post description from client approval copy`.

---

### Task 4: Importar capa do link do Canva como imagem do post

**Files:**
- Create: `server/linkCover.js`
- Modify: `server/index.js` (rota `attachment-links`, `buildApp({fetchImpl})`, import `linkCover`)
- Modify: `server/schema.sql` + `server/db.js` (coluna `attachments.source_attachment_id`, FK `ON DELETE CASCADE`)
- Modify: `server/workflows.js` (`createApprovalRound` resolve capas pendentes e inclui capas no snapshot)
- Modify: `app/src/components/TaskEditor.tsx` (feedback de `coverId`/`coverWarning`)
- Modify: `.env.example`, `docs/DEPLOY.md` (opcional `LINK_COVER_ENDPOINT`)
- Test: `tests/link-cover.test.js`, `tests/api.test.js`, `tests/ui-guidelines.test.js`

**Step 1: Testes (falhando)**

`tests/link-cover.test.js` (mock de `fetch`):
- `extractMetaImage` acha `og:image` e `twitter:image` em ordem de atributos variada, decodifica `&amp;` e resolve URL relativa.
- `resolveLinkCover` aceita `canva.link`/`canva.com` (com redirect), baixa imagem `image/png|jpeg|webp`, rejeita host fora de `*.canva.com`/`*.canva.link`/`*.canva.ai` e trata 403/challenge retornando `null`.
- Falha de rede/timeout não lança; retorna `null`.

Em `tests/api.test.js`, com `buildApp({fetchImpl: (...args) => mockFetch(...args)})`:
- criar task Post, `POST /api/records/tasks/<id>/attachment-links` com link Canva e role `final` → 201 com `coverId`; `detail.attachments` contém imagem `role='final'` com `source_attachment_id` do link; `bootstrap` do task retorna `previewId` igual ao `coverId`; ao enviar aprovação, `snapshot.files` contém a capa.
- quando o fetch falha/retorna 403, link é criado (201), sem capa, com `coverWarning`, sem quebrar task.
- deletar o link remove a capa por cascade (se o endpoint de exclusão for usado).

Em `tests/ui-guidelines.test.js`: `TaskEditor.tsx` lê `coverWarning`/usa toast de aviso.

**Step 2:** `node --test tests/link-cover.test.js` → FAIL (arquivo/função não existe).

**Step 3: Implementar**
- `server/linkCover.js`:
  - `isCanvaLink(url)`, `isAllowedCanvaHost(host)`, `extractMetaImage(html, baseUrl)`.
  - `resolveLinkCover(url,{fetchImpl=fetch,timeoutMs=8000,providerUrl})`: valida `http/https`; segue até 5 redirects manualmente validando host; se resposta for imagem (`content-type` imagem + limite 8 MB) retorna `{buffer,mime}`; se HTML, extrai `og:image`/`twitter:image`/`link[rel=image_src]`, valida host permitido e baixa imagem; se falhar/403 e `providerUrl` existir, chama `GET providerUrl?url=<encoded>` aceitando body imagem ou JSON `{url}`; nunca lança para fora.
- `server/db.js`: próxima migração idempotente (versão 40):
```sql
ALTER TABLE attachments ADD COLUMN IF NOT EXISTS source_attachment_id uuid REFERENCES attachments(id) ON DELETE CASCADE;
```
  adicionar a coluna também em `server/schema.sql` (instalação nova).
- `server/index.js`:
  - `export async function buildApp({runMigrations=true,fetchImpl=globalThis.fetch}={})`.
  - na rota `POST /api/records/:resource/:id/attachment-links`, guardar `record`/nome; após inserir o link, se `resource==='tasks'`, `role==='final'` e `isCanvaLink(body.url)`, chamar helper que busca capa, grava arquivo em `uploadDir` com `randomUUID()` e insere linha em `attachments` (`role='final'`, `name:'Capa — '+name`, `mime`, `size`, `source_attachment_id=linkId`, `url=NULL`); se falhar, `coverWarning`. Retornar `{ok:true,id,coverId:cover?.id||null,coverWarning}`.
  - opcional: se `task.data.mediaIds` for array, não alterar versão da task; a inclusão em aprovação é tratada no `workflows.js`.
- `server/workflows.js`: em `createApprovalRound`, antes de carregar `files`/`finalLinks`, chamar `ensureFinalLinkCovers(db, user, taskId)` para links finais Canva sem capa; selecionar `source_attachment_id` em `files`; se `task.mediaIds` for array, acrescentar ids de arquivos com `source_attachment_id` aos `selectedIds` para a capa constar no snapshot; manter resto igual.
- `TaskEditor.tsx`: na resposta do POST de link, se `coverWarning` mostrar `data.toast(result.coverWarning)`; se `coverId`, toast “Link anexado e capa importada.”; manter fallback da capa manual existente (“Adicionar capa”/“Trocar capa”).
- `.env.example`/`docs/DEPLOY.md`: documentar `LINK_COVER_ENDPOINT` opcional (GET `?url=...` → imagem ou JSON `{url}`), explicando que o fetch direto do Canva pode receber 403/challenge e que sem provedor o app mantém o link e orienta a adicionar capa manualmente.

**Step 4:** `node --test tests/link-cover.test.js tests/ui-guidelines.test.js` → PASS; `.\scripts\test.ps1` → PASS.

**Step 5: BrowserOS local**
- Com mock/provider local: anexar link em Arte pronta de um post de QA → aparece capa no card/lista e na prévia da aprovação; capa é imagem do post.
- Sem provider (link Canva real bloqueado): link é salvo, aviso aparece, “Adicionar capa” continua funcional e o post não fica quebrado.
- Commit: `feat: resolve Canva cover for final post links`.

---

### Task 5: Verificação final e registro

**Files:**
- Modify: `PROGRESS.MD`
- Modify: `replica/recon.md` (registro curto; sem tokens/dados sensíveis)

**Steps**
1. Matriz BrowserOS local: `/app/agenda` (Agência padrão + filtro fixo), `/app/aprovacoes?post=<id>` (fechar sem Demandas), `/portal/aprovacoes` revisão do Post QA (só legenda), card/aprovação com capa importada; conferir 1440 e 390 sem overflow novo.
2. Rodar `.\.scripts\test.ps1`, `npm --prefix app run build`, `npm --prefix app run lint`.
3. Copiar `app/dist` para o container local e revalidar no BrowserOS; não fazer deploy nem push.
4. Registrar decisões e evidências resumidas em `PROGRESS.MD` e `replica/recon.md`.
5. Commit: `docs: record designer feedback fixes` (somente se autorizado).

---

## Pronto quando

- Fechar um post aberto por notificação/link não termina em `/app/demandas`; o post abre em Aprovação Social e fecha permanecendo lá (ou volta à origem em Demandas).
- `/app/agenda` abre em **Agência** por padrão e o filtro de clientes está sempre visível, fora do menu de três pontos.
- Aprovação de **Post** no link público e no portal mostra somente a legenda; descrição interna não aparece nem trafega nas respostas do cliente; aprovação de **Demanda** preservada.
- Link de Arte pronta do Canva gera imagem de capa do post quando a capa é acessível (direto ou via `LINK_COVER_ENDPOINT`); se bloqueado, o link permanece salvo com aviso e fallback de capa manual.
- Testes, build e lint limpos; nada publicado em produção.

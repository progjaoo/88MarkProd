# Auditoria de componentes — plano de implementação

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Corrigir as não conformidades de acessibilidade, foco, inputs, imagens e movimento encontradas na auditoria de 10/12/2026 sem alterar a identidade visual, os tokens ou a composição do 88MarkPro.

**Architecture:** As correções ficam nos CSS e componentes existentes; nenhuma biblioteca nova é introduzida. Um único arquivo `tests/ui-guidelines.test.js` concentra verificações de código-fonte para cada tarefa, e cada tarefa é validada também no BrowserOS Neo usando o mesmo papel, dados fictícios e larguras de 1440/768/390 px.

**Tech Stack:** React 19 + TypeScript + Vite 8; CSS próprio e Lucide; Node 24 + `node:test`; Docker Compose local em `http://127.0.0.1:8089`; BrowserOS Neo.

---

## Global Constraints

- Não mudar a cara do sistema: manter tokens, cores, tipografia, ícones Lucide, raios, hierarquia, posicionamento e estados atuais.
- Não criar novo design system, novo tema, nova biblioteca de UI ou componente de imagem substituto.
- Não publicar em produção; trabalhar somente na release local e no banco local.
- Toda correção de cor usa variáveis existentes (`--accent`, `--line`, `--bg`, `--text`) ou adiciona override somente no tema escuro.
- Cada tarefa: escrever teste vermelho → implementar mínimo → ver verde → build/lint → commit.
- Fonte da auditoria: `docs/GUIDELINES_INTERFACE.md`, `docs/PARIDADE_FRONT_API.md`, `docs/MAPEAMENTO_MASCARAS_MODAIS.md` e Web Interface Guidelines obtidos em 10/12/2026.

## Base de referência

- BrowserOS: overflow horizontal `0` em 390px e 1024px nas telas `/app`, Demandas, Agenda, Clientes, Configurações, Meu Dia, Social, Social/Novo, Financeiro/Lançamentos e Aprovações. Esse resultado deve continuar `0` após cada tarefa.
- Achados confirmados por varredura de código e/ou DOM: foco removido, fontes <16px no mobile, imagens sem dimensões e sem lazy loading, lista de aprovações sem limite, e-mails sem `spellCheck=false`, alvos de drag/drop sem teclado, lacunas de `prefers-reduced-motion`, contraste escuro e flex sem `min-width:0`.

---

## Tarefa 1 — Restaurar indicadores de foco

**Files:**
- Modify: `app/src/components/TaskComposer.css:267`
- Modify: `app/src/pages/CommercialCRM.css:43`
- Modify: `app/src/pages/FinanceWorkspace.css:22`
- Modify: `app/src/components/PortalUI.css:7`
- Modify: `app/src/pages/CanvasParity.css:53`
- Modify: `app/src/components/ReferenceUI.css:1`
- Modify: `app/src/components/TaskAttachments.css:17,75`
- Modify: `app/src/pages/NotesWorkspace.css:1`
- Modify: `app/src/components/TeamStructure.css:18`
- Test: `tests/ui-guidelines.test.js` (criar)

**Step 1: Escrever o teste que falha**

```js
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const forbidden = [
  ['app/src/components/TaskComposer.css', 'box-shadow:none!important'],
  ['app/src/pages/CommercialCRM.css', 'outline:none!important'],
  ['app/src/pages/FinanceWorkspace.css', 'outline:none'],
  ['app/src/components/PortalUI.css', 'outline:none'],
  ['app/src/pages/CanvasParity.css', 'outline:none'],
  ['app/src/components/ReferenceUI.css', 'outline:0'],
  ['app/src/pages/NotesWorkspace.css', 'outline:1px solid var(--line)'],
  ['app/src/components/TeamStructure.css', 'outline:0']
];

test('não remove o indicador de foco sem substituto visível', async () => {
  for (const [file, snippet] of forbidden) {
    const css = await readFile(new URL(file, root), 'utf8');
    assert.ok(!css.includes(snippet), `${file} ainda contém ${snippet}`);
  }
});
```

**Step 2: Rodar e confirmar falha**

Run: `node --test tests/ui-guidelines.test.js`
Expected: FAIL com `TaskComposer.css ainda contém box-shadow:none!important`.

**Step 3: Implementar mínimo**

- Substituir os blocos de remoção por `:focus-visible{outline:2px solid var(--accent);outline-offset:2px}` ou pelo anel já usado em `workspace.css:3`.
- Onde a remoção era necessária por desenho (ex.: `.ref-date input`), manter a remoção apenas no `input` e preservar `:focus-within` no contêiner com `outline:2px solid var(--accent)`.
- Para botões revelados no hover (`TaskAttachments.css:17,75`), acrescentar o mesmo seletor ao `:focus-within` do item.
- Para `.ref-options>button:focus-visible`, trocar o indicador apenas por fundo por `outline:2px solid var(--accent)`.

**Step 4: Verificar**

Run: `node --test tests/ui-guidelines.test.js`
Expected: PASS.

Run: `npm --prefix app run build`
Expected: PASS.

BrowserOS: abrir Demandas e Configurações/Perfil, navegar só com Tab, conferir anel visível no campo de título, campos de valor, link “Pular para o conteúdo” e ações de anexo. Repetir em 390px.

**Step 5: Commit**

```bash
git add tests/ui-guidelines.test.js app/src/components/TaskComposer.css app/src/pages/CommercialCRM.css app/src/pages/FinanceWorkspace.css app/src/components/PortalUI.css app/src/pages/CanvasParity.css app/src/components/ReferenceUI.css app/src/components/TaskAttachments.css app/src/pages/NotesWorkspace.css app/src/components/TeamStructure.css
git commit -m "fix: restore visible focus indicators without changing visual identity"
```

---

## Tarefa 2 — Fontes de input legíveis no mobile

**Files:**
- Modify: `app/src/workspace.css:3`
- Modify: `app/src/agenda.css:1`
- Modify: `app/src/components/PortalAccessRefined.css:1`
- Modify: `app/src/components/PortalNotesRefined.css:1`
- Modify: `app/src/components/PortalPassword.css:1`
- Test: `tests/ui-guidelines.test.js`

**Step 1: Teste vermelho**

```js
test('inputs usam pelo menos 16px em telas estreitas', async () => {
  const css = await readFile(new URL('app/src/workspace.css', root), 'utf8');
  assert.match(css, /@media\s*\(max-width:\s*767px\)[\s\S]*input,select,textarea[\s\S]*font-size:\s*16px/);
});
```

**Step 2: Rodar**
Run: `node --test tests/ui-guidelines.test.js`
Expected: FAIL.

**Step 3: Implementar mínimo**

Em `workspace.css`, dentro do `@media (max-width:767px)` existente, acrescentar:

```css
input, select, textarea { font-size: 16px; }
```

Nos quatro arquivos locais, sobrescrever as regras de 12/13/14px apenas dentro do mesmo breakpoint, sem alterar o tamanho visual em desktop:

```css
@media (max-width: 767px) {
  .ag-window input,
  .portal-access input,
  .portal-check-fields input,
  .portal-password-body input { font-size: 16px; }
}
```

**Step 4: Verificar**

Run: `node --test tests/ui-guidelines.test.js`
Expected: PASS.

BrowserOS: em 390px, abrir Social/Novo e Configurações/Perfil; usar `evaluateInPage` para confirmar `getComputedStyle(el).fontSize >= 16px` em todos os inputs, selects e textareas. Repetir overflow em 390/1024.

**Step 5: Commit**

```bash
git add tests/ui-guidelines.test.js app/src/workspace.css app/src/agenda.css app/src/components/PortalAccessRefined.css app/src/components/PortalNotesRefined.css app/src/components/PortalPassword.css
git commit -m "fix: prevent iOS zoom by keeping mobile inputs at 16px"
```

---

## Tarefa 3 — Dimensionar imagens e carregar abaixo da dobra com lazy loading

**Files:**
- Modify: arquivos com `<img>` listados na auditoria, prioridade: `app/src/pages/Clients.tsx:27`, `ClientDetail.tsx:49`, `Drive.tsx:106`, `MyDay.tsx:69`, `components/ProductionSidebar.tsx:31`, `components/TaskAttachmentRow.tsx:36`, `components/PortalCalendar.tsx:13`, `components/PortalApprovals.tsx:37`, `components/ApprovalPostEditor.tsx:101`, `components/AgendaBooking.tsx:82`
- Test: `tests/ui-guidelines.test.js`

**Step 1: Teste vermelho**

```js
test('imagens declaram dimensões e loading', async () => {
  const {readdir} = await import('node:fs/promises');
  const {join} = await import('node:path');
  const dir = new URL('../app/src', import.meta.url).pathname;
  const files = [];
  async function walk(p) {
    for (const e of await readdir(p, {withFileTypes: true})) {
      const full = join(p, e.name);
      if (e.isDirectory()) await walk(full);
      else if (/\.tsx$/.test(e.name)) files.push(full);
    }
  }
  await walk(dir);
  for (const file of files) {
    const src = await readFile(file, 'utf8');
    for (const m of src.matchAll(/<img\b[^>]*>/g)) {
      assert.match(m[0], /\bwidth=/, `${file}: img sem width`);
      assert.match(m[0], /\bheight=/, `${file}: img sem height`);
      assert.match(m[0], /\bloading=/, `${file}: img sem loading`);
    }
  }
});
```

**Step 2: Rodar**
Run: `node --test tests/ui-guidelines.test.js`
Expected: FAIL no primeiro `<img>` sem `width`.

**Step 3: Implementar mínimo**

Para cada `<img>`, usar o tamanho já aplicado pelo CSS:

```tsx
<img src={apiUrl('/attachments/'+c.coverId+'/image')} alt="" width={320} height={120} loading="lazy" />
```

Imagens do primeiro viewport (avatar da sidebar, logo) recebem `loading="eager"`, mantendo `width`/`height`. Não trocar classes, `object-fit`, nem moldura.

**Step 4: Verificar**
Run: `node --test tests/ui-guidelines.test.js` → PASS.
BrowserOS: conferir que cards, sidebar e portal mantêm exatamente o mesmo tamanho e posição antes/depois em 1440/390.

**Step 5: Commit**

```bash
git add tests/ui-guidelines.test.js app/src
git commit -m "fix: reserve image space and lazy-load below-fold images"
```

---

## Tarefa 4 — Limitar renderização da lista de aprovações

**Files:**
- Modify: `app/src/pages/Approvals.tsx:134,212-214,217`
- Test: `tests/ui-guidelines.test.js`

**Step 1: Teste vermelho**

```js
test('lista de aprovações usa contenção para listas grandes', async () => {
  const src = await readFile(new URL('app/src/pages/Approvals.tsx', root), 'utf8');
  assert.match(src, /approval-tile[\s\S]*content-visibility:\s*auto|contentVisibility/);
});
```

**Step 2: Rodar**
Expected: FAIL.

**Step 3: Implementar mínimo**

No CSS já usado pelo tile de aprovação, acrescentar:

```css
.approval-tile { content-visibility: auto; contain-intrinsic-size: auto 96px; }
```

Não alterar ordem, rótulos, contadores nem ações. Se a equipe preferir virtualização real depois, registrar como pendência separada; esta tarefa resolve o risco de renderização sem nova dependência.

**Step 4: Verificar**
Run: `node --test tests/ui-guidelines.test.js` → PASS.
BrowserOS: Aprovações com dados fictícios; conferir contadores e rolagem em 1440/390.

**Step 5: Commit**

```bash
git add tests/ui-guidelines.test.js app/src/pages/Approvals.tsx app/src/pages/ApprovalsParity.css
git commit -m "fix: contain large approval list rendering"
```

---

## Tarefa 5 — E-mail sem correção ortográfica e drag com alternativa de teclado

**Files:**
- Modify: `app/src/pages/Access.tsx:26-29`
- Modify: `app/src/pages/Agenda.tsx:180`
- Modify: `app/src/pages/Clients.tsx:27`
- Modify: `app/src/components/AgencyDrivePanel.tsx:85`
- Modify: `app/src/pages/CanvasLibrary.tsx:61`
- Test: `tests/ui-guidelines.test.js`

**Step 1: Teste vermelho**

```js
test('campos de e-mail desligam spellcheck', async () => {
  for (const file of ['app/src/pages/Access.tsx', 'app/src/pages/Agenda.tsx']) {
    const src = await readFile(new URL(file, root), 'utf8');
    assert.match(src, /type="email"[\s\S]{0,160}spellCheck=\{false\}|spellCheck=\{false\}[\s\S]{0,160}type="email"/);
  }
});

test('alvos de drop não são os únicos meios de mover item', async () => {
  for (const file of ['app/src/pages/Clients.tsx', 'app/src/components/AgencyDrivePanel.tsx', 'app/src/pages/CanvasLibrary.tsx']) {
    const src = await readFile(new URL(file, root), 'utf8');
    assert.ok(/onKeyDown|aria-label="Mover|role="button"/.test(src), `${file}: drop sem alternativa`);
  }
});
```

**Step 2: Rodar**
Expected: FAIL.

**Step 3: Implementar mínimo**

- Acrescentar `spellCheck={false}` aos inputs de e-mail em `Access.tsx` e ao campo de convidados em `Agenda.tsx`.
- Manter o `onPaste` de convidados: ele separa endereços e é intencional.
- Para cada drop target, acrescentar `tabIndex={0}`, `role="button"`, `aria-label` específico e `onKeyDown` que abre o mesmo seletor/destino usado pelo clique; não criar novo botão visível.

**Step 4: Verificar**
Run: `node --test tests/ui-guidelines.test.js` → PASS.
BrowserOS: mover cliente/pasta/card por teclado usando o mesmo destino do arraste, sem mudar o visual.

**Step 5: Commit**

```bash
git add tests/ui-guidelines.test.js app/src/pages/Access.tsx app/src/pages/Agenda.tsx app/src/pages/Clients.tsx app/src/components/AgencyDrivePanel.tsx app/src/pages/CanvasLibrary.tsx
git commit -m "fix: email spellcheck and keyboard alternatives for drop targets"
```

---

## Tarefa 6 — Respeitar prefers-reduced-motion de forma central

**Files:**
- Modify: `app/src/workspace.css:3`
- Test: `tests/ui-guidelines.test.js`

**Step 1: Teste vermelho**

```js
test('movimento reduzido é respeitado globalmente', async () => {
  const css = await readFile(new URL('app/src/workspace.css', root), 'utf8');
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*animation:\s*none[\s\S]*transition:\s*none/);
});
```

**Step 2: Rodar**
Expected: FAIL.

**Step 3: Implementar mínimo**

Acrescentar ao final de `workspace.css`, sem apagar as regras específicas já existentes:

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; transition-duration: 0.01ms !important; }
}
```

Isso cobre os arquivos sem guard próprio (`production.css`, `CanvasParity.css`, `Drive.css`, `MyDayReference.css`, `ApprovalsParity.css`, `DemandsParity.css`, `TaskComposer.css`, `TaskAttachments.css`, `Services.css`, `ServiceTable.css`, `WorkspaceSettingsPanels.css`, `agenda.css`) sem alterar aparência no modo normal.

**Step 4: Verificar**
Run: `node --test tests/ui-guidelines.test.js` → PASS.
BrowserOS: simular `prefers-reduced-motion: reduce` via CDP `Emulation.setEmulatedMedia` e conferir que o app continua legível e sem animação.

**Step 5: Commit**

```bash
git add tests/ui-guidelines.test.js app/src/workspace.css
git commit -m "fix: honor reduced motion across all components"
```

---

## Tarefa 7 — Contraste escuro e truncation de flex filhos

**Files:**
- Modify: `app/src/workspace.css:3`
- Modify: `app/src/pages/production.css:15,20`
- Modify: `app/src/components/TaskComposer.css:130`
- Modify: `app/src/components/WorkspaceSettingsPanels.css:1`
- Modify: `app/src/pages/Services.css:4`
- Modify: `app/src/pages/FinanceRegisters.css:2`
- Modify: `app/src/pages/CommunicationParity.css:1`
- Modify: `app/src/components/ReferenceUI.css:1`
- Test: `tests/ui-guidelines.test.js`

**Step 1: Teste vermelho**

```js
test('cores fixas claras têm override no tema escuro', async () => {
  const files = ['app/src/workspace.css', 'app/src/pages/production.css', 'app/src/components/TaskComposer.css'];
  for (const file of files) {
    const css = await readFile(new URL(file, root), 'utf8');
    assert.match(css, /\[data-theme=dark\]/);
  }
});

test('filhos flex de texto podem encolher', async () => {
  const files = ['app/src/components/WorkspaceSettingsPanels.css', 'app/src/pages/Services.css', 'app/src/pages/FinanceRegisters.css', 'app/src/pages/CommunicationParity.css'];
  for (const file of files) {
    const css = await readFile(new URL(file, root), 'utf8');
    assert.match(css, /min-width:\s*0/);
  }
});
```

**Step 2: Rodar**
Expected: FAIL.

**Step 3: Implementar mínimo**

- Adicionar override `[data-theme=dark]` para `.danger`, `.error`, `.avatar`, `.client-photo-avatar`, `.task-switch-row`, usando apenas tokens `--bg`, `--bg3`, `--text` e uma variante mais clara do accent já existente.
- Acrescentar `min-width:0` aos filhos flex listados; adicionar `scroll-padding-top` ao modal sticky em `ReferenceUI.css` para não cobrir o elemento focado.
- Manter os botões desabilitados com a aparência atual no tema claro; só corrigir contraste no escuro.

**Step 4: Verificar**
Run: `node --test tests/ui-guidelines.test.js` → PASS.
BrowserOS: alternar tema claro/escuro nas telas afetadas; conferir que a composição, raio, espaçamento e hierarquia permanecem idênticos e que nenhuma linha quebra.

**Step 5: Commit**

```bash
git add tests/ui-guidelines.test.js app/src/workspace.css app/src/pages/production.css app/src/components/TaskComposer.css app/src/components/WorkspaceSettingsPanels.css app/src/pages/Services.css app/src/pages/FinanceRegisters.css app/src/pages/CommunicationParity.css app/src/components/ReferenceUI.css
git commit -m "fix: dark contrast and flex truncation without restyling"
```

---

## Tarefa 8 — Verificação final e registro

**Files:**
- Modify: `PROGRESS.MD`
- Modify: `docs/PARIDADE_FRONT_API.md` (apenas se alguma conclusão alterar status existente)

**Step 1: Rodar a suíte completa**
Run: `.\scripts\test.ps1`
Expected: `tests 265+`, `fail 0`, `EXIT=0`.

**Step 2: Build, lint e pacote**
Run: `npm --prefix app run build`
Run: `npm --prefix app run lint`
Run: `npm run check:package`
Expected: PASS; lint sem erros; nenhum artefato privado.

**Step 3: BrowserOS final**
- Repetir medição de overflow 390/1024 nas 10 telas da base; esperado `delta=0`.
- Repetir a verificação de foco por Tab e computed font-size dos inputs.
- Repetir a inspeção de `prefers-reduced-motion` via CDP.

**Step 4: Registrar**
Append em `PROGRESS.MD` com data, IDs de arquivo, evidências por ambiente e pendências. Não reescrever seções antigas.

**Step 5: Commit**

```bash
git add PROGRESS.MD docs/PARIDADE_FRONT_API.md
git commit -m "docs: record component compliance audit results"
```

---

## Pronto quando

- Todos os testes `tests/ui-guidelines.test.js` passam.
- `npm test`, build, lint e `check:package` passam.
- BrowserOS confirma `overflow=0` em 390/1024 nas 10 telas, foco visível, inputs com 16px no mobile e tema escuro legível.
- A identidade 88MarkPro está visualmente inalterada: mesmos tokens, ícones, hierarquia e composição.
- Nada foi publicado em produção e `PROGRESS.MD` registra a execução sem apagar conteúdo anterior.

## Execução (2026-12-10)

- [x] Tarefa 1 — indicadores de foco. Commits `22431bb` e `ef9bdd5`; spec ✅; qualidade ✅.
- [x] Tarefa 2 — fontes de input em 16px no mobile. Commits `8d62fe9` e `f9db36c`; spec ✅; qualidade ✅.
- [x] Tarefa 3 — dimensões e lazy loading de imagens. Commit `d11c180` (amend de `a868dafa`); spec ✅ (v3); qualidade pendente.
- [x] Tarefa 4 — contenção da lista de aprovações. `content-visibility:auto` em `.approval-tile`.
- [x] Tarefa 5 — spellCheck e alternativas de teclado para drag/drop.
- [x] Tarefa 6 — prefers-reduced-motion central.
- [x] Tarefa 7 — contraste escuro e min-width:0.
- [x] Tarefa 8 — verificação final e registro. Overflow 0 em 390/1024; reduced-motion ativo.

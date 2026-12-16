# Ajustes visuais, calendários e responsividade mobile — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Corrigir a sobreposição da seção Perfil (Configurações), padronizar os calendários restantes ao novo padrão de data e deixar as telas de senha/convite e o Portal do cliente responsivos e utilizáveis em 390px.

**Architecture:** Mudanças de CSS/TSX pontuais sobre os componentes existentes (`DatePicker`, `SignaturePicker`, `PortalCalendar`, `CalendarView`, `Agenda`, telas `AccessShell`/`Portal*`), mantendo tokens e identidade. Cada tarefa tem teste de fonte/unitário e verificação no BrowserOS em 390 e 1440.

**Tech Stack:** React 19 + TypeScript, CSS com tokens, Lucide, `node:test`, BrowserOS Neo (local `127.0.0.1:8089`).

---

## Brainstorming — análise

**Entendimento**
- **Imagem 1 (Configurações → Perfil):** a assinatura pessoal invade o campo “Senha atual”. Medido no BrowserOS: em 720px as colunas do `.form-grid` têm 138,8px; em 1024/1440 têm 125,2px; o gatilho `.personal-signature-trigger` tem **211px** (largura mínima do texto “Administrador” em 26px) → sobreposição de 72–86px sobre o campo vizinho e sobre a dica.
- **Calendários:** o `DatePicker` foi atualizado (dia/mês + rodapé), mas existem outros calendários com visual/comportamento antigos: `CalendarView` (ModulePage), `TaskSchedule`, `EditorialPlanning`, `Agenda` (mês), `AgendaBooking` (público), `PortalCalendar` (tabela com `min-width:650px`), `AgendaSpecialDates`, `DemandApprovalViews`.
- **Mobile — senhas/convites:** `/convite/:token` em 390px não tem overflow e tem 3 controles (≥44px); `/portal` (login) também sem overflow. Ainda assim, faltam ajustes de altura/16px, empilhamento e alvo de toque nas variações (recuperação, convite do portal, troca de senha).
- **Mobile — Portal do cliente:** `/portal`, `/portal/aprovacoes` e `/portal/calendario` não têm overflow de página em 390px, mas o calendário usa tabela `min-width:650px` dentro de `.portal-month{overflow:auto}` (rolagem horizontal interna) e a revisão/aprovação precisa empilhar ações.

**Assumptions**
- Conta local logada (`Mosaico Labs`) e dados fictícios (`Cliente Fictício QA`) são suficientes para QA.
- Foram criados, só no ambiente local, um convite de equipe `qa-mobile-*@example.test` e um link direto do portal para medição — sem produção.
- Nada muda em regras de negócio ou permissões.

**Decision Log**
1. **Assinatura pessoal** ocupa a linha inteira do grid do Perfil (`grid-column:1/-1`) e o gatilho passa a truncar o texto (`min-width:0;overflow:hidden;text-overflow:ellipsis`) em vez de definir largura fixa.
2. **Calendários** convergem para o padrão do `DatePicker`: título em pílula, seleção laranja, “Hoje/Limpar” onde houver navegação; no mobile, tabela vira lista/agenda em vez de rolagem horizontal.
3. **Não** copiar código/assets de referência; apenas corrigir os componentes do 88MarkPro.

---

## Evidências (BrowserOS + código)

| Ponto | Medição/arquivo | Resultado |
|---|---|---|
| Perfil 720px | `.form-grid` 138,76×2 · `.personal-signature-trigger` 211px | sobreposição na coluna vizinha |
| Perfil 1024/1440 | `.form-grid` 125,17×2 · trigger 211px | sobreposição |
| Perfil 390px | 1 coluna, overflow 0 | ok, mas trigger 211px pode estourar em telas estreitas |
| Convite equipe `/convite/:token` 390 | 3 controles, altura mín. 44px, overflow 0 | estrutura ok; revisar detalhes |
| Portal login `/portal` 390 | 3 inputs, overflow 0 | ok; revisar teclado/zoom |
| Portal `/portal`, `/portal/aprovacoes` 390 | overflow 0 | ok; revisar revisão/aprovação |
| Portal calendário | `PortalParity.css: .portal-calendar-table{min-width:650px}` | rolagem horizontal interna |
| `EditorialPlanning` | `.planning-calendar` 7 colunas, célula min-height 140, sem regra mobile | espremido em 390 |
| `ModulePage` CalendarView | `.calendar-grid`/`.calendar-day` (workspace.css tem só ajustes parciais) | precisa padrão mobile |
| `Agenda` mês | `.ag-calendar`/`.ag-month-grid` (célula 95px no mobile) | ok; alinhar visual/pílula |
| `AgendaBooking` público | `.ag-public-calendar` | revisar 390 |
| `TaskSchedule` | `.task-calendar-grid` | revisar 390 |

---

### Task 1: Corrigir sobreposição em Configurações → Perfil (imagem 1)

**Files:**
- Modify: `app/src/pages/SettingsParity.css`
- Modify: `app/src/components/SignaturePicker.css`
- Test: `tests/ui-guidelines.test.js`

**Step 1: Teste de fonte**

```js
sourceTest('assinatura pessoal não invade o campo vizinho', async () => {
  const css = await readFile(new URL('app/src/pages/SettingsParity.css', root), 'utf8');
  assert.match(css, /\.settings-profile-personal \.form-grid>label:has\(\.personal-signature-picker\)\{grid-column:1\/-1\}/);
  const sig = await readFile(new URL('app/src/components/SignaturePicker.css', root), 'utf8');
  assert.match(sig, /\.personal-signature-trigger\{[^}]*min-width:0/);
  assert.match(sig, /\.personal-signature-trigger\{[^}]*overflow:hidden/);
});
```

**Step 2:** Rodar `node --test tests/ui-guidelines.test.js` → FAIL.

**Step 3: Implementar**

Em `SettingsParity.css`:
```css
.settings-profile-personal .form-grid>label:has(.personal-signature-picker){grid-column:1/-1}
```
Em `SignaturePicker.css`, no `.personal-signature-trigger` adicionar `min-width:0;overflow:hidden`, e garantir `.personal-signature-preview{min-width:0;max-width:100%;overflow:hidden;text-overflow:ellipsis}` já existente.

**Step 4:** `node --test tests/ui-guidelines.test.js`, build, lint.

**Step 5:** BrowserOS: em 390/720/1024/1440 medir que a sobreposição entre `.personal-signature-trigger` e o input de Senha atual é **0** e o overflow da página é 0.

**Step 6: Commit**

```bash
git add app/src/pages/SettingsParity.css app/src/components/SignaturePicker.css tests/ui-guidelines.test.js
git commit -m "fix: keep personal signature within its profile column"
```

---

### Task 2: Padronizar os calendários restantes

**Files:**
- Modify: `app/src/pages/ModulePage.tsx` (`CalendarView`)
- Modify: `app/src/components/TaskSchedule.tsx`
- Modify: `app/src/pages/EditorialPlanning.tsx` + `EditorialPlanning.css`
- Modify: `app/src/pages/Agenda.tsx` + `app/src/agenda.css`
- Modify: `app/src/pages/AgendaBooking.tsx` + `agendaBooking.css`
- Modify: `app/src/components/PortalCalendar.tsx` + `PortalParity.css`/`PortalCalendarRefined.css`
- Test: `tests/ui-guidelines.test.js`

**Padrão visual:** cabeçalho com pílula de mês/ano (como `DatePicker.css`), célula do dia atual/selecionado em `--accent`, ações “Hoje/Limpar” quando houver navegação, sem `select` nativo.

**Passos:**
1. Teste de fonte confirmando que os calendários usam as classes padrão (`.calendar-title`/`.ref-calendar-title` ou equivalentes) e não `<select>`/`type=date`.
2. **PortalCalendar**: em `max-width:600px`, trocar a tabela `min-width:650px` por lista/agenda (`.portal-calendar-agenda`) ou cartões por dia, preservando filtros e status.
3. **EditorialPlanning**: regra mobile `grid-template-columns:repeat(7,minmax(44px,1fr)); min-height:84px; overflow-x:auto` ou visão lista padrão abaixo de 600px.
4. **ModulePage CalendarView** e **TaskSchedule**: aplicar pílula de período, célula mínima 44px e empilhamento no mobile; “Hoje” em destaque.
5. **Agenda mês** e **AgendaBooking**: alinhar tipografia/raio/seleção ao `DatePicker`; manter legenda e grade.
6. Verificar em 390 que nenhum calendário cria overflow de página; aceitar rolagem horizontal só quando inevitável e com célula ≥44px.
7. BrowserOS 1440/390 + build/lint.

**Commit:** `style: align remaining calendars with the date picker and mobile`.

---

### Task 3: Responsividade mobile — senhas, convites e recuperação

**Files:**
- Modify: `app/src/pages/InviteAcceptance.tsx`
- Modify: `app/src/components/AccessShell.css`
- Modify: `app/src/pages/RecoveryAccess.tsx`
- Modify: `app/src/pages/PortalAccessRefined.css`, `app/src/components/PortalPassword.css`
- Test: `tests/ui-guidelines.test.js`

**Passos:**
1. Medir 390px em `/convite/:token`, `/forgot-password`, `/reset-password`, `/portal`, `/portal/convite/:token` (criar convite de portal local de QA se necessário).
2. Ajustes: card em coluna única abaixo de 1023px (já existe em `AccessShell.css`; revisar paddings), botões `width:100%` em ≤480px, inputs ≥48px/16px, textos de ajuda sem sobreposição, títulos 22–26px.
3. Garantir que o botão de mostrar senha tenha alvo ≥44px e não cubra o valor.
4. Teste de fonte para regras mobile e verificação BrowserOS (overflow 0, nenhum elemento > viewport).

**Commit:** `style: tune mobile layout for invite, recovery and portal passwords`.

---

### Task 4: Responsividade mobile — Portal do cliente (ver/aprovar)

**Files:**
- Modify: `app/src/pages/PortalParity.css`, `PortalWorkspace.css`, `PortalCalendarRefined.css`
- Modify: `app/src/components/PortalApprovals.tsx`, `PortalCalendar.tsx`, `PortalMedia.tsx`
- Modify: `app/src/pages/PortalAccessRefined.css`
- Test: `tests/ui-guidelines.test.js`

**Passos:**
1. Criar/abrir link direto local do `Cliente Fictício QA` em 390px e percorrer: Início, Aprovações, Calendário (mês/semana/lista), Revisão de uma aprovação (quando houver), Anotações e Mensagens.
2. **Aprovações/Revisão:** ações empilhadas e botões full-width em ≤600px; mídia sem cortar; status e justificativa legíveis.
3. **Calendário:** visão lista/agenda como padrão no mobile (ou tabela convertida em cartões), sem `min-width:650px` forçando rolagem horizontal.
4. **Navegação/filtros:** chips com wrap, barra superior compacta, alvos ≥44px.
5. Medir overflow 0 e conferir teclado/scroll; teste de fonte das regras.

**Commit:** `style: make client portal approvals and calendar mobile-first`.

---

### Task 5: Verificação final e registro

**Passos:**
1. Matriz BrowserOS 390/768/1440: Perfil (sem sobreposição), Convite equipe, Recuperação, Portal login, Portal Início/Aprovações/Calendário, Agenda, Planejamento, CalendarView.
2. `.\scripts\test.ps1`, `npm --prefix app run build`, `npm --prefix app run lint`.
3. Registrar em `PROGRESS.MD` e atualizar `replica/recon.md` (sem dados sensíveis; remover/ignorar tokens de QA).
4. Commit: `docs: record visual and mobile fixes`.

---

## Pronto quando

- Imagem 1 corrigida: assinatura ocupa a linha inteira e não sobrepõe “Senha atual” em nenhum viewport.
- Todos os calendários seguem o padrão visual e funcionam em 390 sem overflow de página.
- Telas de senha/convite e Portal do cliente utilizáveis em 390 com alvos ≥44px e ações empilhadas.
- Testes, build e lint limpos; nada publicado.

# Paridade global de componentes com orkestrya.com.br — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Padronizar **todos os componentes de formulário** do 88MarkPro (data, hora, dinheiro, selects, texto, upload, switches, labels/ajuda/erro) com a aparência e o comportamento da referência `https://orkestrya.com.br`, sem copiar código ou assets.

**Architecture:** Uma rodada de `replica` de componentes (recon → design → build → test → diff) sobre os componentes já existentes (`DatePicker`, `TimePicker`, `MoneyField`, `SelectMenu`, `ModalLayout`). O tema e os tokens continuam os do 88MarkPro; o que muda são composição, métrica e estados. Nada de controle nativo (`<select>`, `input[type=date]`, `input[type=time]`).

**Tech Stack:** React 19 + TypeScript, CSS com tokens, Lucide, `node:test`, BrowserOS Neo (referência e clone), `replica/features.csv`.

---

## Brainstorming — Understanding Lock

**Entendimento**
- O usuário quer paridade **global de componentes**, não só a Agenda: o calendário é o exemplo mais visível, mas inputs, selects, dinheiro, hora e estados devem seguir o mesmo padrão.
- O 88MarkPro já eliminou `<select>` e `type="date"` (0 ocorrências). O que falta é **métrica, composição e estados** iguais aos da referência.
- A referência usa cartões/pílulas claros, fonte Geist, fundo `rgb(240,240,242)`, seleção laranja.

**Assumptions**
- A conta da referência é autorizada (recon já registrada em `replica/recon.md`).
- A paridade é visual/comportamental; dados e regras de negócio não mudam.
- Telas fora do produto (marketing/login) não entram.

**Não-objetivos**
- Copiar bundle, CSS, fontes proprietárias ou imagens da referência.
- Trocar o tema do 88MarkPro ou introduzir biblioteca de UI.
- Reimplementar fluxos de negócio.

**Decision Log**
1. **Visão de mês no calendário** substitui os dropdowns de mês/ano (pílula + grade 3×4), como na referência. Alternativa descartada: manter SelectMenu (funciona, mas diverge).
2. **Componente único de campo** (`.form-field`) para input/textarea/select/data/hora/dinheiro, com estados default/hover/focus/error/disabled.
3. **Um inventário de telas** (14 áreas) como fonte de verdade; o teste de fonte falha se aparecer controle nativo ou campo sem a classe padrão.

---

## Recon (referência × 88MarkPro)

| Componente | Referência | 88MarkPro | Ação |
|---|---|---|---|
| Calendário dia | pílula “Dezembro 2026”, grade 7, seleção circular laranja, rodapé Hoje/Limpar | dropdowns mês/ano, sem rodapé | refazer composição |
| Calendário mês | ano + grade 3×4, mês em pílula laranja | não existe | criar |
| Hora | popover próprio | TimePicker próprio | alinhar métrica |
| Dinheiro | pílula com R$, centavos | MoneyField | validar métrica/estados |
| Select | popover do design system | SelectMenu | validar métrica |
| Texto/textarea | pílula/raio 12–16, label muted | varia por tela | unificar |
| Upload | botão com ícone | `.file-label` | validar |
| Switch/checkbox | laranja no ativo | já usa `--accent` | validar |
| Estados | foco laranja, erro vermelho suave | varia | unificar |
| Mobile | cartões de borda a borda | já responsivo | validar 390 |

**Telas inventariadas:** Início/Overview, Meu Dia, Demandas (quadro, filtros, modal), Agenda (calendário, atividade, disponibilidade), Clientes (lista, editor, ficha), Comercial (funil, lead), Propostas, Contratos, Financeiro (visão, lançamentos, relatórios, contatos, categorias, contas), Social, Aprovações, Configurações (perfil, equipe, agência, modelos), Portal (notas/aprovação), Plano de Mídia, Comunicação, Acervo, Mapa Mental/Funil, Ferramentas.

---

### Task 1: Recon e design globais (replica)

**Files:**
- Modify: `replica/recon.md`
- Create: `replica/design-components.md`
- Modify: `replica/features.csv`

**Step 1:** No BrowserOS, percorrer as telas da referência e capturar cada componente nos estados **default, foco, preenchido, erro, desabilitado** em 1440/768/390 (sem copiar assets).
**Step 2:** Registrar tokens: altura (48 em modal, 42 em barra), raio (999 pílula, 12–16 textarea), cores (`--bg3`, `--line`, `--muted`, `--accent`), espaçamento de label/ajuda/erro.
**Step 3:** Adicionar `DSG-GLB-01`…`DSG-GLB-10` em `replica/features.csv` (`original=yes`, `clone=no`).
**Step 4:** Commit.

```bash
git add replica/recon.md replica/design-components.md replica/features.csv
git commit -m "docs: global component parity recon"
```

---

### Task 2: Calendário com visão de dia e mês

**Files:**
- Modify: `app/src/components/DatePicker.tsx`
- Modify: `app/src/components/DatePicker.css`
- Modify: `shared/dateInput.js`
- Test: `tests/date-input.test.js`, `tests/ui-guidelines.test.js`

**Step 1: Teste vermelho**

```js
// tests/date-input.test.js
import {shiftMonth} from '../shared/dateInput.js';
test('shiftMonth navega meses e anos', () => {
  assert.equal(shiftMonth('2026-01', -1), '2025-12');
  assert.equal(shiftMonth('2026-12', 1), '2027-01');
});
```

**Step 2:** `node --test tests/date-input.test.js` → FAIL.

**Step 3: Implementar**

- `shiftMonth(month, delta)` em `shared/dateInput.js`.
- `view: 'day'|'month'` no `DatePicker`.
- Cabeçalho: setas + `<button className="ref-calendar-title">` com “Dezembro 2026” (ou “2026” no modo mês).
- Modo mês: grade 3×4 (`Jan…Dez`), botão selecionado com `aria-pressed` e classe ativa.
- Rodapé: `Hoje` (laranja) e `Limpar` (muted), com borda tracejada.
- Mantém ISO internamente e `dd/mm/aaaa` na digitação.

**Step 4:** `node --test tests/*.test.js`, build, lint.

**Step 5:** BrowserOS: abrir, alternar dia↔mês, Hoje/Limpar, teclado.

**Step 6: Commit**

```bash
git add app/src/components/DatePicker.tsx app/src/components/DatePicker.css shared/dateInput.js tests/date-input.test.js tests/ui-guidelines.test.js
git commit -m "feat: calendar day and month views with footer parity"
```

---

### Task 3: Hora, dinheiro e selects com a mesma métrica

**Files:**
- Modify: `app/src/components/TimePicker.tsx`
- Modify: `app/src/components/MoneyField.tsx`
- Modify: `app/src/workspace.css`
- Test: `tests/money.test.js`, `tests/ui-guidelines.test.js`

**Passos:**
1. Unificar `.time-field`, `.money-field` e `.ref-select-trigger` em uma base `.form-control` (altura, raio, borda, fundo, foco).
2. `TimePicker`: linhas de 32 px, seleção laranja, rodapé igual ao calendário.
3. `MoneyField`: mesma altura/raio; foco laranja; `inputMode=numeric`.
4. Teste de fonte: os três componentes usam `var(--bg3)`, `var(--line)`, `var(--accent)`.
5. Commit: `style: unify time, money and select metrics`.

---

### Task 4: Inputs, textarea, upload e estados

**Files:**
- Modify: `app/src/workspace.css`
- Modify: `app/src/components/ModalLayout.css`
- Modify: `app/src/components/ReferenceUI.css`
- Test: `tests/ui-guidelines.test.js`

**Passos:**
1. `.form-grid` com `gap:16px`; label 13/500 `--muted`; ajuda 11–12 `--muted-2`; erro em bloco suave.
2. `input`, `textarea`, `.ref-select-trigger`, `.ref-date`, `.file-label`, `.ref-switch` com a mesma altura e foco.
3. `textarea` com raio 14 e `resize:vertical`.
4. Garantir que `.file-label` esconde o input nativo e mostra botão.
5. Teste de fonte: nenhum `<select>`/`type="date"`/`type="time"` (já 0) e os seletores acima presentes.
6. Commit: `style: standardize text fields upload and states`.

---

### Task 5: Layout de formulários e modais

**Files:**
- Modify: `app/src/components/ModalLayout.css`
- Modify: `app/src/workspace.css`
- Test: `tests/ui-guidelines.test.js`

**Passos:**
1. Padding lateral 32 (20 no mobile) em todo conteúdo de modal; rodapé de borda a borda.
2. Seções com título 15/600 e separador `--line`; espaço entre grupos 20–24.
3. Botões de formulário em pílula 999 (já existente) e alinhados à direita.
4. Teste de fonte para padding de modal e `.form-grid`.

---

### Task 6: Teste visual e diff (replica)

**Files:**
- Modify: `replica/features.csv`
- Modify: `replica/bugs.md`
- Modify: `replica/recon.md`

**Passos:**
1. `.\scripts\test.ps1` → `fail 0`; build/lint.
2. BrowserOS: matriz 1440/768/390 de Início, Demandas, Agenda, Clientes, Comercial, Financeiro, Configurações e um modal de cada.
3. Fechar `DSG-GLB-*` no `features.csv` com `clone=yes` e nota da evidência.
4. Registrar lacunas em `bugs.md`.
5. Commit: `docs: close global component parity in replica`.

---

## Pronto quando

- Calendário com dia/mês, pílula, seleção laranja e Hoje/Limpar.
- Hora, dinheiro, selects, inputs, textarea e upload com a mesma métrica e estados.
- Modais com padding/rodapé consistentes em 1440/768/390.
- `replica/features.csv` sem itens `DSG-GLB-*` abertos.
- Testes, build e lint limpos; nada publicado.

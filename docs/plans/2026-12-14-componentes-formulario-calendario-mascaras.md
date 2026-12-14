# Componentes de formulário: calendário, hora e valores — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Substituir os controles nativos que quebram a identidade (hora, mês/ano e valores) por componentes padronizados do design system, com máscara de dinheiro e sem dependências novas.

**Architecture:** Três componentes pequenos e reutilizáveis — `MoneyField` (máscara de centavos), `TimePicker` (hora/minuto em popover próprio) e o `DatePicker` existente passando a usar `SelectMenu` para mês/ano. A lógica de máscara fica em `shared/` (pura e testável); os componentes apenas renderizam com os tokens atuais.

**Tech Stack:** React 19 + TypeScript, CSS próprio com tokens (`--bg3`, `--line`, `--accent`), Lucide, `node:test`, `SelectMenu`/`Popover` de `app/src/components/ReferenceUI.tsx`.

---

## Diagnóstico (arquivos e sintomas)

| Sintoma | Onde | Causa |
|---|---|---|
| Lista azul de hora/minuto | `app/src/pages/Agenda.tsx:178` (`Início`/`Fim`), `app/src/components/PostingDate.tsx:6` | `<input type="time">` nativo |
| Lista azul no popover de disponibilidade | `app/src/components/AgendaAvailability.tsx:30` | `<select size={6}>` nativo |
| Mês/ano azuis no calendário | `app/src/components/DatePicker.tsx:20`, `DatePicker.css:3-6` | `<select>` nativo |
| Dinheiro sem máscara/limite | `LeadDetail.tsx:38`, `Contracts.tsx:33`, `FinanceEntryModal.tsx:33`, `FinanceCategories.tsx:20` | `<input type="number">` |
| Repetição de CSS de valor | `CommercialCRM.css:35`, `CommercialParity.css:30`, `FinanceWorkspace.css:19,43`, `FinanceRegisters.css:3` | 3 classes para o mesmo campo |

Não-objetivos: não trocar o tema, não mudar contratos de API, não introduzir biblioteca de máscara.

---

### Task 1: Máscara de dinheiro (TDD)

**Files:**
- Create: `shared/money.js`
- Test: `tests/money.test.js`

**Step 1: Write the failing test**

```js
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {moneyDigits, formatMoneyInput, parseMoneyInput} from '../shared/money.js';

test('moneyDigits guarda só números', () => {
  assert.equal(moneyDigits('R$ 1.234,56'), '123456');
  assert.equal(moneyDigits(''), '');
});

test('formatMoneyInput formata centavos e limita o inteiro', () => {
  assert.equal(formatMoneyInput('123456'), '1.234,56');
  assert.equal(formatMoneyInput('5'), '0,05');
  assert.equal(formatMoneyInput('0'), '0,00');
  assert.equal(formatMoneyInput('999999999999999'), '999.999.999,99');
});

test('parseMoneyInput devolve número', () => {
  assert.equal(parseMoneyInput('1.234,56'), 1234.56);
  assert.equal(parseMoneyInput(''), undefined);
});
```

**Step 2: Run test to verify it fails**

Run: `node --test tests/money.test.js`
Expected: FAIL — `Cannot find module .../shared/money.js`

**Step 3: Write minimal implementation**

```js
export const moneyDigits = (value = '') => String(value).replace(/\D/g, '').slice(0, 11);
export function formatMoneyInput(value = '') {
  const d = moneyDigits(value);
  if (!d) return '';
  const cents = d.padStart(3, '0');
  const int = cents.slice(0, -2).replace(/^0+(?=\d)/, '');
  const dec = cents.slice(-2);
  return int.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + dec;
}
export function parseMoneyInput(value = '') {
  const d = moneyDigits(value);
  if (!d) return undefined;
  return Number(d) / 100;
}
```

**Step 4: Run test to verify it passes**

Run: `node --test tests/money.test.js`
Expected: PASS (3/3)

**Step 5: Commit**

```bash
git add shared/money.js tests/money.test.js
git commit -m "feat: add centavos money mask"
```

---

### Task 2: `MoneyField`

**Files:**
- Create: `app/src/components/MoneyField.tsx`
- Modify: `app/src/components/CommercialParity.css` (classe única `.money-field`)

**Step 1: Write the failing UI-source test**

Em `tests/ui-guidelines.test.js`:

```js
sourceTest('campos de dinheiro usam MoneyField', async () => {
  for (const f of ['app/src/components/LeadDetail.tsx', 'app/src/pages/Contracts.tsx', 'app/src/pages/FinanceEntryModal.tsx', 'app/src/pages/FinanceCategories.tsx']) {
    const src = await readFile(new URL(f, root), 'utf8');
    assert.match(src, /MoneyField/, `${f}: valor sem MoneyField`);
  }
});
```

Run: `node --test tests/ui-guidelines.test.js` → FAIL.

**Step 2: Implementar o componente**

```tsx
import {moneyDigits, formatMoneyInput, parseMoneyInput} from '../../../shared/money.js';
export default function MoneyField({label, value, onChange, disabled, className = ''}:{label:string;value:number|undefined;onChange:(value:number|undefined)=>void;disabled?:boolean;className?:string}) {
  const display = value === undefined ? '' : formatMoneyInput(String(Math.round(value * 100)));
  return <span className={'money-field ' + className}>
    <span aria-hidden="true">R$</span>
    <input aria-label={label} inputMode="numeric" value={display} disabled={disabled} placeholder="0,00"
      onChange={e => onChange(parseMoneyInput(moneyDigits(e.target.value)))} />
  </span>;
}
```

CSS em `CommercialParity.css` (migrando as 3 classes):

```css
.money-field{display:flex;align-items:center;gap:8px;min-height:42px;padding:0 20px;border:1px solid var(--line);border-radius:999px;background:var(--bg3)}
.money-field>input{border:0!important;background:transparent!important;box-shadow:none!important;padding:0!important;min-height:0!important;min-width:0;font-size:14px;font-weight:500;text-align:left}
```

**Step 3: Substituir nos 4 arquivos**

- `LeadDetail.tsx:38`: trocar os dois `<span className="crm-money-field">…</span>` por `<MoneyField label="Valor mensal" value={value.amount} onChange={v=>set('amount',v)} disabled={busy||!canEdit}/>` e idem setup.
- `Contracts.tsx:33`: `<MoneyField label="Valor" value={form.amount} onChange={v=>set('amount',v??0)}/>`.
- `FinanceEntryModal.tsx:33`: `<MoneyField label="Valor em reais" value={value.amount} onChange={v=>set('amount',v)}/>`.
- `FinanceCategories.tsx:20`: `<MoneyField label="Meta mensal" value={value.monthlyGoal} onChange={v=>set('monthlyGoal',v)}/>`.

Manter `label` externo onde existe. Não alterar layout além da troca da classe.

**Step 4: Verificar**

`node --test tests/ui-guidelines.test.js`, `npm --prefix app run build`, `npm --prefix app run lint`.

**Step 5: Commit**

```bash
git add app/src/components/MoneyField.tsx app/src/components/CommercialParity.css app/src/components/LeadDetail.tsx app/src/pages/Contracts.tsx app/src/pages/FinanceEntryModal.tsx app/src/pages/FinanceCategories.tsx tests/ui-guidelines.test.js
git commit -m "feat: use MoneyField with centavos mask in forms"
```

---

### Task 3: `TimePicker` (substitui os nativos)

**Files:**
- Create: `app/src/components/TimePicker.tsx`
- Modify: `app/src/pages/Agenda.tsx:178`
- Modify: `app/src/components/AgendaAvailability.tsx:30`
- Modify: `app/src/components/PostingDate.tsx:6`
- Modify: `app/src/agendaBooking.css` (remover `.ag-time-columns select`)

**Step 1: Teste de fonte**

```js
sourceTest('horários usam TimePicker', async () => {
  for (const f of ['app/src/pages/Agenda.tsx', 'app/src/components/PostingDate.tsx']) {
    const src = await readFile(new URL(f, root), 'utf8');
    assert.ok(!src.includes('type="time"'), `${f}: input de hora nativo`);
    assert.match(src, /TimePicker/, `${f}: sem TimePicker`);
  }
  const av = await readFile(new URL('app/src/components/AgendaAvailability.tsx', root), 'utf8');
  assert.ok(!av.includes('size={6}'), 'AgendaAvailability: lista nativa');
});
```

**Step 2: Implementar**

```tsx
import {useState} from 'react';
import {Clock} from 'lucide-react';
import {Popover} from './ReferenceUI';
const hours = Array.from({length:24}, (_, i) => String(i).padStart(2,'0'));
const minutes = Array.from({length:12}, (_, i) => String(i*5).padStart(2,'0'));
export default function TimePicker({label, value, onChange, disabled}:{label:string;value:string;onChange:(value:string)=>void;disabled?:boolean}) {
  const [open,setOpen]=useState(false);
  const [h,m] = value ? value.split(':') : ['09','00'];
  const pick = (nh:string,nm:string) => { onChange(nh+':'+nm); };
  return <span className="time-field">
    <input aria-label={label} inputMode="numeric" maxLength={5} placeholder="hh:mm" value={value} disabled={disabled}
      onChange={e => { const d=e.target.value.replace(/\D/g,'').slice(0,4); const next=d.length>2?d.slice(0,2)+':'+d.slice(2):d; onChange(next); }} />
    <Popover label={'Escolher horário: '+label} className="time-trigger" disabled={disabled} open={open} onOpenChange={setOpen} trigger={<Clock size={14}/>}>
      <div className="time-picker">
        <div className="time-columns">
          <div><small>Hora</small>{hours.map(v=><button type="button" key={v} aria-pressed={v===h} onClick={()=>pick(v,m)}>{v}</button>)}</div>
          <div><small>Minuto</small>{minutes.map(v=><button type="button" key={v} aria-pressed={v===m} onClick={()=>pick(h,v)}>{v}</button>)}</div>
        </div>
        <footer><button type="button" onClick={()=>{onChange('');setOpen(false);}}>Limpar</button><button type="button" className="primary" onClick={()=>setOpen(false)}>Concluir</button></footer>
      </div>
    </Popover>
  </span>;
}
```

CSS (em `workspace.css` ou `ModalLayout.css`): `.time-field` igual ao campo pill; `.time-picker` com grid 2 colunas, `max-height:220px;overflow:auto`, botões com `border-radius:10px`, `[aria-pressed=true]{background:var(--accent);color:var(--accentText)}`.

**Step 3: Substituir**

- `Agenda.tsx` Início/Fim: `<TimePicker label="Início" value={value.startAt.slice(11)} onChange={t=>set('startAt',value.startAt.slice(0,10)+'T'+(t||'00:00'))}/>` e idem Fim.
- `PostingDate.tsx`: `<TimePicker label={timeLabel} value={time} onChange={v=>update(date,v)} disabled={disabled||!date}/>`.
- `AgendaAvailability.tsx`: o componente interno `AgendaTimeInput` passa a usar `TimePicker` no lugar do Popover com `<select size={6}>`.

**Step 4: Verificar** testes/build/lint + BrowserOS (Agenda e disponibilidade).

**Step 5: Commit**

```bash
git add app/src/components/TimePicker.tsx app/src/pages/Agenda.tsx app/src/components/PostingDate.tsx app/src/components/AgendaAvailability.tsx app/src/agendaBooking.css app/src/workspace.css tests/ui-guidelines.test.js
git commit -m "feat: replace native time inputs with TimePicker"
```

---

### Task 4: Mês/ano do calendário via SelectMenu

**Files:**
- Modify: `app/src/components/DatePicker.tsx:20`
- Modify: `app/src/components/DatePicker.css:3-6`

**Step 1: Teste de fonte**

```js
sourceTest('calendário não usa select nativo', async () => {
  const src = await readFile(new URL('app/src/components/DatePicker.tsx', root), 'utf8');
  assert.ok(!/<select/.test(src), 'DatePicker com select nativo');
  assert.match(src, /SelectMenu/);
});
```

**Step 2: Implementar**

No header do calendário, trocar os dois `<select>` por:

```tsx
<div className="ref-calendar-period">
  <SelectMenu label="Mês" value={String(monthIndex)} options={monthNames.map((name,index)=>({value:String(index),label:name}))} onChange={v=>setCalendarPeriod(year,Number(v))}/>
  <SelectMenu label="Ano" value={String(year)} options={years.map(y=>({value:String(y),label:String(y)}))} onChange={v=>setCalendarPeriod(Number(v),monthIndex)}/>
</div>
```

CSS: manter `.ref-calendar-period{display:flex;gap:4px}` e ajustar `.ref-select` interno para `min-height:30px;font-size:11px`. Remover as regras `select:first-child/last-child`.

**Step 3: Verificar** testes/build/lint + BrowserOS (abrir calendário e o menu de mês).

**Step 4: Commit**

```bash
git add app/src/components/DatePicker.tsx app/src/components/DatePicker.css tests/ui-guidelines.test.js
git commit -m "fix: use design-system menus for calendar month and year"
```

---

### Task 5: Padronização final dos formulários

**Files:**
- Modify: `app/src/workspace.css` (`.form-grid` e `.field-label`)
- Modify: `app/src/components/ModalLayout.css` (largura de `.ref-select` em grid)
- Modify: `app/src/components/CommercialCRM.css`, `app/src/pages/FinanceWorkspace.css`, `app/src/pages/FinanceRegisters.css` (remover classes antigas de valor após migração)

**Passos:**
1. `.form-grid` com `gap:16px` e `min-width:0` nos filhos.
2. `dialog.modal .form-grid .ref-select{width:100%}`.
3. Remover `.crm-money-field`, `.fin-amount-field`, `.contract-money-field` do código (após Task 2) e do CSS.
4. Procurar sobras: `rg "type=\"time\"|<select size=|crm-money-field|fin-amount-field|contract-money-field" app/src`.

**Verificação:** `npm --prefix app run build`, `npm --prefix app run lint`, `node --test tests/*.test.js`.

**Commit:** `refactor: unify form controls and remove legacy value classes`.

---

### Task 6: Verificação final no navegador

1. `.\scripts\test.ps1` → `fail 0`.
2. `npm --prefix app run build` e `npm --prefix app run lint` → limpos.
3. BrowserOS/Docker local:
   - Agenda → Nova atividade: Início/Fim sem lista nativa; abrir picker e escolher.
   - Calendário (Dia): mês/ano no popover do design system, sem azul.
   - Lead: digitar `3333333333` no valor → exibir `3.333.333,33` (limite).
   - Contrato e Financeiro: valores com máscara.
4. Registrar em `PROGRESS.MD`.

## Riscos e mitigação

- **Regressão de layout**: os novos componentes usam as mesmas classes pill; validar em 1440/390.
- **Dados em centavos**: `MoneyField` converte para número; conferir se algum backend espera string (não há).
- **Teclado**: lists do TimePicker são botões; `Escape` fecha pelo `Popover`.

## Fora de escopo (registrar como pendência)

- Máscaras de CEP além do já feito; validação de dígitos de CPF/CNPJ.
- Substituir selects internos de editores repetíveis e formulário público.

# Selects do design system + máscaras de campos — plano

**Data:** 2026-12-14
**Objetivo:** eliminar dropdowns nativos que quebram a identidade visual e padronizar máscaras de telefone, CPF/CNPJ e CEP nos formulários.

## Decisões

1. **Selects nativos** continuam apenas onde são listas de escolha embutidas (hora/minuto, tipo de pergunta pública). Nos filtros e modais, usar `SelectMenu`.
2. **Máscaras** em módulo único `shared/masks.js` (ESM, testável), com funções puras:
   - `onlyDigits`, `formatPhoneBR`, `formatDocument` (CPF 11 / CNPJ 14), `formatCep`.
   - Armazenar somente dígitos e formatar na exibição (evita duplicar formatação no banco).
3. **Sem dependências novas.**

## Tarefas

1. `shared/masks.js` + `tests/masks.test.js` (TDD).
2. Aplicar máscaras em:
   - `LeadDetail.tsx` — Telefone e Documento (CNPJ/CPF).
   - `Settings.tsx` (agência) — Telefone e Documento.
   - `ClientEditor.tsx` / `Fields.tsx` se os campos forem genéricos.
3. Substituir selects de filtros por `SelectMenu`:
   - `Overview.tsx` (cliente, prioridade).
   - `Operations.tsx` (período).
   - `Agenda.tsx` (pessoa, cliente).
   - `ModulePage.tsx` (quadro, status, cliente).
4. CSS de largura para `.toolbar .ref-select` e `.ag-filters .ref-select`.
5. Teste de UI em `tests/ui-guidelines.test.js`: selects desses pontos usam `SelectMenu`; máscaras importadas.
6. Verificação: testes, build, lint, BrowserOS.

## Pronto quando

- Nenhum filtro principal usa `<select>` nativo.
- Telefone/CPF-CNPJ/CEP formatados ao digitar, com dígitos no estado.
- Testes verdes, build/lint limpos, nada publicado.

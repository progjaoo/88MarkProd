# Paridade Orkestrya × 88MarkPro — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Fechar as lacunas de paridade entre o 88MarkPro e a referência `https://orkestrya.com.br` (telas, modais, fluxos e componentes), partindo do mapa `replica` atual, e manter o calendário livre do bug de tela em branco.

**Architecture:** O `replica/` já existe (`recon.md`, `features.csv`, `design-components.md`). O trabalho é conduzido em lotes por prioridade (must → should → could), com observação no BrowserOS Neo apenas da conta autorizada, implementação limpa (clean-room: sem código/assets da referência) e atualização da matriz a cada lote.

**Tech Stack:** React 19 + TypeScript, Node/Express, PostgreSQL, `node:test`, `replica-diff/parity.py`, BrowserOS Neo.

---

## Brainstorming — análise

**Entendimento**
- A paridade funcional está em **85,8/100**, com **79 de 83** itens obrigatórios. O produto já cobre a maior parte dos fluxos; o que falta está concentrado em **4 must-haves** e em módulos específicos (Portal, Link público, Social, Propostas, Configurações, Painel do Cliente).
- O calendário tinha um bug crítico: navegar de ano em modo mês gerava `month` inválido (`2026-24`) e derrubava o React (tela em branco). **Corrigido** em `shared/dateInput.js` (`shiftMonth` com normalização via `Date`) e `DatePicker.tsx` (atualização funcional + fallback).
- A matriz tem linhas antigas duplicadas/desatualizadas (ex.: `CLI-02` “no” mesmo após a máscara de moeda; `MD-01`, `DEM-ED-01` etc. com versões mais novas em `DSG-*`). É preciso reconciliar antes de confiar no score.

**Assumptions**
- Conta da referência autorizada e acessível pelo BrowserOS Neo (recon anterior comprova).
- Mudanças não quebram dados existentes; migrações são aditivas.
- Itens que dependem de credenciais externas (Meta, Resend, Google) ficam `partial` até validação real.

**Não-objetivos**
- Copiar código, bundle, assets ou textos proprietários da referência.
- Reescrever o produto; só fechar lacunas e padronizar.
- Publicar em produção sem pedido explícito.

**Decision Log**
1. **Prioridade por must-have** (parity.py): POR-08, PUB-02, SOC-CONN, SOC-PUB antes de qualquer `could`.
2. **Reconciliar `features.csv` primeiro** para o score refletir a realidade (remover duplicatas, atualizar `CLI-02` etc.).
3. **Observação antes de codar** para itens “pendente de observação” (CFG-01, INT-01, POR-08): registrar estado da referência em `replica/recon.md`.
4. **Clean-room**: só comportamento/medida; capturas em `replica/screens/` (ignoradas no Git).

---

## Recon atual (resumo do `replica`)

- Score: **85,8/100** · must-haves **79/83** · “Not shippable yet”.
- Áreas mais fracas: Integrações 0, Plataforma 0, Propostas 62,5, Link público 70, Portal 70,8, Social 73,7, Configurações 75,8, Painel do Cliente 76,9.
- Must abertos:
  - `POR-08` Senha de cliente, convite por e-mail e pessoas adicionais (pending Neo).
  - `PUB-02` Link antigo leva à versão atual (partial; decisão de produto).
  - `SOC-CONN` Conectar conta Meta (partial; falta login real).
  - `SOC-PUB` Publicar por conta (partial; falta primeira publicação real).

---

### Task 0: Bug do calendário (concluído)

**Files:** `shared/dateInput.js`, `app/src/components/DatePicker.tsx`, `tests/date-input.test.js`.
**Status:** `shiftMonth` normaliza mês/ano (`2026-24` → `2027-12`, `2026-00` → `2025-12`); fallback para data de hoje; teste de navegação; BrowserOS confirmou ano 2026→2029→2024 e mês Dez/2024→Mar/2025 sem tela em branco. Commit `42462f5`.

---

### Task 1: Reconciliar a matriz `replica/features.csv`

**Files:** `replica/features.csv`
**Passos:**
1. Rodar `python -X utf8 <skills>/replica-diff/parity.py replica/features.csv` e salvar a saída de referência.
2. Revisar linhas duplicadas/contraditórias (`CLI-02` → `yes` pela máscara de moeda; `MD-01` vs `MD-02`; `DEM-ED-01` vs `VIS-DEM-04`; `AG-04` vs `GAP-AGENDA-FIELDS`).
3. Rodar `parity.py` de novo e registrar o score real em `replica/recon.md`.
4. Commit: `docs: reconcile replica feature matrix`.

---

### Task 2: Must-have — Portal (`POR-08`)

**Files:** `server/index.js` (rotas de convite/senha/pessoas do portal), `server/portalAuth.js` (ou equivalente), `app/src/pages/Portal*.tsx`, `app/src/components/PortalAccessPeople.tsx`, `tests/api.test.js`.
**Passos:**
1. Observar na referência (BrowserOS, conta autorizada) o fluxo de **senha, convite por e-mail e pessoas adicionais**; registrar em `replica/recon.md`.
2. Escrever testes de API (convite cria token, expira, senha define acesso, pessoa adicional perde acesso ao ser removida).
3. Implementar o mínimo reutilizando convites existentes de cliente; envio de e-mail só se `RESEND` configurado (senão mostrar link).
4. Validar no BrowserOS local e marcar `POR-08` como `yes/partial` com nota.

---

### Task 3: Must-have — Link público (`PUB-02`)

**Files:** `server/index.js` (`GET /public/approval/:token`), `app/src/components/PublicApproval.tsx`, `tests/api.test.js`.
**Passos:**
1. Decidir com o usuário: manter aviso atual (diferença intencional) **ou** fazer o link antigo abrir a rodada atual (como a referência).
2. Se for paridade: teste falhando (token da rodada 1 retorna a rodada mais recente), ajustar consulta e UI; atualizar `features.csv`.
3. Commit.

---

### Task 4: Must-have — Social (`SOC-CONN`/`SOC-PUB`)

**Files:** `server/socialPublishing.js`, `app/src/components/SocialAccounts.tsx`, `.env` (fora do Git).
**Passos:**
1. Confirmar credenciais Meta reais (app, redirect, permissões) — bloqueio externo.
2. Com credenciais: teste manual de conexão e primeira publicação real; registrar evidência.
3. Sem credenciais: manter `partial`, garantir mensagens claras e modo simulado; não declarar paridade.

---

### Task 5: Should-have — Lote A (Agenda, Portal, Propostas, Contratos)

**Files:** `app/src/pages/Agenda.tsx`, `app/src/components/AgendaBooking.tsx`, `app/src/components/Portal*.tsx`, `app/src/pages/Proposals.tsx`, `app/src/pages/Contracts.tsx`, `server/*`.
**Itens:** `AG-05` convidados por e-mail (registro + envio quando houver Resend), `AG-08` múltiplos clientes (já há multi-select; verificar persistência), `POR-04` aba Planejamento, `POR-05` anexos em pedidos/mensagens, `PNL-04` login por usuário, `VIS-PROP-03/04` pagamento embutido e enviar sem contrato, `CON-02/PROP-02` modelos prontos (seed existente).
**Padrão:** um teste de API/UI por item; atualizar `features.csv`.

---

### Task 6: Should-have — Lote B (Demandas, Aprovação, Configurações, Link público)

**Files:** `server/records.js`, `app/src/components/TaskEditor.tsx`, `app/src/components/DemandApprovalReview.tsx`, `app/src/components/PublicApproval.tsx`, `app/src/pages/Settings.tsx`, `app/src/components/WorkspaceSettingsPanels.tsx`.
**Itens:** `APR-DET-05` cancelar rodada (migração de status + revisão do portal), `DEM-ED-01` anexar por Link/Drive no editor, `DEM-SEND-05` escolha e-mail/só link, `VIS-DEM-05` salvamento automático do modal (ou registrar decisão), `PUB-03` comentário público, `CFG-01`/`INT-01` observação no Neo, `CFG-VIS-06` campos Tempo de casa/Aniversário/Último acesso.

---

### Task 7: Could-have e decisões de produto

**Itens:** `AG-04` ícones de atividade (30), `GAP-CLI-FEE` outra mensalidade, `GAP-COM-PHOTO` foto do grupo, `MD-01` personalizar Meu Dia, `ADS-01`/`FLX-01` (definir se entram), `GAP-DEM-MENTION` menções, `VIS-PROP-05` atalhos, `PNL-06` presença.
**Ação:** decidir com o usuário quais entram; implementar em lotes pequenos; registrar decisão no `recon.md`.

---

### Task 8: Diff visual e fechamento

**Files:** `replica/parity.md`, `replica/diffs/*.json`, `replica/screens/`, `replica/clone-screens/`.
**Passos:**
1. Capturar 10 telas chave nos dois sistemas em 1440×900 e 390×844 (mesmo estado/dados fictícios).
2. Rodar `imgdiff.py` e `parity.py --visual`; corrigir apenas divergências de estrutura/layout relevantes.
3. `.\scripts\test.ps1` + build + lint.
4. Atualizar `replica/recon.md` e `replica/features.csv`; commit final.

---

## Pronto quando

- `parity.py`: todos os `must` atendidos (ou decisão explícita registrada para os bloqueados por credenciais).
- Calendário navegando mês/ano sem erro (teste + BrowserOS).
- Matriz reconciliada e `replica/parity.md` com score e top 5 lacunas.
- Suíte, build e lint limpos; nada publicado.

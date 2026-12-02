# Defeitos e ajustes: rodada de QA de 01/12/2026

Build `35861ce` + alterações locais · BrowserOS Neo (Chromium) · 88MarkPro local em `127.0.0.1:8089`. Plano e cobertura em [test-plan.md](test-plan.md).

## Resumo

| | quantidade |
|---|---|
| Casos executados | 21 grupos: 76 rotas a 1440 px e 390 px (768 px só em 16 telas; corrigido em 02/12), 34 telas no tema escuro, 11 modais, fluxo completo de demanda, 7 abas de Configurações e comparação do /kanban |
| Passaram | 16 |
| Falharam ou parciais | 5: tema escuro, contraste no claro, alvos de toque, rótulo da agenda, página sem título |
| Defeitos S1 | 0 |
| Defeitos S2 | 0 |
| Defeitos S3 | 4: BUG-001 a BUG-004, todos do tema escuro (corrigidos) |
| Defeitos S4 | 6 (corrigidos) |
| Diferenças de função com a referência | 8 (PAR-01 a PAR-08) |
| Testes automatizados | 242 de 242 aprovados; lint sem erros, com 72 avisos |

Nenhuma tela teve erro de console, falha da API (4xx/5xx), imagem quebrada, texto `undefined`/`NaN` nem rolagem lateral em 1440, 768 ou 390 px. Os defeitos reais se concentram no **tema escuro**. As folhas de paridade usam cores claras fixas, algumas com `!important`, e nenhuma tem regra para o tema escuro:

| Arquivo | Cores fixas |
|---|---|
| SettingsParity.css | 60 |
| TaskComposer.css | 50 |
| ClientParity.css | 23 |
| DemandsParity.css | 16 |
| MyDayReference.css | 15 |
| PortalParity.css | 14 |
| NavigationParity.css | 11 |
| ApprovalsParity.css | 8 |

## Correções (01/12/2026)

Os 10 defeitos foram corrigidos e verificados no Neo, ainda sem commit:
- tema escuro: 40 telas e 5 modais sem texto abaixo de 3:1 e sem superfície clara indevida;
- tema claro: 29 telas sem erro de console, falha da API ou rolagem lateral, e com a mesma aparência de antes;
- 390 px: 14 telas sem controle menor que 24 px.

As diferenças de função PAR-01 a PAR-04 foram implementadas em seguida (ver abaixo); PAR-05 a PAR-08 continuam como decisões de escopo.

Ficam como estão, de propósito:
- botões desativados em cinza (isentos de contraste);
- branco fixo em bolinhas de interruptor, QR code, assinatura e impressão;
- seleções invertidas (pílula clara no escuro);
- o laranja dos títulos de modal, que vem da referência.

## Ordem sugerida de ajuste (original)

1. BUG-001 a BUG-004: trocar as cores fixas por variáveis do tema (`var(--text)`, `var(--muted)`, `var(--bg2)`) nas folhas de paridade e rodar `qa_contrast` de novo nas 34 telas.
2. PAR-01 e PAR-02: menu do card e busca com sugestões, porque são as funções mais usadas no quadro.
3. PAR-03 e PAR-04: imagem nos cards e filtros da coluna.
4. S4 restantes.

---

### BUG-001: Tema escuro deixa a navegação lateral ilegível

- Severity: S3 (dá para contornar voltando ao tema claro)
- Flow / case: F00-E3
- Screen: barra lateral, em todas as telas
- Build: 35861ce + local · Browser / device: Chromium, 1102 e 1440 px

Steps
1. Clicar em "Alternar tema" (rodapé da barra lateral).
2. Olhar os itens do menu lateral.

Expected: itens em texto claro sobre o fundo escuro.
Actual: todos os itens não ativos (Início, Meu Dia, Agenda, Demandas … Configurações, Mais áreas) ficam em `#18181b` sobre `rgb(32,32,39)`, com contraste de 1,09:1, praticamente invisíveis. Só o item ativo aparece.
Evidence: `qa_contrast` em 34 telas, com os mesmos itens em todas; captura do Neo na sessão.
Suspected cause: `components/NavigationParity.css:17` e `:19`, com `color:#18181b!important`, e `:26` (`.storage-head`).
Status: fixed (não commitado): 24 folhas trocaram cores fixas por variáveis do tema (`#18181b`→`--text`, `#63636b`→`--muted`, `#fff`→`--bg2`, `#f1f1f3`→`--bg3`, `#e2e2e6`→`--line` e novos tokens `--ink-soft`, `--line-strong`, `--line-soft`, `--bg-soft`), com valores claros idênticos aos antigos. Revarredura: 0 textos abaixo de 3:1 em 40 telas no escuro.

### BUG-002: Tema escuro mantém o cartão Armazenamento branco e um quadrado branco no divisor do grupo

- Severity: S4
- Flow / case: F00-E3
- Screen: barra lateral

Steps
1. Ativar o tema escuro.
2. Olhar o cartão "Armazenamento" e o divisor "Recolher: Tutoriais, Propostas…".

Expected: cartão e controle do divisor nas cores do tema escuro.
Actual: o cartão continua branco e o botão de recolher do grupo aparece como um quadrado branco sobre a linha.
Evidence: captura do Neo na sessão.
Suspected cause: cores fixas em `NavigationParity.css` (`.storage`, `.storage-head`, `.storage>small`).
Status: fixed (não commitado): cartão Armazenamento e controle do divisor em `--bg2`; avatar do perfil em `--bg3` no escuro.

### BUG-003: Tema escuro esconde os botões de anexo e o Cancelar do modal Nova demanda

- Severity: S3
- Flow / case: F00-E3 / F01
- Screen: modal Nova demanda e editor da demanda

Steps
1. Ativar o tema escuro.
2. Demandas → Nova demanda.

Expected: "Arquivo", "Link", "Google Drive" e "Cancelar" legíveis.
Actual:
- "Arquivo", "Link" e "Google Drive" em `#3f3f46` sobre `rgb(32,32,39)`, contraste de 1,55:1.
- "Cancelar" em texto claro `rgb(238,238,244)` sobre fundo branco, contraste de 1,16:1, invisível.

Evidence: `qa_contrast` dentro do diálogo.
Suspected cause:
- `components/TaskComposer.css:252` (`.task-attach-action{color:#3f3f46}`);
- o `.btn` do rodapé recebe fundo branco fixo (há 50 cores fixas em TaskComposer.css).

Status: fixed (não commitado): `.task-attach-action` em `--ink-soft` e rodapé do modal em `--bg2`. Revarredura do modal Nova demanda no escuro: 0 problemas.

### BUG-004: Tema escuro esconde "Compartilhar central" e o valor mensal no detalhe do cliente

- Severity: S3
- Flow / case: F00-E3
- Screen: `/app/clientes/:id`

Steps
1. Ativar o tema escuro.
2. Abrir um cliente.

Expected: botão e valor legíveis.
Actual:
- "Compartilhar central" com texto claro sobre fundo claro (1,02:1);
- "R$ 0,00" em `#18181b` sobre fundo escuro (1,09:1).

Evidence: `qa_contrast` em `/app/clientes/:id`.
Suspected cause: `components/ClientParity.css:31` (fundo fixo do `.btn`) e `:47` (`.client-value-amount{color:#18181b}`).
Status: fixed (não commitado): `.client-value-amount` em `--text`, `.client-fiche-summary>section` e prévia da capa em `--bg2`/`--text`.

### BUG-005: Tema escuro deixa títulos e rótulos com contraste baixo

- Severity: S4
- Flow / case: F00-E3

Actual:
- Financeiro: "Despesas" (`h3.expense-text`) em vermelho `rgb(201,50,45)` sobre `rgb(42,42,52)`, 2,69:1.
- Modal Nova atividade: rótulo "Repetir" (`span.field-label`) em `rgb(99,99,107)` sobre `rgb(42,42,52)`, 2,38:1.
- Modal Novo cliente: "Adicionar foto de capa" com a mesma cor, 2,38:1.

Status: fixed (não commitado): títulos de receita/despesa com tons claros no escuro (os botões coloridos mantêm o tom); rótulos `#63636b` viraram `--muted`.

### BUG-006: Tema claro tem texto laranja e dicas com contraste baixo

- Severity: S4
- Flow / case: F00-E4

Actual:
- Links "Abrir" do Armazenamento e "Adicionar foto" de Configurações → Perfil: laranja `rgb(250,164,34)` sobre branco, 2,02:1.
- Dicas `small.settings-hint` em `rgb(151,151,159)` sobre branco, 2,9:1.

Expected: texto de ação com pelo menos 3:1 (4,5:1 para texto pequeno). Use o laranja como fundo, ou um tom mais escuro para texto.
Status: fixed (não commitado): novo token `--accent-ink` (#a15c00 no claro, 5,1:1) nos links "Abrir", "Adicionar foto" e no contador "17/20" do menu; dicas de Configurações em `--muted`.

### BUG-007: Rótulo do dia na Agenda diz "1 itens"

- Severity: S4
- Flow / case: F02
- Screen: Agenda, visão Mês

Steps
1. Agenda → visão Mês, num dia com uma atividade.

Expected: rótulo acessível "Abrir o dia 30 de novembro, 1 item".
Actual: "Abrir o dia 30 de novembro, 1 itens".
Suspected cause: `pages/Agenda.tsx:150`, plural fixo `' itens'`.
Status: fixed (não commitado): `pages/Agenda.tsx` usa "1 item" / "N itens".

### BUG-008: Recompensas não tem título de página

- Severity: S4
- Screen: `/app/recompensas`

Expected: cabeçalho com título ("Recompensas"), como nas outras telas, e um `h1` para leitores de tela.
Actual: a página começa direto nos indicadores ("Desativadas · Situação…"), sem título nem `h1`.
Status: fixed (não commitado): rota `/app/recompensas` ganhou cabeçalho com `h1` "Recompensas" (`App.tsx`); dentro de Configurações a seção já tinha título.

### BUG-009: Em 390 px há muitos alvos de toque menores que 24 px

- Severity: S4
- Flow / case: F00-E1

Actual, por tela:

| Tela | Controles menores que 24 × 24 px |
|---|---|
| Notificações → Configurar | 69 |
| Tutoriais | 24 |
| Notificações | 19 |
| Ajuda | 13 |
| Meu Dia | 8 |
| Agenda | 7 |

Expected: alvos de toque de pelo menos 24 × 24 px (ideal 44 px) no celular.
Status: fixed (não commitado): bloco de alvos de toque em `workspace.css` (até 700 px): interruptores, checkboxes, gatilhos de menu, títulos-botão e links isolados com mínimo de 24 px. Revarredura em 390 px: 0 controles abaixo de 24 px em 14 telas.

### BUG-010: Card concluído tem dois botões para a mesma ação

- Severity: S4
- Screen: card do quadro, depois de concluído

Actual: aparecem "Marcar … como aberta" e "Desmarcar … como concluída", dois controles que fazem a mesma coisa. O leitor de tela anuncia os dois.
Expected: um só controle.
Status: fixed (não commitado): o "x" da pílula Concluída ficou só para o mouse (`aria-hidden`, fora do Tab); o círculo é o único controle acessível.

---

## Diferenças de função com a referência (/kanban e telas-chave)

Lidas à mão no Orkestrya, uma tela por vez, sem criar dados.

| ID | Onde | Referência | 88MarkPro | Ajuste sugerido |
|---|---|---|---|---|
| PAR-01 | Menu "Ações da demanda" no card | Agendar publicação (posts), Duplicar, Mover para outro quadro, Copiar link da demanda, Power-ups, Arquivar, Excluir | Abrir demanda, Mover para <coluna>, Arquivar, Excluir. Duplicar, Mover para outro quadro e Copiar link só existem dentro do modal | Levar essas ações e Power-ups para o menu do card; Agendar publicação nos posts |
| PAR-02 | Busca do quadro | Campo com lista "Demandas encontradas" (título, quadro · coluna) e botão Limpar | Só filtra os cards do quadro aberto; sem sugestões nem Limpar | Lista de resultados de todos os quadros, abrir pelo resultado, botão Limpar |
| PAR-03 | Visualizações | Também tem o grupo "Imagem nos cards": Miniatura, Capa, Sem imagem (rádio) | Só o tipo de visão | Adicionar o grupo, com preferência por quadro |
| PAR-04 | Ordenar e filtrar da coluna | Ordenação, mais filtros de Cliente e Responsável só daquela coluna | Só a ordenação | Adicionar os dois filtros por coluna |
| PAR-05 | Filtros do quadro | Ordenar, prioridade, responsável, tipo e data | Os mesmos, mais "Filtrar por cliente" | Decidir: manter (útil) ou retirar para ficar igual |
| PAR-06 | Agenda | Botão "Datas comemorativas" na barra da semana | "Mais opções da agenda" no lugar | Conferir se o menu leva às datas; senão, expor o botão |
| PAR-07 | Aprovação | Aba "Aprovação de posts" e as outras em "Mais"; sem filtro de cliente na barra | Três abas visíveis e filtro de cliente | Decisão visual; função equivalente |
| PAR-08 | Menu lateral | Ads e Fluxo | Sem equivalente; Maestro já está como "skip" na matriz | Registrar na matriz e decidir escopo |

O que ficou igual: barra do quadro; menu "Mais opções" do quadro (10 itens idênticos); Personalizar visual; Power-ups da coluna; barra do modo Selecionar; cabeçalho da Agenda; barra de Clientes.

## A conferir (sem defeito reproduzido com uso real)

- **Enter na checklist da demanda:** com evento de tecla sintético que manda o caractere separado (`char`), o Enter no campo "Novo item" adiciona o item, mas também envia o formulário (salva e fecha o modal). Com teclado físico, o `preventDefault` no keydown impede isso. Vale conferir em teclado virtual Android/iOS.
- **Lint (72 avisos):**
  - 13 componentes criados durante o render (`ClientDetail` Stat/CardHead e `Tutorials` CourseIcon) remontam a cada render;
  - 5 listas sem `key` em `TeamMap`;
  - 7 leituras de `ref` no render (TaskEditor, FunnelEditor, useCanvasDoc);
  - 4 chamadas impuras (`Date.now`) no render.

  Nenhum causou sintoma visível nesta rodada.
- **`/app/maestro`:** redireciona para o Início sem aviso. É decisão de produto ("skip"), mas um link antigo cai sem explicação.

## Diferenças de função implementadas (01/12/2026)

| ID | Situação |
|---|---|
| PAR-01 | **Feito.** O menu do card tem a ordem da referência:<br>- Agendar publicação (só posts, com o mesmo diálogo do editor);<br>- Duplicar;<br>- Mover para outro quadro (quadro e etapa);<br>- Copiar link da demanda;<br>- Power-ups (diálogo "Power-ups deste card");<br>- Arquivar e Excluir.<br>"Mover para <coluna>" continua como atalho a mais. As regras do card têm `taskId`, valem em qualquer coluna e não aparecem nos power-ups da coluna. |
| PAR-02 | **Feito.** A busca virou combobox com a lista "Demandas encontradas", que traz:<br>- resultados de todos os quadros, com título e "quadro · coluna", sem diferenciar acento;<br>- "Nenhuma demanda com esse nome." quando não acha;<br>- setas, Enter e Esc, e o botão Limpar.<br>Como na referência, o texto também filtra o quadro aberto. |
| PAR-03 | **Feito.** Visualizações ganhou "Imagem nos cards": Miniatura (padrão), Capa (imagem de ponta a ponta no topo do card) e Sem imagem. A escolha fica salva por quadro. Os modos viraram rádios, com o aviso da estrela. |
| PAR-04 | **Feito.** "Ordenar e filtrar" da coluna ganhou "Cliente na coluna" e "Responsável na coluna". O filtro vale só para aquela coluna e o responsável inclui corresponsáveis. |

Verificação:
- 245 testes aprovados. Novos: busca e filtro de coluna (`tests/demand-view.test.js`), e power-up do card só no próprio card e `taskId` inválido recusado (`tests/api.test.js`).
- Neo: cada ação feita numa cópia fictícia, depois apagada:
  - busca achou a cópia em outro quadro e abriu com Enter;
  - Capa e Sem imagem funcionaram e ficaram salvos depois de recarregar;
  - filtros da coluna esconderam e mostraram o card;
  - 390 px sem rolagem lateral nem alvo pequeno.

# 88MarkPro · Ajustes do designer de 30/11/2026

**Tarefa para a sessão atual do Claude Code.** Comece pelo envio de um post para aprovação (print 11) e pela perda do rascunho ao criar um tipo (print 01). São os dois casos em que o usuário pode ficar sem concluir o trabalho. Depois siga os lotes abaixo. O aceite de cada lote exige que a interface permita fazer a operação e que o resultado apareça na tela que consome o dado.

## Preparação

1. Trabalhe na release que contém este documento. Leia o [índice](README.md), a [tarefa visual em andamento](TAREFA_CLAUDE_PARIDADE_VISUAL_GLOBAL.md), o [relatório](PARIDADE_FRONT_API.md) e a [matriz](../replica/features.csv). Confira o diff atual antes de editar, inclusive as alterações locais em Demandas e nos editores. Registre o ponto de retomada da tarefa anterior. Revalide o que já estiver implementado.
2. Use os perfis de [UX/UI](../agents/ux-ui.md), [Frontend](../agents/frontend.md) e [QA](../agents/qa-qualidade.md). Consulte [Backend](../agents/backend.md) para gravações, [Integrações](../agents/integracoes.md) para Agenda e [Banco](../agents/banco-dados.md) se o contrato persistido precisar mudar. Use a documentação desses papéis na mesma sessão.
3. Abra Orkestrya e a release Docker em `http://127.0.0.1:8089/app` em duas abas do **MCP BrowserOS Neo**. Use o mesmo papel, estado do registro, largura útil, zoom e posição de rolagem. Com `/replica-recon` e `/replica-design`, meça largura, alinhamento, espaçamento, hierarquia, cores por estado, área clicável, âncora dos menus e rodapé dos modais. Aplique esses valores aos componentes e tokens existentes do 88MarkPro. Use `/replica-test` e `/replica-diff` para comparar o resultado. Um print recortado documenta somente a área que aparece nele.
4. Use dados fictícios em ambiente de teste. Prepare um cliente, duas pessoas A/B, dois quadros ativos, uma demanda em rascunho, um post com arte, uma checklist com dois itens, uma atividade de 30 minutos e cinco projetos. Use o mesmo conjunto para observar como uma ação repercute em outra tela. Evite convites e mensagens reais a clientes durante os testes.

### Onde encontrar os 16 prints

Na mesma máquina, as imagens estão numeradas de `01.png` a `16.png` em `.tmp/designer-2026-11-30/` na raiz da release. A pasta é local e ignorada pelo Git. As referências de Projetos são os dois últimos anexos.

| Prints | O que comparar |
|---|---|
| 01 | Seção Checklists da demanda e seletor do tipo de peça |
| 02–03 | Seleção simultânea de pessoas no editor e exibição de responsáveis no card |
| 04–05 | Painel expandido dos quadros e seletor compacto com último aberto, lista e pastas |
| 06–07 | Menu do quadro e modo de seleção múltipla com barra inferior |
| 08–10 | Agenda em Dia e Semana, grade de horários e campos de equipe e convidados no modal |
| 11 | Modal de envio à aprovação sobre o editor aberto, no estado sem cliente |
| 12–13 | Meu Dia atual e referência com itens individuais de checklist, indicadores e tarefas |
| 13–14 | Organização da sidebar de referência e resultado local após personalização |
| 15–16 | Projetos atuais em coluna única e referência com cinco projetos distribuídos em 4 + 1 |

## Lote 1 · Enviar post para aprovação e preservar o rascunho

**Envio para aprovação — print 11.** Parta do editor do post aberto em Demandas. Confirme também os pontos de entrada em Aprovações que usam o mesmo envio. Abra o modal secundário com e sem cliente. Meça o contorno e largura do diálogo, o fundo escurecido, o título e o fechar, a faixa de validação, o texto da rodada e o rodapé com Cancelar e Enviar. Com o cliente ausente, a faixa deve orientar “Escolha o cliente da demanda antes de enviar.” e Enviar deve ficar desabilitado. Fechar, Esc e Cancelar voltam ao mesmo post, na mesma posição, com foco no acionador. A roda do mouse atua sobre o diálogo que está no topo.

Com cliente e conteúdo elegível, confira na referência quais peças o cliente revisa, a numeração da rodada, o estado de envio e o resultado com link para copiar ou compartilhar pelo WhatsApp. Essa ação disponibiliza o link sem disparar e-mail. Confira também rascunho alterado, falha ao gravar, clique duplo, rodada pendente e reenvio após pedido de alteração. Preserve o histórico e a separação entre decisão da agência e decisão do cliente.

**Aceite.** Abra o post sem cliente, tente enviar, cancele, selecione o cliente e envie. Reabra o post e confira uma única rodada nova. Abra o link sob o papel de cliente, confira a arte e peça um ajuste. Volte à agência, revise e abra outra rodada. Registre visualmente o bloqueio, o envio válido e o histórico nas duas pontas. Comece por `DemandApprovalSend.tsx`, `ApprovalPostEditor.tsx` e pelas rotas já chamadas por esses componentes.

**Criar tipo dentro de uma demanda nova — print 01.** Reproduza digitando título, briefing e cliente antes de abrir o seletor. Identifique o cadastro de tipo de postagem e o seletor de tipo da peça entregue. Localize também “Tipos de demanda” e confirme em quais menus cada cadastro deve aparecer. Inspecione eventos de formulário aninhado, fechamento por clique externo/Esc e atualização dos dados que possa desmontar o editor.

**Aceite.** Crie um tipo pelo cadastro e outro de dentro da demanda nova. O segundo fica disponível para seleção imediata. Ao salvar ou cancelar apenas o diálogo interno, título, briefing, cliente e posição do editor continuam disponíveis. Erro de validação mantém a edição aberta. Salve a demanda uma vez, recarregue e confira o tipo e os dados. Repita a criação pelo fluxo de Post.

## Lote 2 · Checklist, entregas, responsáveis e cards de Demandas

| Alteração | Comportamento e prova de aceite |
|---|---|
| Checklist de execução | Conferir a tela Checklist, “Nova checklist” e “Trazer da aba Checklist” na demanda. Criar dois itens, concluir um e conferir **1/2** após recarregar. Testar a transferência para demanda nova e existente. Na implementação atual, **Copiar** reinicia as marcações e mantém a origem, e **Mover** conserva as marcações no destino. Exercitar os dois caminhos e o cancelamento. O card e o editor devem concordar sobre o progresso da mesma lista. |
| Peças entregues por tipo | No bloco de entregas dentro da seção de checklist, inserir o texto exato solicitado abaixo, junto ao seletor de tipo e à quantidade. Gravar **2 posts e 1 Reels** para o cliente. No menu de Demandas → Itens por cliente, conferir os totais por tipo, o mês/cliente selecionado e a exportação disponível. Alterar para **1 post e 1 Reels**, salvar de novo e testar o novo total após recarregar. Concluir um item de checklist não deve somar uma peça ao relatório. |
| Vários responsáveis | Usar o mesmo padrão de multisseleção em demandas e posts, na criação e na edição. Com A e B selecionados, o menu mostra os dois marcados e o editor exibe os avatares. Confirmar o comportamento de “Ninguém”. O card deve identificar todos os atribuídos. Se a largura exigir agrupamento, a lista completa deve ficar acessível ao toque e ao teclado. Remover A deve preservar B. Conferir filtro, Meu Dia de A/B, reabertura e registros legados com um responsável. |
| Área de clique do card | Título, trecho vazio e corpo abrem a mesma demanda. Checkbox, concluir, menu de opções e arraste mantêm suas ações próprias. No modo de seleção, o corpo marca o card. Testar Enter/teclado, toque e arraste sem abertura acidental ou ativação dupla. |

> Conte as peças que esta demanda entregou, por tipo (ex.: 2 posts, 1 Reels). Elas somam no relatório Itens por cliente, no menu de Demandas.

O relatório atual em `BoardItemsReport.tsx` monta as linhas a partir das demandas e exporta uma linha por registro. Confira a origem das quantidades antes de alterar a apresentação. Investigue `TaskFields.tsx` (`ownerId` e `assignees`), `TaskChecklistEditor.tsx`, `StandaloneChecklist.tsx`, `ChecklistDemandTransfer.tsx`, `server/taskChecklists.js` e `shared/taskChecklists.js`. Reutilize os contratos de cópia, movimentação e controle de versão.

## Lote 3 · Quadros, filtros, legendas, seleção em escala e Power-ups

1. **Selecionar e organizar quadros (04–05).** Reproduza as duas apresentações. No painel expandido, alinhe busca por quadro/cliente, Novo quadro, Organizar, Recolher e os cards, com destaque escuro no ativo. No popover compacto, confira “Último aberto”, “Todos os quadros”, check de seleção e rodapé com Novo quadro e Organizar pastas. No organizador, inclua os quadros ativos que hoje somem, inclusive os sem pasta. Crie dois quadros, mova um para uma pasta, reabra e pesquise ambos. Implemente a duplicação e exclusão nos pontos correspondentes. Confira quais dados entram na cópia, o destino após excluir e as regras do quadro principal. Valide exclusão e cancelamento com quadro descartável.
2. **Menu de opções, legendas e filtros (06).** Preserve ordem, separadores e ícones de duplicar, salvar como modelo, renomear, tipos de demanda, legendas padrão, itens por cliente, enviar posts em lote, configurações, excluir e ajuda. Verifique todas as ações do menu. No modal de legendas, confira cadastro, alteração, exclusão, escopo e aplicação da legenda em um post, com e sem conteúdo prévio. Em Filtros, confira os controles disponíveis, incluindo ordenação, prioridade, responsável e tipo, os estados abertos e selecionados, combinação, limpeza e resultado vazio. Combine dois critérios com o segundo quadro ativo, limpe um e confirme as linhas e contagens que voltam a aparecer.
3. **Ação em escala (07).** Implementar entrada “Selecionar”, marca visual dos cards, contagem e barra inferior fixa. Conferir Cancelar, Mover, Responsável, Colocar no lote e Enviar para aprovação. Zero selecionados deixa as ações indisponíveis. Com dois cards, testar cada ação com destino, pessoas ou lote identificados. Medir o efeito exato da troca de responsáveis no lote. Testar mistura de elegíveis e inelegíveis, confirmação, falha de um registro e nova tentativa. Mostrar quais itens foram afetados. A barra deve permanecer acessível com scroll horizontal e em tela estreita.
4. **Power-ups completos.** O quadro local já abre “Power-ups da coluna”, com aviso de indisponibilidade. No Neo, abra o raio da coluna e o do editor, quando visível. Anote cada opção disponível, papel permitido, escopo, configuração, gatilho e efeito. Para cada regra, Configure → Salve → provoque o gatilho → confira o efeito no registro de destino → desative/remova → repita o gatilho. Persista as regras e faça o efeito ocorrer uma única vez mesmo após nova tentativa. Teste isolamento entre dois quadros. Se o plano da referência ocultar uma opção, registre a opção e o estado que faltou observar. Mantenha esse item aberto na matriz até comprovar o comportamento.

Comece por `Demands.tsx`, `DemandBoardControls.tsx`, `DemandBoardForms.tsx`, `DemandApprovalBatches.tsx` e os estilos correspondentes. Duplicar já tem acionadores no código. Verifique em qual menu, papel e estado o designer perdeu acesso a eles.

## Lote 4 · Agenda, arraste e modal da atividade

**Tela da Agenda (08–09).** Reconstrua a hierarquia de Dia e Semana. Compare seletor Mês/Semana/Dia/Lista, Minha agenda/Agência, conexão Google, Disponibilidade e Nova atividade. Confira navegação do período, Hoje, fuso da grade, contagem por dia, faixa “Agora”, prazos, eventos com hora e linha da hora atual. Verifique os modais acionados no cabeçalho. Use o mesmo dia com um prazo e uma atividade nas duas abas, além de um dia vazio.

**Manipulação direta (09).** Nas visões com grade horária, arrastar uma atividade para outro horário ou dia deve manter duração, atualizar início/fim na API e reposicionar a atividade nas outras visões. Confira o intervalo usado para arredondamento e as alças para alterar a duração onde a referência oferecer esse gesto. Mostre a prévia durante o movimento. Escape/cancelamento ou falha de persistência restaura o último horário salvo. Disponibilize edição equivalente pelo modal para teclado e toque. Diferencie atividades locais editáveis, prazos e eventos/tarefas Google de leitura. Verifique disponibilidade de escrita e sincronização para cada origem no [contrato Google](GOOGLE_WORKSPACE.md).

**Modal completo (10).** Inspecione desde o primeiro campo até o rodapé em Nova atividade e Editar. Reproduza agrupamentos, tipos, data, início/fim, repetição, equipe em chips removíveis e área separada de convidados por e-mail. Validar Enter, colagem de vários endereços, duplicatas e inválidos. O texto de apoio deve explicar quem vê a atividade e quando o Google pode enviar o convite. Compare os estados conectado e desconectado. Para uma recorrência, confira o alcance da alteração antes de gravar.

**Aceite.** Crie uma atividade de 09h00 a 09h30 com A e B. Arraste-a para 11h00 do dia seguinte. Após recarregar, ambos devem vê-la das 11h00 às 11h30 no fuso escolhido. Confira Dia, Semana e Meu Dia da data aplicável. Tente mover um item somente leitura. Valide convites com transporte controlado e registre o que foi verificado no provedor. Arquivos iniciais: `Agenda.tsx`, `agenda.css`, `server/agenda.js`, `useGoogleAgenda.ts` e `server/googleAgendaRead.js`.

## Lote 5 · Meu Dia, sidebar e Projetos

| Área | Implementar e validar |
|---|---|
| **Meu Dia (12–13)** | Compare quatro indicadores, resumo e progresso, tarefas de hoje/próximos sete dias, filtros, agrupamento por dia, miniatura e status. Abaixo, compare os três painéis de Agenda, Checklist e Aprovações. Na checklist, mostrar o título e os **itens individuais marcáveis**, com a contagem aplicável ao usuário e ao dia. Hoje `MyDay.tsx` lê `checkItems` e apresenta uma linha de resumo por lista. Rastreie schema e atribuição até a origem dos itens para corrigir o “0/0” com dados existentes. Marque um de dois itens pelo Meu Dia, confira a fonte, recarregue e desmarque. Confira listas vazias, movimentadas para demandas, a regra de cópia e a visão do segundo usuário. Investigue também a atividade repetida visível no print 12 usando a identidade do evento e da ocorrência. |
| **Sidebar personalizável (13–14)** | Reproduza “reajustar” em dois sentidos: reorganizar o menu nas preferências e alternar expansão/largura da navegação. Mova Início e Comunicação, atravesse o separador onde permitido, salve, recarregue, navegue e restaure o padrão. Verifique ordem, grupos, destaque da rota, ícones e ausência de itens duplicados ou perdidos. Confira preferências independentes de A/B. Repita com sidebar expandida, recolhida e drawer móvel. Ao rolar o conteúdo principal, a navegação conserva posição e todos os destinos continuam acessíveis em viewport baixo. Pontos de entrada: `WorkspaceShell.tsx` e `NavigationSettings.tsx`. |
| **Projetos (15–16)** | A 1600 px com o menu expandido, cinco projetos devem ocupar **quatro cards na primeira linha e um na segunda**, com a mesma largura. Adapte para três, dois ou um conforme a largura disponível ao conteúdo, inclusive ao recolher o menu. Reproduza cabeçalho compacto colorido com ícone, título/cliente e menu, chip de situação e valor quando preenchido. Confira busca, filtros, indicadores e editar/excluir em cada card. Em `ProjectSquad.css`, a grade tem uma definição responsiva e outra regra de coluna única. Inspecione a cascata aplicada a `Projects.tsx` antes de escolher o ajuste. Teste com 1 e 5 registros, nomes longos e valores ausentes. |

## Revisão transversal · Textos de todos os modais

Inventarie os modais acessíveis pelos menus da agência e do portal, incluindo diálogos abertos dentro de outros. Para cada formulário registre caminho, campo/controle, rótulo, placeholder, apoio e estado de erro ou bloqueio. Corrija primeiro os modais dos lotes acima e depois os demais. Explique a consequência de cada opção junto ao controle certo. Conserve um rótulo visível depois de preencher o campo.

Exemplo obrigatório em Serviços e na tabela pública: **Ativo** com o apoio **“Inativo sai das sugestões de proposta e do link”**. **Mostrar no link da tabela** com o apoio **“Só ativos aparecem para o cliente”**. Teste as combinações de ativo/inativo e visível/oculto, abrindo tanto o seletor da proposta quanto o link como cliente. O texto e o resultado devem concordar.

## Conferência e entrega

- Na referência e na release, capture antes/depois com o mesmo estado, em 1440 × 900, 768 × 1024 e 390 × 844 para os layouts afetados. Acrescente 1600 px para Projetos. Para modais capture fechado, aberto e com o controle interno acionado. Verifique foco, rolagem, menu sem recorte e ação principal alcançável. Anote medidas e diferenças que expliquem a decisão visual.
- Para os lotes com gravação, execute o caminho normal da UI até a API, recarregue e abra a vista que consome o dado. Inclua testes de regressão para perda do rascunho, responsáveis, quantidades, transferência de checklist, rodada duplicada, power-up e mudança de horário onde mudar a regra. Use banco de teste isolado e rode as verificações da [qualidade](QUALIDADE.md).
- Atualize a matriz e o [progresso](../PROGRESS.MD) por lote com os IDs existentes, os cenários exercitados, os arquivos e as verificações. Avalie visual, interação e persistência separadamente. Documente impedimentos com o papel, rota e ação que faltou conferir.
- Entregue ao designer um roteiro curto com caminho, ação e resultado esperado de cada lote, acompanhado das evidências locais. Retome a jornada anterior no ponto registrado. Publicação e PR seguem o fluxo próprio da release.

# Paridade do frontend e da API — 27/11/2026

Comparação do 88MarkPro (release local em `http://127.0.0.1:8089/app`, stack Compose `markpro88-release`) com a referência Orkestrya, observada no BrowserOS Neo com a conta autorizada e dados fictícios ("Cliente Fictício QA", "Demanda fictícia QA paridade", "Teste cursor QA"; login do portal `qa-cliente@example.com`, domínio reservado que não entrega e-mail). Jornadas concluídas: **1 (aprovação)**, **2 (gestão e uso do portal, por link direto)** e **3 (agenda e reservas, com a reserva pública verificada só no 88MarkPro)**. Viewports conferidos: 1440 × 900, 768 × 1024 e 390 × 844.

Matriz da skill `replica-diff`: [replica/features.csv](../replica/features.csv) (`yes/partial/no/skip`). Pontuação de funcionalidades calculada por `parity.py`: **64,5 / 100**, com 25 de 29 itens obrigatórios concluídos (a pontuação caiu porque as lacunas confirmadas do editor de propostas entraram na matriz) (linhas marcadas como melhoria própria, sem equivalente observado, ficam fora da pontuação). **Não há paridade total.** As jornadas 4 a 6, o acesso por senha do portal e a reserva pública na referência continuam pendentes de observação no Neo, e há lacunas abertas nas jornadas 1 a 3. Nenhuma captura da referência foi versionada.

Perfis aplicados: Liderança técnica conduziu a jornada; UX/UI, Frontend, Backend e QA atuaram em cada item; Segurança revisou o novo campo público `latestPath`; Banco avaliou e adiou "Cancelar envio" (exige migração).

## 1. Cobertura

### Por tipo

| Tipo | Inventariados | Comparados nos dois lados | Corrigidos | Retestados | Equivalentes sem mudança | Lacunas abertas | Sem conferência local | Pendentes de observação | Fora do escopo |
|---|---|---|---|---|---|---|---|---|---|
| Telas | 26 | 24 | 4 | 4 | 11 | 9 | 1 | 1 | — |
| Modais e formulários | 21 | 20 | 6 | 6 | 4 | 10 | 1 | — | — |
| Fluxos | 18 | 13 | 8 | 8 | 2 | 3 | 1 | 4 | — |
| Exclusões de produto | 2 | — | — | — | — | — | — | — | 2 |
| **Total** | **67** | **57** | **18** | **18** | **17** | **22** | **3** | **5** | **2** |

"Comparados nos dois lados" soma corrigidos, equivalentes e lacunas. **Lote visual global:** mais 12 itens na matriz (7 corrigidos e medidos, 1 parcial e 4 lacunas). Com Propostas, são 86 linhas no total; a tabela acima cobre as jornadas 1 a 3. A área inacessível ou não visitada permanece pendente e entra na contagem.

### Por módulo e papel

| Módulo | Papel | Itens | yes | partial | no | skip |
|---|---|---|---|---|---|---|
| Aprovação | Gestor | 8 | 6 | 1 | 1 | — |
| Demandas | Gestor | 14 | 4 | 2 | 8 | — |
| Link público de aprovação | Cliente | 5 | 2 | 2 | 1 | — |
| Clientes | Gestor | 2 | 1 | — | 1 | — |
| Agenda e reservas | Gestor / Visitante | 10 | 8 | — | 2 | — |
| Propostas | Gestor / Destinatário | 3 | 1 | — | 2 | — |
| Contratos | Gestor | 2 | 1 | — | 1 | — |
| Financeiro, Comercial, Acervo, Meu Dia, Social | Gestor | 5 | 2 | 1 | 2 | — |
| Configurações, Integrações | Gestor | 2 | — | — | 2 | — |
| Painel do Cliente | Gestor | 6 | 4 | — | 2 | — |
| Portal | Cliente | 8 | 5 | — | 3 | — |
| Plataforma (Maestro, Myra) | — | 2 | — | — | — | 2 |

### Matriz detalhada

Legenda da situação: **corrigido** (diferença reproduzida, alterada e retestada), **equivalente**, **lacuna** (diferença confirmada, não implementada), **não conferido** (referência observada, local não verificado), **pendente Neo** (não observado nesta rodada).

| ID | Área · ator | Como abrir | Estado / viewport | Referência observada | Local antes → depois | Componente / rota | Evidência | Situação |
|---|---|---|---|---|---|---|---|---|
| APR-NAV-01 | Aprovação · gestor | Menu Aprovação → Aprovação de posts | vazio e preenchido · 1440 | Três seções: posts, demandas, Lotes enviados | Posts mostrava só duas seções → três, com o mesmo componente das demandas | `DemandApprovalNavigation.tsx`, `pages/Approvals.tsx` | Neo: snapshot das seções | corrigido |
| APR-NAV-02 | Aprovação · gestor | Menu Aprovação | 1 demanda pendente · 1440 | Contador ao lado de "Aprovação de demandas" | Sem contador → contador acessível ("1 aguardando resposta") | `DemandApprovalNavigation.tsx` | Neo: nome acessível do link | corrigido |
| APR-LIST-01 | Aprovação · gestor | Aprovação → Aprovação de demandas | 1 enviada · 1440 | Lista com status e filtros | Quadro Aguardando/Ajuste/Aprovadas/Reprovadas, mesmos filtros | `DemandApprovalViews.tsx` | Neo | equivalente (visualização padrão difere) |
| APR-DET-01 | Aprovação · gestor | Clique no card enviado | pendente, ajuste pedido, aprovada · 390/768/1440 | Cliente, conteúdo, links, histórico | Igual; rodapé visível, fundo travado, sem rolagem horizontal nos três tamanhos | `DemandApprovalReview.tsx` | Neo: geometria do diálogo e captura 390 | equivalente |
| APR-DET-02 | Aprovação · gestor | Detalhe com ajuste pedido → Reenviar para o cliente | ajuste pedido · 1440 | Botão de reenvio com campo "O que foi ajustado" | Inexistente (era preciso voltar ao card) → diálogo com nota opcional, cria a rodada 2 | `DemandApprovalReview.tsx`; `POST /api/tasks/:id/approval {changeNote}` | Neo + teste "reenvio registra o ajuste…" | corrigido |
| APR-DET-03 | Aprovação · gestor | Detalhe após rodada 2 | aprovada · 1440 | Eventos em ordem cronológica | Reenvio aparecia abaixo da decisão anterior → ordem cronológica, rótulo "Ajustada e reenviada ao cliente" com a nota | `DemandApprovalReview.tsx` | Neo: leitura do histórico | corrigido |
| APR-DET-04 | Aprovação · gestor | Detalhe | — | Botões "Abrir card" e "Editar" | Só "Editar" observado | `DemandApprovalReview.tsx` | Neo (referência) | não conferido |
| APR-DET-05 | Aprovação · gestor | Detalhe pendente → Cancelar envio | pendente | Cancela a rodada | Ausente | exige status novo em `approvals` | Neo (referência) | lacuna |
| DEM-SEND-01 | Demandas · gestor | Card salvo → painel de ações | sem rodada, pendente, aprovada · 390/1440 | "Enviar para aprovação", "Aprovar pela agência", estado "Aprovação solicitada" | Só "Solicitar aprovação" na aba Aprovação → grupo de ações no topo do card com os três estados | `DemandApprovalSend.tsx`, `TaskEditor.tsx` | Neo, captura 390 | corrigido |
| DEM-SEND-02 | Demandas · gestor | Enviar → Enviar | após envio | Diálogo "Link de aprovação" com Copiar, Copiar mensagem, WhatsApp | Campo de texto solto → diálogo equivalente, mensagem com texto próprio | `DemandApprovalSend.tsx` | Neo | corrigido |
| DEM-SEND-03 | Demandas · gestor | Enviar com descrição vazia | sem conteúdo | Bloqueia com aviso junto ao campo | Enviava rodada vazia → interface bloqueia com aviso; API mantém compatibilidade | `DemandApprovalSend.tsx`, `TaskEditor.tsx` | Neo: botão Enviar desabilitado e aviso | corrigido parcialmente |
| DEM-SEND-04 | Demandas · gestor | Aprovar pela agência → Aprovar | pendente | Registra aprovação da agência | Inexistente → cria/decide a rodada; histórico "Aprovada pela agência"; botão some após aprovar | `DemandApprovalSend.tsx`; `decidedByTeam` em `approvalList` | Neo + teste de API | corrigido |
| DEM-SEND-05 | Demandas e Clientes · gestor | Enviar para aprovação; Novo cliente | — | Escolha "E-mail" ou "Só gerar o link" e lembretes automáticos | Ausente; a API não envia e-mail de aprovação | — | Neo (referência), código | lacuna |
| DEM-SEND-06 | Demandas · gestor | Enviar para aprovação | — | Destinos por resposta e "Marcar com etiquetas" também em demandas | Só posts têm destinos por resposta | `server/workflows.js` | Neo, código | lacuna |
| DEM-RT-01 | Demandas · gestor | Nova demanda → digitar na descrição vazia | 1440 | Texto digitado mantém a ordem | **Defeito:** primeira letra ia para o fim ("onteúdo…C") → cursor preservado ao sanitizar | `RichText.tsx` | Banco local antes/depois; Neo | corrigido |
| DEM-BOARD-01 | Demandas · gestor | Quadro → Selecionar | 1 card | Modo de seleção múltipla | Ausente | `pages/Demands.tsx` | Neo | lacuna |
| DEM-BOARD-02 | Demandas · gestor | Cabeçalho da coluna → Ordenar e filtrar | 1 card | Ordenação e filtros por cliente/responsável na coluna | Ausente | `DemandBoardControls.tsx` | Neo | lacuna |
| DEM-BOARD-03 | Demandas · gestor | Cabeçalho da coluna → Power-ups | — | Diálogo de automações da coluna | Ausente | — | Neo | lacuna |
| DEM-BOARD-04 | Demandas · gestor | Cabeçalho da coluna → Remover | — | Botão no cabeçalho | Não conferido se está em "Mais opções do quadro" | — | Neo (referência) | não conferido |
| DEM-ED-01 | Demandas · gestor | Editor → anexos | — | Arquivo, Link e Google Drive | Só arquivo | `TaskEditor.tsx` | Neo | lacuna |
| DEM-ED-02 | Demandas · gestor | Editor → barra da legenda | — | Iniciais maiúsculas, botões desabilitados sem seleção, "Salvar como padrão" | Ausentes | `CaptionEditor.tsx` | Neo | lacuna |
| DEM-ED-03 | Demandas · gestor | Editor → Escolher cliente | 1 cliente | Avatar e favoritos | Lista simples | `TaskFields.tsx` | Neo | lacuna |
| CLI-01 | Clientes · gestor | Clientes → Novo cliente → Salvar | vazio | Foto, capa, cores, segmento, contato, painel | Equivalente; card com Ativo/Atrasadas/Saúde | `ClientEditor.tsx` | Neo | equivalente |
| CLI-02 | Clientes · gestor | Novo cliente → Mensalidade | — | Campo com máscara de moeda | Número simples | `ClientEditor.tsx` | Neo | lacuna |
| PUB-01 | Link público · cliente | Ver como o cliente | rodadas 1 e 2 · 1440 | Nome, Aprovar / pedir ajuste / Reprovar, motivo | Equivalente; decisão persistida e vista pelo gestor | `PublicApproval.tsx`, `POST /api/public/approval/:token` | Neo | equivalente |
| PUB-02 | Link público · cliente | Link da rodada 1 após reenvio | rodada 2 ativa | Mesmo link passa a mostrar a nova versão | Link antigo ficava na rodada 1 → aviso com "Abrir a versão atual" | `GET /api/public/approval/:token` (`latestPath`), `PublicApproval.tsx` | Neo + teste (inclui revogação) | corrigido parcialmente (diferença intencional) |
| PUB-03 | Link público · cliente | Comentário para a agência | — | Comentário que não muda a decisão | Ausente | — | Neo | lacuna |
| PUB-04 | Link público · cliente | Pedir alteração | — | Campo com rótulo próprio | Rótulo do campo incluía o texto do botão → botão fora do rótulo | `PublicApproval.tsx` | Neo: nome acessível | corrigido |
| PUB-05 | Link público · cliente | Após decidir | decidido | "Alterar minha decisão" | Existe no código; não retestado | `PublicApproval.tsx` | — | não conferido |
| MD-01 | Meu Dia · gestor | Menu Meu Dia | vazio | Botão Personalizar | Ausente | `pages/MyDay.tsx` | Neo | lacuna |
| AG-01 | Agenda · gestor | Menu Agenda | vazio | Mês/Semana/Dia/Lista, Minha agenda/Agência, Disponibilidade | Equivalente no cabeçalho | `pages/Agenda.tsx` | Neo | equivalente |
| ACV-01 | Acervo · gestor | Menu Acervo de Pauta | vazio | Busca, cartões/lista, anotação rápida, filtros | Equivalente | `pages/Ideas.tsx` | Neo | equivalente |
| SOC-01 | Social · gestor | Menu Social | vazio | Contas, agendamentos, métricas, visualizações | Tela genérica de registros | `ModulePage.tsx` | Neo | lacuna |
| PROP-01 | Propostas · gestor | Menu Propostas | vazio | Contadores, nova proposta | Equivalente | `pages/Proposals.tsx` | Neo | equivalente |
| PROP-02 | Propostas · gestor | Modelos de proposta | — | 11 modelos prontos | 0 modelos | dados iniciais | Neo | lacuna |
| CON-01 | Contratos · gestor | Menu Contratos | vazio | Contadores, filtros, modelos | Equivalente | `pages/Contracts.tsx` | Neo | equivalente |
| CON-02 | Contratos · gestor | Modelos | — | 9 modelos prontos | 0 modelos | dados iniciais | Neo | lacuna |
| FIN-01 | Financeiro · gestor | Menu Financeiro | vazio | Inclui "Tendência das maiores despesas" e "Previsão do mês" | Sem esses dois blocos | `FinanceWorkspace.tsx` | Neo | lacuna parcial |
| COM-01 | Comercial · gestor | Menu Comercial | vazio | Funil, seções, filtros, meta | Equivalente | `CommercialCRM.tsx` | Neo | equivalente |
| PNL-01 | Painel do Cliente · gestor | Clientes → Painel do Cliente | 1 cliente · 390/768/1440 | Resumo (clientes, ativos, sem painel) e situação por cliente | Sem resumo → contadores que filtram a lista e selo Ativo/Desativado/Sem painel; sem rolagem horizontal | `ClientPortalIndex.tsx`, `ClientParity.css` | Neo | corrigido |
| PNL-02 | Painel do Cliente · gestor | Painel → Configurar acesso | sem painel | E-mail, endereço, cinco métodos de acesso | Mesmos cinco métodos; formulário na própria página (a referência usa um diálogo "Criar painel") | `PortalPanel.tsx`, `/api/clients/:id/portal` | Neo | equivalente |
| PNL-03 | Painel do Cliente · gestor | Painel → Ajustar as áreas | sem painel | Todas as áreas marcadas por padrão | **Defeito:** nenhuma área marcada (portal vazio se salvo assim) → todas, como no cadastro de cliente | `PortalPanel.tsx` | Neo | corrigido |
| PNL-04 | Painel do Cliente · gestor | Criar painel → Usuário | — | Login por nome de usuário além do e-mail | Só e-mail | login do portal | Neo | lacuna |
| PNL-05 | Painel do Cliente · gestor | Criar link direto, sem senha | painel ativo | Copiar link, Copiar mensagem, WhatsApp | Rótulo do campo incluía "Copiar link"; sem mensagem → campo com rótulo próprio, Copiar link e Copiar mensagem (texto próprio) | `PortalPanel.tsx` | Neo | corrigido |
| PNL-06 | Painel do Cliente · gestor | Lista de painéis | — | Contador "No painel agora" | Ausente | — | Neo | lacuna |
| POR-01 | Portal · cliente | Abrir o link direto | 1440 | Entra sem senha no Início | Equivalente; gerar novo link encerra a sessão anterior | `Portal.tsx` | Neo | equivalente |
| POR-02 | Portal · cliente | Início | 2 entregas aprovadas | Atenção, ajuda, publicações, entregas | Equivalente | `PortalHome.tsx` | Neo | equivalente |
| POR-03 | Portal · cliente | Aprovações → Demandas | 2 aprovadas | Contadores e lista | Equivalente (Todas 2, Aprovados 2, lista) | `PortalApprovals.tsx` | Neo | equivalente |
| POR-04 | Portal · cliente | Aprovações → Planejamento | — | Aba de aprovação de planejamento | Ausente | — | Neo | lacuna |
| POR-05 | Portal · cliente | Novo pedido; Mensagens | — | Anexar arquivo | "Implementação futura" | área Arquivos | Neo | lacuna |
| POR-06 | Portal · cliente | Em andamento, Calendário, Anotações, Métricas, Conta | vazio | Mesmas seções e estados vazios | Equivalente | componentes `Portal*.tsx` | Neo | equivalente |
| POR-07 | Portal · cliente | Tab ao abrir qualquer página; Calendário | 1440 | "Pular para o conteúdo"; "Mês anterior, outubro de 2026" | Ausente; "Mês anterior" → primeiro foco é o link de pular, que leva ao conteúdo; rótulos com o mês | `Portal.tsx`, `PortalCalendar.tsx`, `PortalUI.css` | Neo com teclado | corrigido |
| POR-08 | Portal · cliente | Login com senha, convite por e-mail, pessoas adicionais | — | — | — | — | — | pendente Neo |
| AG-02 | Agenda · gestor | Agenda → Mês/Semana/Dia/Lista | vazio · 1440 | Quatro visões, Minha agenda/Agência | Equivalente; o Dia local traz faixa da semana e resumo | `pages/Agenda.tsx` | Neo | equivalente |
| AG-03 | Agenda · gestor | Nova atividade → Dia | 1440 | Campo de data com calendário próprio | Campo nativo do navegador → primitiva `DatePicker` do sistema; 02/12 gravado como 09:00–09:30 -03:00 | `pages/Agenda.tsx` | Neo + banco | corrigido |
| AG-04 | Agenda · gestor | Nova atividade | — | Ícone da atividade (31 opções) | Ausente | — | Neo | lacuna |
| AG-05 | Agenda · gestor | Nova atividade | — | E-mail do convidado | Ausente (exige envio de convite) | — | Neo | lacuna |
| AG-06 | Agenda · gestor | Datas comemorativas | recolhida/expandida | 10 datas, adicionar e adicionar todas, navegação por mês | Equivalente, com rótulos mais descritivos | `AgendaSpecialDates.tsx` | Neo | equivalente |
| AG-07 | Agenda · gestor | Disponibilidade | link desativado | Ativar, Seg a Sex 9h–18h, dias, salvar | Equivalente; salvo e reaberto com link ativo e 45 h livres (referência só observada, sem salvar) | `AgendaAvailability.tsx` | Neo | equivalente |
| AGRES-01 | Reservas · visitante | Link público → dia → horário → dados → Confirmar; Remarcar; Cancelar | 30/11 10:00 → 01/12 15:30 → cancelada | Não exercitado: o link está desativado na conta de referência | Reserva, remarcação e cancelamento funcionam; o gestor vê o slot certo em cada etapa; banco grava -03:00 e status Cancelada | `AgendaBooking.tsx`, `/api/public/agenda*` | Neo + banco | local verificado; referência pendente |
| AGRES-02 | Reservas · visitante | Link público → sábado | Seg a Sex | Não observado | Dias sem horário eram clicáveis e mostravam a lista vazia → desabilitados e anunciados "sem horários" | `server/agenda.js` (`openWeekdays`), `AgendaBooking.tsx` | Neo + teste | corrigido |
| AGRES-03 | Reservas · visitante | Link público → horário | — | — | "Sábado, 28 De Novembro" → "Sábado, 28 de novembro" | `agendaBooking.css` | Neo | corrigido |
| CFG-01 | Configurações · gestor | Configurações por aba | — | — | — | — | — | pendente Neo |
| INT-01 | Integrações · gestor | Google Agenda/Tasks/Drive | — | — | — | — | — | pendente Neo |
| MAE-01, MYRA-01 | Plataforma | Menu Maestro; Comercial → Myra | — | Assistentes de IA | Retirados por decisão de produto | — | — | skip |

## 2. Mudanças por jornada

Jornada 1: demanda → aprovação → link do cliente → retorno à agência.

| Defeito reproduzido | Resultado observado depois | Arquivos |
|---|---|---|
| Ao digitar na descrição vazia, a primeira letra ia para o fim do texto. O banco gravou `<p>onteúdo…C</p>`. | O cursor é restaurado ao regravar o HTML sanitizado. O banco gravou `<p>Cursor estável</p>`. | `app/src/components/RichText.tsx` |
| O card só oferecia "Solicitar aprovação" dentro da aba Aprovação, sem diálogo de link nem aprovação pela agência. O link "Abrir aprovações" levava aos posts. | Grupo de ações no topo do card: Enviar/Reenviar, "Aprovação solicitada · Ver aprovação do cliente" e "Aprovar pela agência". Diálogos de envio, link (Copiar, Copiar mensagem, WhatsApp) e confirmação. O link leva à seção da demanda. | `DemandApprovalSend.tsx` (novo), `TaskEditor.tsx`, `TaskComposer.css` |
| Era possível enviar uma demanda sem conteúdo. | O diálogo e a aba bloqueiam com "Escreva o que o cliente precisa aprovar ou anexe um arquivo." | `DemandApprovalSend.tsx`, `TaskEditor.tsx` |
| A aprovação de posts não mostrava "Lotes enviados" e não havia contadores. | Três seções em todas as páginas, com contador acessível de pendentes. | `DemandApprovalNavigation.tsx`, `pages/Approvals.tsx`, `ApprovalsParity.css` |
| Depois do pedido de ajuste, o detalhe não permitia reenviar. | "Reenviar para o cliente" com nota opcional cria a rodada N+1. A nota aparece no histórico. | `DemandApprovalReview.tsx`, `server/index.js`, `server/workflows.js` |
| O histórico listava o reenvio abaixo da decisão anterior. | Ordem cronológica. | `DemandApprovalReview.tsx` |
| O link da rodada 1 continuava preso à rodada antiga. | Aviso "A agência enviou uma versão atualizada" com acesso à rodada atual. O aviso some se a rodada atual for revogada ou expirar. | `server/index.js`, `server/workflows.js`, `PublicApproval.tsx`, `PublicExperience.css` |
| A aprovação feita pela agência aparecia como "Cliente aprovou". | "Aprovada pela agência". A listagem expõe `decidedByTeam`. | `server/workflows.js`, `DemandApprovalReview.tsx` |
| O rótulo do motivo do cliente incluía o texto do botão de cancelar. | O botão foi movido para fora do rótulo, com texto próprio ("Desistir desta resposta"). | `PublicApproval.tsx` |

Jornada 2: gestão e uso do portal.

| Defeito reproduzido | Resultado observado depois | Arquivos |
|---|---|---|
| Ao configurar o painel de um cliente sem conta, nenhuma área vinha marcada (o cadastro de cliente marcava todas). | Todas marcadas por padrão, como na referência. | `PortalPanel.tsx` |
| A lista de painéis não tinha resumo nem situação por cliente. | Contadores (Clientes, Painéis ativos, Desativados, Sem painel) que filtram a lista e selo de situação. | `ClientPortalIndex.tsx`, `ClientParity.css` |
| O rótulo do link direto incluía o texto do botão; faltava "Copiar mensagem". | Rótulo próprio, Copiar link e Copiar mensagem. | `PortalPanel.tsx` |
| O portal não tinha "Pular para o conteúdo", e as setas do calendário diziam só "Mês anterior/Próximo mês". | O link de pular é o primeiro foco e leva a `#conteudo-portal`; os rótulos incluem o mês. | `Portal.tsx`, `PortalCalendar.tsx`, `PortalUI.css` |

A jornada 2 não alterou a API.

Jornada 3: agenda e reservas públicas.

| Defeito reproduzido | Resultado observado depois | Arquivos |
|---|---|---|
| No link público, sábado e domingo (sem disponibilidade) eram clicáveis e só depois mostravam "Nenhum horário livre". | A API pública informa `openWeekdays`; o calendário desabilita os outros dias e os anuncia como "sem horários". Vale também na remarcação. | `server/agenda.js`, `AgendaBooking.tsx`, `tests/api.test.js` |
| A data do horário saía "Sábado, 28 De Novembro" (`text-transform: capitalize`). | Só a primeira letra é maiúscula. | `agendaBooking.css` |
| Nova atividade usava o seletor de data nativo, diferente do resto do sistema. | Usa a primitiva `DatePicker`; a data escolhida é gravada corretamente. | `pages/Agenda.tsx` |

API: `GET /api/public/agenda/:token` e `GET /api/public/agenda-reservations/:key` retornam `openWeekdays` (dias da semana 0–6 com intervalo). O campo é aditivo e não expõe horários ocupados.

Observação sobre a referência: abrir o link direto do portal no mesmo navegador encerrou a sessão da agência no Orkestrya, e foi preciso entrar de novo. No 88MarkPro, a sessão do gestor e a do portal convivem no mesmo navegador.

Contrato da API (jornada 1), documentado em [API.md](API.md):

- `POST /api/tasks/:id/approval` aceita o corpo opcional `{changeNote}`, com validação estrita.
- `GET /api/public/approval/:token` retorna `latestPath`.
- A listagem de aprovações inclui `decidedByTeam`.

Chamadas sem corpo continuam válidas. Nenhuma migração foi criada.

**Validação**

- `npm run build`: aprovado (aviso de bundle acima de 500 kB já conhecido).
- `.\scripts\test.ps1` em `marketing88_test`: 216 aprovados, 0 falhas (repetido após as jornadas 2 e 3).
- O caso novo cobre: nota ignorada na rodada 1, corpo inválido (422), `latestPath`, revogação, `taskId` fora da resposta pública e `decidedByTeam`.
- BrowserOS Neo: jornada completa repetida nos dois sistemas, com rodada 1 → ajuste pedido → edição → rodada 2 com nota → link antigo → aprovação → duas rodadas no histórico do gestor.

## Aceite visual — lote global (prints 1 a 6)

Critério da [tarefa visual](TAREFA_CLAUDE_PARIDADE_VISUAL_GLOBAL.md): o aceite visual é registrado separadamente do funcional. As medidas são em pixels CSS a 1440 × 900, no topo da rolagem, com o mesmo registro fictício nos dois sistemas. Capturas ficam fora do Git.

| ID | Papel · estado · viewport | Referência | Antes | Depois | Componente | Visual | Funcional |
|---|---|---|---|---|---|---|---|
| VIS-DEM-01 | Gestor · demanda salva, "A fazer"/"Feito" · 1440, 768, 390 | Modal 1152 × 810; etapa no topo 75; título 109 (28 px); seletores 161 (30 px de altura, pílula); painel escuro 288 px a partir de y 211, `#16171b`, raio 28, padding 16; ações 36 px em y 65 (Concluir, capa, …, power-ups, fechar); rodapé com Excluir à esquerda e Fechar/Salvar à direita | Modal 1080 px; linha de 4 botões acima do título (título em y 176); só Fechar no cabeçalho; painel sem ações; Excluir centralizado; anexos e abas abaixo das duas colunas | Modal 1152 × 810; etapa 75; título 109; seletores 160; painel 288 px em y 210; ações em y 65 (Concluir/Reabrir, capa, …, fechar); aprovação e cronômetro no topo do painel; card "Anexos da equipe" e card de abas na coluna esquerda; card "Visível para o cliente" com interruptores; rodapé à esquerda/direita. Em 768/390 as colunas empilham, sem rolagem horizontal | `TaskEditor.tsx`, `TaskFields.tsx`, `TaskComposer.css`, `DemandApprovalSend.tsx` | igual (exceto VIS-DEM-03 a 06) | salvo e reaberto; abas, comentário e histórico acessíveis também para quem só lê |
| VIS-DEM-02 | Gestor · prioridade aberta · 1440 | Título "Prioridade"; Sem prioridade (cinza), Alta (vermelho), Média (amarelo), Baixa (verde); marca na selecionada; linha realçada; sem busca | Menu genérico com busca; Baixa/Normal/Alta/Urgente sem cor | Menu com título, pontos 10 px, marca, realce, sem busca; Escape fecha só o menu e devolve o foco; seta move o foco | `TaskFields.tsx` (`PriorityChoice`), `lib/priority.ts` | igual | "Alta" gravada e reaberta; `Normal` antigo preservado e exibido como "Média"; demanda nova sem prioridade (vazio) |
| DEM-SEND-01 | Gestor · aprovação aprovada | Selo verde "aprovado · Ver aprovação do cliente" e botão escuro "Pedir nova aprovação" no painel | Grupo de botões acima do título (aceite funcional anterior) | Mesmo conteúdo dentro do painel escuro, com o estado aprovado | `DemandApprovalSend.tsx` | igual | preservado |
| APR-LIST-01 | Gestor · Aprovação de demandas · 1440 | Visualização inicial em lista (tabela) | Quadro | Lista como padrão; a preferência salva de cada pessoa é mantida | `pages/Approvals.tsx` | igual após a mudança | preservado |
| VIS-CFG-01 | Admin · Agência → Empresa · 1440/768/390 | Duas colunas de 533 px, espaço 24, cards brancos com raio 28 e padding 32; Empresa à esquerda; Uso do plano, Agendamentos, E-mails, Formulário e Privacidade à direita | Uma coluna; resumo de uso dentro do formulário; logo no meio dos dados | Duas colunas de 531 px; Telefone e Documento lado a lado (225 px cada); cards à direita na mesma ordem (sem "Agendamentos"); logo movido para Marca; empilha em 768/390 | `Settings.tsx`, `SettingsParity.css` | igual (exceto VIS-CFG-02) | Telefone salvo e reaberto; o layout do Perfil foi preservado |
| VIS-CFG-03 | Admin · Equipe → Setores e cargos | Três seções empilhadas com título, contador, descrição e ação; card do setor 252 × 128, cor do setor, raio 16; estado vazio centralizado; pessoas com atalhos sem setor/cargo e filtros | Duas colunas com listas simples e ponto de cor; diálogo só com nome e cor | Mesma estrutura; card 252 × 128 na cor `#2563eb` (igual); diálogo com nome, descrição, 15 cores, cor livre, emoji e prévia | `TeamStructure.tsx`, `TeamStructure.css`, `server/workspaceSettings.js` | igual | setor e cargo criados; pessoa atribuída e mostrada após recarregar |
| VIS-CFG-04 | Admin · Equipe → Mapa | 5 indicadores; painéis Setores (sem setor), Squads, Clientes (ativos sem squad), Projetos | Um card "Sem setor" com nomes | Mesmos indicadores e painéis; os totais batem com a referência para os mesmos dados fictícios | `TeamMap.tsx` | igual | totais derivados dos cadastros |
| FUN-CFG-01 | Admin · pessoas | — | **Defeito:** o bootstrap não enviava setor e cargo, e a tela sempre mostrava "Sem setor" | Bootstrap envia `department` e `jobTitle`; teste cobre | `server/index.js`, `tests/api.test.js` | — | corrigido |
| FUN-CFG-02 | Qualquer pessoa · Perfil | — | **Defeito:** o navegador preenchia "Senha atual" e o Perfil abria como "Alterações não salvas", pedindo confirmação ao sair | Campo só aceita preenchimento depois do foco | `Settings.tsx` | — | corrigido |

Diferenças restantes deste lote: VIS-DEM-03 (sete ações do menu "…"), VIS-DEM-04 (arte pronta e anexos por Link/Drive), VIS-DEM-05 (salvamento automático), VIS-DEM-06 (power-ups e Agendar post) e VIS-CFG-02 (Agendamentos no quadro). A ordem do modal no celular (painel abaixo do conteúdo) ainda precisa ser conferida contra a referência a 390 px.

Itens antes classificados como equivalentes só pelo snapshot (APR-DET-01, CLI-01, PUB-01, POR-02/03/06, AG-02/06/07, PROP-01, CON-01, COM-01, ACV-01) mantêm o aceite **funcional**, mas o aceite **visual** deles ainda não foi medido com capturas pareadas e fica pendente na próxima passagem.

## Jornada 4 — Propostas (PROPFLOW-01, critério visual e funcional)

| ID | Papel · estado · viewport | Referência | Antes | Depois | Componente | Visual | Funcional |
|---|---|---|---|---|---|---|---|
| VIS-PROP-01 | Gestor · lista vazia e com 1 aceita · 1440 | Card escuro "Valor em aberto" (430 px) com selo de situação; 6 contadores em grade 3 × 2 (204 × 128) com ícones em círculo laranja; título "Propostas" fora do card; "Modelos de proposta" no fim | Linha única de 6 contadores (173 × 102) sem ícone; modelos antes da lista | Card escuro com valor em aberto calculado (Enviadas + Em andamento); grade 3 × 2 com ícones; título fora do card; filtros só com propostas; modelos no fim | `Proposals.tsx`, `Proposals.css` | igual | contadores e valor conferidos após o aceite |
| VIS-PROP-02 | Gestor · nova proposta · 1440 | "Modelo e cliente" antes de "Dados da proposta" (título, número, status, validade, capa) | Uma seção misturando os campos | Duas seções na ordem da referência; o campo de número ganhou nome acessível | `ProposalEditor.tsx` | igual | proposta salva |
| PROPFLOW-01 | Gestor → destinatário · 1440 | Não exercitado na referência nesta rodada | — | "Gerar link para o cliente" muda o status para Enviada; a página pública mostra itens, investimento e decisão; o aceite com nome muda para "Aceita"; a lista atualiza "Aceitas 1" e zera o valor em aberto | `PublicProposal.tsx`, `decideProposal` | — | verificado no 88MarkPro |

Lacunas confirmadas no editor: pagamento embutido (VIS-PROP-03), "Enviar sem contrato" (VIS-PROP-04), atalhos de observações (VIS-PROP-05) e o campo "Nome do item" a mais (VIS-PROP-06). Efeito do aceite, conforme a regra implementada: decisão e versão gravadas, auditoria, notificação e formulário de entrada, se configurado. Nada vai para CRM ou Financeiro sem uma oportunidade vinculada. O aceite na referência (outra conta de produção) ainda não foi exercitado. **Próximo ID: CON-VIS-01** (Contratos), depois Comercial, Comunicação, Financeiro e as demais telas, com o mesmo critério.

### Correções a partir do print do usuário (modal da demanda a ~1260 px)

| Diferença no print | Correção | Situação visual |
|---|---|---|
| Botões e linhas do painel escuro saíam pela direita; "Sem data de postagem" cortado | Coluna da grade limitada a `minmax(0,1fr)`; valor com reticências; `box-sizing` no painel | igual (Neo 1260/1440/768/390) |
| Linha "Postagem" em Demanda | Só aparece em Post (como na referência) | igual (Neo) |
| "Enviar" antes de "Aprovar pela agência" | "Aprovar pela agência" primeiro; "Enviar post para aprovação" em Post | igual (Neo) |
| Ícone do anexo colado no nome | Anexo em pílula com espaço entre ícone e nome | igual (Neo) |
| Contorno roxo padrão do navegador na aba "Comentários" | Contorno de foco com a cor do sistema | igual (Neo) |

## Aceite visual — lote 3 (modais e telas comerciais, Neo reconectado)

Medidas em pixels CSS no mesmo estado dos dois sistemas: demanda fictícia "Demanda fictícia QA paridade" a 1260 e 390, e as demais telas a 1440. Depois de cada correção, o contêiner foi reconstruído e a tela, reaberta. Nenhuma das telas abaixo tem rolagem horizontal a 390 ou 768.

| ID | Papel · estado · viewport | Referência | Antes | Depois | Componente | Visual | Funcional |
|---|---|---|---|---|---|---|---|
| VIS-DEM-07 | Gestor · demanda aprovada · 1260 | Títulos de seção 14px/600 com ícone em círculo de 24 px; chips 600 com divisória de 1 px entre grupos; painel com o status "aprovado" (ícone em círculo de 32 px e seta) antes de "Pedir nova aprovação"; rótulos 12px/500 e valores 14px/600 a 166 px da borda; abas 13px/600 em 32 px com ícone; compositor branco com envio redondo; rodapé 14px/600 em 42 px, Excluir com borda vermelha suave | Títulos 13–15px/500 sem círculo; uma divisória; botão antes do status; abas laranja de 11px; comentário com rótulo e botão "Enviar comentário"; rodapé 12px em 44 px | Igual à referência nos pontos medidos; "Aguardando informação do cliente" com o nome do cliente | `TaskEditor.tsx`, `TaskFields.tsx`, `DemandApprovalSend.tsx`, `TaskChecklistEditor.tsx`, `TaskComposer.css` | igual (exceto VIS-DEM-03 a 06) | comentário enviado e listado; pedido de informação abre o campo; Escape com alteração pede confirmação |
| VIS-DEM-08 | Gestor · demanda · 390 | Folha inferior de largura total com alça; Salvar/Fechar e lixeira logo abaixo do cabeçalho; Concluir só com ícone; chips e barra de formatação em uma linha com rolagem | Modal com margem de 16 px; rodapé de 150 px no fim; chips e barra quebrando em várias linhas | Mesma disposição da referência | `TaskComposer.css` | igual | sem rolagem horizontal |
| CON-VIS-01 | Admin · Contratos vazio · 1440 | Botões 46 px 14px/600 com ícone ("Gerenciar modelos", "Já assinado"); estado vazio 14px/600 escuro com botão em pílula de 40 px; valor em peso 300 | Botões 38 px 12px sem ícone; título do vazio cinza; botão quadrado | Igual | `Contracts.tsx`, `CommercialParity.css`, `WorkspaceLayout.css` | igual (exceto modelos prontos, CON-02) | preservado |
| CON-VIS-02 | Admin · Novo contrato · 1440 | Abas segmentadas de largura total com ícones; asterisco vermelho junto ao rótulo; 16 px entre campos; Valor com "R$"; "Opcional" em Escopo e Renovação | Abas pequenas à esquerda; asterisco em outra linha; campos colados; valor "0" | Igual | `Contracts.tsx`, `CommercialParity.css` | igual | formulário inalterado (mesmos campos e envio) |
| FIN-VIS-01 | Admin · Financeiro · 1440 | "Recebimento" antes de "Despesa"; data "Sexta-feira, 27 de novembro"; saudação pelo horário; "No zero a zero" quando o resultado é 0 | Despesa antes; data com todas as iniciais maiúsculas; **"Bom dia" fixo**; zero exibido como "Resultado positivo" | Igual | `FinanceWorkspace.tsx`, `FinanceWorkspace.css` | igual (exceto FIN-02) | saudação e resultado corrigidos |
| FIN-VIS-02 | Admin · Novo lançamento · 1440 | Título com "lançamento" em laranja; margem 32; rótulos 13px/500; valor com "R$" e foco automático com anel laranja; rodapé em pílula | Margem 58; rótulos 12px/400; foco no botão Fechar; rodapé com cantos de 9 px | Igual | `FinanceEntryModal.tsx`, `Modal.tsx`, `ModalLayout.css` | igual | lançamento fictício de R$ 150 salvo digitando direto no campo focado |
| CLI-VIS-01 | Admin · Novo cliente · 1440 | Título com destaque; pílula de modo 24 px 12px/600; avatar 56 px; "Adicionar foto" 12px/600 laranja (também no modo escuro); rótulos 13px/500 | Pílulas 11px; "Adicionar foto no modo escuro" visível; rótulos 12px/400; dicas de 10px | Igual; o nome acessível do modo escuro foi mantido | `ClientEditor.tsx`, `ClientParity.css` | igual | preservado |
| AG-VIS-01 | Gestor · Nova atividade · 1440 | Rolagem interna com rodapé fixo; campos em pílula cinza; Dia/Início/Fim em linha; Repetir em card cinza; Endereço com "Para reunião presencial"; foco no Título | Diálogo inteiro rolando, sem rodapé visível; campos brancos com borda e seletores nativos empilhados | Igual, exceto o seletor de ícone, vários clientes e convidados (AG-04, AG-08) | `Agenda.tsx`, `agenda.css` | igual (exceto AG-04/AG-08) | atividade semanal criada, reaberta com "Toda semana" e data final |
| PROP-VIS-07 | Gestor · Nova proposta · 1440 | Título 40px/300 com link "← Propostas"; seções numeradas; "Gerenciar modelos" à direita; Título largo e Número estreito com "Gerar número"; barra "Nenhuma alteração" | Ícone no título e botão "Voltar"; seções sem número; link solto; Título e Número em linhas separadas | Igual; a seção extra "Conteúdo da proposta" foi mantida e numerada | `ProposalEditor.tsx`, `Proposals.css` | igual (exceto VIS-PROP-03 a 06) | preservado |
| GLB-VIS-01 | Todas as telas com cabeçalho compartilhado · 1440 | Título 40px/300/−1px; botão principal 44 px 14px/600 | 37–40px/400; 38 px 12px | Igual (Clientes mantém 40 px, como na referência) | `WorkspaceLayout.css` | igual | — |
| GLB-VIS-02 | Todos os modais | Rodapé em pílula 14px/600; rótulos 13px/500 #63636b; dicas 12px; margem 32; foco no campo principal | Cantos 9 px, 12px/550; dicas de 10px; margem 28–30; **foco automático não funcionava** (o `showModal` levava o foco ao botão Fechar) | Igual; `Modal.tsx` foca `[data-autofocus]` após abrir | `Modal.tsx`, `ModalLayout.css` | igual | defeito corrigido |

Lacunas confirmadas nesta rodada: **FIN-02** (três cards da visão geral do Financeiro), **FIN-03** ("Recebimento" na referência leva para Lançamentos), **AG-08** (vários clientes e convidados por e-mail na atividade) e os modelos prontos (PROP-02/CON-02).

## Aceite visual — lote 4 (Comercial e demais telas da agência)

Mesmo critério: pares de capturas no Neo a 1440, mesmo estado e posição de rolagem; depois de cada correção, contêiner reconstruído e tela reaberta. Todas as telas abaixo foram conferidas também a 390 px, sem rolagem horizontal.

| ID | Tela · viewport | Referência | Antes | Depois | Visual | Funcional |
|---|---|---|---|---|---|---|
| COM-VIS-01 | Comercial · 1440 | Abas Funil/Lista/Hoje + "Mais" (Relatórios, Automações, Importar, Integrações, Configurações); filtros em uma linha de pílulas de 44 px; meta "Meta de novos clientes, Novembro" com "Editar meta" laranja; resumo com ícones e linhas pontilhadas; colunas de 284 px com "Arraste um card aqui" | Seis abas soltas; **filtros empilhados em largura total** (o seletor herdava 100% de largura); colunas de 232 px | Igual | igual | "Mais" abre Relatórios; oportunidade fictícia de R$ 1.200 criada e exibida no funil |
| COM-VIS-02 | Nova oportunidade · 1440 | Título com destaque; margem 32; campos cinza em pílula; "R$" dentro de Valor mensal e Setup; "Opcional: preenche o contrato automaticamente" em Documento e Endereço | Campos brancos com borda; valores com "(R$)" no rótulo e 0 visível | Igual | igual | salvo |
| HOME-VIS-01 | Início · 1440 | "+1 novo em novembro", "1 administrador", "Nenhuma atrasada", "Nada esperando o cliente" | **"1 novos em novembro", "1 administradores"** | Concordância corrigida e textos da referência | igual | — |
| MD-VIS-01 | Meu Dia · 1440 | Saudação à esquerda (40px/300) com "agência · sexta-feira, 27 de novembro"; filtros em uma linha | Saudação centralizada, data com iniciais maiúsculas e ano; filtros empilhados | Igual (o botão Recompensas fica no lugar de Personalizar) | igual | — |
| DEM-VIS-01 | Demandas (quadro) · 1440 | Card 24 px com título 14px/600 e cliente com avatar de 20 px; colunas até o pé da página | Cliente em texto pequeno; círculo "—" e "0/0" mesmo sem responsável nem checklist; colunas curtas | Igual | igual | concluir e abrir preservados |
| APR-VIS-01 | Aprovação · 1440 | Abas com ícone; vazio em card branco "Nenhum post enviado" + "Novo post" | Abas sem ícone; vazio solto com texto de demanda | Igual | igual | — |
| MOD-VIS-01 | Funil, Mapa Mental, Social · 1440 | Título 40px/300 com ícone laranja; só ações e vazio "Nenhum funil ainda" + "Criar o primeiro funil" | Título em negrito com subtítulo; "Visualização salva", busca e seletores nativos mesmo sem registros | Igual; busca e visualizações aparecem quando há registros | igual (exceto pastas e lixeira, GAP-FOLDERS; Social depende de SOC-01) | — |
| MP-VIS-01 | Plano de Mídia · 1440 | Três cards separados com valor em R$ e contador; comissão em card escuro; abas e busca na mesma linha | Contêiner único com a contagem em destaque | Igual | igual | — |
| COMM-VIS-01 | Comunicação · 1440 | Painéis separados por 16 px; "Nenhuma conversa ainda"; filtros escuros juntos | Painéis colados; **título do vazio invisível** (escuro sobre escuro); "Tipo" afastado | Igual | igual | — |
| CFG-VIS-05 | Configurações → Perfil · 1440 | Placeholders (CPF, celular, e-mail, CNPJ, PIX) e dicas sob CPF, Cargo, Setor, Senha atual | Campos vazios sem dica | Igual; o Perfil continua abrindo sem "Alterações não salvas" | igual | — |
| GLB-VIS-03 | Todas as barras de filtro | Seletores com a largura do conteúdo | `.ref-select` global com 100% de largura empilhava filtros | Regra para barras `*-filters` e `*-toolbar` | igual | — |

Financeiro: os cards **Tendência das maiores despesas** (três maiores categorias nos últimos três meses) e **Evolução do saldo** (saldo ao fim de cada um dos últimos seis meses) foram implementados na posição da referência, com os mesmos textos de vazio. **Metas do mês** continua pendente: exige guardar uma meta mensal por categoria (campo novo no esquema).

Equivalentes sem alteração neste lote: Acervo de Pauta e Clientes (falta só "Importar", CLI-02). Páginas públicas e portal: a referência não foi reaberta, porque o link direto do portal encerrou a sessão da agência numa rodada anterior; a comparação visual delas exige um perfil de navegador separado.

## Aceite visual — lote 5 (portal, detalhe do cliente, equipe)

O portal da referência foi aberto no navegador embutido do aplicativo, que tem cookies próprios: a sessão da agência no Neo continuou ativa. O link do portal não é registrado aqui.

| ID | Tela · viewport | Referência | Antes | Depois | Visual | Funcional |
|---|---|---|---|---|---|---|
| POR-VIS-01 | Login do portal · 1440 e 390 | Painel escuro de 696 px com raio 28, título 44px/300, quatro itens com ícone em círculo e divisória pontilhada, cartão "Post aprovado" inclinado; cartão branco de 448 px, raio 28, padding 40; ícone de 48 px; título 28px/300; campos em pílula de 42 px em #f1f1f3; "Manter-me conectado" marcado; botão de 44 px | Fundo claro sem cartão; título 30px/500; campos de 44 px com raio 12; caixa de seleção quadrada desmarcada | Igual a 1440 (diferença de 7 px na largura do painel por causa da barra de rolagem reservada do app) e a 390 (logo acima do cartão, margens de 16 px) | igual | "Esqueci minha senha" explica que o acesso vem de um novo convite da agência |
| CLI-VIS-02 | Detalhe do cliente · 1440 | Cards com ícone em círculo; contadores em blocos cinza (20px/300); grade de três colunas de 350 px com Conteúdo ocupando duas; botões "Ver …" em pílula; Valores e contrato com R$ por mês, serviços, próxima renovação e lançamentos; ficha com ícones e sem linhas vazias | Cards sem ícone; números soltos; grade de duas colunas; "Mensalidade: R$ 0,00" e "Nenhum registro vinculado" | Igual; sem rolagem horizontal a 390 e 768 | igual (exceto "Adicionar outra", GAP-CLI-FEE) | "Ver conteúdo" abre a aba Conteúdo |
| CFG-VIS-06 | Configurações → Equipe · 1440 | Subabas com ícone; contadores com rótulo acima e barras de 44 px (escura, laranja, hachurada, contornada); tabela com Setor e Cargo e selos de permissão e status | Blocos cinza; subabas sem ícone; só Nome, Permissão e Status | Igual nas colunas disponíveis | parcial: Tempo de casa, Aniversário e Último acesso exigem campos novos | 390 px: um rótulo oculto da coluna Ações alargava a página para 603 px; corrigido |

Páginas públicas da referência: a conta não tem proposta, post nem link de agendamento publicados, e criá-los só para comparar geraria dados novos na referência; ficaram sem comparação visual nesta rodada.

## Aceite visual — lote 6 (página pública da proposta, modal de demandas, sidebar)

Com autorização do usuário, uma proposta fictícia ("Proposta fictícia QA paridade", R$ 1.500/mês, rascunho, sem envio ao cliente) foi criada na referência para comparar a página pública; o link não é registrado aqui. A página pública da referência foi aberta no navegador embutido.

| ID | Tela · viewport | Referência | Antes | Depois | Visual | Funcional |
|---|---|---|---|---|---|---|
| PUB-VIS-01 | Proposta pública · 1440 e 390 | Cartão de 768 px com raio 28; cabeçalho escuro com selo "PROPOSTA COMERCIAL", status e "Emitida em"; seções em cards brancos; títulos com linha; investimento claro com valor mensal, condição em selo escuro, serviços e prazo, linha por item e total em destaque; próximos passos em três cards numerados | Cartão de 848 px; **card vazio** quando a proposta não tem texto; investimento em bloco escuro; passos em lista numerada | Igual (seções de texto do modelo aparecem quando a proposta tem conteúdo) | igual | aceite e status preservados; 390 sem rolagem horizontal |
| DEM-VIS-09 | Modal de demandas · 1440/768/390 | Rodapé de borda a borda, padding 16 32 24, borda #d1d1d6; modal 1152 px em x 144 (1440) e 736 px em x 16 (768); alça no celular | Rodapé recuado 28 px; a 768 o modal tinha 721 px (barra de rolagem reservada) | Medidas idênticas nos três tamanhos | igual | — |
| DEM-FUN-10 / DEM-VIS-10 | Modal de demandas · Arte pronta | Bloco "Arte pronta" (arquivo ou link, nota laranja) separado de "Anexos da equipe"; presente também na nova demanda | Só "Anexos da equipe" com "Arquivo"; nova demanda com pílula "Adicionar arquivos" | Igual, exceto Google Drive (GAP-DEM-DRIVE) | igual | link fictício anexado como arte pronta; a aprovação envia só a arte pronta (teste integrado) |
| NAV-VIS-01 | Sidebar · 1440/768/390 | Logo em faixa de 64 px; cartão do usuário de 56 px com "Bom dia,"; cartões com raio 22 e gap 10; itens escuros; divisória em linha com seta; trilho de ícones de 104 px entre 768 e 1023; gaveta de 304 px abaixo de 768 | "Olá,"; divisória como caixa vazia; itens cinza; "Mais áreas" com fundo; gaveta já a partir de 800 px | Posições idênticas (1440: primeiro item em x 20, y 160; 768: x 28, y 94) | igual (sem Maestro e Tutoriais, que não existem no 88MarkPro) | — |

**replica-diff (layout, mesmo estado — nova demanda vazia):** 1440 de 45,0 para 86,7; 768 80,8; 390 59,0. O que resta a 390 é conteúdo: texto de exemplo mais curto (o editor local não tem menção com @ nem linha com --) e a opção Google Drive. As capturas e mapas de diferença ficam fora do Git.

**Mudança de banco (local, aditiva):** `attachments.role` (padrão `team`) e `attachments.url`, aplicadas por `server/schema.sql` com `ADD COLUMN IF NOT EXISTS`. Nada foi aplicado no Neon produtivo.

## Aceite visual — lote 7 (Configurações: Modelos e Integrações)

| ID | Tela · viewport | Referência | Antes | Depois | Visual | Funcional |
|---|---|---|---|---|---|---|
| CFG-VIS-07 | Modelos · 1440/768/390 | Abas em pílula sem fundo; "Novo modelo" à direita; aviso cinza de dados da agência; grade de cards brancos (raio 28, 178 px) com ícone em bloco de 40 px, título, data, Editar e lixeira; 3 colunas a 1440, 1 a 768 (área de 582 px), 1 a 390 | Lista vazia com "Gerenciar modelos"; Quadros com cards de outro desenho | Igual; colunas definidas pela largura da área como na referência | igual | Excluir pede confirmação; Quadros mantém Criar quadro e Duplicar |
| CFG-FUN-07 | Modelos · vazio | Conta nova já vem com modelos | Sem modelos e sem atalho | "Adicionar modelos prontos" no estado vazio | — | 9 contratos e 3 propostas adicionados no ambiente local |
| CFG-VIS-08 | Integrações · 1440/768/390 | Busca de 384 px e categoria em pílulas; grupos com ícone de destaque e contagem; cards com ícone de 48 px, selo "Pessoal"/"Ativa", descrição e botão de largura total | Cards com borda dentro de seção e lista de conexões externas | Igual (grupos Google e Conexões externas) | igual | busca, categoria e abertura do diálogo do Google conferidos; 390 sem rolagem horizontal |

Diferenças mantidas: "Modelo guiado" e filtro "Prestador" (GAP-CFG-GUIDED) e o grupo de IA com Maestro e MCP (GAP-CFG-AI), que não existem no 88MarkPro.

## Aceite visual — lote 8 (revisão dos modais, Metas do mês, pastas e lixeira, Social)

Comparação feita no navegador da Neo, abrindo e fechando cada modal da referência sem salvar nada. No 88MarkPro foram usados só dados fictícios do ambiente local.

| ID | Tela · viewport | Referência | Antes | Depois | Visual | Funcional |
|---|---|---|---|---|---|---|
| MDL-VIS-01 | Todos os modais · 1440/768/390 | Largura 576 (672 e 896 nos maiores), raio 28; cabeçalho 32 32 20 com título 20/600 e fechar de 36 px; corpo 4 32 24 com campos a cada 16 px; rótulo 13/500 recuado 6 px; campo de 42 px; área de texto com raio 12; rodapé com borda #d1d1d6 e botões 42/40. Abaixo de 640 px: folha presa à base com alça, raio só no topo e botões de largura total | Título 18 px; fechar de 34 px; campos de 43 px; área de texto em pílula; rodapé com borda clara e botão principal esticado; no celular o modal flutuava com margens | Medidas idênticas; modal centralizado sem a faixa da barra de rolagem | igual | — |
| MDL-VIS-02 | Novo post · 1440 | Anexos em blocos de 80 px no topo (mídia e Google Drive); cliente, prioridade (Média) e data como seleções padrão com dicas; seis redes com Threads; forma de aprovação segmentada | Título de 12 px; sem anexos no topo; cliente e prioridade como chips; data com horário; cinco redes | Igual (as opções avançadas continuam recolhidas abaixo) | igual | link do Drive guardado como arte pronta; Threads aceito pelo servidor (teste novo) |
| MDL-VIS-03 | Novo pedido · 1440/390 | 672 px; título "Novo pedido de inserção"; abas segmentadas em trilho cinza; Cliente e Campanha lado a lado | 620 px; campos sem recuo lateral; uma coluna | Igual | igual | — |
| MDL-VIS-04 | Lançamento · 1440 | Despesa/Receita 14/700; valor em pílula de 56 px; data 14/400; dica 12 px; Mais opções 13/600 | Pesos e alturas diferentes | Igual | igual | — |
| MDL-VIS-05 | Contrato já assinado · 1440 | 672 px; texto de abertura; PDF em pílula; data e quem assinou lado a lado; "O que fazer agora" com descrição por opção | 576 px; seletor de arquivo nativo; caixas de seleção sem descrição | Igual, sem "Liberar a área do cliente" (convite segue na ficha do cliente) | igual | — |
| MDL-FUN-01 | Importar clientes · 1440 | Botão na tela de Clientes; modal de 896 px com modelo, CSV, colar do Excel e conferência | Só no módulo genérico, com CSV | Igual | igual | conferência local antes de gravar; duplicados ignorados |
| MDL-FUN-02 | Personalizar o Meu Dia · 1440/390 | 448 px com quatro chaves | Não existia | Igual | igual | preferência guardada no navegador |
| FIN-FUN-03 | Financeiro · Metas do mês | Cartão com barras por categoria e "Definir metas →"; meta mensal no cadastro da categoria | Cartão ausente | Igual | igual | aviso a partir de 80% e ao passar do limite |
| CNV-FUN-01 | Funil e Mapa Mental | Lixeira (só no Funil) e Nova pasta (448 px, cor do sistema, 11 cores e cor livre) | Não existia | Igual | igual | mandar para a lixeira, restaurar e excluir de vez; teste integrado novo |
| SOC-VIS-02 | Social · 1440/768/390 | Contas e Adicionar nova conta ao lado do título; Agendamentos/Agendados/Métricas; Toda rede; formato; Lista/Calendário/Quadro; Novo | Exportar e Nova publicação; aviso de integração na página | Igual | igual | a conexão de contas mostra o que falta configurar, sem simular vínculo |

**Fonte:** com autorização do usuário, o pacote `@fontsource-variable/geist` 5.3.0 (licença OFL 1.1) foi instalado e é servido pelo próprio app, sem chamar serviços externos. Medido no modal Novo cliente a 1440: Cancelar 101,9 px e Salvar 82,8 px, iguais à referência (GAP-FONT resolvido).

**Mudanças de dados (locais e aditivas):** novo recurso `canvasFolders` (pastas, criado pelo catálogo na inicialização), campo de sistema `trashedAt` em funis e mapas, e Threads entre as redes aceitas. Nada foi aplicado no Neon produtivo.

## Aceite visual — lote 9 (Comunicação, QA das Demandas, Nova atividade)

QA feito com uma demanda normal ("Demanda QA normal — peça para campanha") e um post ("Post QA — lançamento no Instagram") criados no 88MarkPro local. Na referência foi usado o card fictício já existente; o salvamento de um post fictício novo lá foi bloqueado pela permissão do ambiente e o rascunho foi descartado.

| ID | Tela · viewport | Referência | Antes | Depois | Visual | Funcional |
|---|---|---|---|---|---|---|
| COM-VIS-02 | Comunicação · 1440 | Título 40/300 com ícone de 24 px; abas em trilho branco de 44 px; Nova 32 px 12/600; busca #26272e de 40 px; filtros de 28 px | Título 32/450; abas 12/400; busca transparente; filtros 33 px | Igual | igual | — |
| COM-FUN-02 | Nova conversa / Novo grupo | Direta e Setor; clique na pessoa inicia; grupo de 672 px com tipo, cor (12), ícone (21) e pessoas com caixa | Busca + rodapé "Iniciar conversa"; grupo com seleção múltipla e sem cor | Igual (sem foto do grupo; grupo com clientes desativado) | igual | cor e ícone guardados na conversa (teste novo) |
| DEM-VIS-11 | Modal de demandas · 1440 | Barra em grupos (histórico, blocos, estilos, listas, link, alinhamento, limpar); Legenda com barra própria, nota de mídia, Salvar como padrão, aviso e contadores; Arquivo/Link/Google Drive; painel com Coluna, Prioridade, Tipo, Datas e Postagem | Ordem diferente, sem Parágrafo; legenda sem contadores; sem Google Drive; linha Quadro; "Sem data de postagem"; "Novo post" no cabeçalho | Igual | igual | Salvar como padrão grava no Banco de textos |
| DEM-VIS-12 | Quadro · 1440/768/390 | Barra em uma linha com "+" redondo | Duas linhas; botão "Nova demanda" com texto | Igual | igual | — |
| DEM-VIS-13 | Card do kanban | Card sem borda; selo "Post aprovado" com ponto e ícone; rodapé com linha, prazo e comentários | Borda e sombra; sem selo; prazo sem ícone | Igual, sem a contagem de comentários (GAP-DEM-COMMENTS) | igual | — |
| GAP-AGENDA-FIELDS | Nova atividade | Ícone (30), Clientes e Convidados por e-mail | Não existia | Igual | igual | convidados só registrados, nenhum convite enviado (teste novo) |

**Ocorrência na referência:** durante o QA um clique caiu no card existente "Demanda fictícia QA paridade" e definiu a prioridade como Média; a prioridade foi devolvida para vazio no mesmo minuto (o histórico da referência registra as duas mudanças).

**Mudanças de dados (locais e aditivas):** atividade com `icon`, `clientIds` e `guests`; conversa com `color` e `icon`. Nada foi aplicado no Neon produtivo.

## Aceite visual — plano do designer, lote 1 (prints 11 e 01)

| ID | Tela · viewport | Referência | Antes | Depois | Visual | Funcional |
|---|---|---|---|---|---|---|
| DSG-01 | Enviar post para aprovação · 1440 | 672 px; anexos; cliente; como avisar (E-mail / Só gerar o link); projeto; legenda; 6 redes; 3 modos de programação; destino após a resposta; etiquetas; "Aprovar pela agência" verde | Modal de 1080 px só com cliente e aviso; erro em rosa ilegível | Igual (E-mail desativado sem provedor) | igual | rodada 1 → pedido de ajuste pelo cliente → rodada 2; link de Arte pronta aceito (teste novo) |
| DSG-02 | Nova demanda → Gerenciar tipos | Tipo criado sem fechar a demanda | Página recarregava e o rascunho era perdido | Rascunho preservado; tipo selecionável; modal de tipos 576 px | igual | salvo e conferido após recarregar |

## Aceite visual — plano do designer, lote 2 (checklist, itens entregues, responsáveis, card)

| ID | Tela · viewport | Referência | Antes | Depois | Visual | Funcional |
|---|---|---|---|---|---|---|
| DSG-03 | Responsáveis · 1440 | Lista com Ninguém e pessoas marcadas; avatares sobrepostos e "+" | Dois campos (Responsável e Outros responsáveis) | Igual | igual | A+B salvos; remover A mantém B |
| DSG-04 | Itens entregues + Itens por cliente | Bloco abaixo das Checklists com o texto de ajuda | Não existia | Igual; relatório com total por tipo e planilha | a conferir preenchido | 2+1 e depois 1+1 após recarregar (teste novo) |
| DSG-05 | Card do kanban | Card inteiro abre a demanda | Só o título abria | Igual | igual | menu, concluir e arraste não abrem a demanda |

## 3. Roteiro de conferência

Use dados fictícios. Na referência, use a conta autorizada. No 88MarkPro, use `http://127.0.0.1:8089/app` como administrador.

1. **Detalhe de uma demanda já enviada (gestor).**
   - 88MarkPro: Aprovação → Aprovação de demandas → card "Demanda fictícia QA paridade".
   - Esperado: cliente com avatar; "Enviada em … por …"; conteúdo; Copiar link / Gerar novo link / Ver como o cliente; histórico com "Cliente aprovou", "Ajustada e reenviada ao cliente" (com a nota) e "Rodada 1 · Alterações", nessa ordem.
   - Referência: Aprovação → Aprovação de demandas → linha da mesma demanda. Mostra os mesmos blocos.
2. **Ação do cliente que altera o histórico do gestor.** Crie uma demanda nova com cliente e descrição. No card, clique em Enviar para aprovação → Enviar → Copiar e abra o link em outra aba. Informe o nome, clique em Pedir alteração, escreva o motivo e confirme.
   - Esperado: em Aprovação de demandas, o card vai para "Ajuste pedido", e o detalhe mostra "Cliente pediu ajuste" com nome e motivo.
3. **Reenvio.** No detalhe, clique em "Reenviar para o cliente" (antes, edite o card se quiser) e preencha "O que foi ajustado" → Reenviar.
   - Esperado: a rodada 2 fica pendente, e o contador da seção mostra 1.
   - Abra o link da rodada 1: aparece o aviso "versão atualizada" → "Abrir a versão atual" → Aprovar.
   - No gestor: card em Aprovadas e histórico com as duas rodadas.
4. **Aprovar pela agência.** Em outro card com cliente: Enviar → feche o link → "Aprovar pela agência" → Aprovar.
   - Esperado: no detalhe, "Aprovada pela agência"; no card, o botão de aprovar some.
5. **Bloqueio sem conteúdo.** Em um card sem descrição e sem anexos: Enviar para aprovação.
   - Esperado: aviso de conteúdo e botão Enviar desabilitado. Na referência, o envio mostra o mesmo bloqueio.
6. **Editor de texto.** Em uma nova demanda, clique na descrição vazia e digite uma frase.
   - Esperado: a frase sai na ordem digitada e é salva assim.
7. **Painel do cliente (gestor).** Clientes → Painel do Cliente.
   - Esperado: contadores Clientes/Painéis ativos/Desativados/Sem painel, que filtram a lista; selo de situação em cada cliente.
   - Abra um cliente sem painel e expanda "Ajustar as áreas do cliente": todas marcadas. Informe o e-mail, marque "Habilitar acesso", escolha "Link direto, sem senha" → Salvar e gerar link direto → Copiar mensagem.
   - Referência: Clientes → cliente → aba Acessos → Criar painel.
8. **Portal (cliente).** Abra o link direto em outra janela.
   - Esperado: Início com "Precisa da sua atenção" e entregas; Aprovações → Demandas com contadores; Calendário com setas que anunciam o mês.
   - Ao pressionar Tab no topo, o primeiro foco é "Pular para o conteúdo".
9. **Reserva pública (visitante).** Agenda → Disponibilidade → ative o link, "Seg a Sex, 9h às 18h" → Salvar → Abrir.
   - Esperado: sábado e domingo desabilitados; o título do horário com minúscula em "de".
   - Reserve um horário com e-mail `@example.com`, depois Remarcar e Cancelar reserva.
   - Na Agenda (Lista), o gestor vê o horário novo após remarcar e não vê mais a reunião após cancelar.
10. **Celular (390 × 844).** Abra o detalhe do item 1.
   - Esperado: rodapé Editar/Fechar visível, rolagem interna e fundo parado.
11. **Modal da demanda (gestor, 1260 e 390).** Demandas → "Demanda fictícia QA paridade".
   - Esperado a 1260: painel dentro dos 288 px, status "Demanda aprovada" antes de "Pedir nova aprovação"; títulos com ícone em círculo; comentário enviado pelo botão redondo.
   - Esperado a 390: folha de largura total; Salvar e Fechar abaixo do cabeçalho; chips em uma linha.
12. **Novo lançamento (Financeiro).** Clique em Recebimento.
   - Esperado: o cursor já está no campo Valor, com "R$" à esquerda; digite 150, uma descrição e Salvar; o lançamento aparece na visão geral.
13. **Nova atividade (Agenda).** Clique em Nova atividade.
   - Esperado: cursor no Título; Dia, Início e Fim na mesma linha; em Repetir, "Toda semana" mostra "Repetir até"; o rodapé fica fixo enquanto o conteúdo rola.

## 4. Pendências e decisões

| Item | Motivo | Impacto | Próxima ação |
|---|---|---|---|
| Jornadas 5–6 (demais telas de agência, Configurações restantes, integrações) | Ainda não comparadas com o critério visual | Não há afirmação de paridade visual nessas áreas | Retomar por **COM-VIS-01** (Comercial), depois Comunicação e Mais áreas |
| FIN-02, FIN-03, AG-08 | Diferenças confirmadas no lote 3; AG-08 exige campos novos e convite por e-mail | Cards e atalhos a menos | Frontend (FIN-02/03); Produto + Integrações (AG-08) |
| AGRES-01 na referência | O link de agendamento está desativado na conta de referência; ativá-lo muda a configuração da conta | O fluxo público da referência (reservar, remarcar, cancelar) não foi comparado; o local foi verificado de ponta a ponta | Com sua autorização, ativo o link na referência, reservo com e-mail `@example.com` e desativo depois |
| AG-04 Ícone e AG-05 Convidado da atividade | Diferenças confirmadas; convidado exige envio de convite | Menos contexto visual; convite feito por fora | Produto decide; convite passa por Integrações (Resend/Google) |
| POR-08 Senha, convite por e-mail e pessoas adicionais | Na referência exigiria definir senha ou receber e-mail em produção, o que não faço sem autorização específica | Login com senha, troca de senha e pessoas adicionais sem comparação nesta rodada | O proprietário entra como cliente na referência, ou autoriza uma conta de teste; localmente, testes automatizados já cobrem convite e senha |
| PNL-04 Login por usuário, PNL-06 presença, POR-04 Planejamento, POR-05 Anexos do cliente | Diferenças confirmadas; anexos dependem da área Arquivos do portal (armazenamento e autorização) | Recursos ausentes, sem bloqueio de fluxo | Produto e Segurança priorizam; Arquivos passa por Integrações/Blob |
| APR-DET-05 Cancelar envio | Exige status "Cancelada" em `approvals` (migração 37), além de ajustes no índice de pendência única, na listagem e no portal | O gestor não desfaz um envio por engano; pode gerar novo link ou aguardar | Decisão de Banco/Produto; ensaiar a migração em banco `_test` |
| DEM-SEND-05 Aviso por e-mail e lembretes | A API não envia e-mail de aprovação. Oferecer a opção prometeria um envio inexistente | O link segue manual (copiar/WhatsApp) | Integrações: envio via Resend com mock nos testes; teste real só com autorização |
| DEM-SEND-03 Regra de conteúdo na API | Oito testes e o fluxo de lotes criam rodadas sem descrição | Quem chama a API diretamente ainda consegue enviar vazio | Decidir se a regra vale para lotes e integrações e só depois aplicá-la no servidor |
| PUB-02 Mesmo link entre rodadas | O 88MarkPro gera um token por rodada (snapshot imutável e revogação por rodada) | Diferença intencional: o cliente chega à versão atual pelo aviso, com um clique a mais | Manter; reavaliar se o produto quiser link único por demanda |
| PUB-03 Comentário público para a agência | Requer rota pública nova, limite de taxa e revisão de Segurança | O cliente só se comunica pela decisão | Especificar com Segurança |
| DEM-BOARD-01…03, DEM-ED-01…03, CLI-02, MD-01, FIN-01 | Diferenças confirmadas, não implementadas nesta rodada | Menor eficiência de uso; nenhum bloqueio de fluxo | Próximo lote de Frontend, começando por DEM-BOARD-02 |
| PROP-02, CON-02 Modelos prontos | A referência traz 11 modelos de proposta e 9 de contrato; a instalação local começa vazia | Primeiro uso mais lento | Produto: decidir conteúdo próprio dos modelos (sem copiar textos da referência) |
| SOC-01 Social | Depende de integração com provedores ([contexto](SOCIAL_MEDIA_CONTEXTO_IMPLEMENTACAO.md)) | Sem gestão de contas e métricas | Integrações |
| APR-DET-04, DEM-BOARD-04, PUB-05 | Referência observada; local não conferido | Afirmações sem comprovação local | Conferir no Neo na próxima rodada |

Afirmações que **não** têm comprovação nesta rodada: acesso ao portal por senha ou convite por e-mail, reserva pública na referência, propostas/contratos (fluxo), Configurações e integrações Google; equivalência visual pixel a pixel (não houve `imgdiff`, porque as capturas da referência não foram salvas em disco); comportamento em produção (`marketingprod.vercel.app`), que não recebeu estas mudanças. Nada foi publicado, enviado por push ou migrado no Neon.

**Dados criados na referência:** um cliente fictício, uma demanda fictícia e um painel com link direto (login `qa-cliente@example.com`, nenhum envio); a rodada foi decidida pelo link público com nome de teste. Podem ser removidos pela própria conta se desejado.

# Progresso obrigatório — 88MarkPro

## 2026-11-27 · AUTH-04 · Login e recuperação de senha

**Estado: implementado e validado localmente; recebimento real ainda não testado.** Perfil principal: Segurança; padrões de Backend, Frontend, Integrações e QA aplicados sequencialmente. Plano em docs/PLANO_LOGIN_RECUPERACAO_SENHA.md.

Login recebeu acesso a /forgot-password; /reset-password recebe token por fragmento, limpa o endereço, valida confirmação e mostra conclusão sem login automático. API adicionou solicitação genérica e redefinição por token de uso único/30 minutos, consumo de links anteriores, fingerprint de senha e revogação transacional de sessões; 2FA preservado. Migration 35 cria tabela/índices. Transporte Resend confirma aceitação do provedor; testes usam mock e banco isolado.

Chave markt-prod localizada por metadados na conta Resend; seu segredo não é recuperável pela API. Ao final, o .env local contém uma chave com prefixo esperado, cujo valor foi preservado sem exibição. MAIL_FROM configurado como 88MarkPro <nao-responda@resend.grupogtf.com.br>; o domínio foi confirmado verificado/com envio habilitado. Contêiner confirmou presença das duas variáveis. Nenhuma credencial inserida no frontend, criada/substituída, enviada no chat ou versionada. Não houve e-mail real enviado; permissões da chave/entrega precisam de teste real autorizado.

Validação: build TypeScript/Vite aprovado; suíte isolada completa 212 aprovados, zero falhas, com credenciais externas removidas do processo de teste e mocks no transporte. Sintaxe e pacote verificados. BrowserOS Neo confirmou link no login, formulário de pedido, estado sem provedor durante configuração, link incompleto, confirmação divergente e token inválido. Tela de redefinição conferida em 390×760; leitura de novo fragmento no mesmo documento corrigida. A senha real de teste não foi redefinida.

Scripts de teste agora limpam credenciais externas no processo que roda contra marketing88_test. Dockerfile inclui api/ para que os testes dos adaptadores Vercel também rodem no contêiner. Nenhum schema do banco local de uso foi apagado. Documentação/manifesto atualizados; .env continua ignorado. Próximo passo: teste real autorizado de recebimento/redefinição e configuração equivalente das variáveis na Vercel; identidade de recuperação do portal permanece uma etapa separada.

## 2026-11-27 · LOCAL-03 · Ambiente Docker da nova pasta

**Estado: validado localmente.** Stack Compose markpro88-release com volumes próprios, banco PostgreSQL e aplicação em http://127.0.0.1:8089. Stack anterior permanece em 8088. O nome padrão do Compose foi alterado para evitar colisão com o projeto original.

Docker Desktop iniciado; imagem construída a partir desta pasta e ambos os serviços confirmados healthy. Migrações rodaram no banco novo. Administrador local criado pelo fluxo inicial, sem flexibilizar a regra de senha. E-mail solicitado pelo proprietário configurado; senha fornecida somente ao formulário do navegador e nunca registrada em arquivos versionados. Foram criados os registros iniciais de agência, quadro e caixa.

Validação: /api/health retornou status ok/database connected; sessão inicial, saída e novo login conferidos no BrowserOS Neo, com painel autenticado. Variáveis locais geradas em .env ignorado pelo Git. Não houve push, deploy remoto ou gravação no Neon. Integrações externas ainda dependem das configurações do ambiente novo.

## 2026-11-27 · DOC-02 · Contexto de Social Media

Incluído docs/SOCIAL_MEDIA_CONTEXTO_IMPLEMENTACAO.md no pacote, com links no índice e no guia de integrações. Preservado o levantamento original e acrescentada nota sobre a data, o caráter de planejamento e a diferença entre publicação observada na referência e integração efetiva do 88MarkPro. Capturas e mídia citadas continuam fora do pacote público. Validar links locais e atualizar manifesto da entrega; nenhuma integração nova foi implementada nesta alteração documental.

## 2026-11-30 · Ponto de retomada antes do plano do designer

- Jornada anterior parada após PAR-15 (menções e Socket.IO). Próximos itens dela: contagem de comentários no card, Selecionar e Power-ups do quadro, modais restantes das Configurações.
- Agora: execução de docs/PLANO_AJUSTES_DESIGNER_2026-11-30.md (lotes 1 a 5 e textos dos modais).

## 2026-11-30 · Seletor de quadros, legendas e Configurações

- Seletor de quadros: clicar no nome abre e fecha o painel Quadros (qualquer número de quadros); clicar na seta abre o popover com Último aberto, Novo quadro e Organizar pastas. Testado com clique real nos dois pontos. Nome longo no card do painel corta com reticências.
- Legendas padrão: legenda do Cliente Fictício QA criada pelo menu; post novo com esse cliente já veio com a legenda; texto próprio continuou ao trocar o cliente.
- Configurações (comparação aba a aba com a referência): Equipe ganhou a sub-aba Recompensas (a tela já existia). Modelos já tinha Novo modelo e o aviso de dados da agência.
- Pendentes por depender de provedor: Lembrete de pagamento sem cobrança e Código por e-mail na assinatura (e-mail transacional); Agendamentos no quadro (fluxo Novo agendamento); Integrações Maestro e MCP ficam fora do escopo.
- Testes: 225 aprovados.

## 2026-11-30 · Fechamento do Lote 3 e retomada da jornada

- Lote do cliente: posts marcados pelo power-up já entram selecionados no envio em lote; a marca sai quando a rodada é criada.
- Filtros: responsável (3 cards) + prioridade Urgente (0, "Nenhuma demanda"); ao limpar a prioridade, os 3 voltam; Limpar devolve os 6.
- Jornada anterior: contagem de comentários no rodapé do card (conferida: 2 cards com 1 comentário).
- Falta: legendas padrão aplicadas num post (com e sem texto prévio) e os modais restantes das Configurações.

## 2026-11-30 · Plano do designer · Power-ups completos

- Catálogo completo da referência: 15 gatilhos e 32 ações (mover para outro quadro ficou como ação própria).
- Gatilhos de evento: comentário (na gravação do comentário) e decisão do cliente (na decisão, com filtro opcional por Aprovado/Alteração/Reprovado, olhando a coluna onde o card estava).
- Gatilhos de tempo: parado há X dias, faltam X dias pro prazo, vencido há X dias e post publicado (horário agendado de post programado). Rodam no agendador; cada regra roda uma vez por cartão e situação (marca em powerUpRuns).
- Ações novas: topo/fim e ordenar por prazo (posição na coluna), acompanhamento em outra coluna, prazo em horas, horas estimadas, iniciar/pausar cronômetro, cor da capa (faixa no card), checklist automática, mensagem no chat, evento na Agenda, programação manual/automática, lote do cliente, webhook (só HTTPS para endereço público, 5 s, sem redirecionar, envia só título/situação/coluna/prazo).
- Testes: 225 aprovados (novo: comentário cria checklist e acompanhamento; decisão Alteração deixa Urgente; prazo vencido avisa uma vez mesmo com o agendador rodando duas vezes).
- Tela: 15 gatilhos e 32 ações no seletor; regra "vencido há 3 dias → cor da capa" salva e conferida após recarregar.
- Observação: "Adicionar ao lote do cliente" só marca o post (batchQueued); a tela de envio em lote ainda não pré-seleciona esses posts.

## 2026-11-30 · Plano do designer · Lote 3 (pendências)

- Power-ups: modal no desenho da referência (lista, Novo power-up, 1 Quando isso acontecer, 2 Faça isto, Como vai ficar). 9 gatilhos e 15 ações rodam no servidor na gravação da demanda, pela transição; repetir o salvamento não dispara de novo. Testado pela tela: regra em Fazendo adicionou o membro fictício ao mover o card, conferido após recarregar. Teste novo: roda uma vez, regra desligada não roda, outro quadro não é afetado.
- Painel Quadros (print 04): com 2+ quadros e tela de 1200 px ou mais, o seletor abre o painel com busca, Novo quadro, Organizar, Recolher e cards (ativo escuro). Em tela menor, o popover. O gatilho foi inferido dos prints porque a conta de teste da referência tem um só quadro.
- Duplicar e Excluir: cópia criada com as colunas; Cancelar mantém; Excluir remove e leva para outro quadro.
- Testes: 224 aprovados.
- Falta: gatilhos/ações da referência ligados a prazos, aprovação, publicação, cronômetro, chat, agenda e webhook; filtros combinados com dois quadros; legendas padrão aplicadas em post.

## 2026-11-30 · Plano do designer · Lote 5 (parcial) e textos

- Meu Dia: cada checklist mostra os itens com caixa de marcação; marcar grava na lista de origem. Testado: "Separar fotos" marcado → fonte 1/2 e tela 1/2 após recarregar; desmarcado → 0/2.
- Projetos: grade com cards de mesma largura, 4 colunas a 1600 px, 3 a 1280 e 2 a 900 (conta local sem projetos para conferir os cards).
- Serviços: "Ativo" com "Inativo sai das sugestões de proposta e do link" e "Mostrar no link da tabela" com "Só ativos aparecem para o cliente".
- Falta: sidebar personalizável (13–14), atividade repetida do print 12, conferência dos Projetos com 1 e 5 registros e revisão do texto dos demais modais.

## 2026-11-30 · Plano do designer · Lote 4 (Agenda)

- Semana e Dia viraram grade de horários (prints 08–09): coluna GMT-3, cabeçalho do dia com "Livre"/"n itens", faixa Prazos, hora atual em destaque, linha do agora e, no Dia de hoje, a faixa "Agora". Atividades locais se arrastam para outro dia/horário (passo de 15 min, duração mantida, prévia durante o movimento, Esc cancela, erro não altera a tela).
- Modal (print 10): campo Equipe com chips removíveis e o texto "A reunião entra na Agenda de quem você incluir"; convidados aceitam colar vários endereços. Atividade pessoal passa a aparecer para quem está na equipe (lista e acesso direto).
- Aceite: atividade 09h00–09h30 com A (Mosaico Labs) e B (membro fictício) arrastada para 01/12 11h00; após recarregar, A vê 11:00 a 11:30 na Semana e no Dia, e B também, na própria sessão.
- Testes: 223 aprovados (novo: equipe vê atividade pessoal; mudança de horário mantém duração e equipe).
- Falta: reorganizar o cabeçalho da Agenda como na referência (alternador ao lado do título, cartão do período com "Hoje"); alças de duração; alcance da alteração em atividades repetidas; convites pelo Google com transporte controlado.

## 2026-11-30 · Plano do designer · Lote 3 (parcial: seleção, menu e seletor de quadros)

- Selecionar (print 07): botão na barra do quadro vira "Cancelar seleção"; cards ganham caixa de marcação e o corpo do card marca; barra escura fixa no rodapé com contagem, Cancelar, Mover, Responsável, Colocar no lote e Enviar para aprovação. Com zero marcados as ações ficam desativadas. Cada ação mostra quantos cards mudaram e quais falharam; os que falharam continuam marcados.
- Testado com 2 cards: Responsável trocou os dois para o membro fictício (sem co-responsáveis), Mover levou para Fazendo e depois para A fazer, Enviar para aprovação gerou um link por card; após recarregar, os dados conferem (o envio levou os dois para a coluna Aprovação pela regra do quadro).
- Menu "…" (print 06): três blocos sem títulos, na ordem da referência; "Organizar pastas" saiu do menu e foi para o rodapé do seletor. Seletor (print 05): seções Último aberto e Todos os quadros, sem a estrela de favorito, rodapé com Novo quadro e Organizar pastas.
- Falta: apresentação expandida "Quadros" (print 04); conferir duplicar, excluir, legendas padrão e filtros combinados com dois quadros; Power-ups (levantar as opções da referência).

## 2026-11-30 · Plano do designer · Lote 2 (checklist, itens entregues, responsáveis, card)

- Responsáveis (print 02): um seletor só, com "Ninguém" e as pessoas marcadas em destaque; o gatilho mostra os avatares sobrepostos e o "+". O card mostra todos os responsáveis. Também no editor de post da tela de Aprovação. Testado: A e B marcados, salvo e recarregado (card com 2 avatares); remover A manteve B como responsável principal.
- Itens entregues: bloco abaixo das Checklists com o texto da referência, tipo de demanda e quantidade. O relatório Itens por cliente mostra o total por tipo no mês e cliente escolhidos, e a planilha ganhou a coluna e o total por tipo. Testado: 2 Post QA e 1 Reels QA no relatório de novembro do Cliente Fictício QA; alterado para 1 e 1, salvo e recarregado, relatório atualizado.
- Checklist: dois itens, um concluído; editor e card mostram 1/2 antes e depois de recarregar. Concluir item não alterou os itens entregues.
- Card: corpo e rodapé abrem a demanda; menu de ações abre só o menu; no modo de seleção o corpo marca o card.
- Testes: 222 aprovados (novo: itens entregues válidos, quantidade zero e campo extra recusados).
- Falta conferir: Copiar e Mover checklist entre demandas pela tela (contratos já cobertos por testes); Meu Dia de cada responsável com a conta do membro fictício; visual preenchido de Itens entregues na referência (a conta de teste não tem tipos e o seletor não abriu pela automação).

## 2026-11-30 · Plano do designer · Lote 1 (prints 11 e 01)

- Print 11: "Enviar post para aprovação" refeito no desenho da referência (672 px, anexos, cliente, como avisar, projeto, legenda, redes, programação, destino após a resposta, etiquetas, Aprovar pela agência à esquerda). Demanda comum mantém o modal de 576 px. A largura de 1080 px vinha da regra do editor que atingia qualquer modal dentro dele; agora a regra vale só para o próprio editor.
- Post sem cliente: aviso legível e Enviar bloqueado. Post com link em Arte pronta: o servidor aceita o link como mídia e a página do cliente mostra o link.
- Caminho completo testado no local: envio da rodada 1, cliente abriu o link e pediu ajuste, card ficou "Ajuste pedido", reenvio com "O que foi ajustado" criou a rodada 2 e o link antigo avisa que há versão nova.
- Print 01: criar um tipo dentro de uma demanda nova recarregava a página (o formulário do tipo ficava dentro do formulário da demanda). O modal aberto de dentro de um formulário passa a ser colocado fora dele, na mesma área da página. Testado: tipo criado pelo botão e pelo Enter, rascunho com título, briefing e cliente preservado, tipo novo selecionado, salvo e conferido após recarregar.
- Testes: 221 aprovados (novo: post só com link de Arte pronta; link da equipe não conta como arte).
- Falta conferir: o mesmo fluxo de tipo dentro de um Post novo; envio por e-mail depende do provedor de e-mail no servidor.

## 2026-11-30 · PAR-15 · Menções nas demandas e tempo real com Socket.IO

- Menções: digitar @ na descrição ou no comentário abre a lista da equipe; a pessoa marcada recebe "X mencionou você…" no sino e um aviso na hora.
- Socket.IO (servidor e cliente, 4.8.1): autenticado pelo cookie de sessão; envia notificações, mudanças de registros (o quadro e as telas se atualizam sozinhos) e mensagens novas do chat.
- Ponta a ponta no local: admin marcou o "Membro QA Menção" (conta fictícia) em comentário e descrição; o membro, logado em outra sessão, recebeu os dois avisos sem recarregar.
- Validação: suíte com 220 aprovados e 0 falhas (teste novo de menções); check:package sem achados.

Revisão de produção: o endpoint Socket.IO foi ligado ao servidor HTTP da Function Vercel em `/api/socket.io`. Em escala, os sockets permanecem por instância e os eventos são uma otimização local; registros continuam persistidos no PostgreSQL e o cliente consulta a API periodicamente. A matriz marca essa limitação como parcial. O webhook do Power-up agora mantém o endereço DNS validado na conexão HTTPS para impedir uma nova resolução para IP privado entre a conferência e o envio.

## 2026-11-30 · PAR-14 · Colunas do kanban, quadro arrastável e Tutoriais

- Colunas: ordenar por coluna, power-ups (estado vazio), remover e recolher, como na referência.
- Quadro: arrastar o fundo com o mouse e setas nas bordas, sem barra de rolagem.
- Tutoriais: tela nova com 23 cursos (aulas em texto próprias, sem funções que o 88MarkPro não tem), progresso e "Marcar como vista" por pessoa.
- Validação: build aprovado; suíte com 219 aprovados e 0 falhas; check:package sem achados.

## 2026-11-30 · PAR-13 · Comunicação, QA das Demandas e Nova atividade

**Estado: implementado, medido e retestado; suíte integrada aprovada.** Perfis: UX/UI, Frontend, Backend e QA.

- Comunicação: cabeçalho, abas, busca, filtros e vazios iguais à referência; Nova conversa (Direta/Setor) e Novo grupo (tipo, cor, ícone, pessoas).
- Demandas: modal com barra do editor em grupos, Legenda com contadores e Salvar como padrão, Google Drive nos anexos, painel sem Quadro e Postagem "Sem data", rodapé "Salvo às"; quadro com barra em uma linha e "+" redondo; cards sem borda, com selo de aprovação e rodapé com prazo.
- QA com uma demanda normal e um post fictícios no local.
- Nova atividade: ícone, vários clientes e convidados por e-mail (só registrados).
- Referência: um clique acidental mudou a prioridade de um card fictício para Média; foi devolvida para vazio em seguida.
- Validação: build aprovado; `.\scripts\test.ps1` com 219 aprovados e 0 falhas (teste novo de atividade e grupo); `npm run check:package` sem achados; 768 e 390 sem rolagem horizontal.
- Pendências: contagem de comentários no card; Selecionar e Power-ups do quadro; foto do grupo; card de post comparado com post fictício criado na referência (selo "Post" adicionado).

## 2026-11-28 · PAR-12 · Revisão dos modais, Metas do mês, pastas e lixeira, Social

**Estado: implementado, medido e retestado; suíte integrada aprovada.** Perfis: UX/UI, Frontend, Backend e QA.

- Modais: casca única medida na referência (cabeçalho, campos, rodapé e folha inferior no celular) aplicada a todos; Novo post, Novo pedido de mídia, Lançamento, Contrato já assinado, Nova ideia e Comunicação ajustados; Importar clientes e Personalizar o Meu Dia criados.
- Financeiro: cartão Metas do mês e meta mensal em campo de valor na categoria.
- Funil e Mapa Mental: Nova pasta com cor e filtro por pasta; Lixeira do Funil com restaurar e excluir de vez.
- Social: Contas, Adicionar nova conta, seções Agendamentos/Agendados/Métricas, filtros e Lista/Calendário/Quadro.
- Servidor (local, aditivo): recurso de pastas, campo `trashedAt` e Threads nas redes do post.
- Validação: build aprovado; `.\scripts\test.ps1` com 218 aprovados e 0 falhas (teste novo de pastas, lixeira e Threads); `npm run check:package` sem achados; 1440/768/390 medidos.
- Fonte Geist (`@fontsource-variable/geist` 5.3.0, OFL) instalada com autorização e servida pelo app; larguras dos botões iguais à referência; suíte com 218 aprovados após a troca.
- Pendências: Nova atividade sem ícone, vários clientes e convidados; Liberar a área do cliente no contrato já assinado.

## 2026-11-28 · PAR-11 · Configurações: Modelos e Integrações

**Estado: implementado, medido e retestado; suíte integrada aprovada.** Perfis: UX/UI, Frontend e QA.

- Modelos: grade de cards igual à referência em Contratos, Propostas e Quadros; "Novo modelo" na linha das abas; aviso de dados da agência incompletos; "Adicionar modelos prontos" no estado vazio; exclusão com confirmação.
- Integrações: busca, filtro por categoria, grupos com contagem e cards com selo e botão de largura total.
- Validação: build aprovado; `.\scripts\test.ps1` com 217 aprovados e 0 falhas; `npm run check:package` sem achados; 1440/768/390 medidos sem rolagem horizontal.
- Pendências: Modelo guiado, filtro Prestador e integrações de IA.

## 2026-11-28 · PAR-10 · Proposta pública, modal de demandas e sidebar

**Estado: implementado, medido e retestado; suíte integrada aprovada.** Perfis: UX/UI, Frontend, Backend e QA.

- Proposta pública refeita conforme a referência (proposta fictícia criada lá com autorização, sem envio).
- Modal de demandas: rodapé, larguras e alturas idênticas a 1440/768/390; bloco "Arte pronta" com arquivo ou link, também na nova demanda; a aprovação envia só a arte pronta quando houver; foco no título; texto de exemplo na descrição.
- Sidebar: logo, cartão do usuário, saudação por horário, divisória, itens e trilho de ícones de 768 a 1023 iguais à referência.
- Banco local: colunas aditivas `attachments.role` e `attachments.url`.
- Validação: build aprovado; `.\scripts\test.ps1` com 217 aprovados e 0 falhas (teste novo de arte pronta e links); `npm run check:package` sem achados; replica-diff no modal novo: 86,7 (1440), 80,8 (768), 59,0 (390).
- Pendências: Google Drive no modal, menção com @, Maestro e Tutoriais na sidebar.

## 2026-11-28 · PAR-09 · Lote 5: portal, detalhe do cliente e equipe

**Estado: implementado, medido e retestado; suíte integrada aprovada.** Perfis: UX/UI, Frontend e QA.

- Login do portal refeito conforme a referência (aberta no navegador embutido, com cookies separados do Neo); detalhe do cliente com cards, blocos e grade da referência; Equipe → Usuários com subabas, contadores e colunas Setor e Cargo.
- Defeito corrigido: na Equipe, a 390 px, o rótulo oculto da coluna Ações alargava a página para 603 px.
- Validação: build aprovado; `.\scripts\test.ps1` com 216 aprovados e 0 falhas; `npm run check:package` sem achados; 390 e 768 px sem rolagem horizontal nas três telas.
- Pendências: páginas públicas da referência (sem dados publicados), campos Tempo de casa, Aniversário e Último acesso, "Adicionar outra" mensalidade.

## 2026-11-27 · PAR-08 · Lote 4: Comercial e demais telas da agência

**Estado: implementado, medido no Neo e retestado; suíte integrada aprovada.** Perfis: UX/UI, Frontend e QA.

- Comercial (abas com "Mais", filtros em linha, meta, resumo, colunas) e Nova oportunidade; Início (concordância); Meu Dia; quadro de Demandas (card com cliente, colunas até o pé); Aprovação (abas com ícone, vazio em card); Funil, Mapa Mental e Social (cabeçalho e vazio); Plano de Mídia (três cards); Comunicação (painéis separados); Configurações → Perfil e Empresa (placeholders e dicas).
- Defeitos corrigidos: filtros empilhados (seletor global com 100% de largura); "1 novos"/"1 administradores"; título do vazio da Comunicação invisível.
- Validação: build aprovado; `.\scripts\test.ps1` com 216 aprovados e 0 falhas; Neo a 390 px sem rolagem horizontal em dez telas. Dado fictício criado: uma oportunidade de R$ 1.200.
- Pendências: pastas e lixeira (Funil/Mapa Mental), abas do Social (dependem da integração), páginas públicas e portal na referência (exigem perfil de navegador separado).

## 2026-11-27 · PAR-07 · Lote 3 de paridade visual (Neo reconectado)

**Estado: implementado, medido e retestado no Neo; suíte integrada aprovada.** Perfis: UX/UI, Frontend e QA.

- Print do usuário retestado a 1260: painel dentro dos 288 px, Postagem só em Post. Nova rodada no modal: títulos com ícone em círculo, chips com divisórias, status antes de "Pedir nova aprovação", abas e compositor de comentário da referência, rodapé 14px/600, "Aguardando informação do cliente"; no celular, folha inferior com ações no topo.
- Contratos (CON-VIS-01) e Novo contrato (CON-VIS-02); Financeiro (ordem dos botões, data, saudação, resultado zero) e Novo lançamento; Novo cliente; Nova atividade (rolagem interna, rodapé fixo, Dia/Início/Fim em linha, Repetir em card); editor de proposta (título, seções numeradas, Título e Número em linha).
- Padrões globais: cabeçalho das páginas 40px/300 e botão principal de 44 px; modais com rodapé em pílula, rótulos 13px/500, margem 32 e foco automático.
- Defeitos corrigidos: saudação do Financeiro fixa em "Bom dia"; resultado zero exibido como positivo; foco automático dos modais perdido no `showModal`.
- Validação: build aprovado; `.\scripts\test.ps1` com 216 aprovados e 0 falhas; Neo a 390/768 sem rolagem horizontal em todas as telas alteradas; dados fictícios criados: um lançamento de R$ 150 e uma atividade semanal.
- Lacunas: FIN-02, FIN-03, AG-08, além das anteriores. **Próximo ID: COM-VIS-01 (Comercial).**

## 2026-11-27 · PAR-06 · CON-VIS-01 e correções do print do modal

**Estado: corrigido no código, contêiner reconstruído e suíte aprovada (216/216); reteste visual pendente porque o BrowserOS Neo está desconectado (conexão recusada).**

- Contratos: card escuro com o valor assinado e os clientes com contrato, contadores 3 × 2 com ícones, filtros ocultos sem contratos e estado vazio em círculo.
- Modal de demanda (print do usuário a ~1260 px): o painel escuro transbordava porque o valor da propriedade não quebrava linha. Agora a coluna é limitada (`minmax(0,1fr)`), o valor vira reticências e o conteúdo fica dentro dos 288 px.
- Modal de demanda: Postagem aparece só em Post; "Aprovar pela agência" vem antes do envio; o rótulo é "Enviar post para aprovação" em Post; o anexo tem ícone separado do nome; o foco usa a cor do sistema.
- Nova atividade: Repetir, Repetir até e Local ficam visíveis, como na referência.
- Novo cliente: os grupos de cor e de segmento têm nome acessível.
- **Próximo passo:** reconectar o Neo, repetir o print a 1260/1440/768/390 e continuar a revisão de todos os modais (Novo cliente, Nova atividade, Nova proposta, Novo contrato, Comercial e Financeiro).

## 2026-11-27 · PAR-05 · PROPFLOW-01 retomado com critério visual

**Estado: lista e editor de Propostas ajustados; fluxo local verificado.** Perfis: UX/UI, Frontend e QA.

- Lista: card escuro com valor em aberto, contadores 3 × 2 com ícones, título da lista fora do card e modelos no fim.
- Editor: "Modelo e cliente" antes de "Dados da proposta"; o campo de número ganhou nome acessível.
- Fluxo local: link gerado (Enviada) → página pública → aceite com nome → "Aceita" e contadores atualizados.
- Lacunas: pagamento embutido, "Enviar sem contrato", atalhos de observações; aceite na referência não exercitado.
- Validação: build aprovado; `.\scripts\test.ps1` com 216 aprovados e 0 falhas; `check:package` aprovado. **Próximo ID: CON-VIS-01.**

## 2026-11-27 · PAR-04 · Paridade visual global — primeiro lote (prints 1 a 6)

**Estado: implementado, medido e retestado localmente.** Perfis: UX/UI, Frontend, Backend e QA. Critério da tarefa visual: aceite visual registrado separadamente do funcional.

- Modal de demanda/post: cabeçalho compacto, painel escuro com aprovação e cronômetro, cards de anexos/abas/cliente, rodapé à esquerda/direita e menu "…" com Duplicar, Mover para outro quadro, Copiar link, Arquivar e Excluir. Medidas a 1440 iguais à referência (1152 px, título em 109, painel de 288 px).
- Prioridade: nova variante com pontos de cor; dados antigos preservados (`Normal` = "Média"); demandas novas sem prioridade.
- Configurações: Empresa em duas colunas; Setores e cargos com cards coloridos, descrição e emoji (campos opcionais no esquema); Mapa com indicadores e painéis; Aprovação de demandas abre em Lista.
- Defeitos encontrados e corrigidos: setor e cargo não chegavam ao bootstrap; o preenchimento automático de senha deixava o Perfil "alterado".
- Validação: build aprovado; `.\scripts\test.ps1` com 216 aprovados e 0 falhas (testes ampliados para setor/cargo); Neo em 1440/768/390, com salvar e reabrir.
- Pendências: VIS-DEM-03 a 06, VIS-CFG-02, ordem do modal no celular e aceite visual dos itens antes marcados como equivalentes. **Retomar em PROPFLOW-01.**

## 2026-11-27 · PAR-03 · Paridade — agenda e reservas públicas (jornada 3)

**Estado: implementado e validado localmente; reserva pública da referência não exercitada.** Perfis: Liderança técnica, UX/UI, Frontend, Backend e QA.

- Comparados no Neo: visões Mês/Semana/Dia/Lista, Nova atividade, Disponibilidade (na referência só observada, sem salvar) e Datas comemorativas.
- Fluxo local completo: reserva → remarcação → cancelamento, conferido na agenda do gestor e no banco (fuso -03:00, status Cancelada).
- Corrigido: dias sem horário desabilitados no link público, com `openWeekdays` aditivo na API pública e coberto por teste.
- Corrigido: maiúscula indevida nas datas do link público; Nova atividade passou a usar a primitiva `DatePicker`.
- Validação: build aprovado; `.\scripts\test.ps1` com 216 aprovados e 0 falhas; reteste no Neo e a 390 px.
- Pendências: ícone e convidado da atividade; reserva pública na referência, que exige ativar o link na conta e depende de autorização. Matriz com 67 itens. **Próximo ID: PROPFLOW-01.**
- Incidente de observação: o link direto do portal encerrou a sessão da agência na referência; o proprietário entrou novamente.

## 2026-11-27 · PAR-02 · Paridade — gestão e uso do portal (jornada 2)

**Estado: implementado e validado localmente; acesso por senha e convite por e-mail pendentes de observação.** Perfis: Liderança técnica, UX/UI, Frontend e QA; Segurança avaliou o limite de não criar senha nem receber e-mail na referência.

- Comparados no BrowserOS Neo: lista de painéis, criação do painel, os cinco métodos de acesso, link direto e portal do cliente (Início, Aprovações, Em andamento, Calendário, Mensagens, Anotações, Métricas, Conta).
- Corrigido: um painel novo começava sem áreas marcadas (agora todas, como no cadastro e na referência).
- Corrigido: a lista de painéis ganhou contadores que filtram e selo de situação.
- Corrigido: o link direto ganhou rótulo acessível e "Copiar mensagem".
- Corrigido: o portal ganhou "Pular para o conteúdo", e as setas do calendário anunciam o mês.
- Sem mudança de API ou banco.
- Validação: build aprovado; `.\scripts\test.ps1` com 216 aprovados e 0 falhas; reteste no Neo com teclado e em 390/768 px, sem rolagem horizontal.
- Pendências: login por usuário, presença no painel, aba Planejamento, anexos do cliente (dependem da área Arquivos) e POR-08 (senha, convite e pessoas, que exigem autorização para conta de teste na referência). Matriz com 59 itens; pontuação 60,6/100. **Próximo ID: AGRES-01.**
- Na referência foi criado um painel com link direto para o cliente fictício (login `example.com`, nenhum envio).

## 2026-11-27 · PAR-01 · Paridade frontend/API — jornada de aprovação de demandas

**Estado: jornada 1 implementada e validada localmente; jornadas 2–6 pendentes de observação no Neo.** Perfis: Liderança técnica (condução), UX/UI, Frontend, Backend e QA em cada item; Segurança no novo campo público; Banco avaliou e adiou "Cancelar envio".

- Frontend: o card da demanda ganhou Enviar/Reenviar, "Aprovação solicitada", o diálogo do link (Copiar, Copiar mensagem, WhatsApp) e "Aprovar pela agência".
- Frontend: a interface bloqueia o envio sem conteúdo; a navegação da aprovação passou a ter "Lotes enviados" e contadores; o detalhe ganhou reenvio com nota e histórico em ordem cronológica.
- Frontend: o link antigo mostra um aviso para a versão atual, e o rótulo do motivo do cliente ficou acessível.
- Defeito corrigido no editor de texto rico: a primeira letra digitada ia para o fim do texto.
- API: `POST /tasks/:id/approval` aceita `{changeNote}` opcional; `GET /public/approval/:token` retorna `latestPath` (respeita revogação e expiração); a listagem expõe `decidedByTeam`. Sem migração.
- Validação: build aprovado; `.scripts	est.ps1` com 216 aprovados e 0 falhas (inclui um caso novo); `check:package` executado; jornada repetida no BrowserOS Neo nos dois sistemas, em 390/768/1440.
- Pendências: Cancelar envio (migração 37), e-mail de aprovação/lembretes, regra de conteúdo na API, comentário público, ferramentas do quadro e do editor, modelos prontos, Social e jornadas 2–6. Detalhes em [docs/PARIDADE_FRONT_API.md](docs/PARIDADE_FRONT_API.md) e [replica/features.csv](replica/features.csv). **Próximo ID: PORTAL-01.**
- Nada foi publicado, enviado por push, migrado no Neon ou enviado a clientes. Na referência foram criados apenas um cliente e uma demanda fictícios, sem e-mail.
- Responsável: Claude Code, sob instrução do proprietário.

## Regra de manutenção

**Toda funcionalidade implementada a partir de um planejamento deve ser documentada neste arquivo no mesmo conjunto de alterações.** Atualizar também os guias pertinentes em docs/. Uma tarefa só pode ser marcada como concluída com evidência de implementação e validação correspondente. Registro de planejamento, código existente e funcionamento validado são estados distintos.

Nunca incluir senhas, chaves, tokens, URLs privadas ou dados reais de clientes. Registrar limitações sem convertê-las em conclusão automática.

## Modelo de entrada

- Data e ID/planejamento de origem:
- Objetivo e escopo:
- Estado: planejado / em andamento / implementado / validado / bloqueado.
- Mudanças de frontend, backend, banco e infraestrutura:
- Integrações e variáveis afetadas (somente nomes):
- Validação executada e resultado:
- Pendências e próximo passo:
- Responsável:

## 2026-11-27 · REL-01 · Preparação GitHub / Neon / Vercel

**Estado: implementado no pacote; homologação remota pendente.**

- Criada cópia de código app/server/shared, SQL/migrations, testes, locks e operação local em release/88markpro no workspace de origem.
- Excluídos arquivos privados, backups, uploads, dependências, builds e capturas de referência.
- Criados adaptadores Vercel de API e cron; migrations fora de cold start, pool ajustado por ambiente e setup protegido na Vercel.
- Documentados stack, padrões, interface, banco, Google Agenda/Tasks/Drive, provedores, operação, deploy e bloqueadores.
- BrowserOS Neo respondeu via MCP; abas GitHub, Vercel e Neon disponíveis. Repositório remoto consultado: progjaoo/88MarkProd, público e vazio. Nenhum push/deploy/migration remota executado.
- Variáveis e infraestrutura detalhadas em docs/AMBIENTE_PRODUCAO.md.
- **Pendente:** storage privado durável, scheduler/frequência, homologação Vercel + Neon, definição de migração dos dados locais, domínio/Google e Resend por último.
- Validação: consultar complemento REL-01-V abaixo após execução dos checks. Não assumir resultado apenas pela existência do workflow CI.
- Responsável: Codex, sob instrução do proprietário do projeto.

### REL-01-V · Validação executada em 27/11/2026

- npm ci nos dois lockfiles: concluído após liberar acesso ao registro npm.
- npm run build: passou TypeScript e Vite. Aviso de bundle acima de 500 kB permanece para otimização.
- node --check: API/cron, servidor, pool, jobs e comandos administrativos passaram.
- Testes sem banco: 66 aprovados, zero falhas, incluindo negação de acesso ao cron e falha segura da API sem configuração. A suíte api.test.js não foi executada nesta rodada.
- npm run check:package: passou; comparação dos arquivos selecionados contra valores secretos do .env de origem não encontrou correspondências. Isso não substitui revisão de segurança.
- Links locais da documentação: todos os destinos conferidos existentes.
- Integração PostgreSQL bloqueada: daemon Docker indisponível; não houve fallback para o banco local nem conexão ao Neon de produção.
- Git iniciado na raiz do pacote com branch main e remote origin; sem commit/push. Não foram criados recursos Neon/Vercel nem cobrança.
- Dependências e artefatos gerados são removidos da entrega após a validação; reinstalar por npm ci. Manifesto em infra/PACKAGE_MANIFEST.json lista hashes dos arquivos entregues.

## 2026-11-27 · REL-02 · Publicação GitHub + Vercel + Neon + Blob

**Estado: publicado; pendências externas e QA complementar documentados.**

- progjaoo/88MarkProd na branch main integrado à Vercel marketingprod. URL: https://marketingprod.vercel.app.
- Neon indicado pelo proprietário: late-term-37177367 / br-icy-wind-bcqtb0ra. Banco novo, migrações até 36, administrador criado; instalação local preservada.
- Segredos somente no servidor/Production, fora do Git; SETUP_TOKEN removido após bootstrap.
- Blob privado: upload direto, tickets autorizados, downloads, PDFs, exclusão e limpeza de abandonados. Store restrito a Production; nenhum plano contratado/alterado.
- Cron a cada minuto na conta Pro preexistente; corrigido deadlock entre scheduler e automações por locks distintos.
- Google: callbacks/Picker do domínio final configurados; quatro APIs habilitadas. Conexões pessoais Agenda/Drive observadas e eventos lidos. OAuth continua Testando; publicação/verificação para novos clientes pendente.
- Resend/remetente configurados e estado real na interface. Envio/recebimento real não testado nesta rodada.
- Build aprovado, 215 testes Docker isolados passaram; auditoria npm após override compatível reportou zero vulnerabilidades.
- Produção: health, login/cookie seguro/logout, cron e upload/download de 20 MB com SHA-256 após outro deploy passaram; download anônimo negado. Arquivo fictício removido.
- Evidências e limites em [PUBLICACAO_2026-11-27.md](docs/PUBLICACAO_2026-11-27.md). Toda implementação planejada continua obrigatoriamente registrada aqui.
- Próximos passos: publicação OAuth, segunda conta/Picker, envio autorizado de e-mail, backup/restore e QA integral de negócio no domínio final.
- Responsável: Codex, com perfis DevOps, Segurança, Integrações e QA do workspace, sem subagentes.

## 2026-11-27 · Catálogo de agentes do time

Documentação criou 14 perfis no [índice de agentes](agents/README.md), com indicação de uso, procedimento, critério de entrega e guias da especialidade. O índice da documentação e o plano de recuperação de senha agora apontam para os perfis deste repositório.

Conferidos 14 perfis com exatamente uma entrada por perfil e 113 links locais do catálogo, dos índices do pacote e do plano de recuperação. A verificação de pacote passou com 420 arquivos.

## 2026-11-27 · Roteiro de execução de paridade no Claude Code

Documentação acrescentou o [prompt de paridade](docs/PROMPT_CLAUDE_PARIDADE.md) ao índice do pacote. Ele orienta a comparação pelo BrowserOS Neo, a correção no frontend e na API e o registro das evidências por tela, modal e papel. Esta entrada registra a preparação da tarefa.

## 2026-11-30 · Revisão e publicação das melhorias de paridade

Build aprovado e 219 testes passaram no PostgreSQL Docker isolado. Pacote revisado para o PR release/paridade-2026-11-30. Schema exige execução do migrador para colunas de attachments e tabela de pastas de canvas antes do deploy. Conferência visual integral permanece documentada como pendente em docs/PARIDADE_FRONT_API.md. Detalhes em docs/RELEASE_2026-11-30.md. CI remoto, migração e publicação serão acompanhados após o envio.

Publicação concluída em 30/11/2026 pelo PR #1 (https://github.com/progjaoo/88MarkProd/pull/1), integrado em 44801553e6bd72739343431ec2386ad8ee2e6fef. CI e preview aprovados. Backup privado com pg_dump 18 concluído antes da migração. Colunas attachments.role/url e m_canvas_folders confirmadas no Neon. Contagens de tabelas preexistentes preservadas, com a única variação em user_navigation de 0 para 1 durante uso autenticado. Deploy dpl_7z9AKUrFLeeQwEoCVFKvwJBvPMVH em estado READY. Saúde e SPA retornaram 200, bundles novos 200 e bootstrap anônimo 401. Conta da rádio carregou no Neo. O relatório de paridade mantém as pendências visuais e funcionais conhecidas.

## 2026-11-30 · Planejamento dos ajustes do designer

Preparado o [plano para o Claude Code](docs/PLANO_AJUSTES_DESIGNER_2026-11-30.md) com 16 referências visuais locais, cinco lotes e revisão transversal dos textos de modais. Os primeiros aceites cobrem a rodada de aprovação do cliente e a preservação do rascunho ao cadastrar um tipo. A implementação e as verificações de cada lote serão registradas conforme a execução.

## 2026-11-30 · Implementação do lote do designer

Revisadas as alterações de demandas, checklists, aprovações, agenda, Meu Dia, comunicação, tutoriais, Power-ups, menções e responsividade de projetos. Corrigido o adaptador de produção para exportar o servidor HTTP do Socket.IO em `/api/socket.io`; eventos em memória são limitados à instância, com atualização periódica da API como fallback, então RT-01 segue parcial. Os webhooks de Power-ups agora fixam os endereços DNS validados para bloquear rebinding de DNS e SSRF. O [relatório de paridade](docs/PARIDADE_FRONT_API.md), o [plano](docs/PLANO_AJUSTES_DESIGNER_2026-11-30.md) e o [roteiro de aceite](docs/ROTEIRO_DESIGNER_2026-11-30.md) registram escopo e pendências.

Verificações: build aprovado (com aviso de bundle JavaScript maior que 500 kB), 226 testes passaram no PostgreSQL isolado antes do ajuste final do adaptador, `npm audit --omit=dev` sem vulnerabilidades, pacote verificado com 478 arquivos e `git diff --check` limpo. Após a correção do adaptador, os quatro testes de deployment passaram e o workflow `Validate` passou no commit final `5932541`. O Docker Desktop estava indisponível para repetir localmente a suíte completa. No Preview, `/app` respondeu 200 e `/api/health` retorna 503 JSON seguro porque não há banco de preview; `DATABASE_URL` permanece somente em Production para não compartilhar o banco real. A publicação foi concluída pelo [PR #2](https://github.com/progjaoo/88MarkProd/pull/2), integrado em `ab7cff81038af0a07e33c2fa5c7ead80291e0357`. O deploy [dpl_GYxZGNH1M3bxmHFTmWYM6iFvuMPc](https://vercel.com/mosaicolabs-4518s-projects/marketingprod/GYxZGNH1M3bxmHFTmWYM6iFvuMPc) ficou `READY`; em `marketingprod.vercel.app`, `/api/health` respondeu 200 com banco conectado, `/app` e o bundle JavaScript responderam 200, e o handshake de `/api/socket.io` respondeu 200. Nenhuma migração de banco foi identificada neste lote.

## 2026-11-30 · Sidebar personalizável conferida com a referência

Causa do print 14: havia dois editores do menu. O das Configurações não conhecia Início, Tutoriais e Configurações; ao salvar, essas áreas caíam para o fim. O separador era posicionado pelo primeiro item "de gestão", e por isso subiu quando Comunicação foi movida. A lógica foi unificada em `shared/navigationOrder.js`, seguindo a versão completa da Orkestrya conferida no Neo (Configurações → Perfil → Menu lateral):

- duas colunas, "À vista no menu" (limite de 20) e "Em Mais áreas", com arrastar, subir, descer, "—" e "+";
- Início fixo no topo; Tutoriais não vai para Mais áreas e abre o grupo recolhível (tudo o que vem depois dele); Configurações fica fora da lista, depois do grupo;
- rodapé com "Você está com o menu original." e Restaurar desabilitado quando não há mudança;
- o estado recolhido do grupo agora é salvo por usuário (`groupCollapsed`), e áreas extras podem vir para o menu (`shown`). Preferências antigas são lidas sem perder Início, Tutoriais nem Configurações.

O atalho "Personalizar menu lateral" do perfil leva à seção das Configurações. A referência não tem modal próprio para isso.

Verificado no Neo com cliques reais no 88MarkPro local:

- ordem original igual à da referência, sem Maestro, Ads e Fluxo, que não existem no 88MarkPro;
- Comunicação movida para acima de Tutoriais, Social enviada a Mais áreas e Projetos trazido ao menu; tudo sobreviveu ao recarregamento;
- com o grupo recolhido, Configurações continua visível e a rota ativa (Financeiro) continua destacada;
- restaurar volta ao original;
- 390 px sem rolagem horizontal.

A referência só foi lida; nada foi salvo nela. Testes: 230 aprovados (4 novos de ordem do menu e extensão do teste de API).

Também foi atualizada a matriz: modo Selecionar, Power-ups, remover coluna, ferramentas da legenda, contagem de comentários e Arte pronta já estavam implementados e constavam como ausentes.

## 2026-11-30 · Barra de Demandas e painel Quadros conferidos com a referência

Comparação no Neo a 1440 px com a versão completa da Orkestrya:

- O painel "Quadros" ficava estreito porque a regra `.production-toolbar>*{flex:0 0 auto}` anulava a largura total. Agora ele ocupa toda a largura abaixo da barra:
  - cabeçalho com busca de 224 px, Novo quadro, Organizar e Recolher em cinza à direita;
  - cartões em grade de 4, 3, 2 ou 1 coluna, com 60 px de altura e ícone de quadro.
- Seletor de quadro em pílula branca:
  - ícone de quadro em laranja, nome, contagem e seta;
  - a seta só gira quando o popover está aberto.
- "Todos os clientes" saiu da barra, que na referência não tem esse filtro, e virou o primeiro item de Filtros.
- Busca da barra com 192 px.
- "Selecionar" mostra só o ícone, com o texto completo no title.
- "Nova demanda" fica logo após Selecionar: só o ícone em barra estreita e com texto quando a barra passa de 1200 px.
- Posições a 1440 px a até 4 px das da referência; 390 px sem rolagem horizontal.

"Failed to fetch": a carga das visualizações salvas falhava quando a API reiniciava e deixava o erro cru do navegador na tela. Agora a carga tenta de novo antes de avisar, e falhas de rede viram mensagem em português em `lib/api.ts`.

Testes: 230 aprovados. Diferença conhecida: o filtro "Toda data" dos Filtros da referência não existe no 88MarkPro.

## 2026-11-30 · Filtro de data nas Demandas

Implementado em Filtros, como na referência conferida no Neo:

- "Filtrar por data" com as opções Toda data, Hoje, Amanhã, Esta semana, Próxima semana, Este mês, Próximo mês, Atrasadas, Sem data e Escolher período. As semanas vão de segunda a domingo.
- Com uma data escolhida, aparece "Qual data da demanda": entrega, início, postagem ou criação. Postagem e criação são comparadas pelo dia em São Paulo.
- "Escolher período" mostra o primeiro e o último dia; aceita só um dos dois e inverte se vierem trocados.
- "Atrasadas" ignora demandas concluídas.
- O filtro entra no indicador de Filtros e no "Limpar filtros", e é salvo nas visualizações; a API valida os campos novos.
- A lógica fica em `shared/demandView.js`.

Correção paralela: `DELETE /api/records/:resource/:id` sem corpo quebrava com 500; agora responde 422.

Verificado no Neo com duas demandas fictícias, apagadas ao final: Atrasadas, Próxima semana, período a partir de 01/12, Hoje por entrega e por criação, e Limpar filtros. Testes: 232 aprovados.

## 2026-11-30 · Anexos, Drive, Armazenamento, cards do kanban e Meu Dia

Comparação no Neo com a Orkestrya. Na referência foram criados dados fictícios, desfeitos ao final: uma imagem anexada e removida da demanda de teste, e uma demanda "QA estados do card" criada e excluída. A demanda de teste foi marcada por engano como concluída e voltou ao estado aberto.

**Anexos de demandas**

- Cada anexo agora é uma linha com miniatura de 32 px, prévia ampliada com Baixar, dar nome, mover para outra demanda, baixar e remover (aparece ao passar o mouse). Há contador por grupo.
- Envio de vários arquivos na demanda já salva, com progresso, e arrastar e soltar nos grupos.
- O botão Google Drive abre o seletor do Google. Sem credenciais, explica e abre o campo de link.
- API nova:
  - `PATCH` e `DELETE /api/attachments/:id`, só para anexos de demandas;
  - arquivo enviado numa rodada de aprovação não sai da demanda (409);
  - remover limpa a capa e as mídias escolhidas do post;
  - `detail` traz o tipo do arquivo.
- Defeito antigo corrigido: excluir um registro deixava anexos e arquivos órfãos; agora saem juntos e os arquivos são apagados após a transação.

**Card do kanban**

- Miniatura de 72 × 96 (Arte pronta primeiro; sem ela, a primeira imagem). O clique amplia. Contador de anexos no rodapé.
- O resumo inicial traz `previewId`, `previewName` e `attachmentCount`.
- Prioridade: selo de 20 px no topo e fundo tingido (5% de Alta #E14B4B, Média #EAB308, Baixa #3FB56F).
- Concluída: anel e bolinha #2F9155, título em negrito, pílula "Concluída ×", "Arquivar agora" e prazo em cinza.
- Prazo vencido em vermelho (#D0342C) e de hoje em laranja.
- Avatares à esquerda, contadores à direita, linha pontilhada. "Sem cliente" removido. Menu "…" só ao passar o mouse.

**Drive e Armazenamento**

- O Drive local recebeu título "Drive", envio de vários arquivos e arrastar e soltar, miniatura e prévia de imagem e vídeo, e aviso de conexão do Google Drive.
- Nova tela Armazenamento (`/app/armazenamento`, aberta pelo card da sidebar): total, tipos, origens, clientes que mais usam, 10 maiores arquivos e dicas. O detalhe é só para administradores.
- Diferença conhecida: na referência a tela Drive navega pelo Google Drive da agência, que recebe cópia automática. Isso exige escopo amplo do Google e fica registrado como ausente.

**Meu Dia**

Refeito com as medidas da referência e a disposição do print 13:

- topo com resumo do dia e barra "X de Y demandas de hoje";
- Checklist conta itens pendentes;
- tarefas agrupadas por dia (Atrasadas, Hoje, demais dias), com miniatura, quadro · coluna e chips de status e prioridade; concluídas do dia aparecem riscadas;
- Agenda com horário em pílula;
- Checklist com nome da lista e itens em círculo;
- Aprovações com ajustes e rodadas esperando o cliente;
- cabeçalhos com seta e contador e vazios com os textos da referência.

**Verificado no Neo**

Envio múltiplo, renomear, prévia, remover, mover, arrastar, demanda nova com arquivo, card com miniatura, Drive com miniatura e prévia, Armazenamento, estados do card (concluir e desmarcar), Meu Dia com dados e marcação de item. Telas de 1440 e 390 px sem rolagem horizontal. Dados de teste locais apagados.

Testes: 234 aprovados (2 novos de API: anexos, Drive e Armazenamento).

## 2026-12-01 · Mapa Mental e Funil em paridade com a referência

Planejamento em [PLANO_PARIDADE_MAPA_FUNIL_2026-11-30.md](docs/PLANO_PARIDADE_MAPA_FUNIL_2026-11-30.md).

A leitura da referência foi feita no Neo. O mapa e o funil fictícios criados para abrir os editores foram excluídos, e a lixeira de funis ficou vazia.

**Listas.** As duas telas saíram da tabela genérica para cards com miniatura do desenho, contagem e "editado há". Também ganharam:

- busca, ordenação e favoritos;
- ordem manual por pessoa;
- pastas;
- menu Abrir, Mover para pasta, Duplicar e Excluir (no Funil, mandar para a lixeira).

**Novo.** Diálogo com título, cliente e modelos com prévia: 4 de mapa e 8 de funil. O servidor usa os mesmos modelos e não troca mais o desenho enviado.

**Editor do Mapa Mental.**

- Layout radial automático, com galhos coloridos equilibrados entre direita e esquerda.
- Dois cliques editam o texto; Tab, Enter, Del e F2 funcionam; arrastar para dentro de outro tópico reparenta.
- Por tópico: forma, cor, texto (negrito, itálico, P/M/G e cor), 20 ícones, link, nota e recolher, além de tópico solto e conexão.
- Zoom e Ver tudo, autosave com versão, desfazer e refazer, título e cliente, PNG e excluir.

**Editor do Funil.**

- Paleta com 91 elementos em 6 grupos, busca sem acento, clicar ou arrastar para o quadro.
- Páginas desenhadas como mini telas com botão; pílulas e formas.
- Conexão pela alça, com seta; painel Editar etapa (título 40, descrição, botão, link, anotação, 11 cores, duplicar e excluir).
- Minimapa, zoom, autosave, desfazer e refazer, Apresentar, PNG, JSON e lixeira.

**Verificação.** No Neo: modelo, atalhos, reparentar, estilo, conectar, mover, excluir e recarregar. Telas de 390 px sem rolagem lateral. Registros locais de teste apagados. Testes: 240 aprovados, com os novos de lógica do mapa e do funil e um de API do schema e dos modelos.

**Diferenças conhecidas.** As abas Borda e Linha do estilo do tópico ainda não existem. O modo Apresentar não foi exercitado em tela cheia.

## 2026-12-01 · Mapa Mental: Borda e Linha · Funil: Apresentar

**Abas do menu Estilo.** As abas Forma, Borda e Linha foram lidas de novo na Orkestrya, num mapa fictício criado e excluído em seguida.

- **Forma:** cor de fundo e formato.
- **Borda:** cor da borda, com o aviso de que ela aparece só nos formatos com caixa.
- **Linha:** cor da linha que chega ao tópico; a cor do ramo é o padrão e os tópicos de dentro seguem a mesma cor.

Campos `borderColor` e `lineColor` validados na API. O layout passa a cor da linha para o ramo inteiro.

**Apresentar.** Testado no Neo:

- com tela cheia concedida, ocupa a tela;
- se o navegador recusa, cobre a janela inteira;
- Esc e "Sair da apresentação" saem e reajustam o zoom ao quadro normal, o que antes ficava no zoom da apresentação;
- durante a apresentação não há paleta, alças nem painel de edição.

Testes: 241 aprovados (inclui herança da cor de linha e validação dos campos novos). Dados de teste locais e da referência removidos.

## 2026-12-01 · Planejamento: Drive, Armazenamento e Drive da equipe

Plano em [PLANO_DRIVE_ARMAZENAMENTO_2026-12-01.md](plans/PLANO_DRIVE_ARMAZENAMENTO_2026-12-01.md). Tem fases por perfil de agente (QA, UX/UI, Frontend, Integrações, Arquitetura, Banco, Backend, Segurança, Documentação, DevOps, sob a Liderança técnica) e as decisões D1 a D4.

Recomendação para o "Drive da equipe": uma conta Google da agência, conectada por um administrador, com escopo `drive.file`, como na referência. O app usa a própria pasta, com subpastas por cliente, mês e demanda; arquivos existentes entram pelo seletor do Google. Navegar por todo o Drive do time exigiria escopo restrito e verificação do Google.

Fase 0 adiantada: o seletor de arquivos da tela Drive abriu com clique real no local e em produção, dentro e fora de pasta e no estado vazio. Nenhum arquivo foi enviado à produção; o envio de teste lá depende de autorização. Envio múltiplo, arrastar e soltar, prévia e Armazenamento existem só no código local, ainda não publicado.

## 2026-12-01 · Decisões do Drive e plano de armazenamento em rede

Os planos passam a ficar em `plans/`:

- [plans/PLANO_DRIVE_ARMAZENAMENTO_2026-12-01.md](plans/PLANO_DRIVE_ARMAZENAMENTO_2026-12-01.md), movido de `docs/`. Decisões registradas:
  - **D1:** conta Google da agência com pasta própria (escopo `drive.file`);
  - **D4:** botão "Conectar Google Agenda" com o logotipo, no cabeçalho da Agenda como na referência.
- [plans/PLANO_ARMAZENAMENTO_REDE_2026-12-01.md](plans/PLANO_ARMAZENAMENTO_REDE_2026-12-01.md): envio em Demandas e armazenamento no servidor `192.168.70.2/marketing`.
  - **Caminho A:** o app no Docker da rede, com a pasta SMB montada; quase sem código.
  - **Caminho B:** a Vercel com um portão S3 (`rclone serve s3`) pelo Cloudflare Tunnel; exige um driver S3 e uma coluna de origem do arquivo.
  - **Fases:** 0 a 5 com agentes. Perguntas de infraestrutura para escolher o caminho.

Diagnóstico inicial do envio: os logs de execução da Vercel dos últimos 3 dias não mostram erro nas rotas de envio, só avisos de SSL do banco. O envio de produção vai direto do navegador ao Blob, então uma falha no navegador não chega aos logs. O próximo passo é um envio fictício autorizado com as ferramentas do navegador abertas. Nenhum arquivo foi enviado à produção.

## 2026-12-01 · Execução do plano de Drive, Armazenamento e Drive da equipe

**Estado: implementado e validado localmente; Drive da equipe sem teste com conta Google real.** Plano: plans/PLANO_DRIVE_ARMAZENAMENTO_2026-12-01.md, com o registro da execução na seção 6.

**Agenda (D4).** O cabeçalho segue as três linhas da referência:
- título com Mês/Semana/Dia/Lista;
- Minha agenda/Agência, a pílula "Conectar Google Agenda" com o logotipo e Disponibilidade;
- Nova atividade.

Conectada, a pílula mostra o calendário, Atualizar e Gerenciar. Os avisos do Tasks ficam numa linha própria.

**Drive.** A tela foi reescrita com:
- abas "Arquivos da agência" e "Google Drive da equipe";
- grade ou lista (preferência no navegador), busca em pílula, migalhas e pastas coloridas por cliente;
- menu por item: Ver, Baixar, Compartilhar, Renomear, Mover e Excluir;
- botão Enviar arquivos que abre um campo escondido;
- fila de envio com estado por arquivo, erro (vazio, maior que 20 MB) e nova tentativa;
- arrastar e soltar na área toda, carregamento, erro e vazio;
- `?pasta=` para link direto.

**Armazenamento.** "Abrir" leva à pasta do Drive, à demanda ou ao cliente: `largest[]` ganhou `origin`.

**Drive da equipe (D1).**
- `server/agencyDrive.js` e migração 37: tabela `agency_google_drive` e `google_oauth_attempts.for_agency`.
- O administrador conecta em Integrações; o app cria a pasta "88MarkPro" e confere a cadeia de pastas em cada rota.
- Rotas para listar, criar pasta, enviar (sessão retomável direta ou pelo servidor), lixeira, miniatura, seletor e cópia de anexo para Clientes/<cliente>/<AAAA-MM>/<demanda>.
- Nas demandas, o botão Google Drive pergunta "Meu Drive" ou "Drive da equipe" quando os dois existem.

**Validação.**
- Build TypeScript/Vite limpo; 242 testes aprovados, com o novo teste de autorização (403), sem conexão (409), sem configuração (503), validação (422) e início do OAuth da agência com cancelamento.
- BrowserOS Neo, local:
  - Agenda a 1440 e 390 px sem rolagem lateral;
  - Drive: botão abre o seletor (múltiplo); envio de PNG fictício (miniatura), arquivo vazio recusado na fila, lista, 768 e 390 px sem rolagem lateral;
  - aba do Google mostra "não configurado";
  - cartão "Drive da agência" em Integrações;
  - "Abrir" do Armazenamento aponta para /app/arquivos.
- O arquivo de teste foi excluído.

Nada foi publicado nem migrado em produção.

**Próximo passo:** credenciais OAuth de teste para o fluxo real do Drive da equipe. Depois, o plano de armazenamento em rede (plans/PLANO_ARMAZENAMENTO_REDE_2026-12-01.md).

## 2026-12-01 · Publicação de Drive, Agenda, Demandas, Mapa Mental e Funil

- PR #4 integrado à `main`: https://github.com/progjaoo/88MarkProd/pull/4; commit de produção `6661281969f2999972223174c62bc2ac5ee1091d`.
- Vercel `marketingprod`: deploy `dpl_6HAVymcXNFbiw8QHPLed4UhfKMgB`, estado `READY`, alias `marketingprod.vercel.app`.
- Neon `88MarkPro/production`: migração 37 aplicada e conferida (`schema_migrations=37`, `agency_google_drive` presente, `google_oauth_attempts.for_agency` presente). Antes da migração foi criada a branch de recuperação `pr4-pre-migration-2026-12-01`, com exclusão automática em 02/12/2026 às 10:15 BRT.
- Pós-deploy: `/api/health` respondeu 200 com banco conectado; `/app` respondeu 200 e entregou o bundle `index-BzrRV_Vq.js` também produzido no build local.
- Validação do lote: build, verificação de pacote, `git diff --check`, 242 testes e checks do GitHub aprovados. BrowserOS Neo conferiu o container correto `markpro88-release` na porta 8089 e as telas principais.
- Pendente: teste OAuth real do Drive da agência e teste com segunda conta Google; o Preview da Vercel permanece sem `DATABASE_URL` e, por isso, sua API retorna 503 de forma esperada.

## 2026-12-01 · Rodada grande de QA (replica-test) e paridade do /kanban

**Estado: relatório entregue; nada corrigido nesta rodada.**
- Relatório de defeitos: replica/bugs.md.
- Plano e cobertura: replica/test-plan.md.

**Varredura** (BrowserOS Neo, local, dados fictícios):
- 76 rotas a 1440 e 390 px, 16 a 768 px, 7 abas de Configurações e 11 modais;
- fluxo completo de demanda: criar com acentos e emoji, anexo, comentário, checklist, concluir, arrastar e excluir;
- tema escuro em 34 telas.

Os scripts ficaram salvos como helpers do Neo: `qa_install_hooks`, `qa_collect`, `qa_modal_probe` e `qa_contrast`.

**Resultado:**
- Nenhum erro de console, falha da API, imagem quebrada nem rolagem lateral.
- 0 S1 e 0 S2.
- 4 S3, todos no tema escuro: menu lateral ilegível; botões de anexo e Cancelar do modal de demanda; botão e valor no detalhe do cliente. A causa são cores claras fixas nas folhas de paridade.
- 6 S4: contraste no tema claro, "1 itens" na Agenda, Recompensas sem título, alvos de toque pequenos em 390 px e botão duplicado no card concluído.

**Paridade do /kanban** (referência usada à mão, sem criar dados). Diferenças de função:
- menu do card sem Duplicar, Mover para outro quadro, Copiar link, Power-ups e Agendar publicação;
- busca sem lista de resultados;
- falta "Imagem nos cards" em Visualizações;
- a coluna não filtra por cliente nem por responsável.

Também ficaram registradas as áreas Ads e Fluxo, que não temos. Matriz atualizada.

Testes: 242/242; lint sem erros, com 72 avisos.

**Aprendizado de ferramenta:** emular tamanho de tela pela CDP no Neo desalinha os cliques; usar só para medir.

Dados de teste removidos (demanda e anexo fictícios). Tema voltou ao claro.

## 2026-12-01 · Correção dos 10 defeitos da rodada de QA

**Estado: corrigido e verificado localmente; nada commitado nem publicado.** Detalhe de cada correção em replica/bugs.md.

**Tema escuro (BUG-001 a BUG-005).**
- Em 24 folhas de estilo, as cores neutras fixas viraram variáveis do tema. Os novos tokens `--ink-soft`, `--line-strong`, `--line-soft` e `--bg-soft` têm, no claro, os mesmos valores das cores antigas, então o tema claro não muda.
- Superfícies que continuavam claras ganharam regras próprias para o escuro: avatar, cartão Armazenamento, capa do cliente, pílula "pendente", busca do quadro, tela de aula, pontos do quadro do Mapa/Funil e estatística da Equipe.
- Receita e despesa: só os títulos de texto clareiam; os botões coloridos mantêm o tom original.

**Tema claro (BUG-006).** O novo token `--accent-ink` (#a15c00, 5,1:1) é usado nos links "Abrir" e "Adicionar foto" e no contador do menu. As dicas de Configurações passaram para `--muted`.

**Componentes:**
- Agenda: "1 item" (BUG-007).
- Recompensas: título com `h1` (BUG-008).
- O "x" da pílula Concluída saiu da navegação por teclado e do leitor de tela (BUG-010).

**Celular (BUG-009).** Alvos de toque de pelo menos 24 px até 700 px de largura.

**Verificação** (BrowserOS Neo):
- tema escuro: 40 telas e 5 modais com 0 textos abaixo de 3:1;
- tema claro: 29 telas sem erro de console, falha da API ou rolagem lateral, e mesma aparência;
- 390 px: 14 telas sem controle menor que 24 px;
- card concluído com um único controle acessível.

Demandas de teste apagadas e tema voltou ao claro. Matriz: UI-DARK passou a yes.

**Pendente:** as diferenças de função com o /kanban (PAR-01 a PAR-08).

## 2026-12-01 · Quadro de Demandas: funções da referência (PAR-01 a PAR-04)

**Estado: implementado e verificado localmente; nada commitado nem publicado.**

**Menu do card.** Agendar publicação (posts), Duplicar, Mover para outro quadro, Copiar link da demanda, Power-ups, Arquivar e Excluir, na ordem da referência. "Mover para <coluna>" segue como atalho.

**Power-ups deste card.**
- `PowerUpsDialog` aceita `task`.
- As regras ganham `taskId`, validado no servidor.
- `shared/powerUps.js` tem `ruleApplies`, usado nos gatilhos de evento, de transição e diários.

**Busca.**
- O novo `components/DemandSearch.tsx` mostra a lista "Demandas encontradas" de todos os quadros, sem diferenciar acento, com teclado e botão Limpar.
- `searchDemands` em `shared/demandView.js`.

**Visualizações.**
- "Imagem nos cards": Miniatura, Capa ou Sem imagem, salvo nas preferências do quadro (`demandVisual.image`).
- Os modos viraram rádios, com o aviso da estrela.

**Coluna.** Filtros de cliente e responsável em "Ordenar e filtrar" (`matchesColumnFilter`).

**Verificação.**
- 245 testes aprovados (3 novos).
- Neo: todas as ações numa cópia fictícia, depois apagada; preferência de imagem voltou a Miniatura; 390 px sem rolagem lateral.
- Matriz: VIS-DEM-03, DEM-BUSCA, DEM-IMG e DEM-COL-FILTRO viraram yes, e DEM-PWR-CARD entrou.

**Restam como decisão de escopo:** PAR-05 (filtro de cliente a mais no quadro), PAR-06 (botão Datas comemorativas na Agenda), PAR-07 (abas da Aprovação) e PAR-08 (áreas Ads e Fluxo).

## 2026-12-01 · Social Media com a Meta: análise e fase 1 (conexão de contas)

**Estado: fase 1 implementada e verificada localmente com a Graph API simulada; nenhuma chamada real à Meta; nada commitado nem publicado.**

**Análise.**
- Documentação oficial da Meta lida no Neo:
  - publicação no Instagram, insights e comentários;
  - posts de Página;
  - referência de permissões.
- Social do Orkestrya lido à mão (Contas e "Conectar uma conta"), sem criar dados.
- O painel Meta Developer da conta logada **não tem app nenhum**. O app citado no documento de 10/11 não está acessível e nada foi criado.
- Plano com a matriz de permissões em plans/PLANO_SOCIAL_META_2026-12-01.md. Faltam três permissões nas nove listadas (`pages_manage_engagement`, `pages_read_user_content`, `pages_manage_metadata`); `publish_video` e `ads_*` dependem de decisão.

**Implementado.**
- Servidor: `server/socialMeta.js`, migração 38 (`social_oauth_states`, `social_connections`, colunas novas em `social_accounts`, `social_deletion_requests`).
- Rotas:
  - configuração;
  - início e retorno do OAuth;
  - ativos da autorização, contas (listar, ligar, verificar, desconectar);
  - cancelar autorização e exclusão de dados com `signed_request`;
  - dados públicos de privacidade.
- Telas: `SocialAccounts.tsx` (aba Contas por cliente, modal "Conectar uma conta" em dois passos, seletor de contas depois do login) e `/privacidade`.
- Variáveis `META_*` no `.env.example` e em docs/AMBIENTE_PRODUCAO.md. Docs: API.md e INTEGRACOES.md.

**Verificação.**
- 246 testes aprovados. O teste novo cobre:
  - estado de outra pessoa, repetido ou inválido;
  - token cifrado e nunca na resposta;
  - ativo de fora da autorização (422) ou de outro cliente (409);
  - verificação com `appsecret_proof`;
  - desconexão restrita a quem edita;
  - `signed_request` inválido recusado;
  - cancelar autorização e exclusão de dados.
- Neo:
  - aba Contas e modal no estado "não configurado";
  - conexão fictícia inserida no banco → seletor → 2 contas ligadas → desconectadas pela tela; banco de volta a zero;
  - contraste ok, 390 px sem rolagem lateral, `/privacidade` ok.

**Próximo.** Autorização do titular para criar o app (ou acesso à conta onde ele existe), domínio confirmado, variáveis `META_*` e fase 2 (compositor e publicação).

## 2026-12-01 · App da Meta criado e configurado

Com autorização do titular, foi criado o app **Marketing88Pro** (ID `1177237958218750`, não publicado) com os casos de uso de Página e de Instagram e 12 permissões em "Pronto para teste". A senha da conta foi confirmada pelo próprio titular.

Login do Facebook para Empresas:
- configuração "Marketing88Pro Social" (`config_id` `1646591406329715`), com token de usuário;
- redirecionamento OAuth, cancelar autorização e exclusão de dados cadastrados no domínio de produção.

Configurações básicas: domínio, política de privacidade e categoria. A chave secreta não foi exibida.

Detalhes e pendências do titular (variáveis na Vercel, deploy da fase 1, teste com Página) em docs/SOCIAL_MEDIA_CONTEXTO_IMPLEMENTACAO.md. Nada foi publicado no app nem enviado para análise.

## 2026-12-02 · Social fases 2 a 4, revisão da Meta, Drive e armazenamento

**Estado: implementado e verificado localmente com a Graph API simulada; nenhuma chamada real à Meta; nada commitado nem publicado.**

**Social.** Publicação por conta, métricas, comentários e webhooks (`server/socialPublishing.js`, `server/socialInsights.js`, `shared/socialRules.js`, migração 39) e telas (`SocialComposer.tsx`, `SocialSchedule.tsx`, `SocialInsights.tsx`). O código partiu do que outro agente deixou em `socialPublishing.js`; as correções estão em docs/SOCIAL_MEDIA_CONTEXTO_IMPLEMENTACAO.md.

**Revisão da Meta.** Material em docs/META_REVISAO_APP.md. Nada enviado nem alterado no painel.

**Drive da equipe.** Teste real bloqueado: não há credenciais Google no ambiente local. Corrigida a política `connect-src`, que barraria o envio direto.

**Armazenamento em rede.** Caminho A preparado e desligado (`compose.network.yaml`); falta a decisão A ou B e a conta de serviço.

**Verificação.**
- 247 testes aprovados. O teste novo cobre: regras por rede, mídia com tipo falso, outro cliente, papel de leitura, envio único com três execuções ao mesmo tempo, 5xx, resposta vazia, queda de rede, recusa, interrupção, retomada, carrossel, Reels, cancelar, reagendar, horário perdido, token vencido, zero diferente de indisponível, webhook (assinatura e repetição), comentários e exclusão de dados.
- Neo, num contêiner de QA com banco descartável (apagado no fim): agendar, publicar agora, comentários, resultado incerto, edição, métricas, calendário e lista; 768 e 390 px sem rolagem lateral; tema escuro por amostra (botões das 4 telas e captura da aba Contas).
- Corrigido na verificação: campo de resposta atrás do rodapé do modal; trilho de seções vazando em 390 px; comparação de métricas com período anterior incompleto.

**Próximo.** Autorização para commit e deploy, variáveis `META_*`, teste real com Página de teste, portfólio empresarial.

## 2026-12-02 · Migrações 38 e 39 aplicadas em produção

- PR 6 (`6d19e8a`) foi publicado antes das migrações: conectar conta respondia 500 e o cron registrava erro a cada minuto.
- Com autorização do titular, 38 e 39 foram aplicadas no SQL Editor do Neon (`production`), numa transação com a trava 884488, por volta das 11:18 BRT.
- Conferido: versão 39, nove tabelas `social_*`, índice novo presente, restrição antiga ausente, 13 colunas novas. Branch de recuperação `social-pre-migration-2026-12-02` mantida.
- Depois: "Instagram e Facebook" abre o diálogo da Meta com Continuar e Cancelar (não aceito); último erro do cron às 11:17:44, sem novos até 11:20.
- Pendente: login e publicação reais, `META_WEBHOOK_VERIFY_TOKEN`, retirar o segredo de Preview. Plano: plans/PLANO_SOCIAL_CONTAS_CLIENTES_2026-12-02.md.
- **Etapa 2 tentada pelo Neo em 02/12:** o diálogo da Meta respondeu "Você não tem Páginas" para a conta administradora do app. Encerrado sem conceder acesso; nenhuma conta ligada. Falta uma Página com Instagram profissional numa conta que tenha função no app. O segredo do app continua sem prova, porque o retorno não foi executado.

## 2026-12-02 · Login do próprio Instagram

**Estado: implementado e testado localmente com a API simulada (248 aprovados); não commitado nem publicado; nenhum login real.**

- "Só o Instagram" abre o login do Instagram para o cliente entrar com a conta profissional dele (`server/socialInstagram.js`). Publicar, medir, comentar, avisos e exclusão de dados funcionam pelos dois logins. Sem migração nova.
- O Social ganhou limitador de requisições próprio.
- Painel da Meta: exige portfólio empresarial e, para o usuário logado, só oferece criar um novo. Nada foi criado.
- Neo local: o modal mostra a opção e o que falta configurar, sem rolagem lateral. O estado configurado foi coberto só por teste.

## 2026-12-02 · Login unificado e plano de insights

- A documentação da Meta mostra que o painel atual usa o **login unificado**. "Só o Instagram" passou a usá-lo quando há `INSTAGRAM_CONFIG_ID`; o login direto ficou como alternativa. 249 testes com a API simulada; nenhum login real.
- Portfólio da agência não apareceu para o usuário do app, nem no Business Suite deste navegador (só um portfólio pessoal). Nada foi criado, ligado nem convidado.
- Plano: plans/PLANO_SOCIAL_INSIGHTS_DADOS_2026-12-02.md. Deploy pelo Codex: docs/PROMPT_CODEX_DEPLOY_LOGIN_INSTAGRAM_2026-12-02.md.

## 2026-12-02 · Configuração Meta do login unificado do Instagram

- O titular confirmou que o portfólio empresarial **João Marcos Valente** está vinculado ao app Marketing88Pro e que a configuração de login unificado foi criada no painel da Meta. Essas etapas já estavam concluídas; não foram repetidas.
- O titular informou que `INSTAGRAM_CONFIG_ID` deveria existir somente em **Production**. A conferência pelo Vercel encontrou uma cópia em **Preview**; após autorização do titular, essa cópia foi removida. Nova checagem confirmou a variável em Production e ausente em Preview. O valor não foi aberto ou registrado.
- Permissões da configuração: `instagram_basic`, `instagram_content_publish`, `instagram_manage_comments`, `instagram_manage_insights` e `instagram_manage_messages`; a permissão de mensagens é obrigatória conforme informado pelo titular.
- PR de código #7 integrado à `main` no commit `bc50035`; o deploy de Production ficou **Ready**. Não foi feito login real na Meta nem publicação social.

### Conferência em produção após o deploy

- Vercel: deployment `FTXuAhe89vtYSFv3YKNzcqGCAefG` (commit `bc50035`, `main`) ficou **Ready** em 02/12/2026 às 13:14 BRT. Deploy anterior: `9G78jjb93yE2kc5PNFJsoDhvTi7w` (commit `6d19e8a`).
- `GET /api/health`: HTTP 200; `status=ok`, banco `connected`, armazenamento `ok`.
- `GET /api/social/oauth/instagram/callback`, sem credenciais: HTTP 401 JSON, como esperado.
- Social → Contas → Adicionar nova conta: para um cliente de teste, “Só o Instagram” aparece habilitado. A tela externa da Meta não foi aberta.
- Logs de runtime filtrados por `/api/cron`, no recorte consultado (12:46–13:15 BRT): nenhum registro correspondente e contagem de erros igual a zero. Isso não confirma uma execução bem-sucedida do cron.
- **Falhas de teste em produção:** nenhuma observada nesta rodada. O HTTP 503 visto na API do Preview era esperado pelo plano e não é falha de produção.
- Ainda sem comprovação real: OAuth/consentimento do testador, seleção e verificação da conta, publicação, métricas, comentários, webhooks e renovação de tokens. Nenhuma chamada real à Meta ou publicação social foi feita.

## 2026-12-02 · Login real barrado pela Meta

- O titular tentou "Só o Instagram" em produção. O sistema abriu o diálogo certo, com o `config_id` da configuração, e a Meta respondeu "O Login do Facebook está indisponível para este app no momento".
- No painel, a conta de desenvolvedor João Gestão Mosaico aparece com "Confirmação de conta necessária" por atividade incomum. Causa provável da recusa; a confirmar depois do desbloqueio.
- A confirmação é do titular. Nenhuma conta conectada; nada foi alterado no painel nesta checagem. Alertas, modo do app e permissões não puderam ser lidos.
- Depois da confirmação de identidade pelo titular, o painel voltou sem ações pendentes. O app está em modo publicado. O perfil de teste do titular foi convidado como testador do Instagram (pendente de aceite; o aceite concorda com termos da Meta).
- "Só o Instagram" em produção voltou a abrir a tela da Meta, com "Continuar com o Facebook" e "Continuar com o Instagram". O erro não apareceu até esse ponto; a etapa seguinte não foi testada. Nenhum acesso concedido.
- Primeiro login real pelo titular (13:59): o diálogo concluiu e voltou ao sistema; a Meta recusou depois com código 100 (400). Causa provável: troca do código sem `redirect_uri`. Corrigido localmente; o log passa a informar a etapa e a mensagem sem segredos. Falta publicar e repetir.

## 2026-12-02 · Primeira conta real conectada pelo login do Instagram

- Com o `redirect_uri` (PR 10), o titular conectou um Instagram profissional real em produção e o Verificar respondeu: conta Conectada, publicar, métricas e comentários liberados, cota da Meta 0 de 100. Publicação, métricas e comentários reais ainda não exercitados.
- O aviso de permissões faltando era falso: cobrava permissões de Página num login só de Instagram. Corrigido localmente, junto com o rótulo "pela Página". 249 testes. Falta publicar; não afeta o funcionamento.

## 2026-12-02 · Publicação agendada aberta pela Agenda

- QA do designer (vídeo): a publicação abria o formulário genérico do registro, com campos crus e o ID da mídia. Agora a Agenda, o quadro do Social e os links `?item=` abrem o modal de publicação; pela Agenda ele abre por cima e fechar volta para ela. Rascunho continua no formulário, sem o campo de IDs.
- Achado no teste: em Semana e Dia, clicar com o mouse em item que não se arrasta (publicação, demanda, negócio) não abria. Corrigido.
- Neo, banco descartável e Meta simulada: Mês, Semana, Dia e Lista abrem; imagem carrega; fechar mantém a Agenda; 768 e 390 px sem rolagem lateral. 249 testes. Não publicado.

## 2026-12-02 · Métricas por postagem e biblioteca do Social

- Métricas em abas: Visão geral, Postagens, Reels, Stories e Público (Instagram); Visão geral e Postagens (Página). Inclui postagens feitas fora do sistema, evolução por dia e comentários em qualquer uma. Migração 40; `server/socialLibrary.js`, `shared/socialMetrics.js`.
- 249 testes com a API simulada. Neo com banco descartável: todas as abas, detalhe, comentários e Página; 768 e 390 px sem rolagem lateral. Nenhum dado real coletado ainda; não publicado.
- O Docker reiniciou durante o trabalho e o banco local se recuperou sozinho; o disco C: da máquina está quase cheio.
- Deploy: docs/PROMPT_CODEX_DEPLOY_METRICAS_2026-12-02.md. A migração vem antes do código.


- CI: o commit de reenvio foi criado, mas o GitHub Actions não iniciou Validate; nenhuma migração de produção foi aplicada.

## 2026-12-03 · Paridade da tela de login

Plano: plans/PLANO_LOGIN_PARIDADE_2026-12-03.md. Branch `feat/login-parity`, sem push nem publicação.

- Nova moldura de acesso (login, recuperação, redefinição e preparação da agência), com marca, textos e captura próprios (`app/public/access/`, só dados fictícios).
- "Manter-me conectado": 7 dias marcado (padrão); desmarcado, cookie de sessão e 12 h no servidor.
- Código do autenticador em segundo passo, pedido apenas com a senha certa.
- 250 testes aprovados. Neo local: medidas em 1092, 1440, 768 e 390 px sem rolagem lateral; claro e escuro; senha errada, segundo passo, código errado, Voltar, código de recuperação, recuperar senha, link incompleto e preparação num banco vazio. Bancos descartáveis apagados.
- Disco C: quase cheio: os testes rodaram copiando o código para o contêiner no ar, sem reconstruir a imagem. A imagem local não foi reconstruída.

Diferenças que ficam em relação à referência:

| Item | Motivo |
|---|---|
| Logo, frases e captura | Marca própria |
| Sem "Ver os planos", Sobre e Termos | Fora do escopo; só existe a Privacidade |
| Formulário um pouco mais baixo a 1440 px | Efeito de faltar a linha dos planos |
| Atalhos quebram em 3, 3 e 2 | Nomes das nossas áreas |
| Borda dos campos com pouco contraste | Mesmo tom da referência; fica abaixo de 3:1 |

Não verificado: envio real do e-mail de recuperação, link de redefinição válido, ordem completa só por teclado com leitor de tela e a produção.

## 2026-12-03 · PWA da equipe e barra fixa no celular

Plano: plans/PLANO_PWA_2026-12-03.md. Branch `feat/pwa`, PR #15 aberto para Preview; não integrado à `main` e sem publicação em Production. Publicação: docs/PROMPT_CODEX_DEPLOY_PWA.md.

- Instalação nas telas da equipe (`/login` e `/app`): manifesto, ícones, botão "Instalar aplicativo" (passos próprios no iPhone) e aviso "Sem conexão".
- Barra do topo fixa até 767 px. O menu aberto passou a travar a rolagem só no `<html>`.
- 257 testes aprovados no contêiner, sem reconstruir a imagem.
- Revisão independente do ramo: nada crítico; corrigido o caso de arquivo sob demanda ausente depois de uma publicação (o app pergunta antes de atualizar), reproduzido no QA removendo o arquivo.
- Neo local, 375 a 390 px: barra em 0 após rolar, com menu e busca; foco no conteúdo para abaixo da barra; 768 e 1440 px sem mudança; claro e escuro; botão de instalação oferecido pelo navegador; marcas ausentes em privacidade e portal; aviso sem internet e "Tentar de novo".
- Decisão de tela: o responsivo geral (`feat/responsive`) ficou fora a pedido.

Não verificado: instalação em iPhone e Android reais, recorte do iPhone, login no app instalado, conexão Meta/Google de dentro dele e a produção. O ícone da aba do navegador continua o padrão do Vite.

### Preview do PR #15 — 2026-12-03

- Primeiro deploy manual após configurar o banco, `dpl_9qwh87bcpJorQciFU6U1AKNFvdkX`, ficou Ready, mas `/api/health` retornava 500: o hostname salvo em `DATABASE_URL` estava truncado. O titular corrigiu diretamente no Vercel, mantendo a variável restrita ao Preview e à branch `feat/pwa`; nenhum segredo foi lido ou registrado.
- Redeploy de Preview validado: `dpl_JDfSRfFFkRCYj3qf2sFhcpa1Du3t`, URL `https://marketingprod-mozh9njgf-mosaicolabs-4518s-projects.vercel.app`, estado Ready. O deploy anterior com falha era `dpl_9qwh87bcpJorQciFU6U1AKNFvdkX`.
- `GET /api/health`: `status=ok`, banco `connected`, armazenamento `ok`. `GET /api/auth/status`: `needsSetup=true`; o banco temporário contém apenas o schema. `/login` exibe a configuração inicial do administrador; nenhuma conta foi criada. `/app` retorna ao fluxo de configuração.
- Manifesto com `start_url=/app`, `sw.js`, `offline.html` (“Sem conexão”) e os dois ícones carregam no Preview. Em `/login` há `link[rel=manifest]`; em `/privacidade` e `/portal` não há. Service worker ativo. Sem erro CSP observado.
- O console também reportou erro React de hidratação #418 em script servido por `vercel.com`; a tela de configuração carregou, mas a origem desse erro não foi determinada. A área autenticada e a barra móvel não foram conferidas, pois este banco não tem administrador.
- A branch Neon schema-only `pwa-preview-schema-2026-12-03` expira em 04/12/2026 às 15:44 BRT. Há outra branch temporária `pwa-preview-2026-12-03` com cópia não anonimizada de Production; ela não foi conectada ao Preview e expira em até 7 dias. Não foi excluída.
- Nenhuma migration, alteração em Production, ação no painel Meta/Google, instalação PWA ou publicação social ocorreu.

### Primeiro administrador do Preview

- Após o titular pedir a criação de um acesso de agência, o primeiro administrador foi criado no banco Preview isolado (HTTP 201). O bootstrap usou temporariamente `SETUP_TOKEN`, somente para a branch `feat/pwa`; a variável foi removida do Vercel antes do redeploy final `dpl_CytWYfiJYuJYoCqibnpQ9ac9KAV8` e não aparece mais na lista de variáveis.
- Login validado no deploy sem token (HTTP 200); `/app` carregou com o perfil administrador João Marcos Valente e a agência 88Labs. `GET /api/health` confirmou banco conectado e armazenamento `ok`. Credenciais e token não são registrados neste arquivo.
- A branch Neon permanece temporária/schema-only, com expiração indicada para 04/12/2026 às 15:44 BRT. O administrador e os dados de Preview dependem da permanência dessa branch.

### Promoção do PWA para Production — 2026-12-04

- PR #15 foi integrado após autorização do titular; commit de merge `a5920eb`. A validação do PR apresentou 4 checks aprovados e sem conflitos.
- Vercel: Production `dpl_Gb47cWLhMfVBut6vzcAPYAV3dhkK` ficou **Ready** em 04/12/2026 às 08:36 BRT (commit `a5920eb`). Deploy anterior: `dpl_5B7GYG6F6iHZXKXEjrh7fAGtu5pB`.
- No domínio de Production, os assets do PWA responderam HTTP 200: manifesto (`application/manifest+json`, `start_url=/app`), service worker (JavaScript, `Cache-Control: public, max-age=0, must-revalidate`), página offline (“Sem conexão”) e os dois ícones PNG. `/api/health` retornou `status=ok`, banco `connected` e armazenamento `ok`.
- Em `/app`, manifesto presente e service worker ativo; em `/privacidade` e `/portal`, manifesto ausente como esperado. Nenhum erro CSP observado. O console registrou React #418 vindo de script servido por `vercel.com`; a origem não foi determinada. A área autenticada carregou.
- **Google, leitura de estado em Production:** o titular confirma que a integração Google está funcionando; a leitura da Google Agenda também respondeu HTTP 200 e a conexão não indicou reconexão pendente. Não havia eventos em 04/12 e a sincronização Google Tasks está desligada. Na tela administrativa consultada, Drive pessoal e Drive da agência não tinham uma conta vinculada; esse estado de vínculo não foi classificado como falha da integração Google. Nenhum evento ou arquivo foi criado ou alterado.
- **Meta, leitura de estado em Production:** a API do app informa Instagram e Meta configurados e nenhuma variável obrigatória ausente. A conta Instagram já ligada foi verificada pela tela Social; a Meta respondeu “API access blocked”, e o app marcou a conta como `Erro`/`Reconectar`. Na rota OAuth de Instagram que estava aberta, a Meta também mostrou “O Login do Facebook está indisponível para este app no momento”, antes de retornar ao Marketing88Pro. Isso confirma o bloqueio no fluxo Meta, mas não identifica qual configuração/status/role no app o causa. Nenhuma reconexão foi concluída, alteração no painel Meta ou publicação social foi feita.
- Ainda não verificado: barra fixa com viewport estreita, instalação e recorte em iPhone real, instalação Android real, uso offline em aparelhos e retorno OAuth Meta/Google a partir de um app instalado. Nenhuma migration, variável de Production, configuração Meta/Google ou deploy de Docker foi alterado nesta promoção.


### Correção Meta em Production — 2026-12-04

- No painel do app Marketing88Pro, a configuração unificada do Instagram não tinha cadastrado o callback enviado pelo OAuth de Production (`https://marketingprod.vercel.app/api/social/oauth/instagram/callback`); estava cadastrado o callback Meta (`.../api/social/oauth/meta/callback`). O callback do Instagram foi registrado na configuração unificada, mantendo o callback Meta existente.
- Fluxo real repetido em `https://marketingprod.vercel.app/app/social?aba=contas`: a autorização unificada abriu, o titular concluiu a etapa de login da Meta no BrowserOS neo e o retorno OAuth voltou ao 88MarkPro. A conta existente `@valente.joaomarcos` (cliente Emilly) ficou **Ativa**; `Verificar` retornou “Conta verificada”, 832 seguidores e atualização em 04/12/2026 às 09:29 BRT. Nenhum conteúdo foi publicado.
- A página de permissões do app ainda mostra **Pronto para teste** (acesso padrão) para `instagram_basic`, `instagram_content_publish`, `instagram_manage_comments`, `instagram_manage_insights`, `instagram_manage_messages`, `pages_show_list`, `pages_read_engagement` e `business_management`. A Meta informa que acesso avançado é necessário para usuários sem função no app. Portanto, o teste comprova o login com a conta autorizada, mas o uso por clientes externos continua pendente de App Review/acesso avançado. Nenhum pedido de revisão foi enviado.
- Não foi necessário mudar código, variáveis, banco, migration ou fazer novo deploy; a alteração foi na configuração do app da Meta. O retorno de leitura/verificação da API foi bem-sucedido. A conexão de Página do Facebook ainda não foi validada.
- Ao abrir “Adicionar à análise do app” para `instagram_basic`, o painel informou que o app precisa entrar no programa Provedor de Tecnologia para solicitar permissões em App Review, com verificação empresarial e revisão; a tela alerta que a adesão ao programa não pode ser revertida. O diálogo foi fechado sem continuar: nenhum pedido de acesso avançado nem adesão foi enviado. Avanço depende de autorização específica do titular para essa decisão irreversível.


### Verificação empresarial Meta — início para a Rádio 88 FM (2026-12-04)

- O portfólio vinculado ao app Marketing88Pro é “João Marcos Valente” (ID 150936326174774). A Central de Segurança o mostra “Qualificada para verificação”, mas não verificado. Em Informações do portfólio, razão social, endereço, telefone comercial e site estão vazios; não há localização principal. As listas do portfólio não têm Página nem perfil do Instagram da Rádio.
- O país Brasil foi escolhido no formulário de verificação; a etapa seguinte pede o tipo jurídico da organização. Não foram preenchidos nem enviados dados legais, documentos ou solicitação de verificação. Aguarda-se a razão social, tipo jurídico e CNPJ corretos do titular legal do portfólio/app; não presumir que sejam os dados da Rádio, que é a conta alvo.
- O objetivo informado é conectar Instagram e Facebook da Rádio 88 FM. O OAuth do Instagram já foi validado em Production com a conta autorizada @valente.joaomarcos, mas ainda não com a conta da Rádio; a conexão da Página do Facebook também não foi validada. Nenhum post foi publicado e nenhum pedido de App Review/acesso avançado foi enviado.

### Tentativa de conexão da Rádio 88 FM — 2026-12-04

- Confirmado pelo titular: ele é funcionário da Rádio 88 FM, e as contas da Rádio são o alvo da conexão. Em Production, foi criado o cliente “Rádio 88 FM” sem dados legais ou de contato além do nome.
- O OAuth combinado Instagram + Facebook concluiu o consentimento com o perfil Meta “João Gestão Mosaico” e retornou ao 88MarkPro. A etapa de seleção informou que nenhuma Página veio na autorização; nenhuma conta da Rádio foi vinculada. A tela Social continua sem contas conectadas.
- Conferência somente leitura do caso de uso “Gerenciar tudo na sua Página”: `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `read_insights` e `business_management` estão configuradas como **Pronto para teste**. No caso de uso Instagram também aparecem `instagram_basic`, `instagram_content_publish`, `instagram_manage_comments`, `instagram_manage_insights` e `instagram_manage_messages` como **Pronto para teste**. Isso comprova a configuração visível no app, mas não que o perfil autorizador recebeu ou marcou cada permissão na autorização usada.
- O portfólio “João Marcos Valente” (ID 150936326174774) segue sem Página nem Instagram da Rádio. A hipótese mais provável é que o perfil “João Gestão Mosaico” ainda não tenha acesso aos ativos da Rádio ou que eles não tenham sido selecionados no consentimento; falta confirmar com o administrador Meta da Rádio. Não transferir a propriedade dos ativos para o portfólio pessoal do funcionário.
- Próxima ação: o administrador da empresa que controla os ativos deve conceder ao perfil Meta do titular acesso à Página da Rádio e ao Instagram profissional vinculado (mantendo a propriedade com a Rádio). Depois, repetir a conexão combinada e selecionar os dois ativos no consentimento. Nenhuma publicação, alteração de permissões no painel, verificação legal, adesão ao programa Provedor de Tecnologia ou pedido de App Review ocorreu nesta tentativa.


## 2026-12-09 — P3/P4 — Exclusões seguras e anonimização no Docker local

- P3: a exclusão de demandas agora exige confirmação explícita e remove anexos, rodadas/decisões/snapshots de aprovação, apontamentos de horas, cronômetros, pedidos do portal, comentários e revisões locais; links públicos são revogados e o registro de auditoria permanece. A exclusão de posts remove destinos e métricas locais sem apagar publicações já enviadas às redes; destinos em processamento, incertos ou desconhecidos bloqueiam a exclusão.
- P4: a exclusão de cliente passa por prévia que resume demandas, posts, anexos, aprovações, horas, comentários, vínculos e mídias sociais, calcula hash de impacto e bloqueia a confirmação quando restam vínculos não tratados. A exclusão de usuário revoga sessões, convites, 2FA, integrações e preferências, inutiliza a senha e preserva a autoria histórica como "Usuário excluído".
- Correção de tooling: scripts/test.ps1 passou a tratar stderr do Docker como não terminante, mantendo todas as verificações explicitas de `$LASTEXITCODE`.
- Validacao local: `npm test` 265/265 em Docker com banco exclusivo marketing88_test; `npm --prefix app run build` aprovado; `npm --prefix app run lint` sem erros (apenas avisos preexistentes); `npm run check:package` executado na etapa final.
- Usuario ficticio "Convite UI QA" (invite-ui-qa-20261209@example.test) foi anonimizado no banco local: sessao e convite apagados, nome "Usuario excluido", e-mail aleatorio invalido, acesso inativo. Nenhuma publicacao ou alteracao de producao ocorreu; nenhuma migration de banco foi necessaria.
### Verificação final P4 — 2026-12-09

- `npm run check:package` aprovado: 547 arquivos, nenhum artefato privado ou padrão de segredo. O diretório `.tmp` antigo (PNG de rascunho, ignorado pelo Git) foi movido integralmente para o temporário aprovado, sem exclusão.
- BrowserOS no Docker local confirmou: menu admin de Equipe expõe "Excluir conta", o modal avisa sobre perda de acesso e autoria como "Usuário excluído", e o modal de cliente mostra título, contadores de demandas/posts e campo de bloqueios. Nenhuma exclusão real foi confirmada durante essa inspeção.
- `scripts/test.ps1` passou com 265/265 e `EXIT=0`; build e lint sem erros.
## Auditoria de componentes � Tarefas 4 a 8 (2026-12-14)

- Tarefa 4: .approval-tile com content-visibility:auto e contain-intrinsic-size em ApprovalsParity.css (listas grandes sem custo de renderiza��o).
- Tarefa 5: spellCheck={false} nos e-mails de Access.tsx e Agenda.tsx; reordena��o por teclado (ArrowLeft/Right) em Clientes e CanvasLibrary.
- Tarefa 6: bloco global prefers-reduced-motion em workspace.css (0,01ms, itera��o �nica).
- Tarefa 7: overrides de tema escuro para .avatar, .error e switch de .task-switch-row; min-width:0 confirmado nos quatro arquivos de flex.
- Tarefa 8: 	ests/ui-guidelines.test.js 9/9; build e lint sem erros; BrowserOS com overflow 0 em 390/1024 em /app, Demandas, Comercial, Aprova��es, Clientes e Configura��es; prefers-reduced-motion ativo via CDP (transition 0,01ms).
- Kanban comercial (commit 6c30d56): BoardScroller + .crm-board-wrap; cards arrastam entre etapas e o fundo arrasta para rolar; drop imediato exceto Perdido (motivo). Disclosure <details>/<summary> com base global e chevron.
- Pend�ncia: revis�o de qualidade da Tarefa 3 (spec v3 j� aprovada).

## Componentes de formulario: hora, calendario e valores (2026-12-14)

- MoneyField com mascara de centavos (shared/money.js), aplicado em lead, contrato, lancamento e categoria. Limite 999.999.999,99.
- TimePicker (hora/minuto em popover proprio, 36 opcoes, sem select nativo) em Agenda, PostingDate e disponibilidade.
- DatePicker: mes/ano via SelectMenu do design system, sem select nativo.
- Testes: money 3/3; UI 17/17; build e lint limpos; BrowserOS confirmou 0 nativos e mascara de valor.

## Ajustes visuais, calendarios e mobile (15/12/2026)

- Configuracoes -> Perfil: assinatura pessoal ocupa a linha inteira do grid e nao sobrepoe mais Senha atual (overlap 2D = 0 em 720 e 1440; overflow 0 em 390).
- Calendarios: PortalCalendar ganhou visao em lista no mobile (tabela oculta <=600px); CalendarView, TaskSchedule e EditorialPlanning receberam regras mobile (celulas >=44px) e cabecalho em pilula.
- Senhas/convite/portal: botoes full-width e campos >=48px em convite, recuperacao, login e senha do portal; acoes do calendario do portal com alvos >=40px.
- Validacao: UI 19/19 (teste novo de perfil/mobile); suite Docker 292 testes, 273 pass, 0 fail, 19 skipped; build e lint limpos.

## Ajustes do feedback do designer (16/12/2026)

- Post aberto por deep link/notificacao em /app/aprovacoes?post=<id>; fechar permanece na Aprovacao Social (parametro post removido). Notificacoes de tarefas Post sao reescritas para Aprovacao Social; em Demandas, fechar volta para a origem via location.state.from.
- Agenda abre por padrao no escopo Agencia; Minha agenda grava escopo=pessoal. Filtro de clientes fica fixo em .ag-filters, fora do menu de tres pontos; o menu controla apenas a busca.
- Aprovacao do cliente para Post mostra apenas a legenda; descricao interna e removida das respostas publicas/portal para Post (Demanda preservada). Helper approvalClientDescription + sanitizacao em publicSnapshot e portal.js.
- Arte pronta: link final do Canva tenta importar capa como anexo de imagem role=final ligado por source_attachment_id; entra no previewId e no snapshot de aprovacao. Fetch direto do Canva retorna 403/challenge; fallback via LINK_COVER_ENDPOINT ou aviso + capa manual.
- Validacao: suite Docker 302 testes, 280 pass, 0 fail, 22 skipped; build e lint limpos; BrowserOS local confirmou post fechando em /app/aprovacoes, Agenda agencia + filtro fixo e revisao do portal sem descricao.

## Correcao do fechamento de modal ao selecionar texto (16/12/2026)

- Modal compartilhado agora registra o alvo do pointerdown e so fecha no clique se o gesto comecar e terminar no backdrop; arrastar selecao de texto para fora do dialogo nao fecha mais a edicao.
- Validacao: UI 23/23, build e lint limpos; BrowserOS local confirmou que arrastar selecao mantem o modal aberto e clicar no backdrop ainda fecha.

## Miniaturas Canva, WebP no Blob, responsavel padrao e retorno da Agenda (16/12/2026)

- Links Canva (canva.link) em posts/demandas/atividades agora exibem a tela inicial do design como miniatura na linha do link; capa baixada e guardada quando acessivel e fallback thumbnail_url (/screen) e preenchido tambem para links existentes ao abrir o detalhe.
- Uploads de imagens passam por conversao para WebP (lado maximo 2048, qualidade 0.82) antes do envio direto ao Blob; rota de midias sociais Instagram mantida em JPEG/MP4.
- Preferencia em Notificacoes -> Criacao: Sempre me incluir como responsavel em novos posts, demandas e atividades (ligada por padrao; cria notificacao de responsavel ao criar).
- Agenda: links de demandas/outros registros preservam a origem via state.from; fechar o modal volta para a Agenda em vez de ficar em Demandas.

## Responsavel padrao configuravel pelo administrador (16/12/2026)

- Responsavel padrao das novas criacoes saiu das preferencias individuais e foi para Configuracoes -> Agencia -> Empresa -> Responsavel padrao nas criacoes (Usuario que criou / Ninguem / usuario especifico), via workspace setting creationDefaults.ownerId.
- Criacao de tasks, eventos e socialPosts sem responsavel aplica o padrao administrativo e notifica o responsavel; formularios de tarefa e atividade inicializam com o padrao.
- Removida a opcao per-usuario create.self_assign.
- Validacao: suite Docker 308 testes, 283 pass, 0 fail, 25 skipped; UI/build/lint limpos; BrowserOS local confirmou a secao no painel admin.

## Multiplos responsaveis padrao nas criacoes (16/12/2026)

- Configuracao creationDefaults.ownerIds aceita varios itens (@creator e/ou usuarios ativos) via MultiSelectMenu no painel admin.
- Responsaveis padrao sao sempre mesclados aos responsaveis escolhidos no formulario em novas tasks, eventos e socialPosts, e todos recebem a notificacao de criacao.
- Compatibilidade com valor antigo ownerId normalizada na leitura; removida a opcao per-usuario.
- Validacao: suite Docker 310 testes, 285 pass, 0 fail, 25 skipped; UI/build/lint limpos; BrowserOS local confirmou multisselecao no painel admin.

## Correcao do erro interno em links Canva na producao (16/12/2026)

- Causa: a API na Vercel usa buildApp({runMigrations:false}); as colunas source_attachment_id (migracao 40) e thumbnail_url (migracao 41) nao existiam em producao, causando erro 500 ao gravar miniatura do link.
- api/index.js agora executa ensureAttachmentLinkSchema() na inicializacao (checa schema_migrations versao 41 e aplica a migracao de forma idempotente com advisory lock) antes do app.
- Rota de attachment-links e backfill do detalhe tratam falha ao salvar miniatura sem derrubar o link; fallback /screen do Canva continua preenchendo thumbnail_url.
- Validacao: suite Docker 310 testes, 285 pass, 0 fail, 25 skipped; build/lint limpos.

## Schedules e filas para publicacoes sociais (16/12/2026)

- Implementacao local do plano Vercel Schedules/Queues: schedules unicas por destino social, sincronizacao transacional via outbox, create/update/delete idempotentes, consumidor protegido por claim condicional em status + scheduled_at, retry de falha transitoria antes do envio e descarte de mensagens canceladas, antigas ou duplicadas.
- Removidos o cron HTTP de 15 minutos e o loop local de 60 segundos. Vercel Schedules estaticas acionam manutencao diaria e verificacao de regras a cada 15 minutos (jitter de 1 minuto no plano Pro); publicacoes agendadas usam o topico social-publish. Metricas recorrentes foram retiradas.
- Migration 42 adiciona metadados e outbox de schedules. Executada somente no Postgres descartavel da suite; NAO foi aplicada no Neon de producao. Nao houve configuracao na Vercel, publicacao em rede, commit, push, PR ou deploy.
- Validacao local: build passou; npm run check:package passou; suite completa passou com 309 testes, 309 aprovados, 0 falhas, em Postgres descartavel. Testes incluem horario desatualizado e cancelamento antes do consumo. Container descartavel foi parado e removido.
- Limitacao de custo: a Schedule de regras permanece estatica e pode acordar o Neon ate 96 vezes por dia mesmo sem regra elegivel. Early return reduz consultas de rotina, mas nao impede a invocacao; schedules dinamicas por proximo vencimento sao necessarias para evitar esses despertares sem trabalho. Manutencao adiciona uma execucao diaria e cada post uma por destino, mais retries.
- Teste visual BrowserOS Neo e verificacao com vercel dev nao realizados nesta sessao. Funcionalidade permanece local ate aplicar migration 42 e publicar o codigo apos decisao especifica do titular.

### Atualizacao da validacao do lote (16/12/2026)

- Build mais recente passou. Teste integrado de API: 161 aprovados e 1 falha de subteste (Canva/link, linha 1080 em tests/api.test.js), fora do fluxo de schedules; os cenarios do social scheduling passaram. O teste da API soma ainda uma falha do grupo pai pelo subteste Canva.
- npm run check:package foi bloqueado pela pasta local uploads/, que contem arquivos existentes/runtime. Mantida intacta; nao foi removida.
- BrowserOS Neo abriu o formulario local /app/social/novo e confirmou visualmente campos de cliente, formato, data e horario. Nenhuma publicacao foi enviada. Nao foi possivel confirmar despacho automatico de fila via vercel dev nesta rodada.
- Durante a revisao apareceram alteracoes concorrentes em arquivos do portal/aprovacao e UI, fora do escopo dos schedules; foram preservadas sem edicao.

## Miniatura Canva nas superficies de publicacao (16/12/2026)

- Snapshots de aprovacao antigos e novos passam a expor thumbnail_url dos links (inclusive Canva) na leitura via enrichApprovalLinks, sem reescrever o historico; a busca cobre id do anexo e URL, com fallback /screen persistido quando faltar.
- Kanban/Meu Dia usam previewId de anexos de link com thumbnail_url e /api/attachments/:id?preview=1 redireciona para a miniatura; Demandas, aprovacoes internas/publicas/portal, editor de post e revisao de demanda renderizam a thumbnail do link.
- Portal do Cliente: calendario recebe thumbnailUrl minimo derivado da primeira imagem do snapshot ou do link Canva, mantendo files/description fora quando o cliente so tem a area agenda; nova rota /api/portal/calendar/:id/thumbnail protege a miniatura de imagem por cliente e area.
- Validacao: build e lint limpos; testes locais de apresentacao/UI 30 pass; tests/api.test.js 163 pass no Docker; suite completa 311 testes, 284 pass, 1 fail (tests/deployment.test.js do lote concorrente de Schedules procura /app/vercel.json no container), 26 skipped. BrowserOS local: card do Kanban carregou a miniatura via /api/attachments/:id?preview=1 (1024x1280) e a revisao de demanda exibiu a imagem do Canva.
- Nenhum commit, push ou deploy realizado; alteracoes concorrentes de Schedules no working tree foram preservadas.

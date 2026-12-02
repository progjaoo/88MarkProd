Warning: truncated output (original token count: 19417)
Total output lines: 814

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
- Caminho completo testado no local: envio da rodada 1, cliente abriu o link e pediu ajuste, card ficou "Ajuste pedido", reenvio com "O que foi ajustado" criou a rodada 2 e o link antigo avisa que…12417 tokens truncated… de cliente e responsável em "Ordenar e filtrar" (`matchesColumnFilter`).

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

## 2026-12-02 · Métricas sociais verificadas em produção

- Migração 40 aplicada em `production` após autorização, com a branch de recuperação `social-pre-migration-40-2026-12-02`. Conferidos o registro da migração, as tabelas `social_audience`, `social_item_metrics`, `social_media_items`, `social_sync_runs`, a coluna `stories_tried_at` e os índices previstos.
- PR #12 integrado após autorização: merge `4e65d5cfa9fced4eef67b0c57346f724f4e3a356`. Deploy READY `dpl_HYfq14AfAAmqdBe1hA91bjQwAcJ3`; anterior `dpl_9NeYSF8EDfFqt2ybvVYzz4Qwh4za`.
- `GET /api/health`: HTTP 200, `status=ok`, banco conectado e armazenamento ok.
- Cron observado por mais de 12 minutos (19:31:05–19:43:32 UTC): nenhum log `Tarefa social-`. A Vercel classificou 8 registros como `error/function`, mas todos continham o aviso de compatibilidade SSL do `pg-connection-string` em stderr; não eram falhas da tarefa social.
- A página de Logs da Vercel falhou com erro React #418; a janela foi conferida pelo conector de runtime logs como alternativa. A interface de produção permaneceu funcional.

**Comparação no período de 30 dias, coleta em 02/12/2026 às 16:32 BRT:**

| Métrica | 88MarkPro | Instagram | Diferença |
| --- | ---: | ---: | ---: |
| Seguidores | 831 | 831 | 0 |
| Alcance / visualizadores* | 597 | 581 | +16 (+2,8%) |
| Visualizações | 6.683 | 8.173 | -1.490 (-18,2%) |
| Interações | 230 | 273 | -43 (-15,8%) |
| Contas com interação / engajadas* | 193 | 199 | -6 (-3,0%) |

\* Os nomes exibidos pelo Instagram (“Visualizadores” e “Contas com engajamento”) não são idênticos aos rótulos da aplicação; a comparação é aproximada e os valores podem usar definições distintas.

- Atualizar dados concluiu sem banner “Última coleta com erro”; os dados demográficos do público carregaram. Em 90 dias, Postagens, Reels e Stories ficaram em zero. Não havia story ativo; o Reel autoral visível era de 1º de julho, fora do período. A deduplicação não pôde ser verificada por falta de mídia elegível.
- Nenhuma publicação foi enviada ou editada; nenhum comentário foi alterado; o painel da Meta não foi modificado.

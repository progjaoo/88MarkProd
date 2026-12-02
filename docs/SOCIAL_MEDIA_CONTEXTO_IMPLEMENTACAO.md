# Social Media — contexto de análise e implementação

Data: 10/11/2026, America/Sao_Paulo.

Nota do pacote (27/11/2026): documento de levantamento e planejamento, preservado como referência histórica. As capacidades e permissões dos provedores devem ser revalidadas antes de implementar. A publicação observada ocorreu na referência; não comprova integração social ativa no 88MarkPro. As capturas e a mídia de teste mencionadas abaixo permanecem no workspace de origem, fora do pacote público.
Estado: levantamento concluído para o fluxo acessível nesta sessão, incluindo publicação real no Instagram e cancelamento de agendamento. Limitações e capacidades não comprovadas estão registradas ao final.

## Objetivo e critérios de evidência

Evoluir o Social do Marketing88Pro com base no uso do Orkestrya e nas APIs oficiais de Instagram, Facebook, YouTube e TikTok. Este arquivo distingue observação direta, documentação de fornecedor e proposta de implementação. Recursos apenas mencionados em texto não contam como funcionamento validado.

Referências de interface: https://orkestrya.com.br/social e http://127.0.0.1:8088/app/social. Navegação realizada com BrowserOS neo via MCP. A imagem inicial fornecida pelo usuário mostra Agendamentos vazio, visualização Quadro e as abas Agendamentos, Métricas e Contas.

## Registro de uso observado

### O01 — entrada no Social do Orkestrya

- Navegação principal com Social, Clientes, Demandas e Aprovação.
- Abas Agendamentos, Métricas e Contas.
- Agendamentos apresenta filtro por rede, controle Imagens, visualizações Lista, Calendário e Quadro, botão Novo e menu Mais opções.
- Conta da agência sem contas sociais conectadas no início da análise.
- O estado vazio não permite concluir como os cartões publicados e suas ações se comportam.

### O02 — Contas → Adicionar nova conta

- Estado vazio: “Nenhuma conta conectada ainda”.
- Modal “Conectar uma conta”, identidade Meta/Instagram/Facebook e seleção de Cliente.
- A interface informa que a conta conectada passa a pertencer ao cliente selecionado.
- O botão de continuação fica desabilitado até selecionar o cliente.
- Na sessão observada, só está disponível um cliente com identificação de auditoria e caráter fictício. A seleção foi encaminhada ao usuário antes de associar sua conta real.
- O texto descreve login pelo Facebook, seleção de Página e inclusão do Instagram vinculado; menciona opção Instagram sem Página. Não foi observado um seletor separado para essa alternativa antes do login assistido; a configuração efetiva do app não foi inspecionada.
- Disclosure de permissões expandido e lido: `pages_show_list`, `pages_manage_posts`, `instagram_basic`, `instagram_content_publish`, `instagram_manage_insights`, `instagram_manage_comments`, `pages_read_engagement`, `read_insights`, `business_management`.
- Essa lista é uma solicitação declarada pela interface do Orkestrya; não prova autorização concedida nem determina os escopos ideais para nossa implementação.

### O03 — Social local

- Lista/cartões, busca, filtro de status, filtro de cliente, Exportar e Nova publicação.
- Estados disponíveis: Rascunho, Pronto para conexão, Publicado e Cancelado.
- Formulário observado: título obrigatório; cliente; rede Instagram/Facebook/LinkedIn/YouTube; legenda com editor rico; data planejada; data de publicação; link; alcance, impressões, curtidas, comentários, salvamentos, compartilhamentos e cliques; status.
- TikTok não consta na seleção atual de rede.
- Nenhum registro foi criado nesta inspeção.

### O04 — retorno do login e conta conectada

- Depois do login feito pelo usuário, o callback retornou à aba Contas em modo de escolha de ativo.
- Mensagem “Mais de uma conta do Instagram foi compartilhada. Qual delas é deste cliente?”, embora só houvesse um botão de conta visível. Esse desalinhamento é um caso de UX a evitar.
- Após concluir a escolha, o cliente apresenta “1 conta conectada”, Instagram, estado Ativa, data e ações Trocar conta e Desconectar.
- A conexão observada foi Instagram. Não há comprovação de Facebook conectado na mesma sessão.
- O filtro de cliente passa a mostrar a quantidade de redes conectadas e ação para limpar filtro.

### O05 — Métricas com conexão

- Cliente selecionado, rede em abas, perfil, contagem de publicações, seguidores e horário de atualização.
- Atualização automática informa “Buscando dados novos na Meta”; botão Atualizar dados fica temporariamente desabilitado.
- Os números do perfil mudaram entre a carga inicial e a atualização. Não tratar a primeira renderização em cache como resultado final.
- O resultado final apresentou perfil/seguidores, mas “Sem dados de desempenho ainda”, com orientação de reconectar e conferir acesso Analisar desempenho na Meta Business Suite. Publicação não implica autorização para insights.
- Seletor de período: atalhos de 7/14/30/90 dias, esta semana, semana passada, este mês e mês passado; modos Intervalo/Semana/Mês, calendário, comparação com período anterior e Aplicar. Datas futuras desabilitadas.
- Gráficos, séries, detalhamento e exportação não foram validados porque não havia desempenho disponível.

### O06 — Novo agendamento direto

- Novo abre página própria “Novo agendamento”, com retorno para Agendamentos, Cancelar e confirmação no topo.
- A interface descreve criação direta sem passar por Demandas. Portanto, aprovação editorial não pode ser considerada obrigatória no fluxo de referência.
- Seções Cliente e rede, Conteúdo, Mídia, Opções por rede, Quando publicar, prévia e Resumo.
- Mesmo vindo de um cliente filtrado, o formulário começou sem cliente; selecionar cliente revelou as redes disponíveis.
- Permite selecionar uma ou mais redes. Nesta sessão havia apenas Instagram.
- Título opcional usa início da legenda como identificação interna. Legenda em texto com contador 0/2200, inserção de emoji e Legendas padrão.
- Legendas padrão abre modal com busca, escopo cliente + gerais, pasta e Nova legenda.
- Mídia: adicionar imagem/vídeo e arrastar do computador. Upload e prévia foram validados posteriormente em O08.
- Data em calendário, horário hh:mm e seletor; atalhos Daqui a 1 hora, Hoje às 18h, Amanhã às 9h e Amanhã às 18h; horários rápidos 08:00/09:00/12:00/15:00/18:00/20:00.
- Prévia e Resumo mostram cliente/rede/data. A data inicial era hoje às 09:00; o modal posterior confirmou horário de Brasília. Validação de data passada não foi exercitada.
- Após selecionar Instagram, o botão mudou para “Agendar no Instagram” e apareceu habilitado antes de adicionar mídia. Isso não prova que o servidor aceite conteúdo inválido.

### O07 — opções do Instagram exploradas

- Formatos Automático, Feed, Reels e Story, com textos de orientação diferentes.
- Automático informa foto/carrossel no feed e vídeo como Reels; Feed informa foto/carrossel; Reels informa exatamente um vídeo.
- Story informa uma foto ou vídeo de até 60 segundos e ausência de legenda, comentário e colaboradores; campos de colaboradores/localização/primeiro comentário deixam de aparecer. Esses limites são textos da interface, não limites da API validados.
- Colaboradores até 3; marcações até 20; localização por Página/link numérico do Facebook; selos Parceria paga e Feito com IA.
- Opções junto da legenda: Nada, Enquete e Pergunta para comentários; primeiro comentário com contador 0/2200.
- Presença de campo na UI não confirma suporte pela modalidade de login/API da conta. Validar cada capacidade no adaptador antes de reproduzir os controles.

### O08 — upload, prévia e publicação real autorizada

- Criada mídia técnica JPEG 1080×1080: `docs/social-evidencias/midia-teste.jpg`.
- Upload pelo formulário funcionou: miniatura, visualizar, baixar, remover e campo de texto alternativo por foto. A prévia lateral mostrou imagem e legenda.
- Enquete revela quatro campos de opções e controle para deixar aberta sem prazo; a orientação padrão indica encerramento em três dias. Não foi publicada enquete.
- Com autorização explícita do usuário, criado “TESTE DE FLUXO — Social Media”, formato Feed, JPEG e texto alternativo; legenda: “Publicação de teste autorizada para validar o fluxo de criação, agendamento e publicação de redes sociais. #TesteDeFluxo”.
- Agendamento confirmado para 10/11/2026 às 08:58, Brasília. Retorno ao Social com cartão na coluna Instagram e contador de agendamentos.
- Abrir cartão mostra modal Agendar publicação: redes, data, horário explicitamente em Brasília, estado por rede, legenda geral e opção de legenda própria, mídia e opções por rede.
- Ações disponíveis no destino agendado: Publicar agora e Cancelar nesta rede. Também há Cancelar todos os agendamentos e Salvar alterações.
- Modal oferece replicar em outros perfis; o texto informa uma demanda própria por perfil com mídia compartilhada. Esse mecanismo foi inspecionado, sem replicação executada.
- Publicar agora abriu confirmação explícita; após confirmar, controles ficaram desabilitados durante processamento e a rede mudou para Publicado, com Ver publicação.
- Ver publicação redirecionou para o Instagram e a legenda foi conferida na rede. URL: https://www.instagram.com/p/Dfj2Ol9FbLh/ . O usuário informou que apagaria posteriormente no perfil.
- A entrega ocorreu via Publicar agora antes do horário originalmente programado. Isso valida criação de agendamento e publicação imediata; não comprova execução autônoma do scheduler no horário futuro.

### O09 — visualizações com publicação real

- Lista agrupa por dia e mostra hora, miniatura, cliente, estado e rede.
- Calendário mensal inclui navegação entre meses e cartão no dia da programação.
- Quadro agrupa por rede (Instagram/Facebook), com contagens e botão para agendar em cada coluna. O cartão permaneceu visível com selo Publicado.
- Menu Imagens: Miniatura, Imagem grande, Sem imagem. Menu Mais opções: Adicionar nova conta.
- Filtro de rede oferece Toda rede, Instagram e Facebook; YouTube/TikTok não foram observados como integrações na referência.
- O horário do cartão continuou sendo 08:58 depois da publicação antecipada. No nosso sistema, mostrar separadamente horário planejado e entrega efetiva.

### O10 — cancelamento verificado

- Criado segundo registro “TESTE DE CANCELAMENTO — não publicar” para 11/11/2026 às 18:00, com mídia técnica.
- Cancelar nesta rede abriu confirmação explicando que a entrega não ocorreria no horário marcado.
- Após confirmar, o destino Instagram saiu do modal e o cartão desapareceu do Quadro; o contador caiu de dois para um.
- O texto Cancelado não apareceu. O resultado comprovado é remoção da programação, não um histórico visível de cancelamento.
- Após recarregar, o registro de cancelamento continuou ausente da programação e o primeiro cartão continuou Publicado. Nenhum segundo agendamento permaneceu visível.

## Base técnica existente


Fontes locais lidas: `README.md`, `docs/ARQUITETURA.md`, `docs/PARIDADE.md`, `shared/catalog.js`, `app/src/pages/ModulePage.tsx` e referências no portal.

- React/TypeScript/Vite, Express e PostgreSQL 16; instalação própria de agência, sem tenancy de SaaS.
- Social usa recurso `socialPosts` no catálogo compartilhado e tabela `m_social_posts`.
- O módulo atual é planejamento e registro manual; publicação e coleta aguardam provedores. “Pronto para conexão” não representa agendamento confirmado por rede.
- Portal já projeta métricas de registros marcados como Publicado. Preservar compatibilidade, adicionando origem e data da coleta; não misturar importação automática com lançamentos manuais sem identificação.
- Aprovações existentes preservam snapshots de demandas e anexos. Integrar o envio social à versão aprovada, evitando publicar uma edição posterior sem nova aprovação.
- Anexos atuais são protegidos por autorização e limitados a 20 MB. A futura transferência de mídia social precisa de caminho específico, limites adequados ao provedor e acesso de máquina controlado.
- Edições existentes usam versão e resposta 409 para concorrência. Manter o padrão nas novas entidades sociais.

## Meta — documentação oficial consultada

### Configurações de conexão

A documentação recomenda Login Unificado para novas integrações do Instagram. Aceita Instagram ou Facebook, requer portfólio empresarial e dispensa Página. O token pertence ao sistema de integração comercial do cliente; o host é `graph.facebook.com`. Instagram Login independente usa `graph.instagram.com`; Facebook Login tradicional requer Instagram profissional associado a Página. Não misturar os tokens nem pressupor os mesmos ativos disponíveis nos três modos.

Fontes: [Plataforma Instagram](https://developers.facebook.com/documentation/instagram-platform), [Login Unificado](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login).

### Preparação do app e autorização

O guia oficial exige app associado a portfólio empresarial, caso de uso de gestão de mensagens/conteúdo, Facebook Login for Business, callback HTTPS, webhook HTTPS e conta profissional de teste. Criar configuração (`config_id`), definir permissões e redirect URI, adicionar botão de login e trocar o código exclusivamente no servidor. O guia usa Graph v27.0 como exemplo; definir a versão por configuração e acompanhar mudanças. Para clientes externos são necessários modo publicado e Advanced Access às permissões da configuração.

O fluxo unificado permite obter a empresa com `/me?fields=client_business_id` e contas compartilhadas com `/me/assigned_instagram_accounts`. `/me` representa o usuário do sistema de integração, não o Instagram. A configuração padrão descrita inclui permissões de mensagens e anúncios; revisar o conjunto e suas obrigatoriedades antes de adotá-la para um produto voltado a publicação.

Fonte: [Começar com Login Unificado](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/get-started).

### Tokens, publicação e métricas

Não fixar duração universal de token: no Login Unificado a configuração define validade. Armazenar token com empresa do cliente, contas e configuração; remoção da integração ou mudança de portfólio pode exigir reconexão. O mecanismo de renovação do SUAT/BISU difere do refresh token de outros provedores.

Fonte: [Autenticação do Login Unificado](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/authentication).

Publicar usa criação de contêiner em `/{igId}/media`, acompanhamento de `status_code` e publicação com `/{igId}/media_publish`; guardar os IDs intermediário e final. Imagens são JPEG e devem estar acessíveis ao provedor. Vídeos têm processamento próprio. Consultar `content_publishing_limit` em vez de embutir uma cota presumida. A página consultada contém números diferentes em trechos de limite geral e carrossel; resolver pela referência do endpoint/versão antes de codificar limites. Texto alternativo de imagem é suportado.

Fonte: [Publicação de conteúdo](https://developers.facebook.com/documentation/instagram-platform/content-publishing).

Insights usam `/{igId}/insights` e `/{mediaId}/insights`; o login unificado requer `instagram_basic` e `instagram_manage_insights`. Instagram Login usa os equivalentes `instagram_business_*`. Há restrições por métrica/conta e respostas vazias quando indisponíveis; preservar essa ausência. Nomes de métricas nos exemplos não garantem suporte na versão adotada. Métricas de Facebook são uma integração separada.

Fonte: [Insights Instagram](https://developers.facebook.com/documentation/instagram-platform/insights).

### Facebook Pages

Integração orgânica de Página usa Page access token e tarefas/permissões apropriadas. A documentação de posts cobre `pages_manage_posts` e permissões adicionais por operação. `POST /{pageId}/feed` publica texto/link; fotos usam `/{pageId}/photos`; vídeo usa API própria. Agendamento nativo combina `published=false` e `scheduled_publish_time`, dentro da janela aceita pelo endpoint. Não confundir o portfólio empresarial com Página nem supor que o consentimento do Instagram autoriza Facebook.

Fonte: [Posts de Páginas](https://developers.facebook.com/documentation/pages-api/posts).

### Produção, revisão e webhooks

Para atender empresas clientes, preparar acesso avançado e análise do app: justificativa por permissão, gravação do uso ponta a ponta, acesso de revisão ao aplicativo, política de privacidade e dados cadastrais. Solicitar apenas capacidades efetivamente demonstráveis. A página geral de revisão contém nomenclatura antiga de permissões e não descreve integralmente o Login Unificado; priorizar o guia específico mais recente e os nomes aceitos no painel.

Fonte: [Análise do app](https://developers.facebook.com/documentation/instagram-platform/app-review).

Webhooks exigem HTTPS válido; produção exige verificação empresarial. Verificação GET confere `hub.verify_token` e devolve `hub.challenge`; eventos POST trazem assinatura `X-Hub-Signature-256`. Implementar validação sobre o corpo bruto, resposta rápida e deduplicação. No Login Unificado, inscrever cada Instagram em `/{igId}/subscribed_apps` usando token BISU e campos compatíveis. Notificações não substituem consultas de confirmação de publicação nem criam histórico retroativo.

Fonte: [Configuração de webhooks](https://developers.facebook.com/documentation/instagram-platform/webhooks/setup).

## YouTube — documentação oficial consultada

Registrar projeto/aplicação no Google, habilitar YouTube Data API e usar OAuth 2.0. O guia de upload utiliza `youtube.upload`, metadados de título, descrição, categoria e tags, privacidade e upload retomável com `videos.insert`. O exemplo oficial é antigo em linguagem/bibliotecas; não copiar seu código Python para o backend Node. Validar separadamente escopos de leitura/Analytics, revisão OAuth, quotas, restrições de projetos não auditados e agendamento antes de fechar a especificação.

Fonte: [Enviar vídeo](https://developers.google.com/youtube/data/guides/uploading_a_video).

`videos.insert` aceita metadados de privacidade e `status.publishAt`; verificar requisitos de agendamento no recurso Video. A referência consultada apresenta cotas por bucket de uploads e não a antiga regra genérica de custo por upload: a implementação deve consultar cotas reais do projeto. Não copiar números históricos de tutoriais.

Fonte: [Videos insert](https://developers.google.com/youtube/data/reference/rest/v3/videos/insert).

Para relatórios, usar YouTube Analytics `reports.query`, datas, canal e métricas/dimensões compatíveis, com autorização própria (`yt-analytics.readonly` e exigência atual documentada de `youtube.readonly`). Considerar atraso dos dados. Não exigir permissão monetária para relatórios orgânicos.

Fonte: [Reports query](https://developers.google.com/youtube/analytics/reference/reports/query).

OAuth de aplicação web deve pedir acesso offline quando precisar renovar sem usuário presente, preservar refresh token quando a resposta não trouxer outro e usar redirect URI exato e estado de proteção da sessão. A interface deve permitir revogar/reconectar.

Fonte: [OAuth para servidor web](https://developers.google.com/identity/protocols/oauth2/web-server).

## TikTok — documentação oficial consultada

Content Posting API requer app registrado, Direct Post habilitado, aprovação e consentimento para `video.publish`, token e open ID. Clientes sem auditoria têm visibilidade restrita a privado. Antes de publicar, consultar Creator Info para opções atuais de privacidade, interações e duração. Upload aceita arquivo ou URL de domínio/prefixo verificado; fotos usam fluxo próprio. Guardar `publish_id` e acompanhar status: aceitação do upload não confirma publicação. A documentação não comprova que toda ferramenta interna de agência será elegível; revisar as diretrizes antes de prometer esse recurso.

Fonte: [TikTok Direct Post](https://developers.tiktok.com/docs/en/content-posting-api-get-started).

As diretrizes do Direct Post rejeitam ferramenta restrita ao uso interno para contas da própria equipe. Como o Marketing88Pro é uma instalação própria de agência, existe incompatibilidade potencial concreta com esse modelo; não prometer Direct Post aprovado sem resolver a elegibilidade com o TikTok. Uma alternativa manual de exportação de mídia/legenda pode fazer parte do produto; não representa integração automática.

Se elegível, a UX precisa mostrar criador e prévia; obter privacidade por seleção manual, sem padrão; respeitar bloqueios de comentários/dueto/stitch; permitir declarações comerciais; colher consentimento antes de transferir mídia e informar processamento. Esses requisitos devem orientar o compositor específico.

Fonte: [Diretrizes de compartilhamento TikTok](https://developers.tiktok.com/docs/en/content-sharing-guidelines).

## Proposta inicial para o Marketing88Pro

As seções seguintes são decisões sugeridas, não descrições do backend do Orkestrya.

### Interface e jornada do cliente

1. Social → Contas → escolher cliente → escolher provedor/modalidade.
2. Explicar os recursos e permissões necessários → autorizar no provedor.
3. Callback → listar apenas ativos concedidos → selecionar contas → confirmar associação ao cliente.
4. Mostrar nome, rede, identificador, cliente, estado da conexão, capacidades e última sincronização.
5. Oferecer reconexão quando houver revogação/expiração e diagnóstico quando a conta ou permissão não for elegível.
6. Social → Agendamentos → cliente/contas → conteúdo e mídia → variações por destino → prévia → aprovação → agendamento.
7. Acompanhar resultado por destino, link externo e erro recuperável. Um destino pode falhar sem apagar o sucesso de outro.
8. Métricas por cliente/conta/período/publicação, sempre com origem, atualização e disponibilidade real.

### Modelo de dados proposto

| Entidade | Finalidade |
| --- | --- |
| social_connections | Credencial concedida, modalidade de login, empresa externa, escopos e validade; segredo cifrado no servidor |
| social_accounts | Ativo externo, provedor, cliente, conexão, nome/foto e capacidades |
| social_posts | Conteúdo editorial canônico, versão e vínculo opcional com demanda/aprovação |
| social_post_targets | Conta, conteúdo específico, formato, data/fuso, estado, IDs e URL externos |
| social_media_assets | Arquivo, ordem, MIME real, dimensões, duração, checksum e validações |
| social_jobs / social_attempts | Fila persistente, trava, tentativas, próxima execução e diagnóstico sanitizado |
| social_metric_snapshots | Provedor, conta/post, período, métrica, valor, unidade, origem e coleta |
| social_oauth_states | Estado aleatório com validade, usuário e cliente vinculados, uso único |

Uma autorização pode abranger vários ativos. Não duplicar nem revogar uma credencial compartilhada ao desconectar apenas uma conta. Definir política explícita para impedir associação acidental do mesmo ativo a clientes diferentes. Esta instalação não exige adicionar tenancy; exige segregação por cliente e permissão de usuário.

### Estados e consistência propostos

Conteúdo: Rascunho → Em aprovação → Aprovado. Entrega por destino: Não agendado → Agendado → Em processamento → Publicado, Falhou ou Resultado incerto. Cancelado é permitido enquanto a entrega não foi efetivada. Resultado incerto exige reconciliação antes de repetir para evitar duplicação.

Armazenar horário UTC e fuso IANA (padrão da agência: America/Sao_Paulo). Edição de conteúdo aprovado invalida a aprovação ou cria nova versão; reagendamento disputa a mesma trava do worker. Estado Publicado automático exige confirmação externa. Preservar registros manuais com origem explícita e sem inventar IDs do provedor.

### Backend, mídia e operação propostos

- Rotas dedicadas a iniciar autorização, callback, contas, capacidades, validação, aprovação, agendamento, cancelamento e sincronização.
- Callback valida estado de uso único e sessão/cliente de origem; credenciais não retornam ao navegador nem aos logs.
- Tokens OAuth precisam ser recuperáveis para chamadas: usar criptografia autenticada e chave fora do banco. O padrão local de hash de links públicos não serve para esses tokens.
- Fila PostgreSQL persistente é opção compatível com a infraestrutura atual; usar trava por entrega, recuperação após reinício e deduplicação por versão/destino.
- Separar adaptadores Meta, Facebook Pages, YouTube e TikTok. Retornar capacidades por conta e formato; não usar o mesmo formulário obrigatório para todas as redes.
- Não expor anexos internos diretamente. Projetar entrega temporária de mídia ao provedor e upload retomável onde necessário. A aplicação em 127.0.0.1 não é publicamente acessível às plataformas.
- Validar mídia por provedor antes de agendar. Converter legenda rica para texto compatível com a rede; HTML de editor não pode ser enviado como legenda sem transformação.
- Tratar rate limit, revogação, permissão insuficiente, mídia inválida e indisponibilidade com mensagens acionáveis e IDs de correlação sem segredos.
- Distinguir zero de dado indisponível; não somar alcance entre redes como pessoas únicas. Registrar definição/versão da métrica e janela de coleta.

## Especificação de tela recomendada

Preservar a identidade visual do Marketing88Pro. Adotar as três áreas observadas: Agendamentos, Métricas e Contas. Cada área deve guardar filtros na URL. Cliente/conta selecionados devem ser preservados ao abrir Novo, corrigindo o retrabalho observado na referência.

| Área | Componentes e comportamento propostos |
| --- | --- |
| Agendamentos | Filtros cliente/rede/conta/estado/período; Lista, Calendário e Quadro; miniaturas configuráveis; Novo; pendências e falhas acessíveis |
| Compositor | Cliente e contas; título interno; legenda comum e variações; mídia ordenada; formato e campos por capacidade; data e fuso; aprovação opcional conforme regra do cliente |
| Prévia | Painel lateral por destino; indicação de aproximação visual; dimensões e erros; resumo com nome real da conta, data/fuso e aprovação |
| Detalhe | Linha do tempo por destino, hora planejada e efetiva, tentativas, link final; editar/reagendar/cancelar antes da entrega; publicar agora com confirmação |
| Contas | Cartões por cliente, ativo e rede; capacidades de publicar/insights/comentários; último teste, validade, reconexão e desconexão com impacto nos jobs |
| Métricas | Conta/período/comparação; indicadores suportados; série e tabela por publicação; origem e coleta; exportação dos dados realmente disponíveis |

Em telas estreitas, compositor em uma coluna e prévia alternável; manter a ação principal e os erros acessíveis. O formulário social merece página/componente próprio, pois o formulário genérico atual mistura cadastro editorial com números de resultado e não contempla destinos.

```mermaid
flowchart LR
  C[Cliente] --> A[Autorizar provedor]
  A --> S[Selecionar ativos]
  S --> P[Preparar conteúdo e mídia]
  P --> R{Aprovação exigida?}
  R -->|Sim| V[Snapshot aprovado]
  R -->|Não| Q[Agendar por destino]
  V --> Q
  Q --> W[Worker persistente]
  W --> E[Confirmar entrega externa]
  E --> M[Coletar métricas disponíveis]
```

## Roteiro operacional da integração Meta no nosso sistema

1. Definir domínio público HTTPS para a aplicação/callbacks e mídia acessível à Meta. A porta local atual continua útil ao desenvolvimento, mas sozinha não atende revisores, webhooks e download da mídia pela plataforma.
2. Criar/configurar o app empresarial e o caso de uso; associar ao portfólio da agência. Seguir o Login Unificado para Instagram caso esteja disponível no painel e compatível com o escopo desejado.
3. Definir callback dedicado, configuração de login e permissões necessárias. Para Facebook Pages, preparar também a autorização e descoberta dos ativos de Página; não reutilizar automaticamente a lista de Instagram.
4. Configurar privacidade, exclusão de dados/desautorização e os requisitos exibidos no painel; concluir verificação empresarial e solicitar acessos exigidos para clientes externos.
5. Implementar início OAuth no servidor com estado vinculado a usuário/cliente; salvar configuração e modo de login. No callback, validar o estado e trocar código no servidor.
6. Descobrir ativos concedidos, mostrar seleção ao operador e conferir associação ao cliente. Guardar identificadores e token cifrado; nunca solicitar senha de rede social na ficha do cliente.
7. Verificar capacidades com chamadas reais e registrar diagnóstico de cada uma: perfil, publicar e insights. Ausência de insight não deve desabilitar publicação válida.
8. Publicar mídia técnica autorizada, verificar ID/permalink e testar revogação/renovação em ambiente apropriado. Configurar webhooks e assinaturas por conta quando utilizados.
9. Preparar demonstração de ponta a ponta por permissão e submeter à revisão para atendimento dos clientes; ativar produção apenas após as liberações necessárias.
10. Onboarding de cada cliente: o titular ou pessoa com acesso apropriado autoriza os ativos e a agência confirma a identidade. Se usar Facebook Login tradicional, conferir Página ligada ao Instagram profissional; para Unificado, conferir portfólio/ativos compartilhados.

### Configuração proposta de servidor

Nomes abaixo são sugestões para implementação; não são variáveis já existentes. Usar gerenciador de segredos ou ambiente do servidor, sem expor valores por prefixos públicos do Vite.

```dotenv
SOCIAL_PUBLIC_ORIGIN=https://dominio-da-agencia.example
SOCIAL_TOKEN_ENCRYPTION_KEY=<segredo-gerenciado>
META_APP_ID=<id>
META_APP_SECRET=<segredo>
META_CONFIG_ID=<configuracao>
META_GRAPH_VERSION=<versao-validada>
META_REDIRECT_URI=https://dominio-da-agencia.example/api/social/oauth/meta/callback
META_WEBHOOK_VERIFY_TOKEN=<segredo>
GOOGLE_CLIENT_ID=<id>
GOOGLE_CLIENT_SECRET=<segredo>
GOOGLE_REDIRECT_URI=https://dominio-da-agencia.example/api/social/oauth/google/callback
TIKTOK_CLIENT_KEY=<somente-se-elegivel>
TIKTOK_CLIENT_SECRET=<somente-se-elegivel>
```

### Contratos de API propostos

| Operação | Rota sugerida | Regra |
| --- | --- | --- |
| Iniciar autorização | POST /api/social/oauth/:provider/start | Cliente, modalidade e retorno permitido; resposta com URL de autorização |
| Callback | GET /api/social/oauth/:provider/callback | Estado de uso único, erro/cancelamento e troca de código no servidor |
| Ativos autorizados | GET /api/social/connections/:id/assets | Apenas ativos concedidos e visíveis ao operador |
| Associar ativo | POST /api/social/accounts | Validar cliente, conexão e duplicidade |
| Capacidades | GET /api/social/accounts/:id/capabilities | Formatos/ações/limites e diagnóstico, sem tokens |
| Validar conteúdo | POST /api/social/posts/:id/validate | Erros por destino e mídia antes de agendar |
| Agendar | POST /api/social/posts/:id/schedule | Versão, aprovação aplicável e idempotência |
| Publicar agora | POST /api/social/targets/:id/publish-now | Mesma trava e deduplicação do scheduler |
| Cancelar | POST /api/social/targets/:id/cancel | Operação concorrente protegida; não apagar publicação já entregue |
| Métricas | GET /api/social/metrics | Cliente/conta/período e origem explícitos |
| Sincronizar | POST /api/social/accounts/:id/sync | Enfileirar, informar progresso e limitar frequência |

## Ordem de implementação e critérios de aceite

1. **Fundação:** migrações, contas/conexões, criptografia, OAuth e permissões de equipe. Migrar os registros manuais sem marcá-los como entregas automáticas.
2. **Instagram/Facebook:** conectar, validar capacidade, compositor e mídia, agendar/publicar por destino, falhas e cancelamento. Aprovação integra a política de cada cliente.
3. **Métricas:** coleta por conta/post, estados de indisponibilidade, séries, comparação e exportação; compatibilizar portal e desempenho.
4. **YouTube:** OAuth e canal, upload retomável, metadados específicos, privacidade/agendamento e Analytics. Validar revisão e cotas do projeto antes de lançamento.
5. **TikTok:** resolver elegibilidade antes de construir Direct Post; se aceito, implementar a UX exigida. Caso contrário, oferecer exportação manual claramente identificada.

Critérios verificáveis para a implementação futura:

- Nenhum token ou segredo em resposta ao frontend, log, auditoria ou arquivo público.
- Callback expirado/repetido, consentimento negado e ativo não autorizado são tratados sem associação indevida.
- Usuário sem permissão não conecta conta nem publica; conta de outro cliente não pode ser usada por troca de ID.
- Publicação de imagem é confirmada no provedor e guarda link/ID; upload aceito sozinho não muda para Publicado.
- Duplo clique, worker concorrente e reinício não duplicam entrega; timeout incerto passa por reconciliação.
- Uma rede pode publicar e outra falhar, com recuperação apenas do destino necessário.
- Cancelamento concorrente com entrega apresenta resultado verdadeiro; cancelamento confirmado não deixa job ativo.
- Reagendamento preserva fuso; UI diferencia horário planejado de efetivo.
- Conteúdo aprovado e anexos correspondem ao snapshot; alteração exige nova decisão conforme política.
- Métrica vazia, zero e não autorizada são distintos; resultados manuais e automáticos não se sobrescrevem silenciosamente.
- Portal entrega só projeções do cliente e nunca dados de conexão interna.
- Expiração/revogação interrompe tentativas inúteis e oferece reconexão.

## Cobertura e limites desta análise

| Fluxo | Evidência obtida |
| --- | --- |
| Instagram: conexão e escolha de conta | Percorrido com login assistido; conta ativa conferida |
| Instagram: criação, upload e prévia | Percorrido com JPEG técnico e texto alternativo |
| Agendamento | Criado e reaberto com estado Agendado |
| Entrega | Publicar agora confirmado; estado Publicado e post real no Instagram conferidos |
| Cancelamento | Segundo agendamento cancelado e ausência confirmada após reload |
| Lista/Calendário/Quadro e menus | Percorridos com registro real |
| Métricas | Perfil/atualização/períodos acessíveis; aviso de desempenho indisponível persistiu após publicação |
| Facebook | Documentação oficial consultada; conexão e publicação não executadas nesta sessão |
| YouTube/TikTok | Especificação baseada nas fontes oficiais; não conectados nem publicados |
| Reels/Story/carrossel/collab/enquete | Controles e instruções inspecionados; entrega desses formatos não executada |
| Scheduler automático futuro | Não aguardado; publicação feita pela ação imediata |
| Reconexão/desconexão | Ações observadas; não revogada a conexão recém-autorizada |

O backend do Orkestrya não foi inspecionado. A arquitetura, tabelas, rotas e regras sugeridas são especificação para o Marketing88Pro. Dados de desempenho ausentes não permitem avaliar gráficos, exportação ou fórmulas da referência. A disponibilidade final de integrações depende do app da agência, permissões, ativos do cliente e aprovação de cada provedor.

Nenhum código funcional do Marketing88Pro foi alterado nesta etapa. A entrega é este contexto de implementação e a mídia técnica de teste. O post público ficou disponível para exclusão posterior pelo usuário, conforme sua instrução.

## Evidências preservadas

- Confirmação da publicação no Orkestrya (arquivo de evidência no workspace de origem: `docs/social-evidencias/publicacao-confirmada.pdf`): captura PDF da página com o modal em estado Publicado e link externo.
- Métricas sem dados de desempenho (arquivo de evidência no workspace de origem: `docs/social-evidencias/metricas-sem-desempenho.pdf`): captura PDF do perfil conectado e aviso exibido.
- Mídia técnica utilizada (arquivo de evidência no workspace de origem: `docs/social-evidencias/midia-teste.jpg`).
- [Post conferido no Instagram](https://www.instagram.com/p/Dfj2Ol9FbLh/): pode deixar de estar disponível após a exclusão pelo usuário.

As capturas refletem esta sessão e podem conter identificação do perfil conectado. Não contêm tokens de acesso ou senhas. Os registros de navegação do BrowserOS complementam as evidências de criação e cancelamento.

## Meta Developer — configuração do app (10/11/2026)

- App **Marketing88Pro**, ID `3642208112610096`, criado na nova conta Meta Developer.
- Casos de uso selecionados: **Gerenciar mensagens e conteúdo no Instagram** e **Gerenciar tudo na sua Página**. Categoria configurada como **Negócio e Páginas**.
- Configuração do Facebook Login for Business criada: **Marketing88Pro Pages**, ID `2962251454174316`, variação Geral e token de acesso do usuário.
- A configuração inclui os nove acessos solicitados: `pages_show_list`, `pages_manage_posts`, `instagram_basic`, `instagram_content_publish`, `instagram_manage_insights`, `instagram_manage_comments`, `pages_read_engagement`, `read_insights` e `business_management`. O painel os marca como prontos para teste, restritos às funções do app enquanto o acesso for padrão.
- O **Login Unificado** do Instagram permanece bloqueado: o painel exige associar um portfólio empresarial, e esta conta nova não conseguiu criar um. O fluxo atual do Facebook Login atende Instagram profissional vinculado a uma Página; contas Instagram sem Página ainda dependem de destravar o Login Unificado.
- App permanece não publicado. Faltam URLs reais e HTTPS para política de privacidade, exclusão de dados e callback OAuth. Nenhum domínio nem callback foi inventado. O acesso avançado, a análise do app e a verificação empresarial ainda precisam ser concluídos antes de atender empresas clientes fora das funções de teste.
- O App Secret não foi copiado para esta documentação nem enviado pelo chat; deverá permanecer em configuração secreta no servidor.

## Progresso no Claude Code (01/12/2026) · fase 1

Plano e matriz de permissões: `release/88markpro/plans/PLANO_SOCIAL_META_2026-12-01.md`. Implementado no 88MarkPro local, na pasta `release/88markpro`.

**Painel da Meta.**
- A conta logada no BrowserOS Neo em 01/12 **não tem nenhum app**, nem entre os arquivados.
- O app `3642208112610096` e a configuração `2962251454174316` não estão acessíveis nessa conta.
- Nada foi criado nem alterado. Criar o app depende de autorização do titular.

**Permissões confirmadas na documentação oficial.**
- Das nove permissões listadas, faltam para comentários e webhooks da Página:
  - `pages_manage_engagement`;
  - `pages_read_user_content`;
  - `pages_manage_metadata`.
- `publish_video`: só para vídeo em Página; confirmar no painel.
- `ads_read` e `ads_management`: a Meta exige quando o acesso à Página veio pelo Gerenciador de Negócios. A recomendação é não pedir no início.

**Implementado.**
- Servidor:
  - `server/socialMeta.js`: OAuth com estado de uso único ligado à sessão, troca do código e token longo no servidor, `appsecret_proof`, descoberta de Páginas e Instagram, escolha por cliente com bloqueio de duplicidade, verificação, desconexão, e cancelar autorização e exclusão de dados com `signed_request`.
  - Migração 38 em `server/social-schema.sql`.
- Telas:
  - aba Contas e modal "Conectar uma conta" (cliente → rede), com o desenho da referência e texto próprio;
  - seletor de contas depois do login;
  - página pública `/privacidade`.
- Teste de API com a Graph API simulada. Verificação no Neo com uma conexão fictícia inserida no banco local e removida depois.

**Não comprovado.** Nenhuma chamada real à Meta foi feita: não há app nem credenciais. A publicação externa não está implementada nesta fase.

**URLs para cadastrar no app**, no domínio de produção documentado; o titular confirma o domínio:
- `https://marketingprod.vercel.app/api/social/oauth/meta/callback`;
- `https://marketingprod.vercel.app/api/social/meta/deauthorize`;
- `https://marketingprod.vercel.app/api/social/meta/data-deletion`;
- `https://marketingprod.vercel.app/privacidade`.

**Próximo.**
1. Titular autoriza criar o app, ou entra na conta onde ele existe.
2. Configuração do Facebook Login para Empresas e variáveis `META_*` na Vercel.
3. Teste com Página de teste.
4. Fase 2: compositor, agendamento e publicação por destino.

## App da Meta criado e configurado (01/12/2026)

Criado com autorização do titular na conta logada no BrowserOS Neo. Ele substitui o app antigo, inacessível.

**App**
- Nome **Marketing88Pro**, ID **`1177237958218750`**, tipo Empresa, categoria "Negócio e Páginas".
- Status: não publicado (modo de desenvolvimento).
- Sem portfólio empresarial: a conta não tem nenhum. Por isso o token de "usuário do sistema" e as variações com portfólio ficaram indisponíveis.
- A senha da conta foi confirmada pelo titular.

**Casos de uso e permissões**, todos "Pronto para teste":

| Caso de uso | Permissões |
|---|---|
| Gerenciar tudo na sua Página | `pages_show_list`, `business_management`, `pages_manage_posts`, `pages_read_engagement`, `read_insights`, `pages_manage_engagement`, `pages_read_user_content`, `pages_manage_metadata` |
| Gerenciar mensagens e conteúdo no Instagram | `instagram_basic`, `instagram_content_publish`, `instagram_manage_insights`, `instagram_manage_comments` |

**Login do Facebook para Empresas**
- Configuração **"Marketing88Pro Social"**, `config_id` **`1646591406329715`**: variação Geral, token de acesso do usuário, 12 permissões (as da tabela acima).
- URI de redirecionamento válido: `https://marketingprod.vercel.app/api/social/oauth/meta/callback`.
- URL de cancelar autorização: `https://marketingprod.vercel.app/api/social/meta/deauthorize`.
- URL de exclusão de dados: `https://marketingprod.vercel.app/api/social/meta/data-deletion`.

**Configurações básicas**
- Domínio: `marketingprod.vercel.app`.
- Política de privacidade: `https://marketingprod.vercel.app/privacidade`.
- A chave secreta **não foi exibida nem copiada**.

**Não pedidas:** `publish_video` e `ads_*`, conforme a recomendação do plano.

**Falta, pelo titular**
1. Na Vercel (produção), definir:

   | Variável | Valor |
   |---|---|
   | `META_APP_ID` | `1177237958218750` |
   | `META_CONFIG_ID` | `1646591406329715` |
   | `META_REDIRECT_URI` | `https://marketingprod.vercel.app/api/social/oauth/meta/callback` |
   | `META_APP_SECRET` | Configurações → Básico → Chave Secreta → Mostrar, digitado pelo titular |
2. Publicar no domínio o código da fase 1. As rotas e a página de privacidade só existem depois do deploy.
3. Testar com uma conta que tenha função no app e uma Página com Instagram profissional.
4. Para clientes externos: portfólio empresarial verificado, acesso avançado por permissão e análise do app.

## Fases 2 a 4 implementadas localmente (02/12/2026)

Outro agente tinha começado a fase 2 na mesma pasta (`server/socialPublishing.js`, migração 39). O titular parou esse agente e o trabalho seguiu a partir do código dele.

**Corrigido no que existia**
- Resposta 5xx ou sem identificador ao publicar virava "Falhou" e liberava novo envio, com risco de post duplicado. Agora é "Resultado incerto", sem repetição.
- O status "Falhou" era gravado na publicação, fora dos status do catálogo.
- A limpeza de envios abandonados apagaria, na Vercel, as mídias do Social.
- A exclusão de dados pela Meta falharia assim que houvesse um destino ligado à conta.
- Publicar rodava dentro da transação do agendador.

**Entregue**
- Novo agendamento (`/app/social/novo`): contas, legenda geral e por conta, até 10 mídias, carrossel, Reels, Story, colaboradores, primeiro comentário, prévia e resumo.
- Agendados por conta em quadro, lista e calendário; Publicar agora, Cancelar nesta rede, Reagendar, resolver resultado incerto e editar.
- Métricas diárias com comparação; comentários; webhooks assinados.
- [Material para a revisão da Meta](META_REVISAO_APP.md). Nada foi enviado.

**Não comprovado:** nenhuma chamada real à Meta. Entrega de vídeo de até 20 MB pela Vercel, vídeo em Página sem `publish_video` e agendador na hora marcada precisam do ambiente publicado.

**Fora desta entrega:** localização, marcações, enquete, selos, replicar em outros perfis, Reels e Story de Página, "Só o Instagram", exportação de métricas.

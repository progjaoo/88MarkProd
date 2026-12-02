# Plano · Social Media com Instagram e Facebook (Meta)

Data: 01/12/2026. Base: [docs/SOCIAL_MEDIA_CONTEXTO_IMPLEMENTACAO.md](../docs/SOCIAL_MEDIA_CONTEXTO_IMPLEMENTACAO.md), leitura do Social do Orkestrya (à mão, sem criar dados) e documentação oficial da Meta lida em 01/12/2026.

Agentes envolvidos:
- [Integrações](../agents/integracoes.md) (principal);
- [Segurança](../agents/seguranca.md), [Backend](../agents/backend.md) e [Banco de dados](../agents/banco-dados.md);
- [UX/UI](../agents/ux-ui.md) e [Frontend](../agents/frontend.md);
- [QA](../agents/qa-qualidade.md), [DevOps](../agents/devops.md) e [Documentação](../agents/documentacao.md).

## 1. O que foi encontrado

- **Código.** As tabelas `social_accounts`, `social_targets` e `social_assets` já existem, mas nenhuma rota usa essas tabelas. O Social atual só planeja: a publicação e as métricas são digitadas à mão, e o modal "Conectar uma conta" deixa as redes desativadas.
- **Painel da Meta (01/12).** A conta logada no BrowserOS Neo mostra "Nenhum app por enquanto", inclusive entre os arquivados. O app `3642208112610096` e a configuração `2962251454174316`, citados no documento de 10/11, não pertencem a essa conta ou foram apagados. **Nada foi criado nem alterado no painel.** Criar um app novo depende de autorização do titular.
- **Referência.** O modal "Conectar uma conta" do Orkestrya tem dois passos:
  1. Cliente: "a conta conectada passa a ser desse cliente".
  2. Onde conectar:
     - **Instagram e Facebook** (melhor opção: entra pelo Facebook, escolhe a Página e o Instagram ligado vem junto);
     - **Só o Instagram** (conta sem Página);
     - **Só o Facebook**;
     - TikTok, YouTube (via suporte) e LinkedIn.

## 2. Matriz de permissões

Login do Facebook para Empresas (Facebook Login for Business) com o Instagram ligado à Página. É a opção "Instagram e Facebook" e também "Só o Facebook". Fontes:
- [publicação no Instagram](https://developers.facebook.com/documentation/instagram-platform/content-publishing);
- [insights](https://developers.facebook.com/documentation/instagram-platform/insights);
- [comentários](https://developers.facebook.com/documentation/instagram-platform/comment-moderation);
- [posts de Página](https://developers.facebook.com/documentation/pages-api/posts);
- [referência de permissões](https://developers.facebook.com/docs/permissions).

| Permissão | Para quê, no 88MarkPro | Fase | Situação |
|---|---|---|---|
| `pages_show_list` | Listar as Páginas que a pessoa administra para escolher qual ligar ao cliente | 1 | Na lista do usuário |
| `business_management` | Achar Páginas e Instagram que estão no Gerenciador de Negócios do cliente | 1 | Na lista do usuário |
| `instagram_basic` | Perfil do Instagram (usuário, foto, seguidores) e base das outras permissões do Instagram | 1 | Na lista do usuário |
| `pages_read_engagement` | Exigida pela Meta junto com publicação, insights e comentários do Instagram via Página; seguidores e interações da Página | 1 | Na lista do usuário |
| `instagram_content_publish` | Publicar no Instagram as fotos, vídeos, Reels e carrosséis agendados | 2 | Na lista do usuário |
| `pages_manage_posts` | Publicar e agendar posts na Página do Facebook | 2 | Na lista do usuário |
| `instagram_manage_insights` | Alcance, visualizações e interações do Instagram | 3 | Na lista do usuário |
| `read_insights` | Insights da Página do Facebook | 3 | Na lista do usuário |
| `instagram_manage_comments` | Ler, responder, ocultar e excluir comentários no Instagram | 4 | Na lista do usuário |
| **`pages_manage_engagement`** | Responder, editar e excluir comentários nos posts da Página. O guia de posts de Página exige essa permissão. | 4 | **Falta na lista** |
| **`pages_read_user_content`** | Ler comentários e conteúdo de visitantes na Página (dependência de `pages_manage_engagement`) | 4 | **Falta na lista** |
| **`pages_manage_metadata`** | Inscrever o app nos webhooks da Página (`/{page-id}/subscribed_apps`) para saber de comentários e mudanças | 4 | **Falta na lista** |
| `publish_video` | Vídeo em Página: o guia de posts pede essa permissão para vídeo, e a referência de permissões a descreve como vídeo ao vivo | 2, só se publicar vídeo no Facebook | **Confirmar no painel** antes de pedir |
| `ads_read` e `ads_management` | A Meta pede essas duas a mais quando a pessoa recebeu acesso à Página do cliente **pelo Gerenciador de Negócios**: sem elas, publicar, ler insights e comentar no Instagram falha para essas contas | 2 a 4 | **Decidir:** são permissões de anúncios, com revisão mais rígida. Recomendação: não pedir no início; tratar o erro e orientar o acesso direto à Página |
| `instagram_manage_messages` | Direct do Instagram (respostas privadas) | fora do escopo | Não pedir |

Opção "Só o Instagram" (Login do Instagram para Empresas, host `graph.instagram.com`, conta sem Página):
- `instagram_business_basic`;
- `instagram_business_content_publish`;
- `instagram_business_manage_insights`;
- `instagram_business_manage_comments`.

Ela exige o produto "Instagram" com Login do Instagram configurado no app, e fica para a fase 5.

**Níveis de acesso.**
- Acesso padrão vale só para contas de quem tem função no app (administrador, desenvolvedor, testador).
- Para atender contas de clientes, cada permissão precisa de **Acesso avançado**, que exige:
  - análise do app, com vídeo de demonstração por permissão;
  - verificação da empresa;
  - política de privacidade publicada;
  - URL de exclusão de dados.

## 3. O que o painel da Meta vai precisar

Valores candidatos no domínio de produção já documentado (`https://marketingprod.vercel.app`). **O titular confirma antes de cadastrar**, porque um domínio próprio pode substituir esse.

| Campo no painel | Valor |
|---|---|
| URI de redirecionamento OAuth válido | `https://marketingprod.vercel.app/api/social/oauth/meta/callback` |
| URL de retorno de chamada para cancelar autorização | `https://marketingprod.vercel.app/api/social/meta/deauthorize` |
| URL de solicitação de exclusão de dados | `https://marketingprod.vercel.app/api/social/meta/data-deletion` |
| URL da Política de Privacidade | `https://marketingprod.vercel.app/privacidade` |
| Webhooks (fase 4) | `https://marketingprod.vercel.app/api/social/meta/webhook` |
| Domínios do app | `marketingprod.vercel.app` |

Variáveis do servidor, só no ambiente (Vercel) e nunca no Git:

| Variável | Uso |
|---|---|
| `META_APP_ID` | ID do app |
| `META_APP_SECRET` | Chave secreta, digitada pelo titular |
| `META_CONFIG_ID` | Configuração do Facebook Login para Empresas com as permissões da fase |
| `META_REDIRECT_URI` | Igual ao campo do painel |
| `META_GRAPH_VERSION` | Versão validada; o padrão do código é `v27.0`, a do guia da Meta |
| `META_WEBHOOK_VERIFY_TOKEN` | Fase 4 |

Passos no painel, em ordem. Cada um depende de autorização do titular, porque cria ou altera a conta:
1. Criar o app (tipo Empresa) e escolher os casos de uso:
   - "Gerenciar mensagens e conteúdo no Instagram";
   - "Gerenciar tudo na sua Página".
2. Criar a configuração do Facebook Login para Empresas com as permissões da fase 1 e 2. Copiar o `config_id`.
3. Cadastrar a URI de redirecionamento, os domínios e as URLs de privacidade e exclusão.
4. Adicionar a agência como testadora e conectar uma Página de teste com Instagram profissional.
5. Depois do fluxo pronto e gravado: verificação da empresa, acesso avançado e análise do app.

## 4. Arquitetura

- **Conexões** (`social_connections`, nova). Uma autorização Meta por pessoa e cliente:
  - token de usuário de longa duração cifrado (`sealSecret`, AES-256-GCM com contexto);
  - escopos concedidos, validade e quem conectou;
  - ativos encontrados (Páginas e Instagram), com o token da Página cifrado.
- **Contas** (`social_accounts`, existente e ampliada). Uma linha por ativo ligado a um cliente (Página do Facebook ou Instagram profissional):
  - token da Página cifrado;
  - capacidades, estado (Conectada, Reconectar, Erro) e última verificação.
  - Um ativo pertence a um só cliente: a API recusa a duplicidade.
- **Estados OAuth** (`social_oauth_states`, nova). Estado aleatório guardado como hash, ligado à sessão, ao usuário e ao cliente, de uso único e com validade de 10 minutos.
- **Publicação** (fase 2), sobre `social_targets`:
  - um destino por rede, com estado Agendado → Em processamento → Publicado, Falhou ou Resultado incerto;
  - IDs e link do provedor;
  - trava por destino e tentativas;
  - o agendador roda nas tarefas existentes (`scheduledJobs.js`).
  - A mídia vai à Meta por uma URL pública temporária e assinada (`/api/public/social/media/:token`), porque o Instagram baixa o arquivo.
- **Métricas** (fase 3): fotos periódicas por conta e post, distinguindo zero de indisponível.
- **Comentários e webhooks** (fase 4): verificação `hub.challenge`, assinatura `X-Hub-Signature-256` sobre o corpo bruto e eliminação de duplicados.

## 5. Fases e aceite

| Fase | Entrega | Aceite |
|---|---|---|
| 1 · Conexões | Rotas de início e retorno do OAuth, troca do código e token longo no servidor, descoberta de Páginas e Instagram, escolha dos ativos por cliente, lista, verificação e desconexão; rotas de cancelar autorização e exclusão de dados (`signed_request`); página de privacidade; tela Contas e modal "Conectar uma conta" como na referência | Testes com a Graph API simulada: estado inválido, repetido e expirado; cliente de outra pessoa; ativo duplicado; nenhum token na resposta; modo "não configurado" na interface |
| 2 · Agendar e publicar | Compositor "Novo agendamento" (cliente, contas, legenda, mídia, formato, data e hora de Brasília, prévia, resumo); destinos por rede; Publicar agora; Cancelar nesta rede; agendador com trava; Instagram (contêiner → status → `media_publish`) e Página (`/feed`, `/photos`) | Graph API simulada nos testes; publicação real só com o app em modo de desenvolvimento e Página de teste, e só com a confirmação real da Meta |
| 3 · Métricas | Perfil, seguidores e períodos; insights de conta e post; "sem dados" diferente de zero | Testes com respostas vazias e com erro de permissão |
| 4 · Comentários e webhooks | Lista e resposta de comentários; webhooks assinados | Assinatura inválida recusada; evento repetido ignorado |
| 5 · Revisão Meta | Login do Instagram ("Só o Instagram"), vídeo de demonstração, acesso avançado | Aprovação da Meta |

## 6. Fora de escopo agora

TikTok e YouTube seguem o documento de contexto: o TikTok tem elegibilidade incerta para ferramenta de agência, e o YouTube pede OAuth do Google com cota. LinkedIn fica sem plano por enquanto.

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
- [Material para a revisão da Meta](../docs/META_REVISAO_APP.md). Nada foi enviado.

**Não comprovado:** nenhuma chamada real à Meta. Entrega de vídeo de até 20 MB pela Vercel, vídeo em Página sem `publish_video` e agendador na hora marcada precisam do ambiente publicado.

**Fora desta entrega:** localização, marcações, enquete, selos, replicar em outros perfis, Reels e Story de Página, "Só o Instagram", exportação de métricas.

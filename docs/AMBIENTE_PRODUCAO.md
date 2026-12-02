# Variáveis e contas necessárias

Nunca use prefixo VITE_ para segredos: valores VITE_ podem ir para o navegador.

| Variável | Uso | Onde configurar |
|---|---|---|
| DATABASE_URL | Neon pooled com TLS | Vercel, somente servidor |
| DATABASE_URL_UNPOOLED | Neon direto para migrations/backup | Ambiente de release confiável; não necessário no runtime |
| PUBLIC_ORIGIN | URL HTTPS canônica do sistema | Vercel |
| COOKIE_SECURE | true em HTTPS | Vercel |
| VAULT_MASTER_KEY | 32 bytes em base64url; cofre | Vercel; backup seguro |
| LINK_MASTER_KEY | 32 bytes em base64url; tokens/OAuth/links | Vercel; backup seguro |
| CRON_SECRET | Segredo aleatório do agendador | Vercel e scheduler |
| SETUP_TOKEN | Proteção temporária da criação inicial | Vercel e shell de bootstrap; remover depois |
| BOOTSTRAP_NAME/AGENCY/EMAIL/PASSWORD | Dados do primeiro administrador | Apenas shell local para npm run admin:setup; nunca CI/build |
| CORS_ALLOWED_ORIGINS | Origens adicionais exatas, separadas por vírgula | Opcional; vazio com mesmo domínio |
| RESEND_API_KEY | Envio externo | Vercel; configurar por último |
| MAIL_FROM | Nome e e-mail verificado no domínio de envio | Vercel; um domínio sozinho não é um remetente |
| GOOGLE_DRIVE_CLIENT_ID/SECRET | OAuth Drive por usuário | Vercel |
| META_APP_ID / META_APP_SECRET / META_CONFIG_ID | Social: OAuth da Meta (Facebook Login para Empresas) | Vercel; o segredo é digitado pelo titular |
| META_WEBHOOK_VERIFY_TOKEN | Valor aleatório criado pelo titular e repetido no painel de webhooks da Meta | Vercel |
| PUBLIC_ORIGIN (Social) | Precisa ser HTTPS público: a Meta baixa a mídia por ele. Sem isso, agendar com mídia responde 503 | Vercel |
| INSTAGRAM_CONFIG_ID | Login unificado (Instagram sem Página); não é segredo e usa o app da Meta | Vercel |
| INSTAGRAM_APP_ID / INSTAGRAM_APP_SECRET | Alternativa, só se o painel oferecer o login direto do Instagram. São do app do Instagram, diferentes dos da Meta. Retorno: `PUBLIC_ORIGIN` + `/api/social/oauth/instagram/callback` | Vercel; a chave é digitada pelo titular |
| META_REDIRECT_URI | Callback exato cadastrado no app da Meta (`https://DOMINIO/api/social/oauth/meta/callback`) | Vercel |
| META_GRAPH_VERSION | Versão da Graph API validada (padrão do código: v27.0) | Vercel, opcional |
| GOOGLE_CALENDAR_CLIENT_ID/SECRET | OAuth Calendar | Vercel |
| GOOGLE_OAUTH_REDIRECT_URI | https://DOMINIO/api/integrations/google/callback | Vercel e Google Console |
| GOOGLE_PICKER_API_KEY | Chave restrita por API e referrer | Vercel; é enviada ao Picker pelo fluxo existente |
| GOOGLE_PICKER_PROJECT_NUMBER | Número do projeto Google | Vercel |
| BLOB_READ_WRITE_TOKEN | Acesso de servidor ao store privado | Vercel, somente Production |
| BLOB_STORE_ID / BLOB_WEBHOOK_PUBLIC_KEY | Metadados adicionados pela conexão Vercel | Gerenciados pela conexão do store |
| UPLOAD_DIR | Cache efêmero interno da Function | Definido no adaptador; os objetos ficam no Blob |

Para gerar chaves novas em instalação nova: node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))". Rodar separadamente para cada chave e guardar fora do Git. Se migrar dados, preservar as chaves de origem em vez de gerar novas.

Necessário do responsável: projeto/região Neon, banco/branch de cada ambiente, domínio desejado, conta/plano Vercel, armazenamento durável dos arquivos, frequência de tarefas, configuração Google e depois remetente/chave Resend. Não enviar chaves ou senhas no chat.

Para AUTH-04, a chave existente identificada na conta é markt-prod. Esse nome não é o segredo e não deve ser colocado como valor de RESEND_API_KEY. A API do Resend lista o nome/ID, mas não recupera o segredo de uma chave antiga. Inserir o valor guardado pelo proprietário no .env local ignorado e, depois, nas Environment Variables do servidor Vercel. MAIL_FROM continua obrigatório; não há remetente definido só por ter um domínio. Nenhuma chave foi criada/substituída por esta tarefa.

## Configuração efetiva em 27/11/2026

Projeto Vercel marketingprod; PUBLIC_ORIGIN=https://marketingprod.vercel.app; COOKIE_SECURE=true. Neon produção e credenciais Google/Resend configurados somente em Production. O store privado marketingprod-blob também está restrito a Production. SETUP_TOKEN foi removido após o primeiro administrador. MAIL_FROM usa o remetente definido em resend.grupogtf.com.br; o guia de publicação registra o estado do aceite. Segredos permanecem fora do Git.

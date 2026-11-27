# Publicação na Vercel e Neon

## Arquitetura definida

Um projeto Vercel para o frontend estático e a API Node no mesmo domínio; um banco PostgreSQL Neon. A aplicação usa /api e cookies HTTP-only de mesma origem. Não são necessários dois projetos Vercel para front/back.

Vercel não executa compose.yaml nem Dockerfile: esses arquivos permanecem para desenvolvimento, testes e operação alternativa em contêiner.

## Sequência

1. Revisar e enviar esta pasta para progjaoo/88MarkProd. GitHub foi consultado em 27/11/2026: repositório público, vazio e com permissão de escrita disponível. Nenhum push foi feito.
2. Criar projeto/banco Neon com ambiente de homologação separado de produção; usar uma região próxima da Function. Nunca apontar testes para o banco de produção.
3. Configurar DATABASE_URL com a conexão pooled e sslmode=require. Obter também a conexão direta em DATABASE_URL_UNPOOLED para migrações. Não usar rejectUnauthorized:false.
4. Executar npm ci e npm run db:migrate em ambiente confiável com DATABASE_URL_UNPOOLED definido. O migrador usa server/db.js, schema.sql, agenda-schema.sql e social-schema.sql. As tabelas dinâmicas de módulos são geradas por shared/catalog.js: executar apenas schema.sql é insuficiente.
5. Importar o repositório na Vercel. Root Directory: raiz desta pasta. Node: 24.x. Framework: Other. Install: npm ci && npm ci --prefix app. Build: npm run build. Output: app/dist. vercel.json já define as Functions e os fallbacks de SPA e /api.
6. Configurar as variáveis do [ambiente](AMBIENTE_PRODUCAO.md). Preview usa banco e chaves próprios; nunca copiar credenciais de produção para branches não confiáveis.
7. Abrir homologação e verificar /api/health. Fazer configuração inicial pelo comando npm run admin:setup com SETUP_TOKEN e BOOTSTRAP_* somente no ambiente local. A rota pública de setup na Vercel exige o token. Remover SETUP_TOKEN após criar o administrador.
8. Validar login, recarga em /app/agenda, portal e links públicos. Conferir cookies Secure, permissões, conflito 409, aprovações, proposta/contrato e regras financeiras.
9. Adaptar armazenamento antes de liberar anexos. Ver [prontidão](PRONTIDAO_PRODUCAO.md). Na Function candidata, multipart é recusado com 503 para não gravar dados efêmeros que desaparecerão.
10. Escolher plano/scheduler que permita a frequência necessária. Copiar a chave crons de infra/vercel-cron.example.json para vercel.json somente após escolher a frequência e confirmar o plano. A rota /api/cron recebe Authorization: Bearer CRON_SECRET. A configuração fornecida não ativa cron automaticamente.
11. Configurar domínio final e PUBLIC_ORIGIN; registrar callback e origens Google; depois configurar Resend. Repetir QA no domínio final antes da liberação pública.

## Banco novo ou migração dos dados locais

Para instalação nova, o migrador cria a estrutura e o administrador é criado pelo comando. Nenhum dado local está no pacote.

Para levar dados existentes, primeiro fazer backup e ensaio de restauração em branch separada do Neon. Exportar PostgreSQL com ferramenta compatível com a versão de origem, sem owner/ACL locais. Usar conexão direta para dump/restore; só depois rodar o migrador atual. Não restaurar dados em banco já utilizado sem plano de reconciliação.

Preservar as chaves atuais VAULT_MASTER_KEY e LINK_MASTER_KEY em um gerenciador seguro se houver dados cifrados a migrar. O sistema antigo também pode ter gerado uploads/.link-master-key: conferir a fonte efetiva antes de substituir. Trocar chaves arbitrariamente torna tokens e credenciais antigos ilegíveis. Migrar os arquivos binários e seus vínculos junto dos metadados; só restaurar o SQL não restaura anexos.

## Migrações e CI

O build não altera o banco. A Function também não migra no cold start. Aplicar migrations num passo único de release anterior à liberação; o comando usa lock transacional. Uma falha aborta a transação e retorna saída não zero. Fazer backup antes de alterações de schema.

O workflow CI inclui npm ci, check de pacote, build e testes com banco marketing88_test descartável. Os testes de API removem o schema de teste; nunca remover essa proteção nem usar uma conexão de produção.

## Referências oficiais consultadas

- [Neon: pooling e conexões diretas](https://neon.com/docs/connect/connection-pooling)
- [Vercel: limites das Functions](https://vercel.com/docs/functions/limitations)
- [Vercel: runtime Node](https://vercel.com/docs/functions/runtimes/node-js)
- [Vercel: configuração de projeto](https://vercel.com/docs/project-configuration/vercel-json)

Consultadas em 27/11/2026. Aplicar os limites e recursos do plano real na configuração final.

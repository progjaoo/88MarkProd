# Banco, schema e migrações

PostgreSQL via pg. server/db.js centraliza pool, transaction(), unpack(), tabelas dinâmicas e migrate(). server/schema.sql, agenda-schema.sql e social-schema.sql compõem a estrutura; shared/catalog.js determina os recursos m_* e seus campos. Migrações incrementais usam schema_migrations.

## Regras

IDs UUID, timestamps timestamptz, referências com integridade no banco, versões para concorrência e JSONB validado para dados flexíveis. Valores monetários usam as convenções de centavos do domínio; nunca calcular preço final por concatenação de strings da UI. Relações, status e campos novos exigem atualização de validação e testes.

Usar transaction() para efeitos atômicos. Não concatenar entrada do usuário em SQL; parâmetros $1, $2 etc. são obrigatórios. Nomes dinâmicos de tabela só podem vir do catálogo autorizado. Locks e unicidade sustentam reserva concorrente, reenvio/assinatura, conversões e idempotência.

## Neon

DATABASE_URL pooled no runtime; DATABASE_URL_UNPOOLED direto para npm run db:migrate. TLS obrigatório na hospedagem. Migração usa a conexão direta e não roda no build ou cold start Vercel. Branches de Preview e teste são separadas de produção.

Não trocar o mecanismo existente por somente executar schema.sql: as tabelas m_* e migrations em JavaScript também são necessárias. Antes de migrar um banco em uso: backup, ensaio em branch isolada, aplicar migration, verificar contagens e fluxos, então promover release.

## Dados e arquivos

Metadados no PostgreSQL não contêm automaticamente os arquivos do volume local. Backup completo inclui banco, binários e chaves cifradoras guardadas separadamente. Em instalação nova, criar schema e primeiro administrador. Ao migrar dados reais, preservar IDs, relações, chaves e vínculos de arquivo.

Os testes de API apagam o schema somente de banco cujo nome termina em _test. Essa proteção não deve ser removida. Migrações e testes nunca devem receber a URL de produção por conveniência.

## Social · migração 39 (02/12/2026)

Em `server/social-schema.sql`: `social_targets` ganha etapa, trava, tentativas e erro, com um destino por conta (`post_id`, `account_id`); `social_media_tokens` (links temporários da mídia), `social_metrics` (números por dia) e `social_events` (avisos de comentários, sem texto). O schema é idempotente e ainda não foi aplicado no Neon.

## Social · migração 40 (02/12/2026)

Aditiva: `social_media_items`, `social_item_metrics`, `social_audience`, `social_sync_runs` e `social_accounts.stories_tried_at`. Tudo é apagado com a conta. Aplicar antes do deploy.

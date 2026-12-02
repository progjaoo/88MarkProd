CREATE TABLE IF NOT EXISTS social_assets(
 id uuid PRIMARY KEY, client_id uuid NOT NULL REFERENCES m_clients(id),
 created_by uuid NOT NULL REFERENCES users(id), name text NOT NULL, filename text NOT NULL UNIQUE,
 mime text NOT NULL, size bigint NOT NULL, alt_text text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS social_accounts(
 id uuid PRIMARY KEY, client_id uuid NOT NULL REFERENCES m_clients(id), network text NOT NULL,
 provider_id text NOT NULL, name text NOT NULL, status text NOT NULL DEFAULT 'Conectada',
 encrypted_credentials jsonb NOT NULL, capabilities jsonb NOT NULL DEFAULT '{}',
 expires_at timestamptz, created_by uuid NOT NULL REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(network,provider_id)
);
CREATE TABLE IF NOT EXISTS social_targets(
 id uuid PRIMARY KEY, post_id uuid NOT NULL REFERENCES m_social_posts(id), network text NOT NULL,
 account_id uuid REFERENCES social_accounts(id), status text NOT NULL,
 scheduled_at timestamptz, published_at timestamptz, provider_id text, permalink text,
 snapshot jsonb NOT NULL, version integer NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(post_id,network)
);
CREATE INDEX IF NOT EXISTS social_targets_schedule_idx ON social_targets(status,scheduled_at);
-- 38: conexão com a Meta (plans/PLANO_SOCIAL_META_2026-12-01.md). Tokens cifrados; estado OAuth de uso único.
CREATE TABLE IF NOT EXISTS social_oauth_states(
 state_hash text PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 client_id uuid NOT NULL REFERENCES m_clients(id) ON DELETE CASCADE, provider text NOT NULL, mode text NOT NULL,
 expires_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS social_connections(
 id uuid PRIMARY KEY, provider text NOT NULL, client_id uuid NOT NULL REFERENCES m_clients(id) ON DELETE CASCADE,
 external_user_id text NOT NULL, name text NOT NULL DEFAULT '', token_cipher text NOT NULL DEFAULT '',
 scopes text[] NOT NULL DEFAULT '{}', expires_at timestamptz, assets jsonb NOT NULL DEFAULT '[]',
 created_by uuid NOT NULL REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(provider,client_id,external_user_id)
);
ALTER TABLE social_accounts ADD COLUMN IF NOT EXISTS connection_id uuid REFERENCES social_connections(id) ON DELETE SET NULL;
ALTER TABLE social_accounts ADD COLUMN IF NOT EXISTS username text NOT NULL DEFAULT '';
ALTER TABLE social_accounts ADD COLUMN IF NOT EXISTS picture_url text NOT NULL DEFAULT '';
ALTER TABLE social_accounts ADD COLUMN IF NOT EXISTS page_id text;
ALTER TABLE social_accounts ADD COLUMN IF NOT EXISTS last_checked_at timestamptz;
ALTER TABLE social_accounts ADD COLUMN IF NOT EXISTS last_error text NOT NULL DEFAULT '';
CREATE TABLE IF NOT EXISTS social_deletion_requests(
 code_hash text PRIMARY KEY, provider text NOT NULL, status text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
-- 39: fila de publicação com recuperação segura e URLs temporárias para a Meta baixar imagens.
ALTER TABLE social_targets ADD COLUMN IF NOT EXISTS attempts integer NOT NULL DEFAULT 0;
ALTER TABLE social_targets ADD COLUMN IF NOT EXISTS locked_at timestamptz;
ALTER TABLE social_targets ADD COLUMN IF NOT EXISTS last_error text NOT NULL DEFAULT '';
ALTER TABLE social_targets ADD COLUMN IF NOT EXISTS step text NOT NULL DEFAULT '';
ALTER TABLE social_targets ADD COLUMN IF NOT EXISTS work jsonb NOT NULL DEFAULT '{}';
ALTER TABLE social_targets ADD COLUMN IF NOT EXISTS started_at timestamptz;
-- Um destino por conta (e não por rede): o cliente pode ter duas contas da mesma rede.
ALTER TABLE social_targets DROP CONSTRAINT IF EXISTS social_targets_post_id_network_key;
CREATE UNIQUE INDEX IF NOT EXISTS social_targets_post_account_idx ON social_targets(post_id,account_id);
CREATE TABLE IF NOT EXISTS social_media_tokens(
 token_hash text PRIMARY KEY,asset_id uuid NOT NULL REFERENCES social_assets(id) ON DELETE CASCADE,
 expires_at timestamptz NOT NULL,created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS social_media_tokens_expiry ON social_media_tokens(expires_at);
-- 39: métricas por dia (conta e publicação) e avisos de comentários recebidos por webhook.
ALTER TABLE social_accounts ADD COLUMN IF NOT EXISTS metrics_tried_at timestamptz;
CREATE TABLE IF NOT EXISTS social_metrics(
 id uuid PRIMARY KEY, account_id uuid NOT NULL REFERENCES social_accounts(id) ON DELETE CASCADE,
 target_id uuid REFERENCES social_targets(id) ON DELETE CASCADE, day date NOT NULL, metrics jsonb NOT NULL,
 collected_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS social_metrics_day_idx ON social_metrics(account_id,COALESCE(target_id,'00000000-0000-0000-0000-000000000000'::uuid),day);
CREATE TABLE IF NOT EXISTS social_events(
 event_hash text PRIMARY KEY, account_id uuid NOT NULL REFERENCES social_accounts(id) ON DELETE CASCADE,
 field text NOT NULL, external_id text NOT NULL DEFAULT '', media_id text NOT NULL DEFAULT '',
 received_at timestamptz NOT NULL DEFAULT now(), seen_at timestamptz
);
CREATE INDEX IF NOT EXISTS social_events_unseen_idx ON social_events(account_id,media_id) WHERE seen_at IS NULL;
-- 40: biblioteca de postagens (inclusive as feitas fora do sistema), números por postagem, público e execuções da coleta.
ALTER TABLE social_accounts ADD COLUMN IF NOT EXISTS stories_tried_at timestamptz;
CREATE TABLE IF NOT EXISTS social_media_items(
 id uuid PRIMARY KEY, account_id uuid NOT NULL REFERENCES social_accounts(id) ON DELETE CASCADE,
 external_id text NOT NULL, kind text NOT NULL, media_type text NOT NULL DEFAULT '', caption text NOT NULL DEFAULT '',
 permalink text NOT NULL DEFAULT '', thumbnail_url text NOT NULL DEFAULT '', published_at timestamptz NOT NULL,
 counts jsonb NOT NULL DEFAULT '{}', target_id uuid REFERENCES social_targets(id) ON DELETE SET NULL,
 measured_at timestamptz, seen_at timestamptz NOT NULL DEFAULT now(), UNIQUE(account_id,external_id)
);
CREATE INDEX IF NOT EXISTS social_media_items_account_idx ON social_media_items(account_id,published_at DESC);
CREATE TABLE IF NOT EXISTS social_item_metrics(
 item_id uuid NOT NULL REFERENCES social_media_items(id) ON DELETE CASCADE, day date NOT NULL, metrics jsonb NOT NULL,
 collected_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(item_id,day)
);
CREATE TABLE IF NOT EXISTS social_audience(
 account_id uuid NOT NULL REFERENCES social_accounts(id) ON DELETE CASCADE, day date NOT NULL, data jsonb NOT NULL,
 collected_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(account_id,day)
);
CREATE TABLE IF NOT EXISTS social_sync_runs(
 id uuid PRIMARY KEY, account_id uuid NOT NULL REFERENCES social_accounts(id) ON DELETE CASCADE,
 status text NOT NULL DEFAULT 'em andamento', detail text NOT NULL DEFAULT '',
 started_at timestamptz NOT NULL DEFAULT now(), finished_at timestamptz
);
CREATE INDEX IF NOT EXISTS social_sync_runs_account_idx ON social_sync_runs(account_id,started_at DESC);

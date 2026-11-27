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

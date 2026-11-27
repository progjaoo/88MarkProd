CREATE TABLE IF NOT EXISTS agenda_availability (
 user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 enabled boolean NOT NULL DEFAULT false,
 public_token text NOT NULL UNIQUE,
 windows jsonb NOT NULL DEFAULT '[]',
 version integer NOT NULL DEFAULT 1,
 updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS agenda_booking_access (
 event_id uuid PRIMARY KEY REFERENCES m_events(id) ON DELETE CASCADE,
 token_hash text NOT NULL UNIQUE,
 created_at timestamptz NOT NULL DEFAULT now()
);

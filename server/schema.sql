CREATE TABLE IF NOT EXISTS schema_migrations(version integer PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS users(
 id uuid PRIMARY KEY, name text NOT NULL, email text NOT NULL UNIQUE,
 password_hash text NOT NULL, role text NOT NULL CHECK(role IN ('admin','manager','member','viewer')),
 permissions jsonb, client_scope jsonb NOT NULL DEFAULT '{"all":true,"clientIds":[]}',
 active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sessions(
 token_hash text PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 expires_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS user_navigation(
 user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 preferences jsonb NOT NULL DEFAULT '{}', updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS client_board_preferences(
 user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 preferences jsonb NOT NULL DEFAULT '{"pins":[],"order":[]}', updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions(expires_at);
ALTER TABLE users ADD COLUMN IF NOT EXISTS profile jsonb NOT NULL DEFAULT '{}';
CREATE TABLE IF NOT EXISTS user_invites(
 token_hash text PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 expires_at timestamptz NOT NULL, used_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS client_vault_entries(
 id uuid PRIMARY KEY, client_id uuid NOT NULL, title text NOT NULL, payload_ciphertext bytea NOT NULL,
 nonce bytea NOT NULL, auth_tag bytea NOT NULL, created_by uuid NOT NULL REFERENCES users(id),
 version integer NOT NULL DEFAULT 1, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS client_vault_client_idx ON client_vault_entries(client_id,updated_at DESC);
CREATE TABLE IF NOT EXISTS settings(key text PRIMARY KEY, value jsonb NOT NULL, version integer NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS audit_log(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, user_id uuid REFERENCES users(id),
 action text NOT NULL, resource text NOT NULL, record_id uuid, detail jsonb NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS notifications(
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 title text NOT NULL, href text NOT NULL, read_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS event_key text NOT NULL DEFAULT 'system';
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'personal';
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS body text NOT NULL DEFAULT '';
UPDATE notifications SET event_key=CASE WHEN title LIKE 'Novo pedido de %' THEN 'portal.request' WHEN title LIKE '%enviou uma mensagem no portal' THEN 'portal.message' WHEN title LIKE 'Reunião marcada pelo link%' THEN 'meeting.booked' ELSE event_key END,category='general' WHERE event_key='system' AND (title LIKE 'Novo pedido de %' OR title LIKE '%enviou uma mensagem no portal' OR title LIKE 'Reunião marcada pelo link%');
CREATE INDEX IF NOT EXISTS notifications_user_date_idx ON notifications(user_id,created_at DESC);
CREATE TABLE IF NOT EXISTS notification_preferences(user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,preferences jsonb NOT NULL DEFAULT '{}');
CREATE TABLE IF NOT EXISTS comments(
 id uuid PRIMARY KEY, resource text NOT NULL, record_id uuid NOT NULL, user_id uuid NOT NULL REFERENCES users(id),
 body text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS comments_record_idx ON comments(resource,record_id,created_at);
CREATE TABLE IF NOT EXISTS attachments(
 id uuid PRIMARY KEY, resource text NOT NULL, record_id uuid NOT NULL, user_id uuid NOT NULL REFERENCES users(id),
 name text NOT NULL, filename text NOT NULL, mime text NOT NULL, size integer NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE attachments ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'team';
ALTER TABLE attachments ADD COLUMN IF NOT EXISTS url text;
ALTER TABLE attachments ADD COLUMN IF NOT EXISTS source_attachment_id uuid;
ALTER TABLE attachments ADD COLUMN IF NOT EXISTS thumbnail_url text;
CREATE TABLE IF NOT EXISTS drive_folders(
 id uuid PRIMARY KEY, name text NOT NULL CHECK(length(name) BETWEEN 1 AND 180),
 parent_id uuid REFERENCES drive_folders(id) ON DELETE RESTRICT, client_id uuid,
 created_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 updated_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 version integer NOT NULL DEFAULT 1 CHECK(version>0),
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS drive_folders_parent_idx ON drive_folders(parent_id,name);
CREATE INDEX IF NOT EXISTS drive_folders_client_idx ON drive_folders(client_id,parent_id);
CREATE TABLE IF NOT EXISTS drive_files(
 id uuid PRIMARY KEY, folder_id uuid REFERENCES drive_folders(id) ON DELETE RESTRICT, client_id uuid,
 name text NOT NULL CHECK(length(name) BETWEEN 1 AND 250), filename text NOT NULL UNIQUE,
 mime text NOT NULL, size bigint NOT NULL CHECK(size>=0),
 created_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 updated_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 version integer NOT NULL DEFAULT 1 CHECK(version>0),
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS drive_files_folder_idx ON drive_files(folder_id,name);
CREATE INDEX IF NOT EXISTS drive_files_client_idx ON drive_files(client_id,folder_id);
CREATE TABLE IF NOT EXISTS drive_shares(
 id uuid PRIMARY KEY, file_id uuid NOT NULL REFERENCES drive_files(id) ON DELETE CASCADE,
 token_hash text NOT NULL UNIQUE, expires_at timestamptz NOT NULL, revoked_at timestamptz,
 created_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS drive_shares_file_idx ON drive_shares(file_id,created_at DESC);
CREATE TABLE IF NOT EXISTS google_connections(
 user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 service text NOT NULL CHECK(service IN ('drive','calendar')), google_sub text NOT NULL,
 email text NOT NULL, refresh_cipher text NOT NULL,
 connected_at timestamptz NOT NULL DEFAULT now(), needs_reconnect boolean NOT NULL DEFAULT false,
 PRIMARY KEY(user_id,service)
);
CREATE TABLE IF NOT EXISTS google_oauth_attempts(
 state_hash text PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 service text NOT NULL CHECK(service IN ('drive','calendar')), verifier text NOT NULL,
 expires_at timestamptz NOT NULL
);
ALTER TABLE google_connections ADD COLUMN IF NOT EXISTS tasks_enabled boolean NOT NULL DEFAULT false;
ALTER TABLE google_oauth_attempts ADD COLUMN IF NOT EXISTS tasks_requested boolean NOT NULL DEFAULT false;
ALTER TABLE google_oauth_attempts ADD COLUMN IF NOT EXISTS return_to_agenda boolean NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS approvals(
 id uuid PRIMARY KEY, task_id uuid NOT NULL, round integer NOT NULL, snapshot jsonb NOT NULL,
 status text NOT NULL DEFAULT 'Pendente' CHECK(status IN ('Pendente','Aprovado','Alterações','Reprovado')),
 token_hash text UNIQUE, expires_at timestamptz, created_by uuid NOT NULL REFERENCES users(id),
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(task_id,round)
);
ALTER TABLE approvals ADD COLUMN IF NOT EXISTS batch_id uuid;
CREATE INDEX IF NOT EXISTS approvals_batch_idx ON approvals(batch_id) WHERE batch_id IS NOT NULL;
CREATE TABLE IF NOT EXISTS approval_batch_submissions(
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 name text NOT NULL, fingerprint text NOT NULL
);
ALTER TABLE approval_batch_submissions ADD COLUMN IF NOT EXISTS single_approval_id uuid REFERENCES approvals(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX IF NOT EXISTS one_pending_round ON approvals(task_id) WHERE status='Pendente';
CREATE TABLE IF NOT EXISTS approval_decisions(
 id uuid PRIMARY KEY, approval_id uuid NOT NULL UNIQUE REFERENCES approvals(id),
 name text NOT NULL, decision text NOT NULL, reason text NOT NULL DEFAULT '', components jsonb NOT NULL DEFAULT '{}', user_id uuid REFERENCES users(id),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS timers(
 user_id uuid PRIMARY KEY REFERENCES users(id), task_id uuid NOT NULL, started_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS time_entries(
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id), task_id uuid NOT NULL,
 started_at timestamptz NOT NULL, ended_at timestamptz NOT NULL, seconds integer NOT NULL CHECK(seconds>=0),
 CHECK(ended_at>=started_at)
);
CREATE TABLE IF NOT EXISTS time_entry_history(
 id uuid PRIMARY KEY, time_entry_id uuid NOT NULL REFERENCES time_entries(id) ON DELETE CASCADE,
 user_id uuid NOT NULL REFERENCES users(id), reason text NOT NULL,
 before_data jsonb NOT NULL, after_data jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS time_entry_history_entry_idx ON time_entry_history(time_entry_id,created_at DESC);
CREATE TABLE IF NOT EXISTS saved_views(
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 resource text NOT NULL, name text NOT NULL CHECK(length(name) BETWEEN 1 AND 100),
 config jsonb NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(user_id,resource,name)
);
CREATE INDEX IF NOT EXISTS saved_views_owner_idx ON saved_views(user_id,resource,updated_at DESC);
CREATE TABLE IF NOT EXISTS share_links(
 token_hash text PRIMARY KEY, resource text NOT NULL, record_id uuid NOT NULL,
 expires_at timestamptz NOT NULL, revoked_at timestamptz, created_by uuid NOT NULL REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS form_responses(
 id uuid PRIMARY KEY, form_id uuid NOT NULL, form_version integer NOT NULL, questions jsonb NOT NULL,
 answers jsonb NOT NULL, submission_key text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(form_id,submission_key)
);
CREATE TABLE IF NOT EXISTS messages(
 id uuid PRIMARY KEY, conversation_id uuid NOT NULL, user_id uuid NOT NULL REFERENCES users(id),
 body text NOT NULL, edited_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS conversation_reads(user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,conversation_id uuid NOT NULL,read_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(user_id,conversation_id));
CREATE INDEX IF NOT EXISTS messages_conversation_date_idx ON messages(conversation_id,created_at);
CREATE TABLE IF NOT EXISTS automation_runs(
 rule_id uuid NOT NULL, lead_id uuid NOT NULL, lead_version integer NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(rule_id,lead_id,lead_version)
);
CREATE TABLE IF NOT EXISTS crm_cadence_enrollments(
 id uuid PRIMARY KEY, cadence_id uuid NOT NULL, lead_id uuid NOT NULL, created_by uuid NOT NULL REFERENCES users(id),
 steps jsonb NOT NULL, step_index integer NOT NULL DEFAULT 0 CHECK(step_index>=0),
 status text NOT NULL DEFAULT 'Ativa' CHECK(status IN ('Ativa','Pausada','Concluída','Cancelada','Falhou')),
 started_at timestamptz NOT NULL DEFAULT now(), next_run_at timestamptz, ended_at timestamptz,
 last_error text, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS crm_cadence_step_runs(
 id uuid PRIMARY KEY, enrollment_id uuid NOT NULL, step_id uuid NOT NULL, step_index integer NOT NULL CHECK(step_index>=0),
 action text NOT NULL, result jsonb NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(enrollment_id,step_index)
);
CREATE UNIQUE INDEX IF NOT EXISTS crm_cadence_active_unique ON crm_cadence_enrollments(cadence_id,lead_id) WHERE status='Ativa';
CREATE INDEX IF NOT EXISTS crm_cadence_due_idx ON crm_cadence_enrollments(next_run_at) WHERE status='Ativa';
CREATE INDEX IF NOT EXISTS crm_cadence_lead_idx ON crm_cadence_enrollments(lead_id,created_at DESC);
CREATE TABLE IF NOT EXISTS portal_accounts(
 id uuid PRIMARY KEY, client_id uuid NOT NULL UNIQUE, email text NOT NULL UNIQUE, slug text NOT NULL UNIQUE,
 password_hash text, enabled boolean NOT NULL DEFAULT true, areas jsonb NOT NULL DEFAULT '[]',
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS portal_invites(
 token_hash text PRIMARY KEY, account_id uuid NOT NULL REFERENCES portal_accounts(id),
 expires_at timestamptz NOT NULL, used_at timestamptz
);
CREATE TABLE IF NOT EXISTS portal_sessions(
 token_hash text PRIMARY KEY, account_id uuid NOT NULL REFERENCES portal_accounts(id), expires_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS portal_messages(
 id uuid PRIMARY KEY, client_id uuid NOT NULL, author text NOT NULL, internal_user uuid REFERENCES users(id),
 body text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS proposal_decisions(
 id uuid PRIMARY KEY, proposal_id uuid NOT NULL, version integer NOT NULL, snapshot jsonb NOT NULL,
 name text NOT NULL, decision text NOT NULL, reason text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(proposal_id,version)
);
CREATE TABLE IF NOT EXISTS financial_series(
 id uuid PRIMARY KEY, source_id uuid NOT NULL, operation_id text NOT NULL UNIQUE,
 count integer NOT NULL, frequency text NOT NULL, mode text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS bank_imports(
 id uuid PRIMARY KEY, account_id uuid NOT NULL, fingerprint text NOT NULL UNIQUE, title text NOT NULL,
 date date NOT NULL, amount numeric(16,2) NOT NULL, transaction_id uuid, ignored boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS migration_runs(
 fingerprint text PRIMARY KEY, counts jsonb NOT NULL, created_by uuid NOT NULL REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS portal_notes(id uuid PRIMARY KEY,client_id uuid NOT NULL,title text NOT NULL,kind text NOT NULL,data jsonb NOT NULL DEFAULT '{}',version integer NOT NULL DEFAULT 1,updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS approval_decision_history(id uuid PRIMARY KEY,approval_id uuid NOT NULL,client_id uuid NOT NULL,data jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now());

CREATE TABLE IF NOT EXISTS portal_requests(client_id uuid NOT NULL,request_key uuid NOT NULL,task_id uuid NOT NULL,PRIMARY KEY(client_id,request_key));

ALTER TABLE portal_sessions ADD COLUMN IF NOT EXISTS auth_method text NOT NULL DEFAULT 'password';
CREATE TABLE IF NOT EXISTS portal_access_links(token_hash text PRIMARY KEY,account_id uuid NOT NULL REFERENCES portal_accounts(id),expires_at timestamptz NOT NULL,revoked_at timestamptz,created_at timestamptz NOT NULL DEFAULT now());
ALTER TABLE portal_messages ADD COLUMN IF NOT EXISTS reactions jsonb NOT NULL DEFAULT '{}';

ALTER TABLE portal_messages ADD COLUMN IF NOT EXISTS audio_id uuid;

CREATE TABLE IF NOT EXISTS workspace_folders(
 id uuid PRIMARY KEY,user_id uuid NOT NULL REFERENCES users(id),resource text NOT NULL CHECK(resource IN ('notes','checklists')),
 name text NOT NULL CHECK(length(name) BETWEEN 1 AND 100),version integer NOT NULL DEFAULT 1 CHECK(version>0)
);
CREATE UNIQUE INDEX IF NOT EXISTS workspace_folders_name_unique ON workspace_folders(user_id,resource,lower(name));

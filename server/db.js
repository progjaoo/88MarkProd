import pg from 'pg';
import { readFile } from 'node:fs/promises';
import { modules } from '../shared/catalog.js';
import {normaliseTags} from '../shared/tags.js';
export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: process.env.VERCEL ? 3 : 10, connectionTimeoutMillis: 15000, idleTimeoutMillis: 10000, allowExitOnIdle: true });
pool.on('error', error => console.error('Conexão ociosa do PostgreSQL interrompida:', error.message));
export const tables = Object.fromEntries(modules.map(m => [m.key, 'm_' + m.key.replace(/[A-Z]/g, c => '_' + c.toLowerCase())]));
export function unpack(row) {
  if (!row) return null;
  return { ...row.data,...(Object.hasOwn(row.data||{},'tags')?{tags:normaliseTags(row.data.tags)}:{}), id: row.id, title: row.title, status: row.status, clientId: row.client_id || '',
    ownerId: row.owner_id || '', version: row.version, createdAt: row.created_at, updatedAt: row.updated_at, createdBy: row.created_by };
}
export async function transaction(fn) {
  const db = await pool.connect();
  try { await db.query('BEGIN'); const value = await fn(db); await db.query('COMMIT'); return value; }
  catch (error) { await db.query('ROLLBACK'); throw error; }
  finally { db.release(); }
}
export async function ensureAttachmentLinkSchema(){
 const done=await pool.query('SELECT 1 FROM schema_migrations WHERE version=41').catch(()=>null);
 if(done?.rowCount)return;
 await transaction(async db=>{
  await db.query('SELECT pg_advisory_xact_lock(884488)');
  await db.query('ALTER TABLE attachments ADD COLUMN IF NOT EXISTS source_attachment_id uuid');
  if(!(await db.query("SELECT 1 FROM pg_constraint WHERE conname='attachments_source_attachment_id_fk'")).rowCount)
   await db.query('ALTER TABLE attachments ADD CONSTRAINT attachments_source_attachment_id_fk FOREIGN KEY(source_attachment_id) REFERENCES attachments(id) ON DELETE CASCADE');
  await db.query('ALTER TABLE attachments ADD COLUMN IF NOT EXISTS thumbnail_url text');
  await db.query('INSERT INTO schema_migrations(version) VALUES(40),(41) ON CONFLICT DO NOTHING');
 });
}

export async function migrate() {
  await transaction(async db => {
    await db.query("SELECT pg_advisory_xact_lock(884488)");
    await db.query(await readFile(new URL('./schema.sql', import.meta.url), 'utf8'));
    await db.query(`CREATE TABLE IF NOT EXISTS staff_password_resets(
      token_hash text PRIMARY KEY,user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      password_fingerprint text NOT NULL,expires_at timestamptz NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),used_at timestamptz
    )`);
    await db.query('CREATE INDEX IF NOT EXISTS staff_password_resets_user_created ON staff_password_resets(user_id,created_at DESC)');
    await db.query('CREATE INDEX IF NOT EXISTS staff_password_resets_expiry ON staff_password_resets(expires_at)');
    await db.query('INSERT INTO schema_migrations(version) VALUES(35) ON CONFLICT DO NOTHING');
    await db.query(`CREATE TABLE IF NOT EXISTS blob_upload_tickets(
      filename uuid PRIMARY KEY,actor text NOT NULL,target text NOT NULL,name text NOT NULL,mime text NOT NULL,
      size bigint NOT NULL CHECK(size>0 AND size<=20971520),expires_at timestamptz NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),consumed_at timestamptz
    )`);
    await db.query('CREATE INDEX IF NOT EXISTS blob_upload_tickets_expiry ON blob_upload_tickets(expires_at)');
    await db.query('INSERT INTO schema_migrations(version) VALUES(36) ON CONFLICT DO NOTHING');
    // 37: Drive do Google da agência (conta única, conectada por administrador) e tentativas OAuth marcadas como da agência.
    await db.query(`CREATE TABLE IF NOT EXISTS agency_google_drive(
      id boolean PRIMARY KEY DEFAULT true CHECK(id),google_sub text NOT NULL,email text NOT NULL,refresh_cipher text NOT NULL,
      root_folder_id text,connected_by uuid REFERENCES users(id) ON DELETE SET NULL,
      connected_at timestamptz NOT NULL DEFAULT now(),needs_reconnect boolean NOT NULL DEFAULT false
    )`);
    await db.query('ALTER TABLE google_oauth_attempts ADD COLUMN IF NOT EXISTS for_agency boolean NOT NULL DEFAULT false');
    await db.query('INSERT INTO schema_migrations(version) VALUES(37) ON CONFLICT DO NOTHING');
    for (const mod of modules) {
      const table = tables[mod.key];
      await db.query(`CREATE TABLE IF NOT EXISTS ${table} (
        id uuid PRIMARY KEY, title text NOT NULL CHECK(length(title) BETWEEN 1 AND 500),
        status text NOT NULL DEFAULT '', data jsonb NOT NULL DEFAULT '{}',
        client_id uuid REFERENCES m_clients(id) ON DELETE RESTRICT,
        owner_id uuid REFERENCES users(id) ON DELETE RESTRICT,
        created_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        version integer NOT NULL DEFAULT 1 CHECK(version>0),
        created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
      )`);
      await db.query(`CREATE INDEX IF NOT EXISTS ${table}_client_idx ON ${table}(client_id)`);
      await db.query(`CREATE INDEX IF NOT EXISTS ${table}_updated_idx ON ${table}(updated_at DESC)`);
    }
    await db.query(await readFile(new URL('./agenda-schema.sql', import.meta.url), 'utf8'));
    await db.query(`CREATE UNIQUE INDEX IF NOT EXISTS active_onboarding_per_client ON m_onboardings(client_id) WHERE status='Em andamento'`);
    await db.query('CREATE UNIQUE INDEX IF NOT EXISTS m_task_types_name_unique ON m_task_types(lower(btrim(title)))');
    await db.query('CREATE UNIQUE INDEX IF NOT EXISTS m_board_folders_name_unique ON m_board_folders(lower(btrim(title)))');
    await db.query(await readFile(new URL('./social-schema.sql', import.meta.url), 'utf8'));
    await db.query('INSERT INTO schema_migrations(version) VALUES(38) ON CONFLICT DO NOTHING');
    await db.query('INSERT INTO schema_migrations(version) VALUES(39),(40) ON CONFLICT DO NOTHING');
    await db.query('INSERT INTO schema_migrations(version) VALUES(16) ON CONFLICT DO NOTHING');
    if(!(await db.query('SELECT version FROM schema_migrations WHERE version=1')).rowCount) {
      for(const [table,column,target] of [
        ['approvals','task_id','m_tasks'],['timers','task_id','m_tasks'],['time_entries','task_id','m_tasks'],
        ['form_responses','form_id','m_forms'],['messages','conversation_id','m_conversations'],
        ['automation_runs','rule_id','m_automations'],['automation_runs','lead_id','m_leads']
      ]) await db.query(`ALTER TABLE ${table} ADD CONSTRAINT ${table}_${column}_fk FOREIGN KEY(${column}) REFERENCES ${target}(id) ON DELETE RESTRICT`);
    }
    await db.query("INSERT INTO schema_migrations(version) VALUES(1) ON CONFLICT DO NOTHING");
    if(!(await db.query('SELECT version FROM schema_migrations WHERE version=2')).rowCount) {
      for(const [table,column,target] of [['portal_accounts','client_id','m_clients'],['portal_messages','client_id','m_clients'],['proposal_decisions','proposal_id','m_proposals']])
        await db.query(`ALTER TABLE ${table} ADD CONSTRAINT ${table}_${column}_fk FOREIGN KEY(${column}) REFERENCES ${target}(id) ON DELETE RESTRICT`);
      await db.query('INSERT INTO schema_migrations(version) VALUES(2)');
    }
    if(!(await db.query('SELECT version FROM schema_migrations WHERE version=3')).rowCount) {
      for(const [table,column,target] of [['financial_series','source_id','m_transactions'],['bank_imports','account_id','m_accounts'],['bank_imports','transaction_id','m_transactions']])
        await db.query(`ALTER TABLE ${table} ADD CONSTRAINT ${table}_${column}_fk FOREIGN KEY(${column}) REFERENCES ${target}(id) ON DELETE RESTRICT`);
      await db.query('CREATE UNIQUE INDEX IF NOT EXISTS reconciled_transaction_unique ON bank_imports(transaction_id) WHERE transaction_id IS NOT NULL');
      await db.query('INSERT INTO schema_migrations(version) VALUES(3)');
    }
    if(!(await db.query('SELECT version FROM schema_migrations WHERE version=4')).rowCount) {
      for(const mod of modules)for(const field of mod.fields.filter(f=>f.type==='ref'&&f.key!=='clientId')) {
        const table=tables[mod.key],column='ref_'+field.key.replace(/[A-Z]/g,c=>'_'+c.toLowerCase());
        await db.query(`ALTER TABLE ${table} ADD COLUMN ${column} uuid GENERATED ALWAYS AS (NULLIF(data->>'${field.key}','')::uuid) STORED`);
        await db.query(`ALTER TABLE ${table} ADD CONSTRAINT ${table}_${column}_fk FOREIGN KEY(${column}) REFERENCES ${tables[field.resource]}(id) ON DELETE RESTRICT`);
        await db.query(`CREATE INDEX ${table}_${column}_idx ON ${table}(${column})`);
      }
      await db.query('INSERT INTO schema_migrations(version) VALUES(4)');
    }
    if(!(await db.query('SELECT version FROM schema_migrations WHERE version=5')).rowCount) {
      await db.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS permissions jsonb, ADD COLUMN IF NOT EXISTS client_scope jsonb NOT NULL DEFAULT '{\"all\":true,\"clientIds\":[]}'::jsonb");
      await db.query('INSERT INTO schema_migrations(version) VALUES(5)');
    }
    if(!(await db.query('SELECT version FROM schema_migrations WHERE version=6')).rowCount) {
      await db.query("ALTER TABLE approval_decisions ADD COLUMN IF NOT EXISTS components jsonb NOT NULL DEFAULT '{}'");
      await db.query('INSERT INTO schema_migrations(version) VALUES(6)');
    }
    if(!(await db.query('SELECT version FROM schema_migrations WHERE version=7')).rowCount) {
      for(const [resource,key,target] of [['transactions','cardId','cards'],['transactions','cardInvoiceId','cardInvoices'],['transactions','serviceId','services'],['cardInvoices','cardId','cards']]){
        const table=tables[resource],column='ref_'+key.replace(/[A-Z]/g,c=>'_'+c.toLowerCase());
        await db.query(`ALTER TABLE ${table} ADD COLUMN IF NOT EXISTS ${column} uuid GENERATED ALWAYS AS (NULLIF(data->>'${key}','')::uuid) STORED`);
        const constraint=`${table}_${column}_fk`;
        if(!(await db.query('SELECT 1 FROM pg_constraint WHERE conname=$1',[constraint])).rowCount)await db.query(`ALTER TABLE ${table} ADD CONSTRAINT ${constraint} FOREIGN KEY(${column}) REFERENCES ${tables[target]}(id) ON DELETE RESTRICT`);
        await db.query(`CREATE INDEX IF NOT EXISTS ${table}_${column}_idx ON ${table}(${column})`);
      }
      await db.query('INSERT INTO schema_migrations(version) VALUES(7)');
    }
    if(!(await db.query('SELECT version FROM schema_migrations WHERE version=8')).rowCount) {
      await db.query('ALTER TABLE client_vault_entries ADD CONSTRAINT client_vault_entries_client_fk FOREIGN KEY(client_id) REFERENCES m_clients(id) ON DELETE RESTRICT');
      await db.query('INSERT INTO schema_migrations(version) VALUES(8)');
    }
    if(!(await db.query('SELECT version FROM schema_migrations WHERE version=9')).rowCount) {
      await db.query('ALTER TABLE drive_folders ADD CONSTRAINT drive_folders_client_fk FOREIGN KEY(client_id) REFERENCES m_clients(id) ON DELETE RESTRICT');
      await db.query('ALTER TABLE drive_files ADD CONSTRAINT drive_files_client_fk FOREIGN KEY(client_id) REFERENCES m_clients(id) ON DELETE RESTRICT');
      await db.query('INSERT INTO schema_migrations(version) VALUES(9)');
    }
    if(!(await db.query('SELECT version FROM schema_migrations WHERE version=10')).rowCount) {
      await db.query('ALTER TABLE financial_series ADD COLUMN IF NOT EXISTS open_ended boolean NOT NULL DEFAULT false, ADD COLUMN IF NOT EXISTS last_due_date date');
      await db.query('CREATE INDEX IF NOT EXISTS financial_series_open_idx ON financial_series(last_due_date) WHERE open_ended');
      await db.query('INSERT INTO schema_migrations(version) VALUES(10)');
    }
    if(!(await db.query('SELECT version FROM schema_migrations WHERE version=11')).rowCount) {
      for(const [table,column,target] of [['crm_cadence_enrollments','cadence_id','m_cadences'],['crm_cadence_enrollments','lead_id','m_leads'],['crm_cadence_step_runs','enrollment_id','crm_cadence_enrollments']]) {
        const constraint=`${table}_${column}_fk`;
        if(!(await db.query('SELECT 1 FROM pg_constraint WHERE conname=$1',[constraint])).rowCount)
          await db.query(`ALTER TABLE ${table} ADD CONSTRAINT ${constraint} FOREIGN KEY(${column}) REFERENCES ${target}(id) ON DELETE RESTRICT`);
      }
      await db.query('INSERT INTO schema_migrations(version) VALUES(11)');
    }
    if(!(await db.query('SELECT version FROM schema_migrations WHERE version=12')).rowCount) {
      await db.query('ALTER TABLE client_vault_entries ADD COLUMN IF NOT EXISTS portal_visible boolean NOT NULL DEFAULT false');
      await db.query('INSERT INTO schema_migrations(version) VALUES(12)');
    }
    if(!(await db.query('SELECT version FROM schema_migrations WHERE version=13')).rowCount) {
      await db.query("ALTER TABLE m_contracts ADD COLUMN IF NOT EXISTS ref_template_id uuid GENERATED ALWAYS AS (NULLIF(data->>'templateId','')::uuid) STORED");
      if(!(await db.query("SELECT 1 FROM pg_constraint WHERE conname='m_contracts_ref_template_id_fk'")).rowCount)
        await db.query('ALTER TABLE m_contracts ADD CONSTRAINT m_contracts_ref_template_id_fk FOREIGN KEY(ref_template_id) REFERENCES m_contract_templates(id) ON DELETE RESTRICT');
      await db.query('CREATE INDEX IF NOT EXISTS m_contracts_ref_template_id_idx ON m_contracts(ref_template_id)');
      await db.query('INSERT INTO schema_migrations(version) VALUES(13)');
    }
    if(!(await db.query('SELECT version FROM schema_migrations WHERE version=14')).rowCount) {
      await db.query("ALTER TABLE m_proposals ADD COLUMN IF NOT EXISTS ref_template_id uuid GENERATED ALWAYS AS (NULLIF(data->>'templateId','')::uuid) STORED");
      if(!(await db.query("SELECT 1 FROM pg_constraint WHERE conname='m_proposals_ref_template_id_fk'")).rowCount)
        await db.query('ALTER TABLE m_proposals ADD CONSTRAINT m_proposals_ref_template_id_fk FOREIGN KEY(ref_template_id) REFERENCES m_proposal_templates(id) ON DELETE RESTRICT');
      await db.query('CREATE INDEX IF NOT EXISTS m_proposals_ref_template_id_idx ON m_proposals(ref_template_id)');
      await db.query('INSERT INTO schema_migrations(version) VALUES(14)');
    }
    if(!(await db.query('SELECT version FROM schema_migrations WHERE version=15')).rowCount) {
      await db.query('INSERT INTO schema_migrations(version) VALUES(15)');
    }
    await db.query('ALTER TABLE portal_accounts ADD COLUMN IF NOT EXISTS must_change_password boolean NOT NULL DEFAULT false');
    await db.query('ALTER TABLE portal_accounts ADD COLUMN IF NOT EXISTS last_access_at timestamptz');
    await db.query('ALTER TABLE portal_accounts ADD COLUMN IF NOT EXISTS password_changed_at timestamptz');
    await db.query('ALTER TABLE portal_sessions ADD COLUMN IF NOT EXISTS remember boolean NOT NULL DEFAULT true');
    await db.query('INSERT INTO schema_migrations(version) VALUES(18) ON CONFLICT DO NOTHING');
    await db.query('ALTER TABLE portal_accounts ADD COLUMN IF NOT EXISTS is_primary boolean NOT NULL DEFAULT true');
    await db.query("ALTER TABLE portal_accounts ADD COLUMN IF NOT EXISTS display_name text NOT NULL DEFAULT ''");
    await db.query('ALTER TABLE portal_accounts ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1');
    await db.query('ALTER TABLE portal_accounts DROP CONSTRAINT IF EXISTS portal_accounts_client_id_key');
    await db.query('CREATE UNIQUE INDEX IF NOT EXISTS portal_primary_client_unique ON portal_accounts(client_id) WHERE is_primary');
    await db.query('ALTER TABLE portal_notes ADD COLUMN IF NOT EXISTS account_id uuid REFERENCES portal_accounts(id)');
    await db.query('UPDATE portal_notes n SET account_id=a.id FROM portal_accounts a WHERE a.client_id=n.client_id AND a.is_primary AND n.account_id IS NULL');
    await db.query('ALTER TABLE portal_messages ADD COLUMN IF NOT EXISTS portal_account_id uuid REFERENCES portal_accounts(id)');
    await db.query('INSERT INTO schema_migrations(version) VALUES(19) ON CONFLICT DO NOTHING');
    await db.query("ALTER TABLE m_onboardings ADD COLUMN IF NOT EXISTS ref_template_id uuid GENERATED ALWAYS AS (NULLIF(data->>'templateId','')::uuid) STORED");
    if(!(await db.query("SELECT 1 FROM pg_constraint WHERE conname='m_onboardings_ref_template_id_fk'")).rowCount)await db.query('ALTER TABLE m_onboardings ADD CONSTRAINT m_onboardings_ref_template_id_fk FOREIGN KEY(ref_template_id) REFERENCES m_onboarding_templates(id) ON DELETE RESTRICT');
    await db.query('INSERT INTO schema_migrations(version) VALUES(20) ON CONFLICT DO NOTHING');
    await db.query("ALTER TABLE m_contracts ADD COLUMN IF NOT EXISTS ref_source_pdf_id uuid GENERATED ALWAYS AS (NULLIF(data->>'sourcePdfId','')::uuid) STORED");
    if(!(await db.query("SELECT 1 FROM pg_constraint WHERE conname='m_contracts_source_pdf_fk'")).rowCount)await db.query('ALTER TABLE m_contracts ADD CONSTRAINT m_contracts_source_pdf_fk FOREIGN KEY(ref_source_pdf_id) REFERENCES attachments(id) ON DELETE RESTRICT');
    await db.query('INSERT INTO schema_migrations(version) VALUES(21) ON CONFLICT DO NOTHING');
    await db.query('ALTER TABLE approval_decision_history ALTER COLUMN client_id DROP NOT NULL');
    await db.query('INSERT INTO schema_migrations(version) VALUES(22) ON CONFLICT DO NOTHING');
    await db.query('ALTER TABLE share_links ADD COLUMN IF NOT EXISTS token_cipher text');
    await db.query('ALTER TABLE approvals ADD COLUMN IF NOT EXISTS token_cipher text');
    await db.query('INSERT INTO schema_migrations(version) VALUES(23) ON CONFLICT DO NOTHING');
    await db.query("CREATE TABLE IF NOT EXISTS user_two_factor(user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,enabled boolean NOT NULL DEFAULT false,secret_cipher text,pending_cipher text,pending_until timestamptz,last_counter bigint NOT NULL DEFAULT -1,backup_hashes jsonb NOT NULL DEFAULT '[]')");
    await db.query('INSERT INTO schema_migrations(version) VALUES(24) ON CONFLICT DO NOTHING');
    await db.query('CREATE TABLE IF NOT EXISTS shared_review_decisions(id uuid PRIMARY KEY,resource text NOT NULL,record_id uuid NOT NULL,record_version integer NOT NULL,name text NOT NULL,decision text NOT NULL,reason text NOT NULL,snapshot jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now())');
    await db.query('CREATE INDEX IF NOT EXISTS shared_review_record_idx ON shared_review_decisions(resource,record_id,record_version,created_at)');
    await db.query('INSERT INTO schema_migrations(version) VALUES(25) ON CONFLICT DO NOTHING');
    await db.query("ALTER TABLE m_proposals ADD COLUMN IF NOT EXISTS ref_intake_form_id uuid GENERATED ALWAYS AS (NULLIF(data->>'intakeFormId','')::uuid) STORED");
    if(!(await db.query("SELECT 1 FROM pg_constraint WHERE conname='m_proposals_intake_form_fk'")).rowCount)await db.query('ALTER TABLE m_proposals ADD CONSTRAINT m_proposals_intake_form_fk FOREIGN KEY(ref_intake_form_id) REFERENCES m_forms(id) ON DELETE RESTRICT');
    await db.query('INSERT INTO schema_migrations(version) VALUES(26) ON CONFLICT DO NOTHING');
    await db.query("CREATE TABLE IF NOT EXISTS reward_ledger(id uuid PRIMARY KEY,user_id uuid NOT NULL REFERENCES users(id),points integer NOT NULL,reason text NOT NULL,rule_id uuid,source_key text NOT NULL UNIQUE,created_at timestamptz NOT NULL DEFAULT now())");
    await db.query("CREATE TABLE IF NOT EXISTS reward_redemptions(id uuid PRIMARY KEY,user_id uuid NOT NULL REFERENCES users(id),prize_id uuid NOT NULL,request_id uuid NOT NULL UNIQUE,title text NOT NULL,cost integer NOT NULL CHECK(cost>0),status text NOT NULL CHECK(status IN ('Pendente','Aprovado','Entregue','Cancelado')),version integer NOT NULL DEFAULT 1,created_at timestamptz NOT NULL DEFAULT now())");
    await db.query('INSERT INTO schema_migrations(version) VALUES(27) ON CONFLICT DO NOTHING');
    await db.query('CREATE TABLE IF NOT EXISTS tag_catalog(id uuid PRIMARY KEY,resource text NOT NULL,name text NOT NULL,color text NOT NULL,version integer NOT NULL DEFAULT 1,created_by uuid NOT NULL REFERENCES users(id))');
    await db.query('CREATE UNIQUE INDEX IF NOT EXISTS tag_catalog_name_idx ON tag_catalog(resource,lower(name))');
    await db.query('INSERT INTO schema_migrations(version) VALUES(28) ON CONFLICT DO NOTHING');
    await db.query("CREATE TABLE IF NOT EXISTS contract_signing(id uuid PRIMARY KEY,contract_id uuid NOT NULL REFERENCES m_contracts(id) ON DELETE RESTRICT,created_by uuid NOT NULL REFERENCES users(id),client_name text NOT NULL,client_email text NOT NULL,agency_user_id uuid NOT NULL REFERENCES users(id),agency_name text NOT NULL,agency_email text NOT NULL,snapshot jsonb NOT NULL,document_hash text NOT NULL,token_hash text NOT NULL UNIQUE,token_cipher text NOT NULL,status text NOT NULL DEFAULT 'Ativo' CHECK(status IN ('Ativo','Concluído','Cancelado')),expires_at timestamptz NOT NULL DEFAULT now()+interval '30 days',created_at timestamptz NOT NULL DEFAULT now())");
    await db.query("CREATE TABLE IF NOT EXISTS contract_signatures(id uuid PRIMARY KEY,signing_id uuid NOT NULL REFERENCES contract_signing(id) ON DELETE RESTRICT,role text NOT NULL CHECK(role IN ('Cliente','Agência')),name text NOT NULL,email text NOT NULL,document text NOT NULL,document_hash text NOT NULL,request_id uuid NOT NULL UNIQUE,evidence jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(signing_id,role))");
    await db.query('INSERT INTO schema_migrations(version) VALUES(29) ON CONFLICT DO NOTHING');
    await db.query('ALTER TABLE shared_review_decisions ADD COLUMN IF NOT EXISTS section_key text');
    await db.query('INSERT INTO schema_migrations(version) VALUES(30) ON CONFLICT DO NOTHING');
    await db.query("ALTER TABLE portal_accounts ADD COLUMN IF NOT EXISTS job_title text NOT NULL DEFAULT ''");
    await db.query('ALTER TABLE portal_accounts ADD COLUMN IF NOT EXISTS removed_at timestamptz');
    await db.query('INSERT INTO schema_migrations(version) VALUES(31) ON CONFLICT DO NOTHING');
    await db.query("ALTER TABLE time_entries ADD COLUMN IF NOT EXISTS note text NOT NULL DEFAULT ''");
    await db.query('INSERT INTO schema_migrations(version) VALUES(32) ON CONFLICT DO NOTHING');
    await db.query("CREATE INDEX IF NOT EXISTS client_status_reporting_idx ON audit_log(created_at,record_id) WHERE resource='clients' AND action='client_status'");
    await db.query('INSERT INTO schema_migrations(version) VALUES(34) ON CONFLICT DO NOTHING');
    if(!(await db.query('SELECT version FROM schema_migrations WHERE version=33')).rowCount){
      await db.query("UPDATE settings SET value=jsonb_set(value,'{name}',to_jsonb('88MarkPro'::text)),version=version+1 WHERE key='agency' AND value->>'name'='Marketing88Pro'");
      await db.query('INSERT INTO schema_migrations(version) VALUES(33)');
    }





    if(!(await db.query('SELECT version FROM schema_migrations WHERE version=17')).rowCount) {
      await db.query("ALTER TABLE m_tasks ADD COLUMN IF NOT EXISTS ref_work_type_id uuid GENERATED ALWAYS AS (NULLIF(data->>'workTypeId','')::uuid) STORED");
      if(!(await db.query("SELECT 1 FROM pg_constraint WHERE conname='m_tasks_ref_work_type_id_fk'")).rowCount)
        await db.query('ALTER TABLE m_tasks ADD CONSTRAINT m_tasks_ref_work_type_id_fk FOREIGN KEY(ref_work_type_id) REFERENCES m_task_types(id) ON DELETE RESTRICT');
      await db.query('CREATE INDEX IF NOT EXISTS m_tasks_ref_work_type_id_idx ON m_tasks(ref_work_type_id)');
      await db.query('INSERT INTO schema_migrations(version) VALUES(17)');
    }
    if(!(await db.query('SELECT version FROM schema_migrations WHERE version=40')).rowCount) {
      await db.query('ALTER TABLE attachments ADD COLUMN IF NOT EXISTS source_attachment_id uuid');
      if(!(await db.query("SELECT 1 FROM pg_constraint WHERE conname='attachments_source_attachment_id_fk'")).rowCount)
        await db.query('ALTER TABLE attachments ADD CONSTRAINT attachments_source_attachment_id_fk FOREIGN KEY(source_attachment_id) REFERENCES attachments(id) ON DELETE CASCADE');
      await db.query('INSERT INTO schema_migrations(version) VALUES(40) ON CONFLICT DO NOTHING');
    }
    if(!(await db.query('SELECT version FROM schema_migrations WHERE version=41')).rowCount) {
      await db.query('ALTER TABLE attachments ADD COLUMN IF NOT EXISTS thumbnail_url text');
      await db.query('INSERT INTO schema_migrations(version) VALUES(41) ON CONFLICT DO NOTHING');
    }
    if(!(await db.query('SELECT version FROM schema_migrations WHERE version=42')).rowCount) {
      await db.query("ALTER TABLE social_targets ADD COLUMN IF NOT EXISTS schedule_id text, ADD COLUMN IF NOT EXISTS schedule_name text, ADD COLUMN IF NOT EXISTS schedule_namespace text, ADD COLUMN IF NOT EXISTS schedule_sync_state text NOT NULL DEFAULT 'none', ADD COLUMN IF NOT EXISTS schedule_error text NOT NULL DEFAULT ''");
      await db.query(`CREATE TABLE IF NOT EXISTS social_schedule_outbox(
        id uuid PRIMARY KEY,target_id uuid NOT NULL,schedule_name text NOT NULL,schedule_namespace text NOT NULL,
        operation text NOT NULL CHECK(operation IN ('upsert','delete')),scheduled_at timestamptz,
        attempts integer NOT NULL DEFAULT 0,last_error text NOT NULL DEFAULT '',
        created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),UNIQUE(target_id)
      )`);
      await db.query('CREATE INDEX IF NOT EXISTS social_schedule_outbox_created_idx ON social_schedule_outbox(created_at)');
      await db.query('INSERT INTO schema_migrations(version) VALUES(42) ON CONFLICT DO NOTHING');
    }
  });
}

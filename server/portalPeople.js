import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import {pool,transaction} from './db.js';
import {getRecord,audit} from './records.js';
import {hasCapability} from '../shared/permissions.js';
import {fail,hashPassword,token,digest} from './security.js';
const person=z.object({jobTitle:z.string().trim().max(120).default(''),name:z.string().trim().min(2).max(120),email:z.email().trim().toLowerCase(),enabled:z.boolean(),areas:z.array(z.string()).max(20).refine(a=>new Set(a).size===a.length),password:z.string().min(12).max(200).optional()}).strict();
async function authorize(db,user,clientId,write=false){
 if(!hasCapability(user,'clientData')||(write&&user.role==='viewer'))fail(403,'Acesso à gestão do portal não liberado.');
 await getRecord(db,user,'clients',clientId,write);
 const root=(await db.query(`SELECT * FROM portal_accounts WHERE client_id=$1 AND is_primary ${write?'FOR UPDATE':''}`,[clientId])).rows[0];
 if(!root)fail(409,'Configure o painel principal antes de adicionar pessoas.');return root;
}
const fields='id,display_name AS name,job_title AS "jobTitle",email,enabled,areas,is_primary AS "isPrimary",version,last_access_at AS "lastAccess",must_change_password AS "mustChangePassword"';
export function installPortalPeople(app){
 app.get('/api/clients/:id/portal/people',async(req,res)=>{await authorize(pool,req.user,req.params.id);const people=(await pool.query(`SELECT ${fields},(SELECT count(*)::int FROM portal_sessions s WHERE s.account_id=a.id AND s.expires_at>now()) AS "activeSessions" FROM portal_accounts a WHERE client_id=$1 AND removed_at IS NULL ORDER BY is_primary DESC,created_at`,[req.params.id])).rows;const history=(await pool.query("SELECT l.id,l.action,l.created_at AS \"createdAt\",detail->>'accountId' AS \"accountId\",coalesce(u.name,l.detail->>'person') AS actor FROM audit_log l LEFT JOIN users u ON u.id=l.user_id WHERE resource='clients' AND record_id=$1 AND action LIKE 'portal_%' ORDER BY l.created_at DESC LIMIT 100",[req.params.id])).rows;res.json({people,history});});
 app.post('/api/clients/:id/portal/people',async(req,res)=>{
  const data=person.parse(req.body);const out=await transaction(async db=>{
   const root=await authorize(db,req.user,req.params.id,true);if(!root.enabled)fail(409,'Habilite o painel principal primeiro.');
   if(data.areas.some(a=>!root.areas.includes(a)))fail(422,'A pessoa só pode acessar áreas habilitadas no painel.');
   if(Number((await db.query('SELECT count(*) FROM portal_accounts WHERE client_id=$1 AND removed_at IS NULL',[req.params.id])).rows[0].count)>=30)fail(422,'Limite de 30 pessoas por painel.');
   const id=randomUUID();await db.query('INSERT INTO portal_accounts(id,client_id,email,slug,enabled,areas,is_primary,display_name,password_hash,must_change_password,job_title) VALUES($1,$2,$3,$4,$5,$6,false,$7,$8,$9,$10)',[id,req.params.id,data.email,'pessoa-'+id,data.enabled,JSON.stringify(data.areas),data.name,data.password?hashPassword(data.password):null,!!data.password,data.jobTitle]);
   let url=null;if(!data.password&&data.enabled){const raw=token();await db.query("INSERT INTO portal_invites(token_hash,account_id,expires_at) VALUES($1,$2,now()+interval '7 days')",[digest(raw),id]);url='/portal/convite/'+raw;}
   await audit(db,req.user,'portal_person_created','clients',req.params.id,{accountId:id,person:data.name});return {id,url};
  });res.status(201).json(out);
 });
 app.patch('/api/clients/:id/portal/people/:personId',async(req,res)=>{
  z.string().uuid().parse(req.params.personId);const {version,...data}=person.extend({version:z.number().int().positive()}).parse(req.body);
  await transaction(async db=>{const root=await authorize(db,req.user,req.params.id,true);
   if(data.areas.some(a=>!root.areas.includes(a)))fail(422,'Selecione apenas áreas habilitadas no painel.');
   const old=(await db.query('SELECT * FROM portal_accounts WHERE id=$1 AND client_id=$2 AND NOT is_primary AND removed_at IS NULL FOR UPDATE',[req.params.personId,req.params.id])).rows[0];if(!old)fail(404,'Pessoa não encontrada.');if(old.version!==version)fail(409,'Este acesso mudou. Atualize a lista.');
   await db.query('UPDATE portal_accounts SET job_title=$7,display_name=$2,email=$3,enabled=$4,areas=$5,version=version+1,password_hash=coalesce($6,password_hash),must_change_password=CASE WHEN $6::text IS NULL THEN must_change_password ELSE true END WHERE id=$1',[old.id,data.name,data.email,data.enabled,JSON.stringify(data.areas),data.password?hashPassword(data.password):null,data.jobTitle]);
   await db.query('DELETE FROM portal_sessions WHERE account_id=$1',[old.id]);await db.query('UPDATE portal_invites SET used_at=now() WHERE account_id=$1 AND used_at IS NULL',[old.id]);await audit(db,req.user,'portal_person_updated','clients',req.params.id,{accountId:old.id,person:data.name});
  });res.json({ok:true});
 });
 app.post('/api/clients/:id/portal/people/:personId/invite',async(req,res)=>{
  z.string().uuid().parse(req.params.personId);const version=z.number().int().positive().parse(req.body.version);
  const out=await transaction(async db=>{const root=await authorize(db,req.user,req.params.id,true);if(!root.enabled)fail(409,'Painel desabilitado.');const a=(await db.query('SELECT * FROM portal_accounts WHERE id=$1 AND client_id=$2 AND NOT is_primary AND removed_at IS NULL FOR UPDATE',[req.params.personId,req.params.id])).rows[0];if(!a||!a.enabled)fail(404,'Acesso indisponível.');if(a.version!==version)fail(409,'Atualize a lista antes de gerar o convite.');
   await db.query('UPDATE portal_invites SET used_at=now() WHERE account_id=$1 AND used_at IS NULL',[a.id]);const raw=token();await db.query("INSERT INTO portal_invites(token_hash,account_id,expires_at) VALUES($1,$2,now()+interval '7 days')",[digest(raw),a.id]);await audit(db,req.user,'portal_person_invited','clients',req.params.id,{accountId:a.id,person:a.display_name});return {url:'/portal/convite/'+raw};});res.json(out);
 });
}

import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import {pool,transaction} from './db.js';
import {fail,token,digest} from './security.js';
import {portalMailReady,sendPortalInvitation} from './portalMail.js';
const input=z.object({name:z.string().trim().min(2).max(120),jobTitle:z.string().trim().max(120).default(''),email:z.email().trim().toLowerCase(),enabled:z.boolean().default(true),areas:z.array(z.string()).max(20).refine(a=>new Set(a).size===a.length)}).strict();
const publicFields='id,display_name AS name,job_title AS "jobTitle",email,enabled,areas,version,last_access_at AS "lastAccess"';
const gate=a=>{if(a.auth_method!=='password'||!a.areas.includes('acessos'))fail(403,'Entre com senha e solicite a permissão Acessos para gerenciar pessoas.');};
async function authority(db,a){
 gate(a);
 const root=(await db.query('SELECT * FROM portal_accounts WHERE client_id=$1 AND is_primary FOR UPDATE',[a.client_id])).rows[0];
 const actor=(await db.query('SELECT * FROM portal_accounts WHERE id=$1 AND client_id=$2',[a.id,a.client_id])).rows[0];
 if(!root?.enabled||!actor?.enabled)fail(403,'Acesso indisponível.');
 const areas=actor.areas.filter(area=>root.areas.includes(area));if(!areas.includes('acessos'))fail(403,'A permissão Acessos foi removida.');return areas;
}
function grant(areas,requested){if(requested.some(area=>!areas.includes(area)))fail(403,'Você só pode conceder as áreas disponíveis no seu próprio acesso.');}
async function target(db,a,id,areas,version){
 const row=(await db.query('SELECT * FROM portal_accounts WHERE id=$1 AND client_id=$2 AND NOT is_primary AND removed_at IS NULL FOR UPDATE',[z.string().uuid().parse(id),a.client_id])).rows[0];
 if(!row)fail(404,'Pessoa não encontrada.');if(row.id===a.id)fail(403,'Você não pode alterar seu próprio acesso nesta tela.');grant(areas,row.areas);if(row.version!==version)fail(409,'Este acesso mudou. Atualize a lista.');return row;
}
async function record(db,a,action,id){await db.query("INSERT INTO audit_log(user_id,action,resource,record_id,detail) VALUES(NULL,$1,'clients',$2,$3)",[action,a.client_id,JSON.stringify({accountId:id,actorAccountId:a.id,person:a.display_name||a.client_title})]);}
async function invite(db,id){const raw=token();await db.query('UPDATE portal_invites SET used_at=now() WHERE account_id=$1 AND used_at IS NULL',[id]);await db.query("INSERT INTO portal_invites(token_hash,account_id,expires_at) VALUES($1,$2,now()+interval '7 days')",[digest(raw),id]);return '/portal/convite/'+raw;}
export function installPortalDelegation(app,portalAuth){
 app.get('/api/portal/people',portalAuth,async(req,res)=>{
  gate(req.portal);const a=req.portal,people=(await pool.query(`SELECT ${publicFields} FROM portal_accounts WHERE client_id=$1 AND NOT is_primary AND removed_at IS NULL AND id<>$2 ORDER BY created_at`,[a.client_id,a.id])).rows;
  res.json({people:people.map(p=>({...p,canManage:p.areas.every(area=>a.areas.includes(area))})),grantableAreas:a.areas,mailReady:portalMailReady()});
 });
 app.post('/api/portal/people',portalAuth,async(req,res)=>{
  gate(req.portal);const data=input.parse(req.body),a=req.portal;
  const out=await transaction(async db=>{const areas=await authority(db,a);grant(areas,data.areas);if(Number((await db.query('SELECT count(*) FROM portal_accounts WHERE client_id=$1 AND removed_at IS NULL',[a.client_id])).rows[0].count)>=30)fail(422,'Limite de 30 pessoas por painel.');const id=randomUUID();await db.query('INSERT INTO portal_accounts(id,client_id,email,slug,enabled,areas,is_primary,display_name,job_title) VALUES($1,$2,$3,$4,$5,$6,false,$7,$8)',[id,a.client_id,data.email,'pessoa-'+id,data.enabled,JSON.stringify(data.areas),data.name,data.jobTitle]);const url=data.enabled?await invite(db,id):null;await record(db,a,'portal_person_created',id);return {id,url};});res.status(201).json(out);
 });
 app.patch('/api/portal/people/:id',portalAuth,async(req,res)=>{
  gate(req.portal);const {version,...data}=input.extend({version:z.number().int().positive()}).parse(req.body),a=req.portal;
  await transaction(async db=>{const areas=await authority(db,a);grant(areas,data.areas);const old=await target(db,a,req.params.id,areas,version);await db.query('UPDATE portal_accounts SET display_name=$2,job_title=$3,email=$4,enabled=$5,areas=$6,version=version+1 WHERE id=$1',[old.id,data.name,data.jobTitle,data.email,data.enabled,JSON.stringify(data.areas)]);await db.query('DELETE FROM portal_sessions WHERE account_id=$1',[old.id]);await db.query('UPDATE portal_invites SET used_at=now() WHERE account_id=$1 AND used_at IS NULL',[old.id]);await record(db,a,'portal_person_updated',old.id);});res.json({ok:true});
 });
 app.delete('/api/portal/people/:id',portalAuth,async(req,res)=>{
  gate(req.portal);const {version}=z.object({version:z.number().int().positive()}).strict().parse(req.body),a=req.portal;
  await transaction(async db=>{const areas=await authority(db,a),old=await target(db,a,req.params.id,areas,version);await db.query("UPDATE portal_accounts SET enabled=false,removed_at=now(),email='removed-'||id::text||'@revoked.invalid',password_hash=NULL,version=version+1 WHERE id=$1",[old.id]);await db.query('DELETE FROM portal_sessions WHERE account_id=$1',[old.id]);await db.query('UPDATE portal_invites SET used_at=now() WHERE account_id=$1 AND used_at IS NULL',[old.id]);await db.query('UPDATE portal_access_links SET revoked_at=now() WHERE account_id=$1 AND revoked_at IS NULL',[old.id]);await record(db,a,'portal_person_removed',old.id);});res.json({ok:true});
 });
 app.post('/api/portal/people/:id/invite',portalAuth,async(req,res)=>{
  gate(req.portal);const {version,sendEmail}=z.object({version:z.number().int().positive(),sendEmail:z.boolean().default(false)}).strict().parse(req.body),a=req.portal;if(sendEmail&&!portalMailReady())fail(503,'O envio de e-mail aguarda configuração da agência.');
  const out=await transaction(async db=>{const areas=await authority(db,a),old=await target(db,a,req.params.id,areas,version);if(!old.enabled)fail(409,'Ative o acesso antes de convidar.');const url=await invite(db,old.id);await record(db,a,'portal_person_invited',old.id);return {url,email:old.email,title:old.display_name};});
  if(sendEmail)await sendPortalInvitation({to:out.email,title:out.title,url:new URL(out.url,process.env.PUBLIC_ORIGIN||'http://127.0.0.1:8088').href});res.json({url:out.url,sent:sendEmail});
 });
}

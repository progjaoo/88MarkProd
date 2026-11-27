import {publicAgency} from './publicAgency.js';
import {sealSecret,openSecret} from './secretStore.js';
import {pool,transaction} from './db.js';
import {authorize,audit} from './records.js';
import {digest,token,fail} from './security.js';
import {z} from 'zod';
const catalogId='00000000-0000-0000-0000-000000000001';
const defaults={title:'Tabela de Serviços',intro:'',showPrices:true,enabled:true};
async function config(db=pool){const row=(await db.query("SELECT value,version FROM settings WHERE key='serviceCatalog'")).rows[0];return {...defaults,...row?.value,version:row?.version||1};}
export function installPublicServiceCatalog(app,limit){
 app.get('/api/public/services/:token',limit,async(req,res)=>{
  const link=(await pool.query("SELECT 1 FROM share_links WHERE token_hash=$1 AND resource='serviceCatalog' AND revoked_at IS NULL AND expires_at>now()",[digest(req.params.token)])).rows[0];
  if(!link)fail(404,'Link expirado ou revogado.');
  const settings=await config();if(!settings.enabled)fail(410,'A tabela de serviços está desativada.');
  const services=(await pool.query("SELECT id,title,data->>'category' AS category,data->>'description' AS description,data->'inclusions' AS inclusions,data->>'amount' AS amount,data->>'cadence' AS cadence,data->>'delivery' AS delivery,data->>'audience' AS audience,data->>'color' AS color,data->>'icon' AS icon FROM m_services WHERE status='Ativo' AND data->>'public'='true' ORDER BY title")).rows;
  const agency=await publicAgency(pool);
  res.json({resource:'serviceCatalog',agency,title:settings.title,intro:settings.intro,showPrices:settings.showPrices,services:settings.showPrices?services:services.map(({amount,...rest})=>rest)});
 });
}
export function installInternalServiceCatalog(app){
 app.get('/api/services/catalog/settings',async(req,res)=>{authorize(req.user,'services');res.json(await config());});
 app.put('/api/services/catalog/settings',async(req,res)=>{authorize(req.user,'services',true);const {version,...value}=z.object({title:z.string().trim().min(2).max(200),intro:z.string().max(10000),showPrices:z.boolean(),enabled:z.boolean(),version:z.number().int().positive()}).strict().parse(req.body);await transaction(async db=>{await db.query("INSERT INTO settings(key,value) VALUES('serviceCatalog',$1) ON CONFLICT(key) DO NOTHING",[defaults]);const old=(await db.query("SELECT version FROM settings WHERE key='serviceCatalog' FOR UPDATE")).rows[0];if(old.version!==version)fail(409,'A tabela mudou. Atualize antes de salvar.');await db.query("UPDATE settings SET value=$1,version=version+1 WHERE key='serviceCatalog'",[value]);await audit(db,req.user,'settings','services',null,{catalog:true});});res.json(await config());});
 app.post('/api/services/catalog/share',async(req,res)=>{
  authorize(req.user,'services',true);const {rotate=false}=z.object({rotate:z.boolean().optional()}).strict().parse(req.body||{});
  const result=await transaction(async db=>{await db.query('SELECT pg_advisory_xact_lock(884503)');const existing=(await db.query("SELECT token_cipher FROM share_links WHERE resource='serviceCatalog' AND revoked_at IS NULL AND expires_at>now() ORDER BY expires_at DESC LIMIT 1 FOR UPDATE")).rows[0];if(existing?.token_cipher&&!rotate)return {url:'/public/services/'+await openSecret(existing.token_cipher,'serviceCatalog'),reused:true};const raw=token();await db.query("UPDATE share_links SET revoked_at=now() WHERE resource='serviceCatalog' AND revoked_at IS NULL");await db.query("INSERT INTO share_links(token_hash,resource,record_id,expires_at,created_by,token_cipher) VALUES($1,'serviceCatalog',$2,now()+interval '30 days',$3,$4)",[digest(raw),catalogId,req.user.id,await sealSecret(raw,'serviceCatalog')]);await audit(db,req.user,'share','services',null,{catalog:true});return {url:'/public/services/'+raw};});res.json(result);
 });
 app.delete('/api/services/catalog/share',async(req,res)=>{authorize(req.user,'services',true);await transaction(async db=>{await db.query('SELECT pg_advisory_xact_lock(884503)');await db.query("UPDATE share_links SET revoked_at=now() WHERE resource='serviceCatalog' AND revoked_at IS NULL");await audit(db,req.user,'revoke_share','services',null,{catalog:true});});res.json({ok:true});});
}

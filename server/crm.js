import {z} from 'zod';
import {pool,transaction,unpack} from './db.js';
import {authorize,getRecord,listRecords,saveRecord,audit} from './records.js';
import {editable,uuid} from './validation.js';
import {fail,localToday} from './security.js';
import {clientScope} from '../shared/permissions.js';

const strings=z.array(z.string().trim().min(1).max(100)).max(100).refine(v=>new Set(v.map(x=>x.toLocaleLowerCase())).size===v.length,'Remova as opções repetidas.');
export const crmConfigSchema=z.object({
 monthlyGoal:z.number().int().min(0).max(100000),segments:strings,origins:strings,lossReasons:strings,
 stageColors:z.record(z.string().max(80),z.string().regex(/^#[\da-fA-F]{6}$/)).refine(v=>Object.keys(v).length<=7),
 messageTemplates:z.array(z.object({id:uuid,title:z.string().trim().min(1).max(150),body:z.string().trim().min(1).max(5000)}).strict()).max(100)
}).strict();
const defaults={monthlyGoal:0,segments:[],origins:['Indicação','Site','Redes sociais','Prospecção','Evento','Outro'],lossReasons:['Sem orçamento','Sem retorno','Concorrência','Sem interesse','Outro'],stageColors:{},messageTemplates:[]};
export async function getCRMConfig(user){authorize(user,'leads');const row=(await pool.query("SELECT value,version FROM settings WHERE key='crm'")).rows[0];return {value:{...defaults,...row?.value},version:row?.version||0};}
export async function saveCRMConfig(user,input){
 authorize(user,'leads',true);const {version,...body}=z.object({version:z.number().int().min(0),...crmConfigSchema.shape}).strict().parse(input);const value=crmConfigSchema.parse(body);
 return transaction(async db=>{await db.query('SELECT pg_advisory_xact_lock(884510)');const old=(await db.query("SELECT version FROM settings WHERE key='crm' FOR UPDATE")).rows[0];if((old?.version||0)!==version)fail(409,'As configurações comerciais mudaram. Recarregue antes de salvar.');const row=(await db.query("INSERT INTO settings(key,value) VALUES('crm',$1) ON CONFLICT(key) DO UPDATE SET value=$1,version=settings.version+1 RETURNING version",[value])).rows[0];await audit(db,user,'crm_config','leads',null,{version:row.version});return {value,version:row.version};});
}
export const crmContactSchema=z.object({version:z.number().int().positive(),requestId:uuid,channel:z.enum(['Ligação','WhatsApp','E-mail','Reunião','Outro']),result:z.enum(['Sem resposta','Respondeu','Pediu retorno','Reunião marcada','Sem interesse']),note:z.string().trim().min(1).max(10000),date:z.iso.date(),nextStep:z.string().trim().max(2000),dueDate:z.union([z.iso.date(),z.literal('')])}).strict();
export async function registerCRMContact(user,id,input){
 authorize(user,'leads',true);const data=crmContactSchema.parse(input);if(data.date>localToday())fail(422,'O contato não pode estar no futuro.');if(data.nextStep&&!data.dueDate)fail(422,'Defina a data do próximo passo.');
 return transaction(async db=>{const lead=unpack(await getRecord(db,user,'leads',id,true));
  if((await db.query("SELECT id FROM audit_log WHERE resource='leads' AND record_id=$1 AND action='crm_contact' AND detail->>'requestId'=$2 LIMIT 1",[id,data.requestId])).rowCount)return lead;
  if(lead.version!==data.version)fail(409,'A oportunidade mudou. Reabra antes de registrar o contato.');
  const row=await saveRecord(db,user,'leads',{...editable('leads',lead),lastContact:data.date>String(lead.lastContact||'')?data.date:lead.lastContact,nextStep:data.nextStep,dueDate:data.dueDate},lead.id,lead.version);
  const {version,...detail}=data;await audit(db,user,'crm_contact','leads',id,detail);return row;
 });
}
export async function convertCRMClient(user,id,input){
 authorize(user,'leads',true);authorize(user,'clients',true);const data=z.object({version:z.number().int().positive()}).strict().parse(input);
 return transaction(async db=>{const lead=unpack(await getRecord(db,user,'leads',id,true));
  if(lead.convertedClientId){const existing=await getRecord(db,user,'clients',lead.convertedClientId);return {clientId:existing.id,alreadyConverted:true};}
  if(lead.version!==data.version)fail(409,'A oportunidade mudou. Reabra antes de converter.');
  if(!clientScope(user).all)fail(403,'A criação de um cliente a partir do CRM exige acesso a todos os clientes.');
  await db.query('SELECT pg_advisory_xact_lock(884511)');
  const email=String(lead.email||'').trim().toLocaleLowerCase(),document=String(lead.document||'').replace(/\D/g,'');
  // Never silently merge an unrelated company by name alone.
  const duplicate=(await db.query("SELECT id FROM m_clients WHERE ($1<>'' AND lower(data->>'email')=$1) OR ($2<>'' AND regexp_replace(data->>'document','[^0-9]','','g')=$2) LIMIT 1",[email,document])).rows[0];
  if(duplicate)fail(409,'Já existe um cliente com este e-mail ou documento. Confira a ficha em Clientes antes de converter.');
  const client=await saveRecord(db,user,'clients',{title:lead.company||lead.title,status:'Ativo',contact:lead.contact||'',email:lead.email||'',phone:lead.phone||'',document:lead.document||'',address:lead.address||'',segment:lead.segment||'',monthlyFee:lead.amount||0,since:localToday()});
  await db.query("UPDATE m_leads SET data=jsonb_set(data,'{convertedClientId}',to_jsonb($2::text)),version=version+1,updated_at=now() WHERE id=$1",[lead.id,client.id]);
  await audit(db,user,'crm_convert_client','leads',lead.id,{clientId:client.id});return {clientId:client.id,alreadyConverted:false};
 });
}
export async function crmReport(user,query={}){
 authorize(user,'leads');const {from,to}=z.object({from:z.iso.date(),to:z.iso.date()}).strict().parse({from:query.from||localToday().slice(0,7)+'-01',to:query.to||localToday()});if(from>to)fail(422,'O início deve ser anterior ao fim.');
 const leads=await listRecords(user,'leads',{all:true});const ids=leads.map(x=>x.id);
 const events=ids.length?(await pool.query("SELECT id,record_id AS \"leadId\",user_id AS \"userId\",action,detail,created_at AS \"createdAt\" FROM audit_log WHERE resource='leads' AND record_id=ANY($1::uuid[]) AND action IN ('crm_contact','crm_stage') AND CASE WHEN action='crm_contact' THEN (detail->>'date')::date ELSE (created_at AT TIME ZONE 'America/Sao_Paulo')::date END BETWEEN $2::date AND $3::date ORDER BY created_at,id",[ids,from,to])).rows:[];
 return {from,to,leads,events};
}
export function installCRM(app){
 app.get('/api/crm/config',async(req,res)=>res.json(await getCRMConfig(req.user)));
 app.put('/api/crm/config',async(req,res)=>res.json(await saveCRMConfig(req.user,req.body)));
 app.get('/api/crm/report',async(req,res)=>res.json(await crmReport(req.user,req.query)));
 app.post('/api/crm/leads/:id/contact',async(req,res)=>res.json(await registerCRMContact(req.user,req.params.id,req.body)));
 app.post('/api/crm/leads/:id/convert-client',async(req,res)=>res.json(await convertCRMClient(req.user,req.params.id,req.body)));
}

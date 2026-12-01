import {createHash,randomBytes} from 'node:crypto';
import {pool} from './db.js';
import {cookie,fail,digest} from './security.js';
import {sealSecret,openSecret} from './secretStore.js';
import {authorize,getRecord} from './records.js';
import {unpack} from './db.js';
import {agendaRange,googleEventId,readGoogleAgenda,taskReadScope} from './googleAgendaRead.js';

const root='https://www.googleapis.com/auth/';
const scopes={
 drive:[root+'drive.file'],
 calendar:[root+'calendar.calendarlist.readonly',root+'calendar.events.owned']
};
const config=service=>({
 client_id:process.env['GOOGLE_'+service.toUpperCase()+'_CLIENT_ID'],
 client_secret:process.env['GOOGLE_'+service.toUpperCase()+'_CLIENT_SECRET'],
 redirect_uri:process.env.GOOGLE_OAUTH_REDIRECT_URI
});
const configured=c=>Object.values(c).every(Boolean);
const tokenEndpoint='https://oauth2.googleapis.com/token';
const exchange=(c,values)=>fetch(tokenEndpoint,{
 method:'POST',body:new URLSearchParams({client_id:c.client_id,client_secret:c.client_secret,...values}),
 signal:AbortSignal.timeout(12000)
});
const secretContext=(id,service)=>`google:${id}:${service}`;
const settings='/app/configuracoes?aba=Integrações';
const agenda='/app/agenda?googleAgenda=1';
const stateHash=(req,state)=>digest(state+':'+cookie(req));
export {config as googleConfig,configured as googleConfigured,exchange as googleExchange,scopes as googleScopes,stateHash as googleStateHash};
export const agencyDriveContext='google:agency:drive';
// Situação do Drive da agência (conta Google única, conectada por um administrador).
export async function agencyDriveStatus(){
 const row=(await pool.query('SELECT email,connected_at,needs_reconnect FROM agency_google_drive WHERE id')).rows[0];
 return {configured:configured(config('drive')),connected:!!row,expired:!!row?.needs_reconnect,email:row?.email||null,rootName:row?'88MarkPro':null,connectedAt:row?.connected_at||null};
}

async function accessToken(userId,service){
 const row=(await pool.query('SELECT refresh_cipher,google_sub FROM google_connections WHERE user_id=$1 AND service=$2',[userId,service])).rows[0];
 if(!row)fail(409,'Conecte sua conta Google em Configurações → Integrações.');
 const c=config(service);
 if(!configured(c))fail(503,'As credenciais Google ainda não estão configuradas.');
 const refresh_token=await openSecret(row.refresh_cipher,secretContext(userId,service));
 const response=await exchange(c,{refresh_token,grant_type:'refresh_token'});
 const result=await response.json();
 if(result.error==='invalid_grant'){
  await pool.query('UPDATE google_connections SET needs_reconnect=true WHERE user_id=$1 AND service=$2 AND refresh_cipher=$3',[userId,service,row.refresh_cipher]);
  fail(409,'Reconecte sua conta Google antes de continuar.');
 }
 if(!response.ok||!result.access_token)fail(502,'O Google não renovou o acesso.');
 return {token:result.access_token,subject:row.google_sub};
}

export function installGoogleIntegration(app){
 app.get('/api/integrations/google',async(req,res)=>{
  const {rows}=await pool.query('SELECT service,email,connected_at,needs_reconnect,tasks_enabled FROM google_connections WHERE user_id=$1',[req.user.id]);
  res.json({...Object.fromEntries(Object.keys(scopes).map(service=>[service,{
   configured:configured(config(service)),connection:rows.find(row=>row.service===service)||null
  }])),agencyDrive:await agencyDriveStatus()});
 });
 app.post('/api/integrations/google/:service/start',async(req,res)=>{
  const {service}=req.params;
  if(!Object.hasOwn(scopes,service))fail(404,'Integração desconhecida.');
  if(req.user.role==='viewer')fail(403,'Seu perfil é somente leitura.');
  const c=config(service);
  if(!configured(c))fail(503,'O OAuth desta integração ainda não está configurado.');
  const state=randomBytes(32).toString('base64url'),verifier=randomBytes(48).toString('base64url');
  const previous=service==='calendar'?(await pool.query("SELECT tasks_enabled FROM google_connections WHERE user_id=$1 AND service='calendar'",[req.user.id])).rows[0]:null;
  const tasksRequested=service==='calendar'&&(req.body?.tasks===true||previous?.tasks_enabled===true);
  const returnToAgenda=service==='calendar'&&req.body?.returnTo==='agenda';
  await pool.query('DELETE FROM google_oauth_attempts WHERE expires_at<=now()');
  await pool.query(`INSERT INTO google_oauth_attempts(state_hash,user_id,service,verifier,expires_at,tasks_requested,return_to_agenda)
   VALUES($1,$2,$3,$4,now()+interval '10 minutes',$5,$6)`,[stateHash(req,state),req.user.id,service,verifier,tasksRequested,returnToAgenda]);
  const query=new URLSearchParams({
   client_id:c.client_id,redirect_uri:c.redirect_uri,response_type:'code',state,
   code_challenge:createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'S256',
   scope:['openid','email',...scopes[service],...(tasksRequested?[taskReadScope]:[])].join(' '),access_type:'offline',prompt:'consent'
  });
  res.json({url:'https://accounts.google.com/o/oauth2/v2/auth?'+query});
 });
 app.get('/api/integrations/google/callback',async(req,res)=>{
  const {state,code}=req.query;
  if(typeof state!=='string'||state.length>128)return res.redirect(settings+'&google=invalid');
  const attempt=(await pool.query(`DELETE FROM google_oauth_attempts
   WHERE state_hash=$1 AND user_id=$2 AND expires_at>now() RETURNING service,verifier,tasks_requested,return_to_agenda,for_agency`,[stateHash(req,state),req.user.id])).rows[0];
  if(!attempt)return res.redirect(settings+'&google=invalid');
  const destination=attempt.return_to_agenda?agenda:settings;
  if(typeof code!=='string')return res.redirect(destination+'&google=cancelled');
  try{
   const c=config(attempt.service);
   const response=await exchange(c,{code,redirect_uri:c.redirect_uri,code_verifier:attempt.verifier,grant_type:'authorization_code'});
   if(!response.ok)return res.redirect(destination+'&google=failed');
   const token=await response.json();
   if(!token.refresh_token||!scopes[attempt.service].every(scope=>(token.scope||'').split(' ').includes(scope)))
    return res.redirect(destination+'&google=scope');
   const profile=await fetch('https://openidconnect.googleapis.com/v1/userinfo',{
    headers:{Authorization:'Bearer '+token.access_token},signal:AbortSignal.timeout(12000)
   });
   if(!profile.ok)return res.redirect(destination+'&google=failed');
   const identity=await profile.json();
   if(!identity.sub||!identity.email_verified)return res.redirect(destination+'&google=failed');
   if(attempt.for_agency){
    // Conta Google da agência: só administrador conclui, e o app cria a própria pasta raiz.
    if(req.user.role!=='admin')return res.redirect(settings+'&google=failed');
    const sealed=await sealSecret(token.refresh_token,agencyDriveContext);
    const previous=(await pool.query('SELECT google_sub,root_folder_id FROM agency_google_drive WHERE id')).rows[0];
    let rootId=previous?.google_sub===identity.sub?previous.root_folder_id:null;
    if(!rootId){
     const created=await fetch('https://www.googleapis.com/drive/v3/files?fields=id&supportsAllDrives=true',{method:'POST',
      headers:{Authorization:'Bearer '+token.access_token,'Content-Type':'application/json'},body:JSON.stringify({name:'88MarkPro',mimeType:'application/vnd.google-apps.folder'}),signal:AbortSignal.timeout(12000)});
     if(!created.ok)return res.redirect(settings+'&google=failed');
     rootId=(await created.json()).id;
    }
    await pool.query(`INSERT INTO agency_google_drive(id,google_sub,email,refresh_cipher,root_folder_id,connected_by) VALUES(true,$1,$2,$3,$4,$5)
     ON CONFLICT(id) DO UPDATE SET google_sub=excluded.google_sub,email=excluded.email,refresh_cipher=excluded.refresh_cipher,root_folder_id=excluded.root_folder_id,
     connected_by=excluded.connected_by,connected_at=now(),needs_reconnect=false`,[identity.sub,identity.email,sealed,rootId,req.user.id]);
    await pool.query("INSERT INTO audit_log(user_id,action,resource,detail) VALUES($1,'connected','agency_google_drive',$2)",[req.user.id,{email:identity.email}]);
    return res.redirect(settings+'&google=agency_connected');
   }
   const encrypted=await sealSecret(token.refresh_token,secretContext(req.user.id,attempt.service));
   const tasksEnabled=attempt.tasks_requested&&(token.scope||'').split(' ').includes(taskReadScope);
   await pool.query(`INSERT INTO google_connections(user_id,service,google_sub,email,refresh_cipher,tasks_enabled)
    VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(user_id,service) DO UPDATE SET
    google_sub=excluded.google_sub,email=excluded.email,refresh_cipher=excluded.refresh_cipher,
    connected_at=now(),needs_reconnect=false,tasks_enabled=excluded.tasks_enabled`,[req.user.id,attempt.service,identity.sub,identity.email,encrypted,tasksEnabled]);
   return res.redirect(destination+'&google='+(attempt.tasks_requested&&!tasksEnabled?'tasks_scope':'connected'));
  }catch{return res.redirect(destination+'&google=failed');}
 });
 app.delete('/api/integrations/google/:service',async(req,res)=>{
  const {service}=req.params;
  if(!Object.hasOwn(scopes,service))fail(404,'Integração desconhecida.');
  const row=(await pool.query('SELECT refresh_cipher FROM google_connections WHERE user_id=$1 AND service=$2',[req.user.id,service])).rows[0];
  if(row){
   const token=await openSecret(row.refresh_cipher,secretContext(req.user.id,service));
   const response=await fetch('https://oauth2.googleapis.com/revoke',{
    method:'POST',body:new URLSearchParams({token}),signal:AbortSignal.timeout(12000)
   });
   if(!response.ok&&response.status!==400)fail(502,'O Google não confirmou a revogação. Tente novamente.');
   await pool.query('DELETE FROM google_connections WHERE user_id=$1 AND service=$2 AND refresh_cipher=$3',[req.user.id,service,row.refresh_cipher]);
  }
  res.json({ok:true});
 });
 app.get('/api/integrations/google/calendar/agenda',async(req,res)=>{
  authorize(req.user,'events');
  const range=agendaRange(req.query);
  res.set('Cache-Control','no-store');
  const connection=(await pool.query("SELECT tasks_enabled,needs_reconnect FROM google_connections WHERE user_id=$1 AND service='calendar'",[req.user.id])).rows[0];
  if(!connection||!configured(config('calendar')))return res.json({connected:false});
  if(connection.needs_reconnect)fail(409,'Reconecte sua conta Google para atualizar a agenda.');
  const {token,subject}=await accessToken(req.user.id,'calendar');
  const local=(await pool.query('SELECT id FROM m_events')).rows;
  const localExports=new Set(local.map(item=>googleEventId(subject,item.id)));
  const result=await readGoogleAgenda({token,tasksEnabled:connection.tasks_enabled,range,localExports});
  res.json({connected:true,...result});
 });
 app.post('/api/integrations/google/calendar/events/:id',async(req,res)=>{
  authorize(req.user,'events',true);
  const event=unpack(await getRecord(pool,req.user,'events',req.params.id));
  if(event.status==='Cancelada'||(event.recurrence&&event.recurrence!=='Nenhuma'))
   fail(422,'Este envio está disponível para atividades únicas e ativas.');
  const {token,subject}=await accessToken(req.user.id,'calendar');
  const id=googleEventId(subject,event.id);
  const endpoint='https://www.googleapis.com/calendar/v3/calendars/primary/events';
  const payload={
   summary:event.title,start:{dateTime:event.startAt},end:{dateTime:event.endAt},
   location:event.location||''
  };
  const send=(url,method,body)=>fetch(url+'?sendUpdates=none',{
   method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
   body:JSON.stringify(body),signal:AbortSignal.timeout(12000)
  });
  let result=await send(endpoint,'POST',{id,...payload});
  if(result.status===409)result=await send(endpoint+'/'+id,'PATCH',payload);
  if(!result.ok)fail(502,'O Google Agenda não confirmou o envio da atividade.');
  const saved=await result.json();
  res.json({synced:true,url:saved.htmlLink});
 });
 app.post('/api/integrations/google/drive/picker',async(req,res)=>{
  authorize(req.user,'tasks',true);
  const key=process.env.GOOGLE_PICKER_API_KEY,project=process.env.GOOGLE_PICKER_PROJECT_NUMBER;
  if(!key||!project)fail(503,'O seletor Google Drive ainda não está configurado.');
  const {token}=await accessToken(req.user.id,'drive');
  res.set('Cache-Control','no-store').json({token,key,project});
 });
 app.post('/api/integrations/google/drive/file',async(req,res)=>{
  authorize(req.user,'tasks',true);
  const id=req.body?.id;
  if(typeof id!=='string'||!/^[A-Za-z0-9_-]{1,180}$/.test(id))fail(422,'Arquivo inválido.');
  const {token}=await accessToken(req.user.id,'drive');
  const result=await fetch('https://www.googleapis.com/drive/v3/files/'+id+'?supportsAllDrives=true&fields=name,webViewLink,trashed',{
   headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(12000)
  });
  if(!result.ok)fail(422,'O arquivo não está disponível para esta conta.');
  const file=await result.json(),url=URL.parse(file.webViewLink||'');
  if(file.trashed||url?.protocol!=='https:'||!['docs.google.com','drive.google.com'].includes(url.hostname))
   fail(422,'Este arquivo não tem um link de abertura válido.');
  res.json({name:file.name,url:url.href});
 });
}

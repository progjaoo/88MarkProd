// Social · conexão do Instagram sem Página do Facebook. Dois caminhos, na ordem:
// 1) login unificado da Meta (INSTAGRAM_CONFIG_ID), o recomendado para apps novos;
// 2) Instagram API with Instagram Login (INSTAGRAM_APP_ID e INSTAGRAM_APP_SECRET), se o painel o oferecer.
// O cliente entra com a conta profissional dele; o token (60 dias) fica cifrado na conta e é renovado pelo agendador.
import {randomBytes,randomUUID} from 'node:crypto';
import {z} from 'zod';
import {pool,transaction} from './db.js';
import {cookie,digest,fail} from './security.js';
import {sealSecret} from './secretStore.js';
import {authorize} from './records.js';
import {clientScope} from '../shared/permissions.js';
import {GraphError,graphGet,instagramConfig,instagramConfigured,instagramContext,metaConfigured,openMetaPageToken,pageContext,unifiedConfig} from './socialMeta.js';

const scopesAsked=['instagram_business_basic','instagram_business_content_publish','instagram_business_manage_comments','instagram_business_manage_insights'];
// As permissões deste login têm outro nome; guardamos o equivalente para as mesmas regras valerem nos dois caminhos.
const equivalent={instagram_business_basic:'instagram_basic',instagram_business_content_publish:'instagram_content_publish',instagram_business_manage_comments:'instagram_manage_comments',instagram_business_manage_insights:'instagram_manage_insights'};
const back='/app/social?aba=contas&meta=';
const stateHash=(req,state)=>digest(state+':'+cookie(req));

async function exchangeCode(c,code){
 let response;
 try{response=await fetch('https://api.instagram.com/oauth/access_token',{method:'POST',body:new URLSearchParams({client_id:c.appId,client_secret:c.appSecret,grant_type:'authorization_code',redirect_uri:c.redirectUri,code}),signal:AbortSignal.timeout(15000)});}
 catch{throw new GraphError(502,0,'O Instagram não respondeu.');}
 const body=await response.json().catch(()=>({})),data=Array.isArray(body.data)?body.data[0]:body;
 if(!response.ok||!data?.access_token||!data.user_id)throw new GraphError(502,0,'O Instagram não confirmou o login.');
 // A documentação mostra texto separado por vírgula; lista também é aceita.
 const granted=Array.isArray(data.permissions)?data.permissions:String(data.permissions||'').split(/[\s,]+/);
 return {token:String(data.access_token),userId:String(data.user_id),granted:granted.filter(Boolean).map(String)};
}

/** Login unificado: guarda as contas do Instagram que o cliente compartilhou; a equipe confirma no seletor quais ficam. */
async function finishUnified(req,attempt,code){
 const c=unifiedConfig();
 // A etapa vai para o log; a mensagem da Meta vai sem segredo nem token.
 const step=async(name,fn)=>{try{return await fn();}catch(e){if(e instanceof GraphError)e.step=name;throw e;}};
 // O redirect_uri precisa ser o mesmo do diálogo: sem ele a Meta recusou o código (100).
 const {access_token:token}=await step('troca do código',()=>graphGet(c,'/oauth/access_token',{client_id:c.appId,client_secret:c.appSecret,redirect_uri:c.redirectUri,code}));
 if(!token)throw new GraphError(502,0,'A Meta não devolveu o acesso.');
 const debug=(await step('permissões',()=>graphGet(c,'/debug_token',{input_token:token,access_token:c.appId+'|'+c.appSecret}))).data||{},scopes=(debug.scopes||[]).map(String);
 if(!scopes.includes('instagram_basic'))return back+'scope';
 const me=await step('portfólio',()=>graphGet(c,'/me',{fields:'client_business_id'},token));
 const accounts=[];let after='';
 for(let i=0;i<5;i++){
  const page=await step('contas',()=>graphGet(c,'/me/assigned_instagram_accounts',{fields:'id,username',limit:100,...(after?{after}:{})},token));
  accounts.push(...(page.data||[]));after=page.paging?.next?page.paging.cursors?.after||'':'';if(!after)break;
 }
 // Cada Instagram entra como um ativo próprio: o token vale para a conta, sem Página.
 const assets=[];
 for(const a of accounts)if(/^\d{1,40}$/.test(String(a.id)))assets.push({id:String(a.id),kind:'instagram',name:String(a.username||'Instagram'),tasks:[],pictureUrl:'',tokenCipher:await sealSecret(token,pageContext(a.id)),instagram:{id:String(a.id),username:String(a.username||''),name:String(a.username||'Instagram'),pictureUrl:'',followers:null}});
 const expires=Number(debug.expires_at)>0?new Date(Number(debug.expires_at)*1000):null;
 const id=await transaction(async db=>{
  const row=(await db.query(`INSERT INTO social_connections(id,provider,client_id,external_user_id,name,scopes,expires_at,assets,created_by) VALUES($1,'meta',$2,$3,$4,$5,$6,$7,$8)
   ON CONFLICT(provider,client_id,external_user_id) DO UPDATE SET scopes=excluded.scopes,expires_at=excluded.expires_at,assets=excluded.assets,created_by=excluded.created_by,updated_at=now() RETURNING id`,[randomUUID(),attempt.client_id,String(me.client_business_id||me.id),'Instagram',scopes,expires,JSON.stringify(assets),req.user.id])).rows[0];
  for(const a of assets)await db.query("UPDATE social_accounts SET encrypted_credentials=$3,status='Conectada',last_error='' WHERE connection_id=$1 AND network='Instagram' AND provider_id=$2",[row.id,a.id,JSON.stringify({pageTokenCipher:a.tokenCipher,pageId:a.id,unified:true})]);
  await db.query("INSERT INTO audit_log(user_id,action,resource,detail) VALUES($1,'connected','social_connections',$2)",[req.user.id,{provider:'instagram',clientId:attempt.client_id,accounts:assets.length}]);
  return row.id;
 });
 return back+'connected&conexao='+id;
}

/** Renova os tokens perto do vencimento: uma conexão por passagem, no máximo uma tentativa a cada 6 horas. */
export async function refreshInstagramTokens(){
 const c=instagramConfig();if(!instagramConfigured(c))return {refreshed:0};
 const conn=(await pool.query(`UPDATE social_connections SET updated_at=now() WHERE id=(SELECT id FROM social_connections WHERE provider='instagram' AND expires_at<now()+interval '20 days' AND updated_at<now()-interval '6 hours' AND EXISTS(SELECT 1 FROM social_accounts a WHERE a.connection_id=social_connections.id AND a.status='Conectada') ORDER BY expires_at LIMIT 1 FOR UPDATE SKIP LOCKED) RETURNING id`)).rows[0];
 if(!conn)return {refreshed:0};
 const account=(await pool.query("SELECT * FROM social_accounts WHERE connection_id=$1 AND status='Conectada' LIMIT 1",[conn.id])).rows[0];
 if(!account)return {refreshed:0};
 try{
  const out=await graphGet({...c,version:''},'/refresh_access_token',{grant_type:'ig_refresh_token'},await openMetaPageToken(account));
  if(!out.access_token)throw new GraphError(502,0,'O Instagram não renovou o acesso.');
  await transaction(async db=>{
   await db.query('UPDATE social_accounts SET encrypted_credentials=$2 WHERE id=$1',[account.id,JSON.stringify({instagramTokenCipher:await sealSecret(out.access_token,instagramContext(account.provider_id))})]);
   await db.query('UPDATE social_connections SET expires_at=$2 WHERE id=$1',[conn.id,new Date(Date.now()+(Number(out.expires_in)||5184000)*1000)]);
  });
  return {refreshed:1};
 }catch(error){
  if(error?.code===190)await pool.query("UPDATE social_accounts SET status='Reconectar',last_error='O acesso do Instagram venceu. Conecte de novo.' WHERE id=$1",[account.id]);
  else throw error;
  return {refreshed:0};
 }
}

export function installSocialInstagram(app){
 const assertClient=async(user,clientId)=>{
  const scope=clientScope(user);
  if(!scope.all&&!scope.clientIds.includes(clientId))fail(404,'Cliente não encontrado.');
  if(!(await pool.query('SELECT 1 FROM m_clients WHERE id=$1',[clientId])).rowCount)fail(404,'Cliente não encontrado.');
 };
 app.post('/api/social/oauth/instagram/start',async(req,res)=>{
  authorize(req.user,'socialPosts',true);
  const {clientId}=z.object({clientId:z.uuid()}).strict().parse(req.body);
  await assertClient(req.user,clientId);
  const c=instagramConfig(),u=unifiedConfig(),unified=metaConfigured(u);
  if(!unified&&!instagramConfigured(c))fail(503,'O login do Instagram ainda não está configurado no servidor.');
  const state=randomBytes(32).toString('base64url');
  await pool.query('DELETE FROM social_oauth_states WHERE expires_at<=now()');
  await pool.query("INSERT INTO social_oauth_states(state_hash,user_id,client_id,provider,mode,expires_at) VALUES($1,$2,$3,'instagram',$4,now()+interval '10 minutes')",[stateHash(req,state),req.user.id,clientId,unified?'unified':'direct']);
  // prompt=login: mostra sempre as duas entradas (Instagram e Facebook), mesmo com alguém logado no navegador.
  if(unified)return res.json({url:`https://www.facebook.com/${u.version}/dialog/oauth?`+new URLSearchParams({client_id:u.appId,config_id:u.configId,redirect_uri:u.redirectUri,response_type:'code',override_default_response_type:'true',prompt:'login',state})});
  // force_reauth: abre sempre a tela de entrada, para o cliente usar a conta dele e não a que estiver logada.
  const query=new URLSearchParams({client_id:c.appId,redirect_uri:c.redirectUri,response_type:'code',scope:scopesAsked.join(','),state,force_reauth:'true',enable_fb_login:'false'});
  res.json({url:'https://www.instagram.com/oauth/authorize?'+query});
 });
 app.get('/api/social/oauth/instagram/callback',async(req,res)=>{
  const {state,code,error}=req.query;
  if(typeof state!=='string'||state.length>128)return res.redirect(back+'invalid');
  const attempt=(await pool.query("DELETE FROM social_oauth_states WHERE state_hash=$1 AND user_id=$2 AND provider='instagram' AND expires_at>now() RETURNING client_id,mode",[stateHash(req,state),req.user.id])).rows[0];
  if(!attempt)return res.redirect(back+'invalid');
  if(error||typeof code!=='string'||!code)return res.redirect(back+'cancelled');
  const c=instagramConfig();
  try{
   authorize(req.user,'socialPosts',true);await assertClient(req.user,attempt.client_id);
   if(attempt.mode==='unified')return res.redirect(await finishUnified(req,attempt,code));
   const short=await exchangeCode(c,code.replace(/#_$/,''));
   if(!short.granted.includes('instagram_business_basic'))return res.redirect(back+'scope');
   const long=await graphGet({...c,version:''},'/access_token',{grant_type:'ig_exchange_token',client_secret:c.appSecret},short.token);
   if(!long.access_token)throw new GraphError(502,0,'O Instagram não devolveu o acesso longo.');
   const me=await graphGet(c,'/me',{fields:'user_id,username,name,profile_picture_url'},long.access_token),providerId=String(me.user_id||'');
   if(!/^\d{1,40}$/.test(providerId))throw new GraphError(502,0,'O Instagram não informou a conta.');
   const scopes=short.granted.map(s=>equivalent[s]||s),expires=new Date(Date.now()+(Number(long.expires_in)||5184000)*1000);
   const credentials=JSON.stringify({instagramTokenCipher:await sealSecret(long.access_token,instagramContext(providerId))});
   const taken=await transaction(async db=>{
    const old=(await db.query("SELECT * FROM social_accounts WHERE network='Instagram' AND provider_id=$1 FOR UPDATE",[providerId])).rows[0];
    if(old&&old.client_id!==attempt.client_id)return true;
    const conn=(await db.query(`INSERT INTO social_connections(id,provider,client_id,external_user_id,name,scopes,expires_at,created_by) VALUES($1,'instagram',$2,$3,$4,$5,$6,$7)
      ON CONFLICT(provider,client_id,external_user_id) DO UPDATE SET name=excluded.name,scopes=excluded.scopes,expires_at=excluded.expires_at,updated_at=now() RETURNING id`,[randomUUID(),attempt.client_id,short.userId,String(me.username||''),scopes,expires,req.user.id])).rows[0].id;
    const values=[String(me.name||me.username||'Instagram'),String(me.username||''),String(me.profile_picture_url||''),credentials,conn];
    if(old)await db.query("UPDATE social_accounts SET name=$2,username=$3,picture_url=$4,encrypted_credentials=$5,connection_id=$6,page_id=NULL,status='Conectada',last_error='',capabilities='{}' WHERE id=$1",[old.id,...values]);
    else await db.query("INSERT INTO social_accounts(id,client_id,network,provider_id,name,username,picture_url,encrypted_credentials,connection_id,created_by,status,capabilities) VALUES($1,$2,'Instagram',$3,$4,$5,$6,$7,$8,$9,'Conectada','{}')",[randomUUID(),attempt.client_id,providerId,...values,req.user.id]);
    await db.query("INSERT INTO audit_log(user_id,action,resource,detail) VALUES($1,'connected','social_accounts',$2)",[req.user.id,{provider:'instagram',clientId:attempt.client_id}]);
    return false;
   });
   return res.redirect(back+(taken?'taken':'instagram'));
  }catch(e){console.error('Login do Instagram:',e instanceof GraphError?[e.step||'',e.code,e.status,e.message.replace(/[A-Za-z0-9_|.-]{25,}/g,'[oculto]')].join(' '):e.name);return res.redirect(back+'failed');}
 });
}

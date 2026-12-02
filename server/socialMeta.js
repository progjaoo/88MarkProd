// Social · conexão com a Meta (Instagram e Facebook) pelo Login do Facebook para Empresas.
// Plano: plans/PLANO_SOCIAL_META_2026-12-01.md. Fase 1: autorização, descoberta de Páginas e Instagram,
// escolha dos ativos por cliente, verificação e desconexão. Tokens só no servidor, cifrados (AES-256-GCM).
import {createHmac,randomBytes,randomUUID,timingSafeEqual} from 'node:crypto';
import express from 'express';
import {z} from 'zod';
import {pool,transaction} from './db.js';
import {cookie,digest,fail} from './security.js';
import {sealSecret,openSecret} from './secretStore.js';
import {authorize,audit} from './records.js';
import {clientScope} from '../shared/permissions.js';

// Permissões por fase (referência: documentação oficial da Meta lida em 01/12/2026).
export const metaPermissions={
 connect:['pages_show_list','business_management','instagram_basic','pages_read_engagement'],
 publish:['instagram_content_publish','pages_manage_posts'],
 metrics:['instagram_manage_insights','read_insights'],
 comments:['instagram_manage_comments','pages_manage_engagement','pages_read_user_content','pages_manage_metadata'],
};
export function metaConfig(){
 const version=process.env.META_GRAPH_VERSION||'';
 return {appId:process.env.META_APP_ID||'',appSecret:process.env.META_APP_SECRET||'',configId:process.env.META_CONFIG_ID||'',
  redirectUri:process.env.META_REDIRECT_URI||'',version:/^v\d{1,3}\.\d$/.test(version)?version:'v27.0'};
}
/** Login do próprio Instagram: outro app ID, outro segredo e outro servidor da API. */
export function instagramConfig(){
 const origin=String(process.env.PUBLIC_ORIGIN||'').replace(/\/$/,'');
 return {appId:process.env.INSTAGRAM_APP_ID||'',appSecret:process.env.INSTAGRAM_APP_SECRET||'',redirectUri:origin?origin+'/api/social/oauth/instagram/callback':'',
  version:metaConfig().version,host:'https://graph.instagram.com'};
}
/** Login unificado: mesmo app e segredo da Meta, outra configuração; o cliente entra com o Instagram ou o Facebook, sem Página. */
export function unifiedConfig(){const c=metaConfig();return {...c,configId:process.env.INSTAGRAM_CONFIG_ID||'',redirectUri:instagramConfig().redirectUri};}
export const instagramConfigured=c=>Boolean(c.appId&&c.appSecret&&c.redirectUri);
export const socialConfigured=()=>metaConfigured(metaConfig())||instagramConfigured(instagramConfig());
/** Configuração da API desta conta, conforme o login usado para conectá-la; null se o servidor não a tem. */
export function accountConfig(account){
 if(account?.encrypted_credentials?.instagramTokenCipher){const c=instagramConfig();return instagramConfigured(c)?c:null;}
 const c=metaConfig();return metaConfigured(c)?c:null;
}
export const instagramContext=id=>'social:instagram:'+id;
export const metaConfigured=c=>Boolean(c.appId&&c.appSecret&&c.configId&&c.redirectUri);
const settingsPage='/app/social?aba=contas';
const stateHash=(req,state)=>digest(state+':'+cookie(req));
const connContext=id=>'social:meta:connection:'+id;
export const pageContext=id=>'social:meta:page:'+id;
const apiBase=c=>(c.host||'https://graph.facebook.com')+(c.version?'/'+c.version:'');
// appsecret_proof vale para o token da Página; o login do Instagram não usa.
const proof=(c,token)=>c.host?{}:{appsecret_proof:createHmac('sha256',c.appSecret).update(token).digest('hex')};
const graphId=z.string().regex(/^\d{1,40}$/,'Identificador inválido.');

/** Erro da Graph API sem token nem segredo: só código e mensagem curta. */
export class GraphError extends Error{constructor(status,code,message,uncertain=false){super(message);this.status=status;this.code=code;this.uncertain=uncertain;}}
export async function graphGet(c,path,params={},token=''){
 const url=new URL(apiBase(c)+path);
 for(const [k,v] of Object.entries(params))url.searchParams.set(k,String(v));
 if(token)for(const [k,v] of Object.entries({access_token:token,...proof(c,token)}))url.searchParams.set(k,v);
 let response;
 try{response=await fetch(url,{signal:AbortSignal.timeout(15000)});}catch{throw new GraphError(502,0,'A Meta não respondeu. Tente de novo.');}
 const body=await response.json().catch(()=>({}));
 if(!response.ok||body.error){const e=body.error||{};throw new GraphError(response.status||502,Number(e.code)||0,String(e.message||'A Meta recusou a solicitação.').slice(0,200));}
 return body;
}
export async function graphPost(c,path,params={},token=''){
 const url=new URL(apiBase(c)+path);
 const body=new URLSearchParams();
 for(const [k,v] of Object.entries(params))if(v!==undefined&&v!==null)body.set(k,String(v));
 if(token)for(const [k,v] of Object.entries({access_token:token,...proof(c,token)}))body.set(k,v);
 let response;
 try{response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body,signal:AbortSignal.timeout(30000)});}
 catch{throw new GraphError(502,0,'A Meta não respondeu. O resultado desta publicação é incerto.',true);}
 const result=await response.json().catch(()=>({}));
 if(!response.ok||result.error){const e=result.error||{};throw new GraphError(response.status||502,Number(e.code)||0,String(e.message||'A Meta recusou a solicitação.').slice(0,200));}
 return result;
}
export async function graphDelete(c,path,token){
 const url=new URL(apiBase(c)+path);
 for(const [k,v] of Object.entries({access_token:token,...proof(c,token)}))url.searchParams.set(k,v);
 let response;
 try{response=await fetch(url,{method:'DELETE',signal:AbortSignal.timeout(15000)});}catch{throw new GraphError(502,0,'A Meta não respondeu. Confira o comentário antes de repetir.',true);}
 const result=await response.json().catch(()=>({}));
 if(!response.ok||result.error){const e=result.error||{};throw new GraphError(response.status||502,Number(e.code)||0,String(e.message||'A Meta recusou a solicitação.').slice(0,200));}
 return result;
}
/** Dados removidos na Meta: nada fica agendado sem conta; o histórico publicado permanece. */
async function releaseTargets(db,accountIds){
 if(accountIds.length)await db.query("UPDATE social_targets SET status='Cancelado',locked_at=NULL,last_error='A autorização foi removida na Meta.',updated_at=now() WHERE account_id=ANY($1::uuid[]) AND status IN ('Agendado','Falhou')",[accountIds]);
}
export async function openMetaPageToken(account){
 const own=account?.encrypted_credentials?.instagramTokenCipher;
 if(own)return openSecret(own,instagramContext(account.provider_id));
 const cipher=account?.encrypted_credentials?.pageTokenCipher;
 if(!cipher)throw new GraphError(401,190,'A autorização foi removida. Conecte de novo.');
 const pageId=String(account.page_id||account.provider_id);
 return openSecret(cipher,pageContext(pageId));
}
/** Estado da conta a partir do erro: 190 = token expirado ou revogado. */
const statusFor=error=>error?.code===190?'Reconectar':'Erro';

async function assertClient(db,user,clientId){
 z.uuid().parse(clientId);
 const scope=clientScope(user);
 if(!scope.all&&!scope.clientIds.includes(clientId))fail(404,'Cliente não encontrado.');
 const row=(await db.query('SELECT id,title FROM m_clients WHERE id=$1',[clientId])).rows[0];
 if(!row)fail(404,'Cliente não encontrado.');
 return row;
}
const visibleClients=user=>{const scope=clientScope(user);return scope.all?null:scope.clientIds;};

/** Lê o signed_request da Meta (cancelar autorização e exclusão de dados), conferindo a assinatura. */
export function parseSignedRequest(value,secret){
 if(typeof value!=='string'||!secret)return null;
 const [sig,payload]=value.split('.');if(!sig||!payload)return null;
 const expected=createHmac('sha256',secret).update(payload).digest();
 let given;try{given=Buffer.from(sig,'base64url');}catch{return null;}
 if(given.length!==expected.length||!timingSafeEqual(given,expected))return null;
 try{const data=JSON.parse(Buffer.from(payload,'base64url').toString('utf8'));return data.algorithm==='HMAC-SHA256'&&data.user_id?data:null;}catch{return null;}
}

/** Descobre Páginas (com o Instagram ligado) que a pessoa autorizou. */
async function discoverAssets(c,userToken){
 const fields='id,name,access_token,tasks,picture{url},instagram_business_account{id,username,name,profile_picture_url,followers_count}';
 const pages=[];let after='';
 for(let i=0;i<5;i++){
  const res=await graphGet(c,'/me/accounts',{fields,limit:100,...(after?{after}:{})},userToken);
  for(const p of res.data||[])pages.push(p);
  after=res.paging?.cursors?.after&&res.paging?.next?res.paging.cursors.after:'';
  if(!after)break;
 }
 const out=[];
 for(const p of pages){
  if(!p.id||!p.access_token)continue;
  const ig=p.instagram_business_account;
  out.push({id:String(p.id),name:String(p.name||'Página'),tasks:Array.isArray(p.tasks)?p.tasks:[],pictureUrl:p.picture?.data?.url||'',tokenCipher:await sealSecret(p.access_token,pageContext(p.id)),
   instagram:ig?.id?{id:String(ig.id),username:String(ig.username||''),name:String(ig.name||ig.username||'Instagram'),pictureUrl:String(ig.profile_picture_url||''),followers:Number(ig.followers_count)||null}:null});
 }
 return out;
}

const publicAccount=row=>({id:row.id,clientId:row.client_id,network:row.network,providerId:row.provider_id,name:row.name,username:row.username||'',pictureUrl:row.picture_url||'',
 status:row.status,capabilities:row.capabilities||{},login:row.encrypted_credentials?.instagramTokenCipher?'instagram':'meta',ownLogin:Boolean(row.encrypted_credentials?.instagramTokenCipher||row.encrypted_credentials?.unified),lastCheckedAt:row.last_checked_at,lastError:row.last_error||'',createdAt:row.created_at,connectedBy:row.connected_by||''});

// Rotas públicas que a Meta chama de servidor para servidor: cancelar autorização e exclusão de dados.
export function installSocialMetaPublic(app,{publicLimit}){
 const form=express.urlencoded({extended:false,limit:'16kb'});
 // O mesmo endereço atende os dois logins; cada um assina com o próprio segredo.
 const signedRequest=req=>{for(const [provider,secret] of [['meta',metaConfig().appSecret],['instagram',instagramConfig().appSecret]]){const data=parseSignedRequest(req.body?.signed_request,secret);if(data)return {...data,provider};}return null;};
 const origin=req=>process.env.PUBLIC_ORIGIN||`${req.protocol}://${req.get('host')}`;
 app.post('/api/social/meta/deauthorize',publicLimit,form,async(req,res)=>{
  const data=signedRequest(req);
  if(!data)fail(400,'Solicitação inválida.');
  await transaction(async db=>{
   const ids=(await db.query('SELECT id FROM social_connections WHERE provider=$2 AND external_user_id=$1',[String(data.user_id),data.provider])).rows.map(r=>r.id);
   if(ids.length){
    await releaseTargets(db,(await db.query('SELECT id FROM social_accounts WHERE connection_id=ANY($1::uuid[])',[ids])).rows.map(r=>r.id));
    await db.query("UPDATE social_accounts SET status='Reconectar',encrypted_credentials='{}'::jsonb,last_error='A autorização foi removida na Meta.' WHERE connection_id=ANY($1::uuid[])",[ids]);
    await db.query("UPDATE social_connections SET token_cipher='',assets='[]'::jsonb,updated_at=now() WHERE id=ANY($1::uuid[])",[ids]);
   }
  });
  res.json({ok:true});
 });
 app.post('/api/social/meta/data-deletion',publicLimit,form,async(req,res)=>{
  const data=signedRequest(req);
  if(!data)fail(400,'Solicitação inválida.');
  const code=randomBytes(12).toString('base64url');
  await transaction(async db=>{
   const ids=(await db.query('SELECT id FROM social_connections WHERE provider=$2 AND external_user_id=$1',[String(data.user_id),data.provider])).rows.map(r=>r.id);
   if(ids.length){
    const accounts=(await db.query('SELECT id FROM social_accounts WHERE connection_id=ANY($1::uuid[])',[ids])).rows.map(r=>r.id);
    await releaseTargets(db,accounts);
    await db.query('UPDATE social_targets SET account_id=NULL WHERE account_id=ANY($1::uuid[])',[accounts]);
    await db.query('DELETE FROM social_accounts WHERE connection_id=ANY($1::uuid[])',[ids]);
    await db.query('DELETE FROM social_connections WHERE id=ANY($1::uuid[])',[ids]);
   }
   await db.query('INSERT INTO social_deletion_requests(code_hash,provider,status) VALUES($1,$2,$3)',[digest(code),data.provider,'Concluída']);
  });
  res.json({url:origin(req)+'/api/public/social/deletion/'+code,confirmation_code:code});
 });
 // Dados públicos da agência para a página de privacidade (/privacidade), exigida pela Meta.
 app.get('/api/public/agency-privacy',publicLimit,async(_req,res)=>{
  const agency=(await pool.query("SELECT value FROM settings WHERE key='agency'")).rows[0]?.value||{};
  res.set('Cache-Control','public, max-age=300').json({name:String(agency.name||'88MarkPro'),email:String(agency.email||'')});
 });
 app.get('/api/public/social/deletion/:code',publicLimit,async(req,res)=>{
  const row=(await pool.query('SELECT status,created_at FROM social_deletion_requests WHERE code_hash=$1',[digest(String(req.params.code))])).rows[0];
  if(!row)fail(404,'Solicitação não encontrada.');
  res.json({status:row.status,requestedAt:row.created_at,message:'Os dados de conexão com a Meta ligados a esta solicitação foram excluídos do 88MarkPro.'});
 });
}

export function installSocialMeta(app){
 app.get('/api/social/config',async(req,res)=>{
  authorize(req.user,'socialPosts');
  const c=metaConfig(),i=instagramConfig();
  res.json({instagram:{configured:metaConfigured(unifiedConfig())||instagramConfigured(i),redirectUri:req.user.role==='admin'?i.redirectUri:undefined,missing:req.user.role==='admin'&&!metaConfigured(unifiedConfig())&&!instagramConfigured(i)?['INSTAGRAM_CONFIG_ID'].filter(k=>!process.env[k]):[]},meta:{configured:metaConfigured(c),version:c.version,redirectUri:req.user.role==='admin'?c.redirectUri:undefined,
   missing:req.user.role==='admin'?['META_APP_ID','META_APP_SECRET','META_CONFIG_ID','META_REDIRECT_URI'].filter(k=>!process.env[k]):undefined,permissions:metaPermissions}});
 });

 app.post('/api/social/oauth/meta/start',async(req,res)=>{
  authorize(req.user,'socialPosts',true);
  const data=z.object({clientId:z.uuid(),mode:z.enum(['meta','facebook'])}).strict().parse(req.body);
  await assertClient(pool,req.user,data.clientId);
  const c=metaConfig();
  if(!metaConfigured(c))fail(503,'A conexão com a Meta ainda não está configurada no servidor.');
  const state=randomBytes(32).toString('base64url');
  await pool.query('DELETE FROM social_oauth_states WHERE expires_at<=now()');
  await pool.query(`INSERT INTO social_oauth_states(state_hash,user_id,client_id,provider,mode,expires_at) VALUES($1,$2,$3,'meta',$4,now()+interval '10 minutes')`,[stateHash(req,state),req.user.id,data.clientId,data.mode]);
  const query=new URLSearchParams({client_id:c.appId,redirect_uri:c.redirectUri,state,config_id:c.configId,response_type:'code',override_default_response_type:'true'});
  res.json({url:`https://www.facebook.com/${c.version}/dialog/oauth?${query}`});
 });

 app.get('/api/social/oauth/meta/callback',async(req,res)=>{
  const {state,code,error}=req.query;
  if(typeof state!=='string'||state.length>128)return res.redirect(settingsPage+'&meta=invalid');
  const attempt=(await pool.query('DELETE FROM social_oauth_states WHERE state_hash=$1 AND user_id=$2 AND expires_at>now() RETURNING client_id,mode',[stateHash(req,state),req.user.id])).rows[0];
  if(!attempt)return res.redirect(settingsPage+'&meta=invalid');
  if(error||typeof code!=='string'||!code)return res.redirect(settingsPage+'&meta=cancelled');
  const c=metaConfig();
  try{
   const short=await graphGet(c,'/oauth/access_token',{client_id:c.appId,redirect_uri:c.redirectUri,client_secret:c.appSecret,code});
   let token=short.access_token,expiresIn=Number(short.expires_in)||0;
   try{const long=await graphGet(c,'/oauth/access_token',{grant_type:'fb_exchange_token',client_id:c.appId,client_secret:c.appSecret,fb_exchange_token:token});if(long.access_token){token=long.access_token;expiresIn=Number(long.expires_in)||0;}}catch{/* mantém o token curto; a tela pede reconexão quando vencer */}
   const me=await graphGet(c,'/me',{fields:'id,name'},token);
   const perms=await graphGet(c,'/me/permissions',{},token);
   const scopes=(perms.data||[]).filter(p=>p.status==='granted').map(p=>String(p.permission));
   if(!metaPermissions.connect.filter(p=>p!=='business_management').every(p=>scopes.includes(p)))return res.redirect(settingsPage+'&meta=scope');
   const assets=await discoverAssets(c,token);
   const id=await transaction(async db=>{
    const existing=(await db.query("SELECT id FROM social_connections WHERE provider='meta' AND client_id=$1 AND external_user_id=$2",[attempt.client_id,String(me.id)])).rows[0];
    const connId=existing?.id||randomUUID();
    const cipher=await sealSecret(token,connContext(connId));
    const expires=expiresIn?new Date(Date.now()+expiresIn*1000):null;
    if(existing)await db.query('UPDATE social_connections SET name=$2,token_cipher=$3,scopes=$4,expires_at=$5,assets=$6,updated_at=now() WHERE id=$1',[connId,String(me.name||''),cipher,scopes,expires,JSON.stringify(assets)]);
    else await db.query("INSERT INTO social_connections(id,provider,client_id,external_user_id,name,token_cipher,scopes,expires_at,assets,created_by) VALUES($1,'meta',$2,$3,$4,$5,$6,$7,$8,$9)",[connId,attempt.client_id,String(me.id),String(me.name||''),cipher,scopes,expires,JSON.stringify(assets),req.user.id]);
    // Reconectar atualiza o token das contas já ligadas por esta conexão.
    for(const page of assets){
     await db.query("UPDATE social_accounts SET encrypted_credentials=$3,status='Conectada',last_error='' WHERE connection_id=$1 AND (provider_id=$2 OR page_id=$2)",[connId,page.id,JSON.stringify({pageTokenCipher:page.tokenCipher,pageId:page.id})]);
    }
    await db.query("INSERT INTO audit_log(user_id,action,resource,detail) VALUES($1,'connected','social_connections',$2)",[req.user.id,{provider:'meta',clientId:attempt.client_id,pages:assets.length}]);
    return connId;
   });
   return res.redirect(settingsPage+'&meta=connected&conexao='+id);
  }catch{return res.redirect(settingsPage+'&meta=failed');}
 });

 const loadConnection=async(db,user,id)=>{
  z.uuid().parse(id);
  const row=(await db.query("SELECT * FROM social_connections WHERE id=$1 AND provider='meta'",[id])).rows[0];
  if(!row)fail(404,'Conexão não encontrada.');
  await assertClient(db,user,row.client_id);
  if(row.created_by!==user.id&&user.role!=='admin')fail(403,'Só quem fez a conexão escolhe as contas.');
  return row;
 };

 app.get('/api/social/connections/:id/assets',async(req,res)=>{
  authorize(req.user,'socialPosts',true);
  const conn=await loadConnection(pool,req.user,req.params.id);
  const linked=(await pool.query('SELECT a.network,a.provider_id,a.client_id,c.title FROM social_accounts a JOIN m_clients c ON c.id=a.client_id')).rows;
  const owner=(network,id)=>{const r=linked.find(l=>l.network===network&&l.provider_id===id);return r?{clientId:r.client_id,clientTitle:r.client_id===conn.client_id||visibleClients(req.user)===null||visibleClients(req.user).includes(r.client_id)?r.title:'outro cliente'}:null;};
  // Login unificado traz só Instagram: cobrar permissões de Página seria um aviso falso.
  const unified=(conn.assets||[]).length>0&&conn.assets.every(a=>a.kind==='instagram');
  const missing=(unified?['instagram_basic','instagram_content_publish','instagram_manage_insights','instagram_manage_comments']:[...metaPermissions.connect,...metaPermissions.publish]).filter(p=>!conn.scopes.includes(p));
  res.set('Cache-Control','no-store').json({connection:{id:conn.id,clientId:conn.client_id,name:conn.name,missingScopes:missing},
   assets:(conn.assets||[]).map(p=>({id:p.id,kind:p.kind,name:p.name,pictureUrl:p.pictureUrl,canPublish:!p.tasks?.length||p.tasks.includes('CREATE_CONTENT'),linkedTo:owner('Facebook',p.id),
    instagram:p.instagram?{...p.instagram,linkedTo:owner('Instagram',p.instagram.id)}:null}))});
 });

 app.get('/api/social/accounts',async(req,res)=>{
  authorize(req.user,'socialPosts');
  const clientId=typeof req.query.clientId==='string'&&req.query.clientId?z.uuid().parse(req.query.clientId):null;
  const scope=visibleClients(req.user);
  const rows=(await pool.query(`SELECT a.*,u.name AS connected_by FROM social_accounts a LEFT JOIN users u ON u.id=a.created_by
   WHERE ($1::uuid IS NULL OR a.client_id=$1) AND ($2::uuid[] IS NULL OR a.client_id=ANY($2::uuid[])) ORDER BY a.created_at`,[clientId,scope])).rows;
  res.json(rows.map(publicAccount));
 });

 app.post('/api/social/accounts',async(req,res)=>{
  authorize(req.user,'socialPosts',true);
  const data=z.object({connectionId:z.uuid(),items:z.array(z.object({network:z.enum(['Facebook','Instagram']),id:graphId}).strict()).min(1).max(50)}).strict().parse(req.body);
  const created=await transaction(async db=>{
   const conn=await loadConnection(db,req.user,data.connectionId);
   const out=[];
   for(const item of data.items){
    const page=(conn.assets||[]).find(p=>item.network==='Facebook'?p.id===item.id:p.instagram?.id===item.id);
    if(!page||(page.kind==='instagram'&&item.network!=='Instagram'))fail(422,'Esta conta não veio na autorização. Conecte de novo.');
    const ig=item.network==='Instagram'?page.instagram:null;
    const taken=(await db.query('SELECT id,client_id FROM social_accounts WHERE network=$1 AND provider_id=$2 FOR UPDATE',[item.network,item.id])).rows[0];
    if(taken&&taken.client_id!==conn.client_id)fail(409,`${item.network==='Instagram'?'@'+(ig?.username||'conta'):page.name} já está ligada a outro cliente. Desconecte lá antes.`);
    const credentials=JSON.stringify({pageTokenCipher:page.tokenCipher,pageId:page.id,...(page.kind==='instagram'?{unified:true}:{})});
    const values=[conn.client_id,item.network,item.id,ig?ig.name:page.name,ig?.username||'',ig?ig.pictureUrl:page.pictureUrl,page.id,credentials,conn.id,req.user.id];
    const row=taken
     ?(await db.query(`UPDATE social_accounts SET name=$4,username=$5,picture_url=$6,page_id=$7,encrypted_credentials=$8,connection_id=$9,status='Conectada',last_error='' WHERE id=$11 AND client_id=$1 AND network=$2 AND provider_id=$3 RETURNING *`,[...values,taken.id])).rows[0]
     :(await db.query(`INSERT INTO social_accounts(id,client_id,network,provider_id,name,username,picture_url,page_id,encrypted_credentials,connection_id,created_by,status,capabilities)
       VALUES($11,$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'Conectada','{}') RETURNING *`,[...values,randomUUID()])).rows[0];
    out.push(row);
   }
   await audit(db,req.user,'linked','social_accounts',null,{clientId:conn.client_id,items:data.items.map(i=>i.network+':'+i.id)});
   return out;
  });
  res.status(201).json(created.map(publicAccount));
 });

 app.post('/api/social/accounts/:id/check',async(req,res)=>{
  authorize(req.user,'socialPosts',true);
  z.uuid().parse(req.params.id);
  const row=(await pool.query('SELECT a.*,c.scopes FROM social_accounts a LEFT JOIN social_connections c ON c.id=a.connection_id WHERE a.id=$1',[req.params.id])).rows[0];
  if(!row)fail(404,'Conta não encontrada.');
  await assertClient(pool,req.user,row.client_id);
  const c=accountConfig(row);if(!c)fail(503,'A conexão desta conta não está configurada no servidor.');
  const scopes=row.scopes||[];
  let capabilities={...(row.capabilities||{})},status='Conectada',lastError='';
  try{
   const token=await openMetaPageToken(row);
   if(row.network==='Instagram'){
    const profile=await graphGet(c,'/'+row.provider_id,{fields:'username,name,followers_count,media_count'},token);
    let quota=null;try{const q=await graphGet(c,'/'+row.provider_id+'/content_publishing_limit',{fields:'config,quota_usage'},token);quota=q.data?.[0]||null;}catch{/* depende de instagram_content_publish */}
    capabilities={...capabilities,profile:true,publish:scopes.includes('instagram_content_publish')&&!!quota,insights:scopes.includes('instagram_manage_insights'),comments:scopes.includes('instagram_manage_comments'),
     followers:Number(profile.followers_count)||0,media:Number(profile.media_count)||0,quota:quota?{used:Number(quota.quota_usage)||0,total:Number(quota.config?.quota_total)||null}:null};
    await pool.query('UPDATE social_accounts SET username=$2,name=$3 WHERE id=$1',[row.id,String(profile.username||row.username),String(profile.name||profile.username||row.name)]);
   }else{
    const page=await graphGet(c,'/'+row.provider_id,{fields:'name,followers_count,fan_count'},token);
    capabilities={...capabilities,profile:true,publish:scopes.includes('pages_manage_posts'),insights:scopes.includes('read_insights'),comments:scopes.includes('pages_manage_engagement'),followers:Number(page.followers_count??page.fan_count)||0};
   }
  }catch(error){status=statusFor(error);lastError=error instanceof GraphError?error.message:'Não foi possível verificar a conta.';}
  const updated=(await pool.query('UPDATE social_accounts SET status=$2,capabilities=$3,last_error=$4,last_checked_at=now() WHERE id=$1 RETURNING *',[row.id,status,capabilities,lastError])).rows[0];
  res.json(publicAccount(updated));
 });

 app.delete('/api/social/accounts/:id',async(req,res)=>{
  authorize(req.user,'socialPosts',true);
  z.uuid().parse(req.params.id);
  await transaction(async db=>{
   const row=(await db.query('SELECT * FROM social_accounts WHERE id=$1 FOR UPDATE',[req.params.id])).rows[0];
   if(!row)fail(404,'Conta não encontrada.');
   await assertClient(db,req.user,row.client_id);
   const pending=(await db.query("SELECT count(*)::int n FROM social_targets WHERE account_id=$1 AND status IN ('Agendado','Em processamento')",[row.id])).rows[0].n;
   if(pending)fail(409,`Esta conta tem ${pending} ${pending===1?'publicação agendada':'publicações agendadas'}. Cancele antes de desconectar.`);
   await db.query('UPDATE social_targets SET account_id=NULL WHERE account_id=$1',[row.id]);
   await db.query('DELETE FROM social_accounts WHERE id=$1',[row.id]);
   // Sem contas, a conexão (e o token) sai também. Não revoga na Meta: o mesmo login pode servir outro cliente.
   if(row.connection_id)await db.query('DELETE FROM social_connections c WHERE c.id=$1 AND NOT EXISTS(SELECT 1 FROM social_accounts a WHERE a.connection_id=c.id)',[row.connection_id]);
   await audit(db,req.user,'disconnected','social_accounts',null,{network:row.network,clientId:row.client_id});
  });
  res.json({ok:true});
 });
}

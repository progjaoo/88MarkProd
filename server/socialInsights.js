// Social · métricas, comentários e webhooks da Meta.
// Métricas: cada uma é pedida sozinha; a que a Meta não oferece fica null (indisponível), nunca zero.
import {createHash,createHmac,timingSafeEqual} from 'node:crypto';
import {z} from 'zod';
import {pool} from './db.js';
import {fail,localToday} from './security.js';
import {collectAccount,runSocialCollection,loadItem} from './socialLibrary.js';
import {authorize,audit} from './records.js';
import {clientScope} from '../shared/permissions.js';
import {GraphError,graphGet,graphPost,graphDelete,metaConfig,instagramConfig,accountConfig,socialConfigured,openMetaPageToken} from './socialMeta.js';

const visibleClients=user=>{const scope=clientScope(user);return scope.all?null:scope.clientIds;};
async function accountToken(account){
 const c=accountConfig(account);if(!c)fail(503,'A conexão desta conta não está configurada no servidor.');
 return {c,token:await openMetaPageToken(account)};
}
const markExpired=(account,error)=>error?.code===190?pool.query("UPDATE social_accounts SET status='Reconectar',last_error=$2 WHERE id=$1",[account.id,error.message]):null;
async function graphSafe(account,fn){
 try{return await fn();}catch(error){
  if(!(error instanceof GraphError))throw error;
  await markExpired(account,error);
  fail(error.code===190?409:502,error.code===190?'A conta precisa ser reconectada.':error.message);
 }
}
/** Avisos antigos saem; a coleta das contas fica em socialLibrary.js. */
export async function runSocialMetrics(){
 await pool.query("DELETE FROM social_events WHERE received_at<now()-interval '90 days'");
 return runSocialCollection();
}

export function installSocialWebhooks(app,{publicLimit}){
 const same=(a,b)=>{const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y);};
 app.get('/api/social/meta/webhook',publicLimit,(req,res)=>{
  const expected=process.env.META_WEBHOOK_VERIFY_TOKEN||'',given=String(req.query['hub.verify_token']||'');
  if(!expected||req.query['hub.mode']!=='subscribe'||!same(given,expected))return res.sendStatus(403);
  res.type('text/plain').send(String(req.query['hub.challenge']||'').replace(/[^\w-]/g,'').slice(0,200));
 });
 // Sem limite por IP: os avisos vêm em rajada dos servidores da Meta e só passam com assinatura.
 app.post('/api/social/meta/webhook',async(req,res)=>{
  const secrets=[metaConfig().appSecret,instagramConfig().appSecret].filter(Boolean),sent=String(req.headers['x-hub-signature-256']||'');
  if(!req.rawBody||!secrets.some(secret=>same(sent,'sha256='+createHmac('sha256',secret).update(req.rawBody).digest('hex'))))return res.sendStatus(401);
  const network={instagram:'Instagram',page:'Facebook'}[req.body?.object];
  if(network)for(const entry of (Array.isArray(req.body.entry)?req.body.entry:[]).slice(0,1000)){
   const account=(await pool.query('SELECT id FROM social_accounts WHERE network=$1 AND provider_id=$2',[network,String(entry?.id)])).rows[0];
   if(!account)continue;
   for(const change of Array.isArray(entry.changes)?entry.changes:[]){
    const v=change?.value||{};
    if(network==='Facebook'?v.item!=='comment'||v.verb==='remove':change.field!=='comments')continue;
    const commentId=String(v.comment_id||v.id||'').slice(0,120),mediaId=String(v.post_id||v.media?.id||'').slice(0,120);
    // Guarda só identificadores: texto e autor são lidos na Meta quando alguém abre os comentários.
    const key=createHash('sha256').update(JSON.stringify([account.id,change.field,v.verb||'',commentId])).digest('hex');
    await pool.query('INSERT INTO social_events(event_hash,account_id,field,external_id,media_id) VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING',[key,account.id,String(change.field).slice(0,60),commentId,mediaId]);
   }
  }
  res.sendStatus(200);
 });
}

export function installSocialInsights(app){
 const loadAccount=async(user,id)=>{
  const row=(await pool.query('SELECT a.*,c.scopes FROM social_accounts a LEFT JOIN social_connections c ON c.id=a.connection_id WHERE a.id=$1',[z.uuid().parse(id)])).rows[0],scope=visibleClients(user);
  if(!row||(scope&&!scope.includes(row.client_id)))fail(404,'Conta não encontrada.');
  return row;
 };
 app.get('/api/social/metrics',async(req,res)=>{
  authorize(req.user,'socialPosts');
  const q=z.object({accountId:z.uuid(),days:z.coerce.number().int().min(7).max(90).default(30)}).parse(req.query);
  const account=await loadAccount(req.user,q.accountId);
  // Traz o dobro do período para a comparação com o anterior.
  const rows=(await pool.query(`SELECT m.target_id,m.day::text AS day,m.metrics,m.collected_at,t.snapshot,t.permalink,t.published_at,p.title FROM social_metrics m LEFT JOIN social_targets t ON t.id=m.target_id LEFT JOIN m_social_posts p ON p.id=t.post_id
   WHERE m.account_id=$1 AND m.day>$2::date-($3::int*2) ORDER BY m.day`,[account.id,localToday(),q.days])).rows;
  const posts=new Map();for(const r of rows)if(r.target_id)posts.set(r.target_id,r);
  res.json({today:localToday(),days:q.days,insightsGranted:(account.scopes||[]).includes(account.network==='Instagram'?'instagram_manage_insights':'read_insights'),
   collectedAt:rows.reduce((last,r)=>!last||r.collected_at>last?r.collected_at:last,null),
   series:rows.filter(r=>!r.target_id).map(r=>({day:r.day,metrics:r.metrics})),
   posts:[...posts.values()].map(r=>({id:r.target_id,title:r.title||'',caption:r.snapshot?.caption||'',kind:r.snapshot?.kind||'',permalink:r.permalink||'',publishedAt:r.published_at,metrics:r.metrics}))});
 });
 app.post('/api/social/accounts/:id/sync',async(req,res)=>{
  authorize(req.user,'socialPosts',true);
  const account=await loadAccount(req.user,req.params.id);
  if(!socialConfigured())fail(503,'A conexão com a Meta ainda não está configurada no servidor.');
  const claimed=await pool.query("UPDATE social_accounts SET metrics_tried_at=now() WHERE id=$1 AND (metrics_tried_at IS NULL OR metrics_tried_at<now()-interval '2 minutes') RETURNING id",[account.id]);
  if(!claimed.rowCount)fail(429,'Os dados acabaram de ser atualizados. Espere 2 minutos.');
  res.json(await graphSafe(account,()=>collectAccount(account)));
 });

 const person={Instagram:'username',Facebook:'from'};
 const fields={Instagram:'id,text,username,timestamp,hidden,like_count,replies{id,text,username,timestamp}',Facebook:'id,message,from,created_time,is_hidden,like_count,comments{id,message,from,created_time}'};
 const simple=(network,c)=>({id:String(c.id),text:c.text??c.message??'',author:(person[network]==='from'?c.from?.name:c.username)||'',at:c.timestamp||c.created_time||null});
 const full=(network,c)=>({...simple(network,c),hidden:Boolean(c.hidden??c.is_hidden),likes:typeof c.like_count==='number'?c.like_count:null,replies:((c.replies||c.comments)?.data||[]).map(r=>simple(network,r))});
 const context=async(req,write)=>{
  authorize(req.user,'socialPosts',write);
  if(req.params.source==='items'){
   const item=await loadItem(req.user,req.params.id);
   const account=await loadAccount(req.user,item.account_id);
   return {target:{provider_id:item.external_id,post_id:null},account,...await graphSafe(account,()=>accountToken(account))};
  }
  if(req.params.source!=='targets')fail(404,'Publicação não encontrada.');
  const target=(await pool.query('SELECT t.*,p.client_id FROM social_targets t JOIN m_social_posts p ON p.id=t.post_id WHERE t.id=$1',[z.uuid().parse(req.params.id)])).rows[0],scope=visibleClients(req.user);
  if(!target||(scope&&!scope.includes(target.client_id)))fail(404,'Publicação não encontrada.');
  if(target.status!=='Publicado'||!target.provider_id||!target.account_id)fail(422,'Os comentários aparecem depois que a Meta confirma a publicação.');
  const account=await loadAccount(req.user,target.account_id);
  return {target,account,...await graphSafe(account,()=>accountToken(account))};
 };
 const fetchComments=({target,account,c,token})=>graphSafe(account,()=>graphGet(c,'/'+target.provider_id+'/comments',{fields:fields[account.network],limit:100},token)).then(out=>out.data||[]);
 app.get('/api/social/:source/:id/comments',async(req,res)=>{
  const ctx=await context(req,false),list=await fetchComments(ctx);
  await pool.query('UPDATE social_events SET seen_at=now() WHERE account_id=$1 AND media_id=$2 AND seen_at IS NULL',[ctx.account.id,ctx.target.provider_id]);
  res.json({canManage:(ctx.account.scopes||[]).includes(ctx.account.network==='Instagram'?'instagram_manage_comments':'pages_manage_engagement'),comments:list.map(item=>full(ctx.account.network,item))});
 });
 app.post('/api/social/:source/:id/comments/:comment/:action',async(req,res)=>{
  const action=z.enum(['reply','hide','show','delete']).parse(req.params.action),id=z.string().regex(/^[\d_]{1,80}$/,'Comentário inválido.').parse(req.params.comment);
  const message=action==='reply'?z.object({message:z.string().trim().min(1).max(2200)}).strict().parse(req.body).message:'';
  const ctx=await context(req,true),{account,c,token,target}=ctx,ig=account.network==='Instagram';
  const need=ig?'instagram_manage_comments':'pages_manage_engagement';
  if(!(account.scopes||[]).includes(need))fail(422,`A conta não autorizou gerenciar comentários (${need}). Reconecte a conta.`);
  // O comentário precisa estar na publicação deste destino: impede agir em conteúdo de outra conta.
  const known=(await fetchComments(ctx)).flatMap(item=>[item,...((item.replies||item.comments)?.data||[])]).map(item=>String(item.id));
  if(!known.includes(id))fail(404,'Comentário não encontrado nesta publicação.');
  await graphSafe(account,()=>action==='reply'?graphPost(c,'/'+id+(ig?'/replies':'/comments'),{message},token):action==='delete'?graphDelete(c,'/'+id,token):graphPost(c,'/'+id,ig?{hide:String(action==='hide')}:{is_hidden:String(action==='hide')},token));
  await audit(pool,req.user,'comment_'+action,'socialPosts',target.post_id,{network:account.network});
  res.json({ok:true});
 });
 // Inscreve a Página nos avisos de comentários (exige pages_manage_metadata).
 app.post('/api/social/accounts/:id/subscribe',async(req,res)=>{
  authorize(req.user,'socialPosts',true);
  const account=await loadAccount(req.user,req.params.id);
  const own=Boolean(account.encrypted_credentials?.instagramTokenCipher||account.encrypted_credentials?.unified);
  if(!own&&!(account.scopes||[]).includes('pages_manage_metadata'))fail(422,'A conta não autorizou receber avisos (pages_manage_metadata). Reconecte a conta.');
  const {c,token}=await graphSafe(account,()=>accountToken(account));
  await graphSafe(account,()=>graphPost(c,'/'+(own?account.provider_id:account.page_id||account.provider_id)+'/subscribed_apps',{subscribed_fields:own?'comments':'feed'},token));
  const row=(await pool.query('UPDATE social_accounts SET capabilities=capabilities||$2::jsonb WHERE id=$1 RETURNING capabilities',[account.id,JSON.stringify({webhooks:true})])).rows[0];
  await audit(pool,req.user,'subscribed','social_accounts',null,{network:account.network,clientId:account.client_id});
  res.json({capabilities:row.capabilities});
 });
}

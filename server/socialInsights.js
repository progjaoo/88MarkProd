// Social · métricas, comentários e webhooks da Meta.
// Métricas: cada uma é pedida sozinha; a que a Meta não oferece fica null (indisponível), nunca zero.
import {createHash,createHmac,randomUUID,timingSafeEqual} from 'node:crypto';
import {z} from 'zod';
import {pool} from './db.js';
import {fail,localToday} from './security.js';
import {authorize,audit} from './records.js';
import {clientScope} from '../shared/permissions.js';
import {GraphError,graphGet,graphPost,graphDelete,metaConfig,instagramConfig,accountConfig,socialConfigured,openMetaPageToken} from './socialMeta.js';

const visibleClients=user=>{const scope=clientScope(user);return scope.all?null:scope.clientIds;};
const accountMetrics={Instagram:['reach','views','total_interactions','accounts_engaged','likes','comments','saves','shares'],Facebook:['page_media_view','page_total_media_view_unique','page_post_engagements','page_views_total']};
const postMetrics={Instagram:['reach','views','likes','comments','saved','shares','total_interactions'],Story:['reach','views','replies'],Facebook:['post_media_view','post_total_media_view_unique','post_clicks']};
const metricValue=out=>{const d=out.data?.[0];if(!d)return null;const v=d.total_value?.value??d.values?.at(-1)?.value;return typeof v==='number'?v:null;};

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
async function readMetrics(c,token,path,names,params){
 let denied=false;
 const entries=await Promise.all(names.map(async name=>{
  try{return [name,metricValue(await graphGet(c,path+'/insights',{metric:name,...params},token))];}
  catch(error){if(error.code===190)throw error;if([10,200].includes(error.code))denied=true;return [name,null];}
 }));
 return {values:Object.fromEntries(entries),denied};
}
export async function collectMetrics(account){
 await pool.query('UPDATE social_accounts SET metrics_tried_at=now() WHERE id=$1',[account.id]);
 const {c,token}=await accountToken(account),ig=account.network==='Instagram';
 const save=(targetId,values)=>pool.query(`INSERT INTO social_metrics(id,account_id,target_id,day,metrics) VALUES($1,$2,$3,$4,$5)
  ON CONFLICT(account_id,COALESCE(target_id,'00000000-0000-0000-0000-000000000000'::uuid),day) DO UPDATE SET metrics=excluded.metrics,collected_at=now()`,[randomUUID(),account.id,targetId,localToday(),JSON.stringify(values)]);
 try{
  const profile=await graphGet(c,'/'+account.provider_id,{fields:ig?'followers_count,media_count':'followers_count,fan_count'},token);
  const main=await readMetrics(c,token,'/'+account.provider_id,accountMetrics[account.network],ig?{period:'day',metric_type:'total_value'}:{period:'day'});
  await save(null,{followers:profile.followers_count??profile.fan_count??null,posts:profile.media_count??null,...main.values});
  const posts=(await pool.query("SELECT id,provider_id,snapshot FROM social_targets WHERE account_id=$1 AND status='Publicado' AND provider_id IS NOT NULL AND published_at>now()-interval '30 days' ORDER BY published_at DESC LIMIT 8",[account.id])).rows;
  for(const t of posts){
   const story=t.snapshot?.kind==='STORIES';
   await save(t.id,(await readMetrics(c,token,'/'+t.provider_id,ig?(story?postMetrics.Story:postMetrics.Instagram):postMetrics.Facebook,ig?{}:{period:'lifetime'})).values);
  }
  return {denied:main.denied};
 }catch(error){await markExpired(account,error);throw error;}
}
/** Uma conta por passagem, cada uma no máximo uma vez a cada 20 horas. */
export async function runSocialMetrics(){
 if(!socialConfigured())return {collected:0};
 const account=(await pool.query(`UPDATE social_accounts SET metrics_tried_at=now() WHERE id=(SELECT a.id FROM social_accounts a JOIN m_clients c ON c.id=a.client_id AND c.status='Ativo' WHERE a.status='Conectada' AND (a.metrics_tried_at IS NULL OR a.metrics_tried_at<now()-interval '20 hours') ORDER BY a.metrics_tried_at NULLS FIRST LIMIT 1 FOR UPDATE OF a SKIP LOCKED) RETURNING *`)).rows[0];
 await pool.query("DELETE FROM social_events WHERE received_at<now()-interval '90 days'");
 if(!account)return {collected:0};
 await collectMetrics(account);
 return {collected:1};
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
  res.json(await graphSafe(account,()=>collectMetrics(account)));
 });

 const person={Instagram:'username',Facebook:'from'};
 const fields={Instagram:'id,text,username,timestamp,hidden,like_count,replies{id,text,username,timestamp}',Facebook:'id,message,from,created_time,is_hidden,like_count,comments{id,message,from,created_time}'};
 const simple=(network,c)=>({id:String(c.id),text:c.text??c.message??'',author:(person[network]==='from'?c.from?.name:c.username)||'',at:c.timestamp||c.created_time||null});
 const full=(network,c)=>({...simple(network,c),hidden:Boolean(c.hidden??c.is_hidden),likes:typeof c.like_count==='number'?c.like_count:null,replies:((c.replies||c.comments)?.data||[]).map(r=>simple(network,r))});
 const context=async(req,write)=>{
  authorize(req.user,'socialPosts',write);
  const target=(await pool.query('SELECT t.*,p.client_id FROM social_targets t JOIN m_social_posts p ON p.id=t.post_id WHERE t.id=$1',[z.uuid().parse(req.params.id)])).rows[0],scope=visibleClients(req.user);
  if(!target||(scope&&!scope.includes(target.client_id)))fail(404,'Publicação não encontrada.');
  if(target.status!=='Publicado'||!target.provider_id||!target.account_id)fail(422,'Os comentários aparecem depois que a Meta confirma a publicação.');
  const account=await loadAccount(req.user,target.account_id);
  return {target,account,...await graphSafe(account,()=>accountToken(account))};
 };
 const fetchComments=({target,account,c,token})=>graphSafe(account,()=>graphGet(c,'/'+target.provider_id+'/comments',{fields:fields[account.network],limit:100},token)).then(out=>out.data||[]);
 app.get('/api/social/targets/:id/comments',async(req,res)=>{
  const ctx=await context(req,false),list=await fetchComments(ctx);
  await pool.query('UPDATE social_events SET seen_at=now() WHERE account_id=$1 AND media_id=$2 AND seen_at IS NULL',[ctx.account.id,ctx.target.provider_id]);
  res.json({canManage:(ctx.account.scopes||[]).includes(ctx.account.network==='Instagram'?'instagram_manage_comments':'pages_manage_engagement'),comments:list.map(item=>full(ctx.account.network,item))});
 });
 app.post('/api/social/targets/:id/comments/:comment/:action',async(req,res)=>{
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

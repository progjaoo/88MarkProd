// Social · biblioteca de postagens e coleta de métricas (Instagram e Páginas do Facebook).
// Pede as métricas juntas; se a Meta recusar o conjunto, pede uma a uma: erro numa não derruba as outras.
import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import {pool} from './db.js';
import {fail,localToday} from './security.js';
import {authorize} from './records.js';
import {clientScope} from '../shared/permissions.js';
import {instagramDaily,facebookDaily,itemMetrics,pageCounts} from '../shared/socialMetrics.js';
import {GraphError,graphGet,accountConfig,socialConfigured,openMetaPageToken} from './socialMeta.js';

const DAY=86400000;
const shiftDay=(day,n)=>new Date(Date.parse(day+'T12:00:00Z')+n*DAY).toISOString().slice(0,10);
// O dia é o de Brasília, como no resto do sistema.
const dayStart=day=>Math.floor(Date.parse(day+'T00:00:00-03:00')/1000);
const single=d=>{const v=d?.total_value?.value??d?.values?.at(-1)?.value;return typeof v==='number'?v:null;};
const breakdown=d=>Object.fromEntries((d?.total_value?.breakdowns?.[0]?.results||[]).map(r=>[String(r.dimension_values?.[0]??''),Number(r.value)||0]));
/** Só estes interrompem a coleta: acesso vencido e limite de chamadas. */
const stops=e=>e instanceof GraphError&&[190,4,17,32,613,80001,80002].includes(e.code);

async function insights(c,token,path,names,params){
 const pick=out=>Object.fromEntries(names.map(n=>[n,single((out.data||[]).find(d=>d.name===n))]));
 try{return {values:pick(await graphGet(c,path+'/insights',{metric:names.join(','),...params},token)),denied:false};}
 catch(error){if(stops(error))throw error;if(names.length===1)return {values:{[names[0]]:null},denied:[10,200].includes(error.code)};}
 const parts=[];for(let i=0;i<names.length;i+=4)parts.push(...await Promise.all(names.slice(i,i+4).map(n=>insights(c,token,path,[n],params))));
 return {values:Object.assign({},...parts.map(p=>p.values)),denied:parts.some(p=>p.denied)};
}
async function one(c,token,path,params){try{return (await graphGet(c,path+'/insights',params,token)).data?.[0]||null;}catch(error){if(stops(error))throw error;return null;}}

async function accountDay(c,token,account,day,today){
 const path='/'+account.provider_id,ig=account.network==='Instagram';
 const range={since:dayStart(day),until:Math.min(dayStart(shiftDay(day,1)),Math.floor(Date.now()/1000))};
 if(!ig){
  const {values,denied}=await insights(c,token,path,facebookDaily,{period:'day',since:range.since,until:dayStart(shiftDay(day,1))});
  return {values,denied};
 }
 const {values,denied}=await insights(c,token,path,instagramDaily,{period:'day',metric_type:'total_value',...range});
 const [follow,views]=await Promise.all([
  one(c,token,path,{metric:'follows_and_unfollows',period:'day',metric_type:'total_value',breakdown:'follow_type',...range}),
  one(c,token,path,{metric:'views',period:'day',metric_type:'total_value',breakdown:'follow_type',...range})]);
 const f=follow?.total_value?.breakdowns?breakdown(follow):{},v=views?.total_value?.breakdowns?breakdown(views):{};
 return {denied,values:{...values,follows:f.FOLLOWER??null,unfollows:f.NON_FOLLOWER??null,views_followers:v.FOLLOWER??null,views_others:v.NON_FOLLOWER??null},today};
}
const saveDay=(accountId,day,values)=>pool.query(`INSERT INTO social_metrics(id,account_id,target_id,day,metrics) VALUES($1,$2,NULL,$3,$4)
 ON CONFLICT(account_id,COALESCE(target_id,'00000000-0000-0000-0000-000000000000'::uuid),day) DO UPDATE SET metrics=social_metrics.metrics||excluded.metrics,collected_at=now()`,[randomUUID(),accountId,day,JSON.stringify(values)]);

const url=v=>/^https:\/\//.test(String(v||''))?String(v):'';
async function listItems(c,token,account,{stories=false}={}){
 const ig=account.network==='Instagram',out=[];
 if(stories){
  if(!ig)return out;
  const list=await graphGet(c,'/'+account.provider_id+'/stories',{fields:'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp',limit:50},token);
  return (list.data||[]).map(m=>({id:String(m.id),kind:'STORY',mediaType:m.media_type||'',caption:m.caption||'',permalink:url(m.permalink),thumb:url(m.thumbnail_url||m.media_url),at:m.timestamp,counts:{}}));
 }
 let after='';
 for(let i=0;i<4;i++){
  const page=ig?await graphGet(c,'/'+account.provider_id+'/media',{fields:'id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count',limit:50,...(after?{after}:{})},token)
   :await graphGet(c,'/'+account.provider_id+'/published_posts',{fields:'id,message,created_time,permalink_url,full_picture,status_type,shares,reactions.limit(0).summary(true),comments.limit(0).summary(true)',limit:50,...(after?{after}:{})},token);
  for(const m of page.data||[])out.push(ig
   ?{id:String(m.id),kind:m.media_product_type==='REELS'?'REELS':m.media_product_type==='STORY'?'STORY':'FEED',mediaType:m.media_type||'',caption:m.caption||'',permalink:url(m.permalink),thumb:url(m.thumbnail_url||m.media_url),at:m.timestamp,counts:{likes:m.like_count??null,comments:m.comments_count??null}}
   :{id:String(m.id),kind:'PAGE',mediaType:m.status_type||'',caption:m.message||'',permalink:url(m.permalink_url),thumb:url(m.full_picture),at:m.created_time,counts:{reactions:m.reactions?.summary?.total_count??null,comments:m.comments?.summary?.total_count??null,shares:m.shares?.count??null}});
  after=page.paging?.next?page.paging.cursors?.after||'':'';
  if(!after||Date.parse(out.at(-1)?.at||'')<Date.now()-90*DAY)break;
 }
 return out;
}
async function saveItems(account,items){
 for(const m of items)if(!Number.isNaN(Date.parse(m.at||'')))await pool.query(`INSERT INTO social_media_items(id,account_id,external_id,kind,media_type,caption,permalink,thumbnail_url,published_at,counts,target_id)
  VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,(SELECT id FROM social_targets WHERE account_id=$2 AND provider_id=$3 LIMIT 1))
  ON CONFLICT(account_id,external_id) DO UPDATE SET caption=excluded.caption,permalink=excluded.permalink,thumbnail_url=excluded.thumbnail_url,counts=excluded.counts,target_id=COALESCE(excluded.target_id,social_media_items.target_id),seen_at=now()`,
  [randomUUID(),account.id,m.id.slice(0,120),m.kind,String(m.mediaType).slice(0,40),m.caption.slice(0,5000),m.permalink,m.thumb,new Date(m.at),JSON.stringify(m.counts)]);
}
async function measure(c,token,item){
 const names=itemMetrics[item.kind].map(m=>m[0]).filter(n=>item.kind!=='PAGE'||!pageCounts.includes(n));
 const {values}=await insights(c,token,'/'+item.external_id,names,item.kind==='PAGE'?{period:'lifetime'}:{});
 const counts=item.counts||{};
 const metrics=item.kind==='PAGE'?{...values,...counts}:{...values,likes:values.likes??counts.likes??null,comments:values.comments??counts.comments??null};
 await pool.query('INSERT INTO social_item_metrics(item_id,day,metrics) VALUES($1,$2,$3) ON CONFLICT(item_id,day) DO UPDATE SET metrics=excluded.metrics,collected_at=now()',[item.id,localToday(),JSON.stringify(metrics)]);
 await pool.query('UPDATE social_media_items SET measured_at=now() WHERE id=$1',[item.id]);
}
async function measureAll(c,token,items,deadline){
 let done=0;
 for(let i=0;i<items.length&&Date.now()<deadline;i+=4){await Promise.all(items.slice(i,i+4).map(x=>measure(c,token,x)));done+=Math.min(4,items.length-i);}
 return done;
}
async function audience(c,token,account){
 if(account.network!=='Instagram')return;
 const data={};
 for(const metric of ['follower_demographics','engaged_audience_demographics'])for(const by of ['age','gender','city','country']){
  const d=await one(c,token,'/'+account.provider_id,{metric,period:'lifetime',metric_type:'total_value',timeframe:'this_month',breakdown:by});
  (data[metric]||={})[by]=d?.total_value?.breakdowns?breakdown(d):null;
 }
 await pool.query('INSERT INTO social_audience(account_id,day,data) VALUES($1,$2,$3) ON CONFLICT(account_id,day) DO UPDATE SET data=excluded.data,collected_at=now()',[account.id,localToday(),JSON.stringify(data)]);
}

/** Coleta completa de uma conta, com orçamento de tempo; o que não couber entra na próxima passagem. */
export async function collectAccount(account,{budgetMs=40000}={}){
 const deadline=Date.now()+budgetMs,today=localToday();
 await pool.query('UPDATE social_accounts SET metrics_tried_at=now() WHERE id=$1',[account.id]);
 const run=randomUUID();await pool.query('INSERT INTO social_sync_runs(id,account_id) VALUES($1,$2)',[run,account.id]);
 const finish=(status,detail)=>pool.query('UPDATE social_sync_runs SET status=$2,detail=$3,finished_at=now() WHERE id=$1',[run,status,String(detail).slice(0,300)]);
 try{
  const c=accountConfig(account);if(!c)fail(503,'A conexão desta conta não está configurada no servidor.');
  const token=await openMetaPageToken(account),ig=account.network==='Instagram';
  const profile=await graphGet(c,'/'+account.provider_id,{fields:ig?'followers_count,media_count':'followers_count,fan_count'},token);
  const known=new Set((await pool.query('SELECT day::text AS day FROM social_metrics WHERE account_id=$1 AND target_id IS NULL AND day>$2::date-15',[account.id,today])).rows.map(r=>r.day));
  // Hoje e os 3 dias anteriores são relidos (a Meta atrasa até 48 h); o histórico de 14 dias entra aos poucos.
  const days=[0,1,2,3].map(n=>shiftDay(today,-n)),missing=[];
  for(let n=4;n<=14;n++){const d=shiftDay(today,-n);if(!known.has(d))missing.push(d);}
  let denied=false;
  for(const day of [...days,...missing]){
   if(Date.now()>deadline-15000&&day!==today)break;
   const out=await accountDay(c,token,account,day);denied||=out.denied;
   await saveDay(account.id,day,{...out.values,...(day===today?{followers:profile.followers_count??profile.fan_count??null,posts:profile.media_count??null}:{})});
  }
  await saveItems(account,await listItems(c,token,account));
  const items=(await pool.query("SELECT * FROM social_media_items WHERE account_id=$1 AND kind<>'STORY' AND published_at>now()-interval '90 days' AND (measured_at IS NULL OR measured_at<now()-interval '2 minutes') ORDER BY measured_at NULLS FIRST,published_at DESC LIMIT 60",[account.id])).rows;
  const measured=await measureAll(c,token,items,deadline-3000);
  const hasAudience=(await pool.query('SELECT 1 FROM social_audience WHERE account_id=$1 AND day=$2',[account.id,today])).rowCount;
  if(!hasAudience&&Date.now()<deadline)await audience(c,token,account);
  await finish('ok',`${measured} de ${items.length} postagens`);
  return {denied,items:items.length,measured};
 }catch(error){
  await finish('erro',error instanceof GraphError?`${error.code}: ${error.message}`:'Falha na coleta.');
  if(error?.code===190)await pool.query("UPDATE social_accounts SET status='Reconectar',last_error=$2 WHERE id=$1",[account.id,error.message]);
  throw error;
 }
}
async function collectStories(account){
 const c=accountConfig(account);if(!c)return;
 const token=await openMetaPageToken(account);
 await saveItems(account,await listItems(c,token,account,{stories:true}));
 const items=(await pool.query("SELECT * FROM social_media_items WHERE account_id=$1 AND kind='STORY' AND published_at>now()-interval '24 hours'",[account.id])).rows;
 await measureAll(c,token,items,Date.now()+15000);
}
/** Uma conta por passagem: coleta diária (20 h) e stories a cada 4 h, enquanto estão no ar. */
export async function runSocialCollection(){
 if(!socialConfigured())return {collected:0};
 await pool.query("DELETE FROM social_sync_runs WHERE started_at<now()-interval '30 days'");
 const claim=(column,every,extra='')=>pool.query(`UPDATE social_accounts SET ${column}=now() WHERE id=(SELECT a.id FROM social_accounts a JOIN m_clients c ON c.id=a.client_id AND c.status='Ativo' WHERE a.status='Conectada' ${extra} AND (a.${column} IS NULL OR a.${column}<now()-interval '${every}') ORDER BY a.${column} NULLS FIRST LIMIT 1 FOR UPDATE OF a SKIP LOCKED) RETURNING *`).then(r=>r.rows[0]);
 const story=await claim('stories_tried_at','4 hours',"AND a.network='Instagram'");
 if(story)try{await collectStories(story);}catch(error){if(error?.code===190)await pool.query("UPDATE social_accounts SET status='Reconectar',last_error=$2 WHERE id=$1",[story.id,error.message]);else console.error('Stories:',error.message);}
 const account=await claim('metrics_tried_at','20 hours');
 if(!account)return {collected:0};
 await collectAccount(account,{budgetMs:22000});
 return {collected:1};
}

const visible=user=>{const s=clientScope(user);return s.all?null:s.clientIds;};
export async function loadItem(user,id){
 const row=(await pool.query('SELECT i.*,a.client_id FROM social_media_items i JOIN social_accounts a ON a.id=i.account_id WHERE i.id=$1',[z.uuid().parse(id)])).rows[0],scope=visible(user);
 if(!row||(scope&&!scope.includes(row.client_id)))fail(404,'Postagem não encontrada.');
 return row;
}
const publicItem=r=>({id:r.id,kind:r.kind,mediaType:r.media_type,caption:r.caption,permalink:r.permalink,thumbnail:r.thumbnail_url,publishedAt:r.published_at,fromSystem:Boolean(r.target_id),metrics:r.metrics||null,collectedAt:r.collected_at||null,unread:Number(r.unread||0)});
export function installSocialLibrary(app){
 const loadAccount=async(user,id)=>{
  const row=(await pool.query('SELECT * FROM social_accounts WHERE id=$1',[z.uuid().parse(id)])).rows[0],scope=visible(user);
  if(!row||(scope&&!scope.includes(row.client_id)))fail(404,'Conta não encontrada.');
  return row;
 };
 app.get('/api/social/library',async(req,res)=>{
  authorize(req.user,'socialPosts');
  const q=z.object({accountId:z.uuid(),days:z.coerce.number().int().min(7).max(90).default(30)}).parse(req.query),account=await loadAccount(req.user,q.accountId);
  const rows=(await pool.query(`SELECT i.*,m.metrics,m.collected_at,(SELECT count(*) FROM social_events e WHERE e.account_id=i.account_id AND e.media_id=i.external_id AND e.seen_at IS NULL) AS unread
   FROM social_media_items i LEFT JOIN LATERAL (SELECT metrics,collected_at FROM social_item_metrics WHERE item_id=i.id ORDER BY day DESC LIMIT 1) m ON true
   WHERE i.account_id=$1 AND i.published_at>=$2 ORDER BY i.published_at DESC LIMIT 500`,[account.id,new Date(dayStart(shiftDay(localToday(),-(q.days-1)))*1000)])).rows;
  const audienceRow=(await pool.query('SELECT day::text AS day,data FROM social_audience WHERE account_id=$1 ORDER BY day DESC LIMIT 1',[account.id])).rows[0]||null;
  const last=(await pool.query('SELECT status,detail,started_at,finished_at FROM social_sync_runs WHERE account_id=$1 ORDER BY started_at DESC LIMIT 1',[account.id])).rows[0]||null;
  res.json({items:rows.map(publicItem),audience:audienceRow,lastRun:last&&{status:last.status,detail:last.detail,at:last.finished_at||last.started_at}});
 });
 app.get('/api/social/items/:id',async(req,res)=>{
  authorize(req.user,'socialPosts');
  const item=await loadItem(req.user,req.params.id);
  const series=(await pool.query('SELECT day::text AS day,metrics FROM social_item_metrics WHERE item_id=$1 ORDER BY day LIMIT 400',[item.id])).rows;
  res.json({...publicItem({...item,metrics:series.at(-1)?.metrics}),series});
 });
}

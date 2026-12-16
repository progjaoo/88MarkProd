// Social · agendamento e publicação por destino no Instagram profissional e em Páginas do Facebook.
// Regra central: uma entrega nunca se repete sozinha depois que o pedido de publicar saiu.
// Sem resposta clara da Meta, o destino vira "Resultado incerto" e espera a conferência de uma pessoa.
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {randomBytes,randomUUID} from 'node:crypto';
import multer from 'multer';
import {z} from 'zod';
import {pool,transaction} from './db.js';
import {digest,fail} from './security.js';
import {authorize,audit,getRecord} from './records.js';
import {clientScope} from '../shared/permissions.js';
import {planDelivery,maxMedia} from '../shared/socialRules.js';
import {removeStoredFile} from './blobStorage.js';
import {GraphError,graphGet,graphPost,accountConfig,socialConfigured,openMetaPageToken} from './socialMeta.js';
import {queueSocialSchedule,syncSocialSchedules} from './socialSchedules.js';

const accepted={'image/jpeg':10,'image/png':10,'video/mp4':20};
const leaseFree="(t.locked_at IS NULL OR t.locked_at<now()-interval '3 minutes')";
const reset="step='',work='{}',attempts=0,started_at=NULL,locked_at=NULL,last_error=''";
const wait=ms=>new Promise(done=>setTimeout(done,ms));
const visibleClients=user=>{const scope=clientScope(user);return scope.all?null:scope.clientIds;};
const publicAsset=row=>({id:row.id,clientId:row.client_id,name:row.name,mime:row.mime,size:Number(row.size),altText:row.alt_text,createdAt:row.created_at});
const cleanError=error=>String(error instanceof GraphError||error?.status?error.message:'Não foi possível concluir o envio.').replace(/(?:access_token|appsecret_proof)=\S+/gi,'[dado redigido]').slice(0,300);
/** A Meta baixa a mídia por URL pública: sem HTTPS externo não há como entregar o arquivo. */
export function publicOrigin(){
 let url;try{url=new URL(process.env.PUBLIC_ORIGIN||'');}catch{return '';}
 return url.protocol==='https:'&&!/^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(url.hostname)?url.origin:'';
}
const requireOrigin=()=>publicOrigin()||fail(503,'Para publicar mídia, o servidor precisa de um endereço HTTPS público (PUBLIC_ORIGIN).');

async function assertClient(db,user,clientId){
 z.uuid().parse(clientId);
 const scope=clientScope(user);
 if(!scope.all&&!scope.clientIds.includes(clientId))fail(404,'Cliente não encontrado.');
 const row=(await db.query("SELECT id,title FROM m_clients WHERE id=$1 AND status='Ativo'",[clientId])).rows[0];
 if(!row)fail(404,'Cliente não encontrado ou inativo.');
 return row;
}
async function loadTarget(db,user,id,lock=false){
 const row=(await db.query('SELECT t.*,p.client_id FROM social_targets t JOIN m_social_posts p ON p.id=t.post_id WHERE t.id=$1'+(lock?' FOR UPDATE OF t':''),[z.uuid().parse(id)])).rows[0];
 const scope=visibleClients(user);
 if(!row||(scope&&!scope.includes(row.client_id)))fail(404,'Agendamento não encontrado.');
 return row;
}

const publicTarget=t=>({id:t.id,network:t.network,accountId:t.account_id,accountName:t.account_username?'@'+t.account_username:t.account_name||t.snapshot?.accountName||'Conta desconectada',
 status:t.status,scheduledAt:t.scheduled_at,publishedAt:t.published_at,permalink:t.permalink||'',lastError:t.last_error||t.schedule_error||'',scheduleSyncState:t.schedule_sync_state||'none',caption:t.snapshot?.caption||'',kind:t.snapshot?.kind||'',hasExternalId:Boolean(t.provider_id),unread:Number(t.unread||0)});
async function listPosts(user,{clientId=null,postId=null}={}){
 const posts=(await pool.query(`SELECT p.*,c.title AS client_title FROM m_social_posts p LEFT JOIN m_clients c ON c.id=p.client_id
  WHERE EXISTS(SELECT 1 FROM social_targets t WHERE t.post_id=p.id) AND ($1::uuid IS NULL OR p.client_id=$1) AND ($2::uuid IS NULL OR p.id=$2) AND ($3::uuid[] IS NULL OR p.client_id=ANY($3::uuid[]))
  ORDER BY p.data->>'scheduledAt' DESC NULLS LAST LIMIT 500`,[clientId,postId,visibleClients(user)])).rows;
 if(!posts.length)return [];
 const targets=(await pool.query(`SELECT t.*,a.name AS account_name,a.username AS account_username,
   (SELECT count(*) FROM social_events e WHERE e.account_id=t.account_id AND e.media_id=t.provider_id AND e.seen_at IS NULL) AS unread
  FROM social_targets t LEFT JOIN social_accounts a ON a.id=t.account_id WHERE t.post_id=ANY($1::uuid[]) ORDER BY t.created_at,t.network`,[posts.map(p=>p.id)])).rows;
 const assetIds=[...new Set(posts.flatMap(p=>Array.isArray(p.data?.mediaIds)?p.data.mediaIds:[]).filter(id=>z.uuid().safeParse(id).success))];
 const assets=new Map((assetIds.length?(await pool.query('SELECT * FROM social_assets WHERE id=ANY($1::uuid[])',[assetIds])).rows:[]).map(a=>[a.id,publicAsset(a)]));
 return posts.map(p=>({id:p.id,title:p.title,status:p.status,version:p.version,clientId:p.client_id,clientTitle:p.client_title||'',caption:p.data?.caption||'',format:p.data?.format||'Automático',firstComment:p.data?.firstComment||'',collaborators:p.data?.collaborators||[],
  scheduledAt:p.data?.scheduledAt||null,media:(p.data?.mediaIds||[]).map(id=>assets.get(id)).filter(Boolean),targets:targets.filter(t=>t.post_id===p.id).map(publicTarget)}));
}
async function onePost(user,id){const [post]=await listPosts(user,{postId:id});if(!post)fail(404,'Publicação não encontrada.');return post;}

/** Estado da publicação-mãe a partir dos destinos; só usa estados do catálogo. */
async function updateParentPost(db,postId){
 const rows=(await db.query('SELECT status,permalink,scheduled_at FROM social_targets WHERE post_id=$1',[postId])).rows;
 if(!rows.length)return;
 const live=rows.filter(r=>r.status!=='Cancelado');
 const status=!live.length?'Cancelado':live.every(r=>r.status==='Publicado')?'Publicado':'Pronto para conexão';
 const extra={};
 if(status==='Publicado'){extra.publishedDate=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo'}).format(new Date());const link=live.find(r=>r.permalink)?.permalink;if(link)extra.publishedUrl=link;}
 const next=live.filter(r=>r.status!=='Publicado'&&r.scheduled_at).map(r=>r.scheduled_at).sort((a,b)=>a-b)[0];
 if(next)extra.scheduledAt=next.toISOString();
 await db.query("UPDATE m_social_posts SET status=$2,data=data||$3::jsonb,version=version+1,updated_at=now() WHERE id=$1 AND (status<>$2 OR NOT data@>$3::jsonb)",[postId,status,JSON.stringify(extra)]);
}

async function mediaUrl(assetId){
 const token=randomBytes(32).toString('base64url');
 await pool.query("INSERT INTO social_media_tokens(token_hash,asset_id,expires_at) VALUES($1,$2,now()+interval '2 hours')",[digest(token),assetId]);
 return requireOrigin()+'/api/public/social/media/'+token;
}
const setTarget=async(id,fields)=>{
 const keys=Object.keys(fields);
 return (await pool.query(`UPDATE social_targets SET ${keys.map((k,i)=>`${k}=$${i+2}`).join(',')},updated_at=now() WHERE id=$1 RETURNING *`,[id,...keys.map(k=>k==='work'?JSON.stringify(fields[k]):fields[k])])).rows[0];
};
/** A Meta respondeu recusando. Rede, 5xx, resposta vazia e códigos 1 e 2 (falha interna) deixam dúvida. */
export const refused=e=>e instanceof GraphError&&!e.uncertain&&e.code>0&&e.status<500&&![1,2].includes(e.code);

async function mediaReady(c,token,ids){
 for(let attempt=0;attempt<4;attempt++){
  let pending=false;
  for(const id of ids){
   const {status_code:code}=await graphGet(c,'/'+id,{fields:'status_code'},token);
   if(code==='ERROR'||code==='EXPIRED')throw new GraphError(422,100,'A Meta não conseguiu processar a mídia. Revise o arquivo e tente de novo.');
   if(code!=='FINISHED')pending=true;
  }
  if(!pending)return true;
  if(attempt<3)await wait(2000);
 }
 return false;
}
const created=(out,message)=>{if(typeof out?.id!=='string'||!out.id)throw new GraphError(502,0,message);return out.id;};
async function prepareInstagram(c,token,account,s,work){
 const path='/'+account.provider_id+'/media',noContainer='A Meta não devolveu o contêiner da publicação.';
 const collab=s.collaborators?.length&&s.kind!=='STORIES'?{collaborators:JSON.stringify(s.collaborators)}:{};
 const single=async(m,extra)=>created(await graphPost(c,path,{...(m.mime.startsWith('video/')?{video_url:await mediaUrl(m.id)}:{image_url:await mediaUrl(m.id),...(m.altText&&s.kind!=='STORIES'?{alt_text:m.altText}:{})}),...extra},token),noContainer);
 if(s.kind==='CAROUSEL'&&!work.container){
  work.children||=[];
  while(work.children.length<s.media.length){const m=s.media[work.children.length];work.children.push(await single(m,{is_carousel_item:'true',...(m.mime.startsWith('video/')?{media_type:'VIDEO'}:{})}));}
  if(!await mediaReady(c,token,work.children))return false;
  work.container=created(await graphPost(c,path,{media_type:'CAROUSEL',children:work.children.join(','),caption:s.caption,...collab},token),noContainer);
 }else if(!work.container)
  work.container=await single(s.media[0],s.kind==='STORIES'?{media_type:'STORIES'}:{...(s.kind==='REELS'?{media_type:'REELS',share_to_feed:'true'}:{}),caption:s.caption,...collab});
 return mediaReady(c,token,[work.container]);
}
async function prepareFacebook(c,token,account,s,work){
 if(s.kind!=='PHOTOS')return true;
 work.photos||=[];
 while(work.photos.length<s.media.length){const m=s.media[work.photos.length];work.photos.push(created(await graphPost(c,'/'+account.provider_id+'/photos',{url:await mediaUrl(m.id),published:'false',...(m.altText?{alt_text_custom:m.altText}:{})},token),'A Meta não recebeu a imagem.'));}
 return true;
}

/** Processa um destino. Devolve null se outra execução já o pegou; "Em processamento" quando a Meta ainda prepara a mídia. */
export async function processTarget(id,{scheduledAt=null}={}){
 const claim=(await pool.query(`UPDATE social_targets t SET status='Em processamento',locked_at=now(),attempts=attempts+1,started_at=COALESCE(started_at,now()),updated_at=now()
  WHERE id=$1 AND (($2::timestamptz IS NOT NULL AND t.status='Agendado' AND t.scheduled_at=$2) OR ($2::timestamptz IS NULL AND (t.status='Agendado' OR (t.status='Em processamento' AND ${leaseFree})))) RETURNING *`,[id,scheduledAt])).rows[0];
 if(!claim)return null;
 const finish=async fields=>{const row=await setTarget(id,{locked_at:null,...fields});await updateParentPost(pool,claim.post_id);return row;};
 // Retomada depois de uma interrupção com o pedido de publicar já enviado: ninguém repete.
 if(claim.step==='publishing')return finish({status:'Resultado incerto',last_error:'O envio foi interrompido e a confirmação não chegou. Confira na rede antes de tentar de novo.'});
 const s=claim.snapshot||{},work=claim.work||{},failed=message=>finish({status:'Falhou',step:'',last_error:String(message).slice(0,300)});
 const account=(await pool.query('SELECT a.*,cl.status AS client_status FROM social_accounts a JOIN m_clients cl ON cl.id=a.client_id WHERE a.id=$1',[claim.account_id])).rows[0];
 if(!account)return failed('A conta foi desconectada.');
 if(account.client_status!=='Ativo')return failed('O cliente não está ativo.');
 if(account.status==='Reconectar')return failed('A conta precisa ser reconectada.');
 const c=accountConfig(account);if(!c)return failed('A conexão desta conta não está configurada no servidor.');
 if(s.media?.length&&!publicOrigin())return failed('A mídia precisa de um endereço HTTPS público (PUBLIC_ORIGIN) para a Meta baixar.');
 if(Date.now()-new Date(claim.started_at).getTime()>30*60000)return failed('A Meta não terminou de processar a mídia em 30 minutos.');
 const expired=error=>error instanceof GraphError&&error.code===190?pool.query("UPDATE social_accounts SET status='Reconectar',last_error=$2 WHERE id=$1",[account.id,cleanError(error)]):null;
 let token;
 try{
  token=await openMetaPageToken(account);
  const ready=account.network==='Instagram'?await prepareInstagram(c,token,account,s,work):await prepareFacebook(c,token,account,s,work);
  if(!ready)return setTarget(id,{work,locked_at:null});
 }catch(error){
  await expired(error);
  // Preparar ainda não publica nada: falha passageira volta para a fila.
  const transient=error instanceof GraphError&&!refused(error)&&(error.status>=500||error.uncertain||[1,2].includes(error.code));
  if(transient&&claim.attempts<5){await setTarget(id,{status:scheduledAt?'Agendado':'Em processamento',work,locked_at:null,last_error:'A Meta não respondeu. Nova tentativa em instantes.'});if(scheduledAt)throw error;return;}
  return failed(cleanError(error));
 }
 // Daqui em diante o pedido pode ter efeito: a marca é gravada antes de ele sair.
 await setTarget(id,{work,step:'publishing'});
 let published;
 try{
  const path='/'+account.provider_id;
  published=created(account.network==='Instagram'?await graphPost(c,path+'/media_publish',{creation_id:work.container},token)
   :s.kind==='VIDEO'?await graphPost(c,path+'/videos',{file_url:await mediaUrl(s.media[0].id),description:s.caption},token)
   :await graphPost(c,path+'/feed',{message:s.caption,...(work.photos?.length?{attached_media:JSON.stringify(work.photos.map(media_fbid=>({media_fbid})))}:{})},token),'A Meta não confirmou a publicação.');
 }catch(error){
  await expired(error);
  if(refused(error))return failed(cleanError(error));
  return finish({status:'Resultado incerto',last_error:'A Meta não confirmou a publicação. Confira na rede antes de tentar de novo.'});
 }
 let permalink='';
 try{const key=account.network==='Instagram'?'permalink':'permalink_url',link=String((await graphGet(c,'/'+published,{fields:key},token))[key]||'');permalink=link.startsWith('/')?'https://www.facebook.com'+link:/^https:\/\//.test(link)?link:'';}catch{/* o link é complementar */}
 let note='';
 if(s.firstComment&&s.kind!=='STORIES')try{await graphPost(c,'/'+published+'/comments',{message:s.firstComment},token);}catch{note='Publicado, mas o primeiro comentário não entrou.';}
 return finish({status:'Publicado',step:'',last_error:note,provider_id:published,permalink,published_at:new Date()});
}

export async function processScheduledTarget(id,scheduledAt){return processTarget(id,{scheduledAt});}

/** Passagem do agendador: destinos no horário e os que aguardam a Meta. Cada destino tem a própria trava. */
export async function runSocialPublications({limit=10,budgetMs=40000}={}){
 await pool.query('DELETE FROM social_media_tokens WHERE expires_at<=now()');
 const late=(await pool.query("UPDATE social_targets SET status='Falhou',last_error='O horário passou há mais de 6 horas sem envio. Reagende ou publique agora.',updated_at=now() WHERE status='Agendado' AND scheduled_at<now()-interval '6 hours' RETURNING post_id")).rows;
 for(const id of new Set(late.map(r=>r.post_id)))await updateParentPost(pool,id);
 const due=(await pool.query(`SELECT t.id FROM social_targets t WHERE (t.status='Agendado' AND t.scheduled_at<=now()) OR (t.status='Em processamento' AND ${leaseFree}) ORDER BY t.scheduled_at LIMIT $1`,[limit])).rows;
 const started=Date.now(),completed=[];
 for(const {id} of due){
  if(Date.now()-started>budgetMs)break;
  try{const row=await processTarget(id);if(row)completed.push({id,status:row.status});}
  catch(error){console.error('Publicação social:',error.message);}
 }
 return {processed:completed.length,completed};
}

export function installSocialPublishingPublic(app,{publicLimit,uploadDir}){
 app.get('/api/public/social/media/:token',publicLimit,async(req,res)=>{
  const value=String(req.params.token||'');
  if(value.length<32||value.length>100)fail(404,'Mídia não encontrada.');
  const row=(await pool.query('SELECT a.filename,a.mime FROM social_media_tokens t JOIN social_assets a ON a.id=t.asset_id WHERE t.token_hash=$1 AND t.expires_at>now()',[digest(value)])).rows[0];
  if(!row)fail(404,'Mídia não encontrada.');
  res.set('X-Content-Type-Options','nosniff').type(row.mime).sendFile(resolve(uploadDir,row.filename));
 });
}

export function installSocialPublishing(app,{uploadDir}){
 const upload=multer({storage:multer.diskStorage({destination:uploadDir,filename:(_req,_file,done)=>done(null,randomUUID())}),limits:{fileSize:20*1024*1024,files:1}});
 const assetFor=async(user,id)=>{
  const row=(await pool.query('SELECT * FROM social_assets WHERE id=$1',[z.uuid().parse(id)])).rows[0],scope=visibleClients(user);
  if(!row||(scope&&!scope.includes(row.client_id)))fail(404,'Mídia não encontrada.');
  return row;
 };
 app.get('/api/social/assets',async(req,res)=>{
  authorize(req.user,'socialPosts');
  const clientId=z.uuid().parse(req.query.clientId);await assertClient(pool,req.user,clientId);
  res.json((await pool.query('SELECT * FROM social_assets WHERE client_id=$1 ORDER BY created_at DESC LIMIT 200',[clientId])).rows.map(publicAsset));
 });
 app.post('/api/social/assets/:clientId',(req,res,next)=>{
  authorize(req.user,'socialPosts',true);
  if(req.headers['x-direct-upload']==='1')return next();
  upload.single('file')(req,res,next);
 },async(req,res)=>{
  if(!req.file)fail(422,'Selecione uma imagem ou um vídeo.');
  const drop=()=>removeStoredFile(req.file.path).catch(()=>{});
  try{
   const client=await assertClient(pool,req.user,req.params.clientId),limit=accepted[req.file.mimetype];
   if(!limit||req.file.size>limit*1024*1024)fail(422,'Use imagem JPEG ou PNG de até 10 MB, ou vídeo MP4 de até 20 MB.');
   const head=(await readFile(req.file.path)).subarray(0,12);
   const valid=req.file.mimetype==='image/jpeg'?head[0]===0xff&&head[1]===0xd8&&head[2]===0xff:req.file.mimetype==='image/png'?head.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):head.subarray(4,8).toString('latin1')==='ftyp';
   if(!valid)fail(422,'O conteúdo do arquivo não corresponde ao tipo informado.');
   const id=randomUUID(),name=String(req.file.originalname||'Mídia').trim().slice(0,250)||'Mídia';
   const row=(await pool.query('INSERT INTO social_assets(id,client_id,created_by,name,filename,mime,size) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *',[id,client.id,req.user.id,name,req.file.filename,req.file.mimetype,req.file.size])).rows[0];
   await audit(pool,req.user,'uploaded','social_assets',id,{clientId:client.id,mime:row.mime,size:Number(row.size)});
   res.status(201).json(publicAsset(row));
  }catch(error){await drop();throw error;}
 });
 app.get('/api/social/assets/:id/file',async(req,res)=>{
  authorize(req.user,'socialPosts');
  const row=await assetFor(req.user,req.params.id);
  res.set('X-Content-Type-Options','nosniff').type(row.mime).sendFile(resolve(uploadDir,row.filename));
 });
 app.delete('/api/social/assets/:id',async(req,res)=>{
  authorize(req.user,'socialPosts',true);
  const row=await assetFor(req.user,req.params.id);
  const used=await pool.query("SELECT 1 FROM social_targets WHERE snapshot->'media' @> $1::jsonb UNION ALL SELECT 1 FROM m_social_posts WHERE data->'mediaIds' @> $2::jsonb LIMIT 1",[JSON.stringify([{id:row.id}]),JSON.stringify([row.id])]);
  if(used.rowCount)fail(409,'Esta mídia está em uma publicação e fica guardada no histórico.');
  await pool.query('DELETE FROM social_assets WHERE id=$1',[row.id]);
  await removeStoredFile(resolve(uploadDir,row.filename)).catch(error=>console.error('Mídia social não apagada:',error.message));
  res.json({ok:true});
 });

 app.get('/api/social/posts',async(req,res)=>{
  authorize(req.user,'socialPosts');
  res.json(await listPosts(req.user,{clientId:typeof req.query.clientId==='string'&&req.query.clientId?z.uuid().parse(req.query.clientId):null}));
 });
 app.get('/api/social/posts/:id',async(req,res)=>{authorize(req.user,'socialPosts');res.json(await onePost(req.user,z.uuid().parse(req.params.id)));});

 // Agenda, publica agora (scheduledAt nulo) ou salva alterações de uma publicação que ainda não saiu (postId).
 app.post('/api/social/posts',async(req,res)=>{
  authorize(req.user,'socialPosts',true);
  const input=z.object({clientId:z.uuid(),postId:z.uuid().optional(),version:z.number().int().optional(),title:z.string().trim().max(200).optional(),accountIds:z.array(z.uuid()).min(1).max(20),
   caption:z.string().max(5000),captions:z.record(z.uuid(),z.string().max(5000)).default({}),format:z.enum(['Automático','Feed','Reels','Story']).default('Automático'),
   media:z.array(z.object({id:z.uuid(),alt:z.string().trim().max(1000).default('')}).strict()).max(maxMedia).default([]),firstComment:z.string().trim().max(2200).default(''),
   collaborators:z.array(z.string().trim().regex(/^@?[A-Za-z0-9._]{1,30}$/,'Use o nome de usuário do Instagram.')).max(3).default([]),scheduledAt:z.iso.datetime({offset:true}).nullable()}).strict().parse(req.body);
  if(!socialConfigured())fail(503,'A conexão com a Meta ainda não está configurada no servidor.');
  await assertClient(pool,req.user,input.clientId);
  const at=input.scheduledAt?new Date(input.scheduledAt):new Date();
  if(input.scheduledAt&&at.getTime()<Date.now()+30000)fail(422,'Escolha um horário futuro ou use Publicar agora.');
  if(at.getTime()>Date.now()+366*86400000)fail(422,'Escolha uma data dentro de um ano.');
  const collaborators=input.collaborators.map(v=>v.replace(/^@/,'')),accountIds=[...new Set(input.accountIds)];
   const {postId,targetIds}=await transaction(async db=>{
    const candidate=input.postId?await getRecord(db,req.user,'socialPosts',input.postId):null;
    const existing=candidate?(await db.query('SELECT * FROM social_targets WHERE post_id=$1 FOR UPDATE',[candidate.id])).rows:[];
    const post=candidate?await getRecord(db,req.user,'socialPosts',candidate.id,true):null;
    if(post&&post.version!==input.version)fail(409,'A publicação mudou. Recarregue antes de salvar.');
   const busy=existing.find(t=>['Em processamento','Resultado incerto'].includes(t.status));
   if(busy)fail(409,busy.status==='Resultado incerto'?'Confira o resultado incerto antes de alterar esta publicação.':'Um destino está sendo publicado agora. Aguarde terminar.');
   const sent=existing.filter(t=>t.status==='Publicado');
   if(sent.length&&post.client_id!==input.clientId)fail(409,'O cliente não muda depois que um destino foi publicado.');
   const accounts=(await db.query('SELECT a.*,c.scopes AS granted_scopes FROM social_accounts a LEFT JOIN social_connections c ON c.id=a.connection_id WHERE a.id=ANY($1::uuid[]) AND a.client_id=$2 FOR UPDATE OF a',[accountIds,input.clientId])).rows;
   if(accounts.length!==accountIds.length)fail(422,'Escolha contas conectadas deste cliente.');
   const files=input.media.length?(await db.query('SELECT * FROM social_assets WHERE id=ANY($1::uuid[]) AND client_id=$2',[input.media.map(m=>m.id),input.clientId])).rows:[];
   const media=input.media.map(m=>{const f=files.find(x=>x.id===m.id);if(!f)fail(422,'Uma das mídias não pertence a este cliente.');return {id:f.id,name:f.name,mime:f.mime,size:Number(f.size),altText:m.alt};});
   if(new Set(media.map(m=>m.id)).size!==media.length)fail(422,'A mesma mídia foi adicionada duas vezes.');
   if(media.length)requireOrigin();
   const plans=accounts.filter(a=>!sent.some(t=>t.account_id===a.id)).map(account=>{
    const label=account.username?'@'+account.username:account.name;
    if(account.status!=='Conectada')fail(422,`Reconecte ${label} antes de agendar.`);
    const need=account.network==='Instagram'?'instagram_content_publish':'pages_manage_posts';
    if(!(account.granted_scopes||[]).includes(need))fail(422,`${label} não tem permissão para publicar (${need}). Reconecte a conta.`);
    const caption=input.captions[account.id]??input.caption,ig=account.network==='Instagram';
    const plan=planDelivery({network:account.network,format:input.format,caption,media,collaborators:ig?collaborators:[]});
    if(plan.error)fail(422,`${account.network}: ${plan.error}`);
    const story=plan.kind==='STORIES';
    return {account,snapshot:{caption:story?'':caption,kind:plan.kind,format:input.format,media,firstComment:story?'':input.firstComment,collaborators:ig&&!story?collaborators:[],accountName:label}};
   });
   if(!plans.length)fail(409,'Esta publicação já saiu em todas as contas escolhidas.');
   for(const m of media)if(m.altText)await db.query('UPDATE social_assets SET alt_text=$2 WHERE id=$1',[m.id,m.altText]);
   const networks=[...new Set(accounts.map(a=>a.network))],title=(input.title||input.caption.replace(/\s+/g,' ').trim().slice(0,80)||'Publicação em '+networks.join(' e ')).slice(0,200);
   const data={caption:input.caption,network:networks[0],networks,format:input.format,mediaIds:media.map(m=>m.id),firstComment:input.firstComment,collaborators,scheduledAt:at.toISOString()};
   const id=post?.id||randomUUID();
   if(post)await db.query("UPDATE m_social_posts SET title=$2,status='Pronto para conexão',client_id=$3,data=data||$4::jsonb,version=version+1,updated_at=now() WHERE id=$1",[id,title,input.clientId,JSON.stringify(data)]);
   else await db.query("INSERT INTO m_social_posts(id,title,status,data,client_id,owner_id,created_by) VALUES($1,$2,'Pronto para conexão',$3,$4,$5,$5)",[id,title,JSON.stringify(data),input.clientId,req.user.id]);
   const removed=(await db.query("UPDATE social_targets SET status='Cancelado',updated_at=now() WHERE post_id=$1 AND status IN ('Agendado','Falhou') AND (account_id IS NULL OR NOT account_id=ANY($2::uuid[])) RETURNING id",[id,accountIds])).rows;
   for(const t of removed)await queueSocialSchedule(db,t.id,'delete');
   const out=[];
   for(const {account,snapshot} of plans){
    const old=existing.find(t=>t.account_id===account.id);
    if(old){await db.query(`UPDATE social_targets SET status='Agendado',scheduled_at=$2,snapshot=$3,${reset},version=version+1,updated_at=now() WHERE id=$1`,[old.id,at,JSON.stringify(snapshot)]);await queueSocialSchedule(db,old.id,input.scheduledAt?'upsert':'delete');out.push(old.id);}
    else{const targetId=randomUUID();await db.query("INSERT INTO social_targets(id,post_id,network,account_id,status,scheduled_at,snapshot,version) VALUES($1,$2,$3,$4,'Agendado',$5,$6,1)",[targetId,id,account.network,account.id,at,JSON.stringify(snapshot)]);if(input.scheduledAt)await queueSocialSchedule(db,targetId,'upsert');out.push(targetId);}
   }
   await updateParentPost(db,id);
   await audit(db,req.user,input.scheduledAt?'scheduled':'publish_now','socialPosts',id,{clientId:input.clientId,networks,scheduledAt:at.toISOString()});
   return {postId:id,targetIds:out};
  });
  await syncSocialSchedules();
  if(!input.scheduledAt)for(const id of targetIds)await processTarget(id);
  res.status(input.postId?200:201).json(await onePost(req.user,postId));
 });

 app.post('/api/social/targets/:id/publish-now',async(req,res)=>{
  authorize(req.user,'socialPosts',true);
  if(!socialConfigured())fail(503,'A conexão com a Meta ainda não está configurada no servidor.');
  const row=await transaction(async db=>{
   const target=await loadTarget(db,req.user,req.params.id,true);
   await assertClient(db,req.user,target.client_id);
   if(!['Agendado','Falhou'].includes(target.status))fail(409,'Só destinos agendados ou com falha podem ser publicados agora.');
   if(!target.account_id)fail(422,'A conta deste destino foi desconectada.');
   // O horário planejado fica registrado; a entrega efetiva vai em published_at.
   await db.query(`UPDATE social_targets SET status='Agendado',${reset},updated_at=now() WHERE id=$1`,[target.id]);
   await queueSocialSchedule(db,target.id,'delete');
   await audit(db,req.user,'publish_now','socialPosts',target.post_id,{network:target.network});
   return target;
  });
  await syncSocialSchedules();
  if(!await processTarget(row.id))fail(409,'Este destino já está sendo processado.');
  res.json(await onePost(req.user,row.post_id));
 });
 const change=(path,statuses,message,action,apply)=>app.post('/api/social/targets/:id/'+path,async(req,res)=>{
  authorize(req.user,'socialPosts',true);
  const postId=await transaction(async db=>{
   const target=await loadTarget(db,req.user,req.params.id,true);
   if(!statuses.includes(target.status))fail(409,message);
   const detail=await apply(db,target,req);
   if(path==='cancel')await queueSocialSchedule(db,target.id,'delete');
   if(path==='reschedule')await queueSocialSchedule(db,target.id,'upsert');
   await updateParentPost(db,target.post_id);
   await audit(db,req.user,action,'socialPosts',target.post_id,{network:target.network,...detail});
   return target.post_id;
  });
  if(path==='cancel'||path==='reschedule')await syncSocialSchedules();
  res.json(await onePost(req.user,postId));
 });
 change('cancel',['Agendado','Falhou'],'A entrega já começou ou foi publicada.','cancel_target',async(db,t)=>{await db.query(`UPDATE social_targets SET status='Cancelado',${reset},updated_at=now() WHERE id=$1`,[t.id]);});
 change('reschedule',['Agendado','Falhou','Cancelado'],'Este destino não pode mais ser reagendado.','reschedule_target',async(db,t,req)=>{
  const at=new Date(z.object({scheduledAt:z.iso.datetime({offset:true})}).strict().parse(req.body).scheduledAt);
  if(at.getTime()<Date.now()+30000)fail(422,'Escolha um horário futuro ou use Publicar agora.');
  if(!t.account_id)fail(422,'A conta deste destino foi desconectada.');
  await db.query(`UPDATE social_targets SET status='Agendado',scheduled_at=$2,${reset},updated_at=now() WHERE id=$1`,[t.id,at]);
  return {scheduledAt:at.toISOString()};
 });
 // Resultado incerto: a pessoa confere na rede e registra o que houve.
 change('resolve',['Resultado incerto'],'Este destino já foi resolvido.','resolve_target',async(db,t,req)=>{
  const {outcome}=z.object({outcome:z.enum(['published','failed'])}).strict().parse(req.body);
  if(outcome==='published')await db.query("UPDATE social_targets SET status='Publicado',step='',published_at=now(),last_error='Confirmado por uma pessoa.',updated_at=now() WHERE id=$1",[t.id]);
  else await db.query("UPDATE social_targets SET status='Falhou',step='',last_error='Não saiu na rede, segundo a conferência.',updated_at=now() WHERE id=$1",[t.id]);
  return {outcome};
 });
}

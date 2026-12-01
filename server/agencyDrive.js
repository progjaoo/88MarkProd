// Google Drive da equipe (decisão D1 do plano de Drive): uma conta Google da agência, conectada por um
// administrador, com escopo drive.file. O app só enxerga a pasta que ele mesmo criou ("88MarkPro") e os
// arquivos escolhidos pelo seletor. Quem tem a capacidade "drive" usa sem conectar a própria conta.
import {resolve} from 'node:path';
import multer from 'multer';
import {z} from 'zod';
import {pool,unpack} from './db.js';
import {fail} from './security.js';
import {sealSecret,openSecret} from './secretStore.js';
import {authorize,getRecord,audit} from './records.js';
import {readStoredFile} from './blobStorage.js';
import {hasCapability} from '../shared/permissions.js';
import {createHash,randomBytes} from 'node:crypto';
import {googleConfig,googleConfigured,googleExchange,googleScopes,googleStateHash,agencyDriveContext as agencyContext} from './googleIntegration.js';

const api='https://www.googleapis.com/drive/v3';
const uploadApi='https://www.googleapis.com/upload/drive/v3/files';
const FOLDER='application/vnd.google-apps.folder';
const ROOT_NAME='88MarkPro';
const MAX=20*1024*1024;
const fileFields='id,name,mimeType,size,modifiedTime,iconLink,thumbnailLink,webViewLink,parents';
const driveId=z.string().regex(/^[A-Za-z0-9_-]{1,180}$/,'Item inválido.');
const folderName=z.string().trim().min(1).max(180);

/** Escapa um valor para a linguagem de busca do Drive (q=). */
export const driveQuery=value=>String(value).replace(/\\/g,'\\\\').replace(/'/g,"\\'");
/** Nome de pasta seguro no Drive: sem barras nem caracteres de controle. */
export const driveFolderName=value=>String(value||'').replace(/[\u0000-\u001f\u007f/\\]/g,' ').replace(/\s+/g,' ').trim().slice(0,120)||'Sem nome';
/** Caminho de destino de um anexo copiado: Clientes/<cliente>/<AAAA-MM>/<demanda>. */
export function copyPath({client,title,date}){
 const month=(date instanceof Date?date.toISOString():String(date||new Date().toISOString())).slice(0,7);
 return ['Clientes',driveFolderName(client||'Agência'),month,driveFolderName(title)];
}

function requireAccess(user,write=false){
 if(!hasCapability(user,'drive'))fail(403,'Seu perfil não tem permissão para acessar os arquivos.');
 if(write&&user.role==='viewer')fail(403,'Seu acesso é somente leitura.');
}
const requireAdmin=user=>{if(user.role!=='admin')fail(403,'Só administradores conectam o Drive da agência.');};

async function agencyToken(){
 const row=(await pool.query('SELECT refresh_cipher,root_folder_id,needs_reconnect FROM agency_google_drive WHERE id')).rows[0];
 if(!row)fail(409,'O Drive da agência não está conectado. Peça a um administrador para conectar em Configurações → Integrações.');
 if(row.needs_reconnect)fail(409,'O acesso ao Drive da agência expirou. Um administrador precisa reconectar.');
 const c=googleConfig('drive');
 if(!googleConfigured(c))fail(503,'As credenciais Google ainda não estão configuradas.');
 const refresh_token=await openSecret(row.refresh_cipher,agencyContext);
 const response=await googleExchange(c,{refresh_token,grant_type:'refresh_token'});
 const result=await response.json();
 if(result.error==='invalid_grant'){
  await pool.query('UPDATE agency_google_drive SET needs_reconnect=true WHERE id AND refresh_cipher=$1',[row.refresh_cipher]);
  fail(409,'O acesso ao Drive da agência expirou. Um administrador precisa reconectar.');
 }
 if(!response.ok||!result.access_token)fail(502,'O Google não renovou o acesso.');
 return {token:result.access_token,root:row.root_folder_id};
}

async function google(token,path,{method='GET',body,query={},raw=false}={}){
 const url=new URL(path.startsWith('http')?path:api+path);
 for(const [k,v] of Object.entries({supportsAllDrives:'true',...query}))url.searchParams.set(k,v);
 const response=await fetch(url,{method,headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(15000)});
 if(raw)return response;
 if(response.status===404)fail(404,'Item não encontrado no Drive da agência.');
 if(!response.ok)fail(502,'O Google Drive não respondeu como esperado.');
 return response.status===204?null:response.json();
}

/** Garante que o item está dentro da pasta raiz do app; devolve o caminho (para as migalhas). */
async function insideRoot(token,root,id){
 if(id===root)return [];
 const trail=[];let current=id;
 for(let depth=0;depth<25;depth++){
  const item=await google(token,'/files/'+current,{query:{fields:'id,name,parents,trashed'}});
  if(item.trashed)break;
  trail.unshift({id:item.id,name:item.name});
  const parent=item.parents?.[0];
  if(!parent)break;
  if(parent===root)return trail;
  current=parent;
 }
 fail(404,'Item não encontrado no Drive da agência.');
}

async function findOrCreateFolder(token,parent,name){
 const q=`name='${driveQuery(name)}' and '${driveQuery(parent)}' in parents and mimeType='${FOLDER}' and trashed=false`;
 const found=await google(token,'/files',{query:{q,fields:'files(id)',pageSize:'1',includeItemsFromAllDrives:'true'}});
 if(found.files?.[0])return found.files[0].id;
 return (await google(token,'/files',{method:'POST',body:{name,mimeType:FOLDER,parents:[parent]},query:{fields:'id'}})).id;
}

/** Abre uma sessão de envio retomável. Com origin, o navegador pode enviar direto ao Google (CORS). */
async function uploadSession(token,{name,mime,size,parent,origin}){
 const response=await fetch(uploadApi+'?uploadType=resumable&supportsAllDrives=true&fields='+encodeURIComponent(fileFields),{
  method:'POST',signal:AbortSignal.timeout(15000),
  headers:{Authorization:'Bearer '+token,'Content-Type':'application/json; charset=UTF-8','X-Upload-Content-Type':mime||'application/octet-stream','X-Upload-Content-Length':String(size),...(origin?{Origin:origin}:{})},
  body:JSON.stringify({name,parents:[parent]})
 });
 const location=response.headers.get('location');
 if(!response.ok||!location)fail(502,'O Google Drive não abriu o envio.');
 return location;
}
async function uploadBytes(token,{name,mime,parent,data}){
 const location=await uploadSession(token,{name,mime,size:data.length,parent});
 const response=await fetch(location,{method:'PUT',body:data,headers:{'Content-Type':mime||'application/octet-stream'},signal:AbortSignal.timeout(120000)});
 if(!response.ok)fail(502,'O Google Drive não confirmou o envio.');
 return response.json();
}
const shape=f=>({id:f.id,name:f.name,mime:f.mimeType,folder:f.mimeType===FOLDER,size:f.size?Number(f.size):null,updatedAt:f.modifiedTime,url:f.webViewLink||null,thumbnail:!!f.thumbnailLink});
const appOrigin=req=>{const o=req.get('origin');return o&&/^https?:\/\/[^/]+$/.test(o)?o:null;};

/** Cria a pasta raiz do app logo após a conexão. */
export async function createAgencyRoot(accessToken){
 const created=await google(accessToken,'/files',{method:'POST',body:{name:ROOT_NAME,mimeType:FOLDER},query:{fields:'id'}});
 return created.id;
}

// Registrar antes de installGoogleIntegration: as rotas genéricas /:service tratariam "agency-drive" como desconhecido.
export function installAgencyDrive(app,{uploadDir}){
 const memory=multer({storage:multer.memoryStorage(),limits:{fileSize:MAX,files:1}});

 app.post('/api/integrations/google/agency-drive/start',async(req,res)=>{
  requireAdmin(req.user);
  const c=googleConfig('drive');
  if(!googleConfigured(c))fail(503,'O OAuth do Google Drive ainda não está configurado.');
  const state=randomBytes(32).toString('base64url'),verifier=randomBytes(48).toString('base64url');
  await pool.query('DELETE FROM google_oauth_attempts WHERE expires_at<=now()');
  await pool.query(`INSERT INTO google_oauth_attempts(state_hash,user_id,service,verifier,expires_at,for_agency)
   VALUES($1,$2,'drive',$3,now()+interval '10 minutes',true)`,[googleStateHash(req,state),req.user.id,verifier]);
  const query=new URLSearchParams({
   client_id:c.client_id,redirect_uri:c.redirect_uri,response_type:'code',state,
   code_challenge:createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'S256',
   scope:['openid','email',...googleScopes.drive].join(' '),access_type:'offline',prompt:'consent'
  });
  res.json({url:'https://accounts.google.com/o/oauth2/v2/auth?'+query});
 });

 app.delete('/api/integrations/google/agency-drive',async(req,res)=>{
  requireAdmin(req.user);
  const row=(await pool.query('SELECT refresh_cipher FROM agency_google_drive WHERE id')).rows[0];
  if(row){
   const token=await openSecret(row.refresh_cipher,agencyContext);
   const response=await fetch('https://oauth2.googleapis.com/revoke',{method:'POST',body:new URLSearchParams({token}),signal:AbortSignal.timeout(12000)}).catch(()=>null);
   if(response&&!response.ok&&response.status!==400)fail(502,'O Google não confirmou a revogação. Tente novamente.');
   await pool.query('DELETE FROM agency_google_drive WHERE id AND refresh_cipher=$1',[row.refresh_cipher]);
   await audit(pool,req.user,'disconnected','agency_google_drive',null,{});
  }
  res.json({ok:true});
 });

 app.get('/api/agency-drive/files',async(req,res)=>{
  requireAccess(req.user);
  const {token,root}=await agencyToken();
  const folder=req.query.folderId?driveId.parse(req.query.folderId):root;
  const breadcrumbs=await insideRoot(token,root,folder);
  const search=typeof req.query.q==='string'?req.query.q.trim().slice(0,120):'';
  const pageToken=typeof req.query.pageToken==='string'&&/^[A-Za-z0-9_~.-]{1,400}$/.test(req.query.pageToken)?req.query.pageToken:undefined;
  const q=`'${driveQuery(folder)}' in parents and trashed=false`+(search?` and name contains '${driveQuery(search)}'`:'');
  const list=await google(token,'/files',{query:{q,fields:`nextPageToken,files(${fileFields})`,orderBy:'folder,name',pageSize:'200',includeItemsFromAllDrives:'true',...(pageToken?{pageToken}:{})}});
  res.set('Cache-Control','no-store').json({folderId:folder===root?'':folder,breadcrumbs,items:(list.files||[]).map(shape),nextPageToken:list.nextPageToken||null});
 });

 app.post('/api/agency-drive/folders',async(req,res)=>{
  requireAccess(req.user,true);
  const data=z.object({name:folderName,parentId:z.union([driveId,z.literal('')]).optional()}).strict().parse(req.body);
  const {token,root}=await agencyToken();
  const parent=data.parentId||root;await insideRoot(token,root,parent);
  const created=await google(token,'/files',{method:'POST',body:{name:driveFolderName(data.name),mimeType:FOLDER,parents:[parent]},query:{fields:fileFields}});
  await audit(pool,req.user,'created_folder','agency_google_drive',null,{name:created.name});
  res.status(201).json(shape(created));
 });

 // Envio pequeno pelo servidor (até 20 MB; na Vercel o corpo é limitado, então o app usa a sessão direta acima de 4 MB).
 app.post('/api/agency-drive/files',(req,_res,next)=>{requireAccess(req.user,true);next();},memory.single('file'),async(req,res)=>{
  if(!req.file?.size)fail(422,'Selecione um arquivo de até 20 MB.');
  const parentId=z.union([driveId,z.literal('')]).optional().parse(req.body?.parentId);
  const {token,root}=await agencyToken();
  const parent=parentId||root;await insideRoot(token,root,parent);
  const file=await uploadBytes(token,{name:String(req.file.originalname||'arquivo').slice(0,250),mime:req.file.mimetype,parent,data:req.file.buffer});
  await audit(pool,req.user,'uploaded','agency_google_drive',null,{name:file.name,size:req.file.size});
  res.status(201).json(shape(file));
 });
 // Sessão de envio direto do navegador para o Google, sem passar o arquivo pelo servidor.
 app.post('/api/agency-drive/upload-session',async(req,res)=>{
  requireAccess(req.user,true);
  const data=z.object({name:z.string().trim().min(1).max(250),mime:z.string().max(150).default('application/octet-stream'),size:z.number().int().min(1).max(MAX),parentId:z.union([driveId,z.literal('')]).optional()}).strict().parse(req.body);
  const {token,root}=await agencyToken();
  const parent=data.parentId||root;await insideRoot(token,root,parent);
  const url=await uploadSession(token,{name:data.name,mime:data.mime,size:data.size,parent,origin:appOrigin(req)});
  await audit(pool,req.user,'upload_session','agency_google_drive',null,{name:data.name,size:data.size});
  res.set('Cache-Control','no-store').json({url});
 });

 app.delete('/api/agency-drive/files/:id',async(req,res)=>{
  requireAccess(req.user,true);
  const id=driveId.parse(req.params.id);
  const {token,root}=await agencyToken();
  if(id===root)fail(422,'A pasta principal do app não pode ser removida.');
  await insideRoot(token,root,id);
  await google(token,'/files/'+id,{method:'PATCH',body:{trashed:true},query:{fields:'id'}});
  await audit(pool,req.user,'trashed','agency_google_drive',null,{id});
  res.json({ok:true});
 });

 app.get('/api/agency-drive/files/:id/thumbnail',async(req,res)=>{
  requireAccess(req.user);
  const id=driveId.parse(req.params.id);
  const {token,root}=await agencyToken();
  await insideRoot(token,root,id);
  const meta=await google(token,'/files/'+id,{query:{fields:'thumbnailLink'}});
  const link=URL.parse(meta.thumbnailLink||'');
  if(!link||link.protocol!=='https:'||!/(^|\.)googleusercontent\.com$|(^|\.)google\.com$/.test(link.hostname))fail(404,'Miniatura indisponível.');
  const image=await fetch(link,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(12000)});
  const type=image.headers.get('content-type')||'';
  if(!image.ok||!type.startsWith('image/'))fail(404,'Miniatura indisponível.');
  res.set({'Content-Type':type,'Cache-Control':'private, max-age=600','X-Content-Type-Options':'nosniff'}).send(Buffer.from(await image.arrayBuffer()));
 });

 // Seletor do Google com a conta da agência: o arquivo escolhido passa a ser visível pelo app (drive.file).
 app.post('/api/agency-drive/picker',async(req,res)=>{
  requireAccess(req.user,true);
  const key=process.env.GOOGLE_PICKER_API_KEY,project=process.env.GOOGLE_PICKER_PROJECT_NUMBER;
  if(!key||!project)fail(503,'O seletor Google Drive ainda não está configurado.');
  const {token}=await agencyToken();
  res.set('Cache-Control','no-store').json({token,key,project});
 });
 app.post('/api/agency-drive/file',async(req,res)=>{
  requireAccess(req.user);
  const id=driveId.parse(req.body?.id);
  const {token}=await agencyToken();
  const file=await google(token,'/files/'+id,{query:{fields:'name,webViewLink,trashed'}});
  const url=URL.parse(file.webViewLink||'');
  if(file.trashed||url?.protocol!=='https:'||!['docs.google.com','drive.google.com'].includes(url.hostname))fail(422,'Este arquivo não tem um link de abertura válido.');
  res.json({name:file.name,url:url.href});
 });

 // Copia um anexo enviado na demanda para Clientes/<cliente>/<AAAA-MM>/<demanda> no Drive da agência.
 app.post('/api/attachments/:id/copy-to-drive',async(req,res)=>{
  requireAccess(req.user,true);
  authorize(req.user,'tasks');
  const attachment=(await pool.query("SELECT * FROM attachments WHERE id=$1 AND resource='tasks'",[z.uuid().parse(req.params.id)])).rows[0];
  if(!attachment)fail(404,'Anexo não encontrado.');
  if(attachment.url||!attachment.filename)fail(422,'Este anexo já é um link e não precisa ser copiado.');
  const task=unpack(await getRecord(pool,req.user,'tasks',attachment.record_id));
  const client=task.clientId?(await pool.query('SELECT title FROM m_clients WHERE id=$1',[task.clientId])).rows[0]?.title:null;
  const {token,root}=await agencyToken();
  let parent=root;
  for(const name of copyPath({client,title:task.title,date:attachment.created_at||new Date()}))parent=await findOrCreateFolder(token,parent,name);
  const data=await readStoredFile(resolve(uploadDir,attachment.filename));
  const file=await uploadBytes(token,{name:attachment.name,mime:attachment.mime,parent,data});
  await audit(pool,req.user,'copied_to_drive','tasks',task.id,{attachment:attachment.id,name:attachment.name});
  res.status(201).json({name:file.name,url:file.webViewLink||null});
 });
}

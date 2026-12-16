import {access,readFile,mkdir,rename,unlink as fsUnlink,writeFile} from 'node:fs/promises';
import {resolve,dirname,basename} from 'node:path';
import {randomUUID} from 'node:crypto';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {get,head,del,put} from '@vercel/blob';
import {handleUpload} from '@vercel/blob/client';
import {z} from 'zod';
import {pool,transaction} from './db.js';
import {cookie,digest,fail,currentUser} from './security.js';
import {authorize,getRecord} from './records.js';
import {hasCapability,clientScope} from '../shared/permissions.js';

export const blobEnabled=()=>Boolean(process.env.BLOB_READ_WRITE_TOKEN);
const fileName=z.uuid();
const payload=z.object({target:z.string().max(300),name:z.string().min(1).max(250),mime:z.string().max(150),size:z.number().int().min(1).max(20*1024*1024)}).strict();
const tempRoot=()=>resolve(process.env.UPLOAD_DIR||'uploads');
const pathOf=name=>resolve(tempRoot(),fileName.parse(name));
const pending=new Map();

export async function ensureStoredLocal(name){
 const local=pathOf(name);
 if(!blobEnabled())return local;
 try{await access(local);return local;}catch{}
 if(!pending.has(name))pending.set(name,(async()=>{
  const data=await get('files/'+name,{access:'private'});
  if(!data||data.statusCode!==200)fail(404,'Arquivo não encontrado.');
  if(data.blob.size>20*1024*1024)fail(413,'Arquivo excede o limite.');
  await mkdir(tempRoot(),{recursive:true});const tmp=local+'.'+randomUUID();
  try{await pipeline(Readable.fromWeb(data.stream),(await import('node:fs')).createWriteStream(tmp));await rename(tmp,local);}
  catch(error){await fsUnlink(tmp).catch(()=>{});throw error;}
  return local;
 })().finally(()=>pending.delete(name)));
 return pending.get(name);
}
export async function readStoredFile(path){
 if(blobEnabled()&&dirname(resolve(path))===tempRoot())await ensureStoredLocal(basename(path));
 return readFile(path);
}
export async function removeStoredFile(path){
 if(blobEnabled()&&dirname(resolve(path))===tempRoot())await del('files/'+fileName.parse(basename(path)));
 await fsUnlink(path).catch(error=>{if(error.code!=='ENOENT')throw error;});
}
export function storedFilePath(name){
 return pathOf(fileName.parse(name));
}
export async function writeStoredFile(name,buffer,mime){
 const uuid=fileName.parse(name),local=pathOf(uuid);
 await mkdir(tempRoot(),{recursive:true});
 await writeFile(local,buffer);
 if(blobEnabled())await put('files/'+uuid,buffer,{access:'private',addRandomSuffix:false,contentType:mime});
 return local;
}
async function actor(req,target){
 if(target.startsWith('/api/portal/')){
  const raw=(req.headers.cookie||'').match(/(?:^|;\s*)m88_portal=([^;]+)/)?.[1]||'';
  const a=(await pool.query(`SELECT a.id,a.areas,r.areas AS root_areas FROM portal_sessions s
    JOIN portal_accounts a ON a.id=s.account_id JOIN m_clients c ON c.id=a.client_id
    JOIN portal_accounts r ON r.client_id=a.client_id AND r.is_primary AND r.enabled
    WHERE s.token_hash=$1 AND s.expires_at>now() AND a.enabled AND NOT a.must_change_password AND c.status='Ativo'`,[digest(raw)])).rows[0];
  if(!a)fail(401,'Entre no portal para enviar arquivos.');
  const area=target==='/api/portal/files'?'arquivos':target==='/api/portal/messages/audio'?'mensagens':null;
  if(!area||!a.areas.includes(area)||!a.root_areas.includes(area))fail(403,'Área não habilitada.');
  return 'portal:'+a.id;
 }
 const row=(await pool.query('SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>now() AND u.active',[digest(cookie(req))])).rows[0];
 if(!row)fail(401,'Entre para enviar arquivos.');const user=currentUser(row);
 if(user.role==='viewer')fail(403,'Acesso somente leitura.');
 const record=target.match(/^\/api\/records\/([A-Za-z]+)\/([\w-]+)\/attachments$/);
 if(record){authorize(user,record[1],true);await getRecord(pool,user,record[1],record[2]);}
 else if(/^\/api\/social\/assets\/[\w-]+$/.test(target)){authorize(user,'socialPosts',true);const clientId=target.slice('/api/social/assets/'.length);const client=await pool.query("SELECT id FROM m_clients WHERE id=$1 AND status='Ativo'",[clientId]);const scope=clientScope(user);if(!client.rowCount||(!scope.all&&!scope.clientIds.includes(clientId)))fail(404,'Cliente não encontrado.');}
 else if(target==='/api/drive/files'){if(!hasCapability(user,'drive'))fail(403,'Sem acesso aos arquivos.');}
 else if(target==='/api/demand-approval-batches'){authorize(user,'tasks',true);authorize(user,'approvals',true);}
 else fail(422,'Destino de upload inválido.');
 return 'user:'+user.id;
}

// Keep abandoned uploads for a day to avoid racing a final record transaction.
export async function cleanAbandonedUploads(){
 if(!blobEnabled())return;
 const rows=(await pool.query(`SELECT t.filename,
   EXISTS(SELECT 1 FROM attachments a WHERE a.filename=t.filename::text)
   OR EXISTS(SELECT 1 FROM drive_files f WHERE f.filename=t.filename::text)
   OR EXISTS(SELECT 1 FROM social_assets s WHERE s.filename=t.filename::text) AS referenced
   FROM blob_upload_tickets t WHERE t.expires_at<now()-interval '1 day' LIMIT 100`)).rows;
 for(const row of rows){
  if(!row.referenced)await removeStoredFile(pathOf(row.filename));
  await pool.query('DELETE FROM blob_upload_tickets WHERE filename=$1',[row.filename]);
 }
 return {checked:rows.length};
}

export function installBlobStorage(app,{uploadDir,limit}){
 app.get('/api/storage/config',(_req,res)=>res.json({direct:blobEnabled()}));
 app.post('/api/storage/upload',limit,async(req,res)=>{
  if(!blobEnabled())fail(503,'Armazenamento não configurado.');
  const result=await handleUpload({request:req,body:req.body,
   onBeforeGenerateToken:async(pathname,raw)=>{
    if(!/^files\/[0-9a-f-]{36}$/.test(pathname))fail(422,'Arquivo inválido.');const name=fileName.parse(pathname.slice(6));
    const input=payload.parse(JSON.parse(raw||'{}')),owner=await actor(req,input.target);
    await pool.query("INSERT INTO blob_upload_tickets(filename,actor,target,name,mime,size,expires_at) VALUES($1,$2,$3,$4,$5,$6,now()+interval '15 minutes')",[name,owner,input.target,input.name,input.mime,input.size]);
    return {allowedContentTypes:[input.mime||'application/octet-stream'],maximumSizeInBytes:input.size,addRandomSuffix:false,allowOverwrite:false,validUntil:Date.now()+10*60000};
   },onUploadCompleted:async()=>{}
  });res.json(result);
 });
 app.use(async(req,res,next)=>{
  // All routes below retain their original authorization before any file is served.
  if(blobEnabled()){
   const original=res.sendFile.bind(res);
   res.sendFile=function(path,...args){
    if(dirname(resolve(path))!==resolve(uploadDir))return original(path,...args);
    ensureStoredLocal(basename(path)).then(()=>{res.set('Cache-Control','private, no-store');original(path,...args);}).catch(next);
    return res;
   };
  }
  if(req.headers['x-direct-upload']!=='1')return next();
  try{
   if(!blobEnabled()||req.method!=='POST')fail(422,'Upload inválido.');
   const input=z.object({fields:z.record(z.string(),z.string()),uploads:z.array(z.object({field:z.string().max(40),filename:z.uuid()})).min(1).max(50)}).strict().parse(req.body);
   const target=new URL(req.originalUrl,'http://local').pathname,owner=await actor(req,target),files=[];
   // Consume all tickets atomically; blobs and final record authorization stay private.
   const tickets=await transaction(async db=>{
    const result=[];
    for(const item of input.uploads){
     const row=(await db.query('UPDATE blob_upload_tickets SET consumed_at=now() WHERE filename=$1 AND actor=$2 AND target=$3 AND consumed_at IS NULL AND expires_at>now() RETURNING *',[item.filename,owner,target])).rows[0];
     if(!row)fail(422,'Upload expirado ou já utilizado. Selecione o arquivo novamente.');
     result.push({...row,field:item.field});
    }return result;
   });
   if(tickets.reduce((sum,row)=>sum+Number(row.size),0)>100*1024*1024)fail(413,'O lote deve ter até 100 MB.');
   for(const row of tickets){
    const meta=await head('files/'+row.filename);
    if(meta.size!==Number(row.size))fail(422,'O arquivo não corresponde ao upload.');
    const path=await ensureStoredLocal(row.filename);
    files.push({fieldname:row.field,originalname:row.name,mimetype:row.mime,filename:row.filename,path,size:Number(row.size),destination:uploadDir,encoding:'7bit'});
   }
   req.body=input.fields;req.files=files;req.file=files.length===1?files[0]:undefined;
   next();
  }catch(error){next(error);}
 });
}

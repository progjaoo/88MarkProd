import {createHash,randomUUID} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {removeStoredFile as unlink} from './blobStorage.js';
import multer from 'multer';
import {z} from 'zod';
import {transaction,unpack} from './db.js';
import {authorize,getRecord,saveRecord} from './records.js';
import {digest,fail,localToday} from './security.js';
import {openSecret} from './secretStore.js';
import {createApprovalRound} from './workflows.js';

const maxFileSize=20*1024*1024;
const maxFiles=20;
const link=z.string().trim().max(2048).url().refine(value=>{
  const scheme=URL.parse(value)?.protocol;
  return scheme==='https:'||scheme==='http:';
},'Use um link HTTP ou HTTPS.');
const payload=z.object({
  requestId:z.uuid(),
  clientId:z.uuid(),
  boardId:z.uuid().optional(),
  mode:z.literal('single').optional(),
  name:z.string().trim().max(140).default(''),
  items:z.array(z.object({
    title:z.string().trim().min(1).max(500),
    description:z.string().max(20000).default(''),
    links:z.array(z.union([link,z.object({url:link,name:z.string().trim().min(1).max(200)}).strict()])).max(10).default([]),
    fileCount:z.number().int().min(0).max(maxFiles).default(0)
  }).strict()).min(1).max(20)
}).strict().refine(input=>input.mode!=='single'||input.items.length===1,'Envie uma demanda por vez neste formulário.');

function readPayload(value) {
  let input;
  try{input=JSON.parse(value);}catch{fail(422,'Os dados do lote são inválidos.');}
  return payload.parse(input);
}

function descriptionWithLinks(item) {
  if(!item.links.length)return item.description;
  const escaped=value=>value.replace(/[&<>"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[char]));
  const links=item.links.map((link,index)=>{
    const named=typeof link!=='string';
    const url=named?link.url:link;
    const label=named?link.name:`Link ${index+1}`;
    return `<li><a href="${escaped(url)}">${escaped(label)}</a></li>`;
  }).join('');
  return `${item.description}<p>Links anexados</p><ul>${links}</ul>`;
}

async function findBoard(db,user,input) {
  let id=input.boardId;
  if(!id){
    const match=(await db.query(`SELECT id FROM m_boards WHERE client_id=$1 OR client_id IS NULL
      ORDER BY (client_id=$1) DESC NULLS LAST,created_at,id LIMIT 1`,[input.clientId])).rows[0];
    if(!match)fail(422,'Crie um quadro para este cliente ou um quadro compartilhado.');
    id=match.id;
  }
  const board=unpack(await getRecord(db,user,'boards',id,'key'));
  if((board.clientId&&board.clientId!==input.clientId)||!board.columns?.length)
    fail(422,'Selecione um cliente compatível com o quadro.');
  return board;
}

async function submit(db,user,input,files,fingerprint) {
  const {requestId,clientId}=input;
  const single=input.mode==='single';
  await getRecord(db,user,'clients',clientId);
  const name=single?input.items[0].title:input.name||`Lote de demandas · ${localToday().split('-').reverse().join('/')}`;
  const claim=await db.query(`INSERT INTO approval_batch_submissions(id,user_id,name,fingerprint)
    VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING id`,[requestId,user.id,name,fingerprint]);
  if(!claim.rowCount){
    const previous=(await db.query('SELECT * FROM approval_batch_submissions WHERE id=$1',[requestId])).rows[0];
    if(previous?.user_id!==user.id||previous.fingerprint!==fingerprint)
      fail(409,'Este identificador já foi usado. Confira a aprovação antes de reenviar.');
    const rounds=(await db.query(`SELECT id,task_id,round,snapshot,
      CASE WHEN expires_at>now() AND token_hash IS NOT NULL THEN token_cipher END AS token_cipher FROM approvals
      WHERE batch_id=$1 OR id=$2 ORDER BY created_at,id`,[requestId,previous.single_approval_id])).rows;
    const results=[];
    for(const row of rounds){
      await getRecord(db,user,'tasks',row.task_id);
      results.push({
        id:row.id,taskId:row.task_id,round:row.round,title:row.snapshot.title,
        url:row.token_cipher?`/public/approval/${await openSecret(row.token_cipher,'approval:'+row.id)}`:null
      });
    }
    return {id:requestId,name:previous.name,replayed:true,results};
  }
  const board=await findBoard(db,user,input);
  const results=[];
  let fileOffset=0;
  for(const item of input.items){
    const task=await saveRecord(db,user,'tasks',{
      title:item.title,description:descriptionWithLinks(item),kind:'Demanda',
      boardId:board.id,column:board.columns[0],clientId,status:'Aberta'
    });
    const attachments=files.slice(fileOffset,fileOffset+item.fileCount);
    fileOffset+=item.fileCount;
    for(const file of attachments){
      await db.query(`INSERT INTO attachments(id,resource,record_id,user_id,name,filename,mime,size)
        VALUES($1,'tasks',$2,$3,$4,$5,$6,$7)`,[
        randomUUID(),task.id,user.id,file.originalname.slice(0,250),file.filename,file.mimetype,file.size
      ]);
    }
    const round=await createApprovalRound(db,user,task.id,single?undefined:{id:requestId,kind:'Demanda',boardId:board.id});
    if(single)await db.query('UPDATE approval_batch_submissions SET single_approval_id=$2 WHERE id=$1',[requestId,round.id]);
    results.push({...round,taskId:task.id,title:task.title});
  }
  return {id:requestId,name,replayed:false,results};
}

export function installDemandApprovalBatches(app,uploadDir) {
  const upload=multer({
    storage:multer.diskStorage({destination:uploadDir,filename:(_req,_file,callback)=>callback(null,randomUUID())}),
    limits:{fileSize:maxFileSize,files:maxFiles,fields:1,fieldSize:2*1024*1024,parts:maxFiles+2}
  });
  app.post('/api/demand-approval-batches',(req,_res,next)=>{
    authorize(req.user,'tasks',true);
    authorize(req.user,'approvals',true);
    next();
  },upload.array('files',maxFiles),async(req,res)=>{
    const files=req.files||[];
    let keepFiles=false;
    try{
      const input=readPayload(req.body?.batch);
      if(files.length!==input.items.reduce((sum,item)=>sum+item.fileCount,0))
        fail(422,'Os arquivos recebidos não correspondem aos anexos do lote.');
      const attachments=await Promise.all(files.map(async file=>{
        const hash=createHash('sha256');
        for await(const chunk of createReadStream(file.path))hash.update(chunk);
        return [file.originalname,file.mimetype,hash.digest('hex')];
      }));
      const fingerprint=digest(JSON.stringify([input,attachments]));
      const batch=await transaction(db=>submit(db,req.user,input,files,fingerprint));
      keepFiles=!batch.replayed;
      res.status(batch.replayed?200:201).json(batch);
    }finally{
      if(!keepFiles)await Promise.allSettled(files.map(file=>unlink(file.path)));
    }
  });
}

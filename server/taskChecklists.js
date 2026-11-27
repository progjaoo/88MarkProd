import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import {transaction,unpack} from './db.js';
import {authorize,getRecord,saveRecord,removeRecord,audit} from './records.js';
import {editable,uuid} from './validation.js';
import {fail} from './security.js';
const inputSchema=z.object({
 taskVersion:z.number().int().positive(),direction:z.enum(['into-task','out-of-task']),mode:z.enum(['copy','move']),
 sourceId:uuid.optional(),sourceVersion:z.number().int().positive().optional(),checklistId:uuid.optional(),keepDone:z.boolean().optional()
}).strict();
const plainItems=(items,{copy=false,keepDone=true}={})=>(items||[]).map(item=>({id:copy?randomUUID():item.id,title:item.title,done:keepDone?!!item.done:false}));
export function installTaskChecklists(app){
 app.post('/api/tasks/:id/checklists/transfer',async(req,res)=>{
  const taskId=uuid.parse(req.params.id),input=inputSchema.parse(req.body);
  authorize(req.user,'tasks',true);authorize(req.user,'checklists',input.direction==='out-of-task'||input.mode==='move');
  const result=await transaction(async db=>{
   // Every transfer takes the task lock before the standalone checklist lock.
   const task=unpack(await getRecord(db,req.user,'tasks',taskId,true));
   if(task.version!==input.taskVersion)fail(409,'A demanda mudou. Reabra e confira a versão atual antes de transferir.');
   const lists=task.checklists||[];
   if(input.direction==='into-task'){
    if(!input.sourceId||!input.sourceVersion)fail(422,'Informe a checklist de origem e sua versão.');
    const sourceRow=await getRecord(db,req.user,'checklists',input.sourceId,true),source=unpack(sourceRow);
    if(source.version!==input.sourceVersion)fail(409,'A checklist de origem mudou. Atualize a lista antes de transferir.');
    if(lists.length>=20)fail(422,'A demanda já tem o limite de 20 checklists.');
    if(source.title.length>200)fail(422,'O título da checklist deve ter até 200 caracteres para entrar na demanda.');
    // The embedded format contains title and items only. Refuse a move that
    // would silently discard standalone metadata or change its client/owner.
    if(input.mode==='move'){
     const nonempty=v=>v!==undefined&&v!==null&&v!==''&&v!==false&&(!Array.isArray(v)||v.length>0);
     const metadata=Object.entries(sourceRow.data||{}).some(([key,value])=>!['initialItems','checkItems','scope'].includes(key)&&nonempty(value));
     if(metadata||source.checkItems?.some(item=>item.period)||(source.clientId&&source.clientId!==task.clientId)||(source.ownerId&&source.ownerId!==req.user.id))
      fail(409,'Esta checklist tem prazo, pasta, metadados ou vínculo de cliente/responsável que não cabem na demanda. Use Copiar para manter a origem completa.');
    }
    if(input.mode==='move'&&(await db.query("SELECT id FROM attachments WHERE resource='checklists' AND record_id=$1 UNION ALL SELECT id FROM comments WHERE resource='checklists' AND record_id=$1 LIMIT 1",[source.id])).rowCount)
     fail(409,'Esta checklist tem arquivos ou comentários. Use Copiar para preservar esses registros na origem.');
    const list={id:input.mode==='move'?source.id:randomUUID(),title:source.title,items:plainItems(source.checkItems,{copy:input.mode==='copy',keepDone:input.mode==='move'||!!input.keepDone})};
    if(lists.some(l=>l.id===list.id))fail(409,'Esta checklist já está vinculada à demanda.');
    const updated=await saveRecord(db,req.user,'tasks',{...editable('tasks',task),checklists:[...lists,list]},task.id,task.version);
    if(input.mode==='move')await removeRecord(db,req.user,'checklists',source.id,source.version);
    await audit(db,req.user,'checklist_'+input.mode+'_into_task','tasks',task.id,{sourceId:source.id,listId:list.id,items:list.items.length});
    return {task:updated,checklist:null};
   }
   if(!input.checklistId)fail(422,'Informe a checklist da demanda.');
   const list=lists.find(l=>l.id===input.checklistId);if(!list)fail(404,'A checklist não está mais nesta demanda.');
   const items=plainItems(list.items,{copy:input.mode==='copy',keepDone:true});
   const created=await saveRecord(db,req.user,'checklists',{title:list.title,clientId:task.clientId||'',ownerId:req.user.id,scope:'Pessoal',status:items.length&&items.every(i=>i.done)?'Concluído':'Em andamento',initialItems:items.map(i=>i.title)});
   // saveRecord initializes standalone items on create; update within the same
   // transaction to preserve exact completion and UUIDs for a move.
   const target=await saveRecord(db,req.user,'checklists',{...editable('checklists',created),checkItems:items},created.id,created.version);
   // Copy also advances the task version, making a retry with the same version
   // fail instead of silently creating a duplicate standalone checklist.
   const updated=await saveRecord(db,req.user,'tasks',{...editable('tasks',task),checklists:input.mode==='move'?lists.filter(l=>l.id!==list.id):lists},task.id,task.version);
   await audit(db,req.user,'checklist_'+input.mode+'_out_of_task','tasks',task.id,{destinationId:target.id,listId:list.id,items:items.length});
   return {task:updated,checklist:target};
  });res.json(result);
 });
}


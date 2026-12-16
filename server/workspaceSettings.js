import {planningSchema} from './planningSchema.js';
import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import {pool,transaction,unpack} from './db.js';
import {audit,authorize,getRecord,saveRecord,visible} from './records.js';
import {fail} from './security.js';
import {validAvatar} from './accountSettings.js';
import {modules} from '../shared/catalog.js';
import {tables} from './db.js';
import {clientScope,hasCapability} from '../shared/permissions.js';
import {normalizeCreationDefaults} from '../shared/creationDefaults.js';
const blankUuid=z.union([z.uuid(),z.literal('')]);
const entry=z.object({id:z.uuid(),name:z.string().trim().min(1).max(100),color:z.string().regex(/^#[\da-fA-F]{6}$/).default('#6958cf'),description:z.string().trim().max(300).optional(),emoji:z.string().trim().max(16).optional()}).strict();
const boardColumn=z.object({id:z.uuid(),name:z.string().trim().min(1).max(100),color:z.string().regex(/^#[\da-fA-F]{6}$/),cards:z.array(z.string().trim().min(1).max(500)).max(50)}).strict();
const boardTemplate=z.object({id:z.uuid(),title:z.string().trim().min(1).max(200),description:z.string().max(10000),isDefault:z.boolean(),columns:z.array(boardColumn).min(1).max(30)}).strict();
const schemas={
 planningLibrary:z.object({improvements:z.array(z.string().trim().min(1).max(300)).max(200),funnelActions:z.array(z.string().trim().min(1).max(300)).max(200)}).strict(),
 planningDefaults:planningSchema,
 boardTemplates:z.array(boardTemplate).max(100),
 brand:z.object({accent:z.string().regex(/^#[\da-fA-F]{6}$/),horizontalLight:z.string().max(340000).refine(validAvatar),horizontalDark:z.string().max(340000).refine(validAvatar),symbolLight:z.string().max(340000).refine(validAvatar),symbolDark:z.string().max(340000).refine(validAvatar)}).strict(),
 agencyAutomation:z.object({approvalReminder:z.boolean(),invoiceReminder:z.boolean(),entryFormId:blankUuid,signatureEmailCode:z.boolean()}).strict(),
 creationDefaults:z.object({ownerIds:z.array(z.union([z.literal('@creator'),z.uuid()])).max(100)}).strict(),
 captionDefaults:z.array(z.object({id:z.uuid(),clientId:blankUuid,content:z.string().trim().min(1).max(30000)}).strict()).max(300),
 teamStructure:z.object({departments:z.array(entry).max(100),jobs:z.array(entry).max(100)}).strict(),
 clientManual:z.object({title:z.string().trim().min(1).max(200),content:z.string().max(100000)}).strict()
};
const defaults={planningLibrary:{improvements:[],funnelActions:[]},planningDefaults:null,boardTemplates:[],brand:{accent:'#faa422',horizontalLight:'',horizontalDark:'',symbolLight:'',symbolDark:''},agencyAutomation:{approvalReminder:false,invoiceReminder:false,entryFormId:'',signatureEmailCode:false},creationDefaults:{ownerIds:['@creator']},captionDefaults:[],teamStructure:{departments:[],jobs:[]},clientManual:{title:'Guia de trabalho com a agência',content:''}};
export async function workspaceSetting(key,db=pool){const row=(await db.query('SELECT value,version FROM settings WHERE key=$1',[key])).rows[0];let value=row?.value??defaults[key];if(key==='creationDefaults')value=normalizeCreationDefaults(value);return {value,version:row?.version||0};}
export function installWorkspaceSettings(app){
 app.get('/api/workspace-settings/:key',async(req,res)=>{const key=req.params.key;if(!schemas[key])fail(404,'Configuração indisponível.');if(!['brand','teamStructure','captionDefaults','planningLibrary','planningDefaults'].includes(key)&&req.user.role!=='admin')fail(403,'Acesso administrativo necessário.');if(['planningLibrary','planningDefaults'].includes(key)&&!['monthlyPlanning','storyCalendar','internalPlanning'].some(c=>hasCapability(req.user,c)))fail(403,'Acesso ao planejamento necessário.');const out=await workspaceSetting(key);if(key==='captionDefaults'){if(!hasCapability(req.user,'production'))fail(403,'Acesso à produção necessário.');const scope=clientScope(req.user);if(!scope.all)out.value=out.value.filter(x=>!x.clientId||scope.clientIds.includes(x.clientId));}res.json(out);});
 app.get('/api/settings/export',async(req,res)=>{if(req.user.role!=='admin')fail(403,'Acesso administrativo necessário.');const clientId=req.query.clientId?z.uuid().parse(req.query.clientId):null;if(clientId)await getRecord(pool,req.user,'clients',clientId);const records={};for(const mod of modules){const rows=(await pool.query(`SELECT id,title,status,data,client_id,owner_id,version,created_at,updated_at FROM ${tables[mod.key]} ${clientId?(mod.key==='clients'?'WHERE id=$1':'WHERE client_id=$1'):''} ORDER BY created_at`,clientId?[clientId]:[])).rows;records[mod.key]=rows.map(row=>({...row,data:Object.fromEntries(mod.fields.filter(f=>Object.hasOwn(row.data,f.key)).map(f=>[f.key,row.data[f.key]]))}));}const files=(await pool.query('SELECT id,resource,record_id,name,mime,size,created_at FROM attachments ORDER BY created_at')).rows;res.json({exportedAt:new Date().toISOString(),format:'Marketing88Pro business records v1',records,files:clientId?files.filter(f=>records[f.resource]?.some(r=>r.id===f.record_id)):files});await audit(pool,req.user,'export','settings',clientId,{clientOnly:!!clientId});});
 app.put('/api/workspace-settings/:key',async(req,res)=>{
  if(req.user.role!=='admin')fail(403,'Acesso administrativo necessário.');const key=req.params.key;if(!schemas[key])fail(404,'Configuração indisponível.');const input=z.object({version:z.number().int().min(0),value:schemas[key]}).strict().parse(req.body);
  const out=await transaction(async db=>{await db.query('SELECT pg_advisory_xact_lock(884510)');const old=await workspaceSetting(key,db);if(old.version!==input.version)fail(409,'Esta configuração mudou. Atualize antes de salvar.');
   if(key==='boardTemplates'){
    if(new Set(input.value.map(x=>x.id)).size!==input.value.length||input.value.filter(x=>x.isDefault).length>1)fail(422,'Use identificadores únicos e apenas um modelo padrão.');
    for(const model of input.value)if(new Set(model.columns.map(x=>x.name.toLowerCase())).size!==model.columns.length||new Set(model.columns.map(x=>x.id)).size!==model.columns.length)fail(422,'Remova colunas com nomes ou identificadores repetidos.');
   }
   if(key==='captionDefaults'){const ids=input.value.map(x=>x.clientId);if(new Set(ids).size!==ids.length)fail(422,'Use apenas uma legenda padrão por cliente ou para a agência.');for(const id of ids.filter(Boolean))await getRecord(db,req.user,'clients',id);}
   if(key==='agencyAutomation'&&input.value.entryFormId)await getRecord(db,req.user,'forms',input.value.entryFormId);
   if(key==='creationDefaults'){
    if(new Set(input.value.ownerIds).size!==input.value.ownerIds.length)fail(422,'Remova responsáveis repetidos.');
    for(const id of input.value.ownerIds)if(id!=='@creator'&&!(await db.query('SELECT 1 FROM users WHERE id=$1 AND active',[id])).rowCount)fail(422,'Selecione usuários ativos como responsáveis padrão.');
   }
   if(key==='teamStructure')for(const list of [input.value.departments,input.value.jobs])if(new Set(list.map(x=>x.name.toLowerCase())).size!==list.length||new Set(list.map(x=>x.id)).size!==list.length)fail(422,'Remova nomes e identificadores repetidos.');
   const row=(await db.query('INSERT INTO settings(key,value) VALUES($1,$2) ON CONFLICT(key) DO UPDATE SET value=$2,version=settings.version+1 RETURNING value,version',[key,JSON.stringify(input.value)])).rows[0];await audit(db,req.user,'settings','settings',null,{key});return row;});res.json(out);
 });
 app.post('/api/board-templates/:id/instantiate',async(req,res)=>{
  if(req.user.role!=='admin')fail(403,'Acesso administrativo necessário.');
  const id=z.uuid().parse(req.params.id),input=z.object({title:z.string().trim().min(1).max(200),clientId:blankUuid,folderId:blankUuid.optional(),version:z.number().int().min(0)}).strict().parse(req.body);
  const out=await transaction(async db=>{await db.query('SELECT pg_advisory_xact_lock(884510)');const state=await workspaceSetting('boardTemplates',db);if(state.version!==input.version)fail(409,'Os modelos mudaram. Atualize antes de usar.');const model=state.value.find(x=>x.id===id);if(!model)fail(404,'Modelo indisponível.');
   const board=await saveRecord(db,req.user,'boards',{title:input.title,clientId:input.clientId,folderId:input.folderId,description:model.description,template:'Kanban padrão',columns:model.columns.map(c=>c.name),columnColors:Object.fromEntries(model.columns.map(c=>[c.name,c.color]))});
   for(const column of model.columns)for(const title of column.cards)await saveRecord(db,req.user,'tasks',{title,clientId:input.clientId,boardId:board.id,column:column.name,kind:'Demanda',status:'Aberta',priority:'Normal'});
   return board;});res.status(201).json(out);
 });
 app.post('/api/boards/:id/duplicate',async(req,res)=>{
  const user=req.user,id=z.uuid().parse(req.params.id);
  const input=z.object({
   title:z.string().trim().min(1).max(200),clientId:blankUuid,folderId:blankUuid,
   copyCards:z.boolean(),version:z.number().int().positive()
  }).strict().parse(req.body);
  authorize(user,'boards',true);
  const result=await transaction(async db=>{
   const source=unpack(await getRecord(db,user,'boards',id,true));
   if(source.version!==input.version)fail(409,'O quadro mudou. Reabra a duplicação antes de continuar.');
   if(input.clientId)await getRecord(db,user,'clients',input.clientId);
   if(input.copyCards&&source.clientId!==input.clientId)fail(422,'Escolha o mesmo cliente para copiar as demandas.');
   const {title,clientId,folderId}=input;
   const {description,template,columns,columnColors,demandOrder,routeApproved,routeChanges,routeRejected}=source;
   const board=await saveRecord(db,user,'boards',{
    title,clientId,folderId,description,template,columns,columnColors,demandOrder,routeApproved,routeChanges,routeRejected
   });
   if(!input.copyCards)return board;
   const rows=(await db.query("SELECT * FROM m_tasks WHERE data->>'boardId'=$1 AND status<>'Arquivada' ORDER BY created_at,id",[id])).rows;
   for(const row of rows.filter(row=>visible(user,row,'tasks'))){
    const task=unpack(row);
    const {title,clientId,column,kind,format,priority,description,caption,tags,workTypeId}=task;
    const checklists=task.checklists?.map(list=>({
     ...list,id:randomUUID(),items:list.items.map(item=>({...item,id:randomUUID(),done:false}))
    }));
    await saveRecord(db,user,'tasks',{
     title,clientId,column,kind,format,priority,description,caption,tags,workTypeId,checklists,
     boardId:board.id,status:'Aberta',portalVisible:false
    });
   }
   return board;
  });
  res.status(201).json(result);
 });
 app.patch('/api/users/:id/employment',async(req,res)=>{if(req.user.role!=='admin')fail(403,'Acesso administrativo necessário.');const id=z.uuid().parse(req.params.id),input=z.object({department:z.string().max(100),jobTitle:z.string().max(100),hiredAt:z.union([z.iso.date(),z.literal('')]).optional(),birthday:z.union([z.iso.date(),z.literal('')]).optional()}).strict().parse(req.body);await transaction(async db=>{const row=(await db.query('SELECT id FROM users WHERE id=$1 FOR UPDATE',[id])).rows[0];if(!row)fail(404,'Pessoa indisponível.');const {value}=await workspaceSetting('teamStructure',db);if(input.department&&!value.departments.some(x=>x.name===input.department))fail(422,'Escolha um setor cadastrado.');if(input.jobTitle&&!value.jobs.some(x=>x.name===input.jobTitle))fail(422,'Escolha um cargo cadastrado.');await db.query('UPDATE users SET profile=profile||$2::jsonb WHERE id=$1',[id,JSON.stringify(input)]);await audit(db,req.user,'employment','users',id);});res.json({ok:true});});
}

import {emitToAgency} from './realtime.js';
import {buildMindMap,buildFunnel} from '../shared/canvasTemplates.js';
import {ensureStoredLocal} from './blobStorage.js';
import {guardSignedContract} from './contractSigning.js';
import {awardTask,awardChecks} from './rewards.js';
import {open} from 'node:fs/promises';
import {resolve} from 'node:path';
import { randomUUID } from 'node:crypto';
import {sendNotification} from './notifications.js';
import {mergeCreationPeople,normalizeCreationDefaults,resolveCreationPeople} from '../shared/creationDefaults.js';
import { modules, moduleMap } from '../shared/catalog.js';
import { pool, tables, unpack } from './db.js';
import { digest, fail } from './security.js';
import { editable, validate, uuid } from './validation.js';
import { hasCapability, clientScope, capabilitiesForResource } from '../shared/permissions.js';
import {onboardingSeed,onboardingStepDeadline} from '../shared/onboardingDefaults.js';
import {clientOnboardingFacts} from './onboardingFacts.js';
import {firedRules,applyPowerUps} from '../shared/powerUps.js';
import {executeEffects} from './powerUps.js';
import {agendaDay} from '../shared/agenda.js';
const finance = new Set(['transactions','accounts','categories','cards','cardInvoices','payroll','contracts','proposals','financeContacts']);
export function authorize(user, resource, write = false) {
  const special = { approvals:'approval' };
  if (!moduleMap[resource] && !special[resource]) fail(404, 'Módulo não encontrado.');
  if (special[resource] && !hasCapability(user,special[resource])) fail(403,'Seu perfil não tem permissão para acessar esta área.');
  const required = resource === 'clients' ? ['clients'] : capabilitiesForResource(resource);
  if (required.length && !required.some(key=>hasCapability(user,key))) fail(403, 'Seu perfil não tem permissão para acessar esta área.');
  if (resource === 'clients' && write && !hasCapability(user, 'clientData')) fail(403, 'Dados dos clientes exigem permissão de edição.');
  if (finance.has(resource) && !hasCapability(user, 'finance') && !hasCapability(user, 'proposals')) fail(403, 'Este módulo exige permissão financeira ou comercial.');
  if (resource === 'automations' && !hasCapability(user, 'crm')) fail(403, 'Regras exigem permissão de CRM.');
  if (write && user.role === 'viewer') fail(403, 'Seu acesso é somente leitura.');
}
export function visible(user, row, resource, ignoreClientScope = false) {
  const scope=clientScope(user);
  if (resource === 'clients') {
    if (!ignoreClientScope && !scope.all && !scope.clientIds.includes(row.id)) return false;
  }
  const clientId=row.client_id||row.data?.clientId;
  if(!ignoreClientScope&&!scope.all&&clientId&&!scope.clientIds.includes(clientId))return false;
  if (['events','notes','checklists'].includes(resource) && row.data?.scope === 'Pessoal' && row.created_by !== user.id && row.owner_id !== user.id && !(resource==='events'&&row.data?.assignees?.includes(user.id)) && !(['notes','checklists'].includes(resource)&&row.data?.sharedWith?.includes(user.id))) return false;
  if (resource === 'conversations' && row.created_by !== user.id && !row.data.members?.includes(user.id)) return false;
  return true;
}
export async function getRecord(db, user, resource, id, lock = false) {
  authorize(user, resource);
  uuid.parse(id);
  const { rows } = await db.query(`SELECT * FROM ${tables[resource]} WHERE id=$1 ${lock==='key'?'FOR KEY SHARE':lock?'FOR UPDATE':''}`, [id]);
  if (!rows[0] || !visible(user, rows[0], resource, lock === 'key')) fail(404, 'Registro não encontrado.');
  return rows[0];
}
export async function audit(db, user, action, resource, id, detail = {}) {
  await db.query('INSERT INTO audit_log(user_id,action,resource,record_id,detail) VALUES($1,$2,$3,$4,$5)', [user.id, action, resource, id, detail]);
}
export const notify=sendNotification;
async function references(db, user, resource, data, recordId) {
  for (const field of moduleMap[resource].fields) {
    if(['asset','pdfAsset'].includes(field.type)&&data[field.key]){
      const image=(await db.query('SELECT resource,record_id,mime,filename FROM attachments WHERE id=$1',[data[field.key]])).rows[0];
      if(!image||image.resource!==resource||image.record_id!==recordId||!(field.type==='pdfAsset'?['application/pdf']:['image/png','image/jpeg','image/webp']).includes(image.mime))fail(422,'Selecione um arquivo válido anexado a este registro.');
      if(field.type==='pdfAsset'){await ensureStoredLocal(image.filename);const file=await open(resolve(process.env.UPLOAD_DIR||'uploads',image.filename),'r');try{const header=Buffer.alloc(5);await file.read(header,0,5,0);if(header.toString()!=='%PDF-')fail(422,'O documento não contém um cabeçalho PDF válido.');}finally{await file.close();}}
    }
    if (field.type === 'ref' && data[field.key]) await getRecord(db,user,field.resource,data[field.key],'key');
    if (field.type === 'refs') for (const id of data[field.key] || []) await getRecord(db,user,field.resource,id,'key');
    if (field.type === 'user' && data[field.key]) {
      if (!(await db.query('SELECT id FROM users WHERE id=$1 AND active', [data[field.key]])).rowCount) fail(422, 'Responsável não está ativo.');
    }
    if (field.type === 'users') for (const id of data[field.key] || []) {
      if (!(await db.query('SELECT id FROM users WHERE id=$1 AND active',[id])).rowCount) fail(422,'Participante não está ativo.');
    }
  }
  if(resource==='contracts'&&data.sourceMode==='PDF'&&data.status!=='Rascunho'&&!data.sourcePdfId)fail(422,'Anexe o PDF antes de avançar o contrato.');
  if (resource === 'proposals') {
    for (const item of data.items || []) if (item.serviceId) {
      const service = await getRecord(db,user,'services',item.serviceId);
      if (service.status !== 'Ativo') fail(422, 'Escolha um serviço ativo.');
    }
  }
  if (resource === 'tasks') {
    const board = unpack(await getRecord(db,user,'boards',data.boardId));
    if (!board.columns?.includes(data.column)) fail(422, 'Escolha uma coluna deste quadro.');
  }
  if (resource === 'onboardings' && data.clientId) {
    const c = await getRecord(db,user,'clients',data.clientId);
    if (c.status !== 'Ativo') fail(422, 'Onboarding exige um cliente ativo.');
  }
  if (resource === 'onboardings') for (const item of data.checkItems || []) if (item.ownerId && !(await db.query('SELECT id FROM users WHERE id=$1 AND active',[item.ownerId])).rowCount) fail(422,'O responsável da etapa não está ativo.');
  if (resource === 'projects' && data.serviceId) {
    const service=unpack(await getRecord(db,user,'services',data.serviceId));
    if(service.status!=='Ativo')fail(422,'O projeto precisa estar vinculado a um serviço ativo.');
  }
  if (resource === 'projects' && data.squadId && data.clientId) {
    const squad=unpack(await getRecord(db,user,'squads',data.squadId));
    if(squad.clientIds?.length&&!squad.clientIds.includes(data.clientId))fail(422,'Vincule o cliente à equipe antes de associá-la ao projeto.');
  }
  if (data.projectId && data.clientId) {
    const project = unpack(await getRecord(db,user,'projects',data.projectId));
    if (project.clientId !== data.clientId) fail(422, 'O projeto pertence a outro cliente.');
  }
}
export async function saveRecord(db, user, resource, input, id, expectedVersion) {
  authorize(user,resource,true);
  const old = id ? await getRecord(db,user,resource,id,true) : null;
  if (old && old.version !== expectedVersion) fail(409,'Este registro mudou. Reabra para carregar a versão atual antes de salvar.');
  if (resource==='events'&&old?.data.specialDateKey)fail(422,'Use Datas comemorativas para gerenciar este lembrete.');
  const data = validate(resource, input);
  if(resource==='boards'&&data.clientId)await getRecord(db,user,'clients',data.clientId);
  if(old&&['notes','checklists'].includes(resource)&&old.created_by!==user.id&&user.role!=='admin'){
    const changedShares=JSON.stringify([...(old.data.sharedWith||[])].sort())!==JSON.stringify([...(data.sharedWith||[])].sort());
    if(changedShares||data.scope!==old.data.scope||(data.ownerId||'')!==(old.owner_id||''))fail(403,'Somente o criador pode alterar o compartilhamento ou o responsável deste registro.');
  }
  if(resource==='conversations'&&(data.kind==='Grupo'||new Set([user.id,...(data.members||[])]).size>2)&&!hasCapability(user,'chatGroups'))fail(403,'A permissão de grupos do chat é necessária.');
  await references(db,user,resource,data,id);
  if(resource==='contracts'){if(data.status==='Assinado no sistema'&&old?.status!=='Assinado no sistema')fail(422,'Conclua as assinaturas para registrar essa situação.');await guardSignedContract(db,old,data);}
  if(resource==='tasks'&&!old&&data.caption===undefined){const list=(await db.query("SELECT value FROM settings WHERE key='captionDefaults'")).rows[0]?.value||[];data.caption=(list.find(item=>item.clientId===data.clientId)||list.find(item=>!item.clientId))?.content||'';}
  if(resource==='contracts'&&data.includeManual&&(!old||!old.data.includeManual)){
    const manual=(await db.query("SELECT value FROM settings WHERE key='clientManual'")).rows[0]?.value;
    if(!manual?.content?.trim())fail(422,'Configure o manual do cliente antes de incluí-lo.');
    data.manualTitle=manual.title;data.manualContent=manual.content;
  }
  if(resource==='contracts'&&!data.includeManual){data.manualTitle='';data.manualContent='';}
  if(resource==='strategies')data.title='Central Estratégica · '+(await getRecord(db,user,'clients',data.clientId)).title;
  let boardColumnRemap=null;
  if(resource==='boards'&&old){
    const removed=(old.data.columns||[]).filter(column=>!data.columns.includes(column));
    const added=data.columns.filter(column=>!old.data.columns.includes(column));
    // A single replacement is an unambiguous rename. Reordering keeps names stable.
    if(removed.length===1&&added.length===1&&old.data.columns.length===data.columns.length)boardColumnRemap={[removed[0]]:added[0]};
    else if(removed.length&&(await db.query("SELECT id FROM m_tasks WHERE data->>'boardId'=$1 AND data->>'column'=ANY($2::text[]) LIMIT 1",[id,removed])).rowCount)
      fail(409,'Mova as demandas antes de remover estas colunas.');
  }
  if(resource==='boards'){
    for(const key of ['routeApproved','routeChanges','routeRejected']){
      const column=data[key];
      if(!column||column==='@none')continue;
      data[key]=boardColumnRemap?.[column]||column;
      if(!data.columns.includes(data[key])){
        if(old?.data[key]===column)data[key]='@none';
        else fail(422,'Escolha uma coluna válida para o destino da aprovação.');
      }
    }
  }
  if(resource==='onboardings'&&!old){
    const template=data.templateId?unpack(await getRecord(db,user,'onboardingTemplates',data.templateId)):null;
    if(template&&!data.sectors?.length)data.sectors=[...(template.sectors||[])];
    if(!data.sectors?.length)fail(422,'Selecione pelo menos uma etapa para o onboarding.');
    const steps=template?.checkItems?.length?template.checkItems:template?data.sectors.map(title=>({title,sector:title})):onboardingSeed(data.sectors);
    const startDate=new Date().toLocaleDateString('en-CA',{timeZone:'America/Sao_Paulo'});
    data.checkItems=steps.map(step=>({...step,id:randomUUID(),done:false,ownerId:data.ownerId||'',dueDate:template?data.dueDate||'':onboardingStepDeadline(step,startDate,data.dueDate||'')}));
  }
  if(resource==='onboardings'&&data.checkItems?.some(item=>item.source)){
    const facts=await clientOnboardingFacts(db,data.clientId);
    data.checkItems=data.checkItems.map(item=>item.source?{...item,done:!!facts[item.source]}:item);
  }

  if (resource === 'checklists' && !old) data.checkItems = (data.initialItems || []).map(title => ({id:randomUUID(),title,done:false}));
  // Registro novo sem desenho recebe o modelo escolhido (mesmos modelos do diálogo "Novo"); desenho enviado é mantido.
  if (moduleMap[resource].canvas && !old && !data.nodes?.length) {
    const doc = resource === 'mindMaps' ? buildMindMap(data.template, data.title, randomUUID) : buildFunnel(data.template, randomUUID);
    data.nodes = doc.nodes; data.edges = doc.edges;
  }
  if (data.nodes && data.edges && data.edges.some(e => !data.nodes.some(n=>n.id===e.from) || !data.nodes.some(n=>n.id===e.to) || e.from===e.to)) fail(422,'Conexão inválida.');
  const extra = old ? Object.fromEntries(Object.entries(old.data).filter(([key]) => !Object.hasOwn(editable(resource,old.data),key))) : {};
  const recordId = id || randomUUID();
  if(['contractTemplates','proposalTemplates'].includes(resource)&&data.isDefault){
    const table=tables[resource];const cleared=(await db.query(`UPDATE ${table} SET data=jsonb_set(data,'{isDefault}','false'::jsonb),version=version+1,updated_at=now() WHERE id<>$1 AND data->>'isDefault'='true' RETURNING id`,[recordId])).rows;
    for(const row of cleared)await audit(db,user,'template_default_cleared',resource,row.id,{});
  }
  let powerEffects=[];
  if(resource==='tasks'&&data.boardId){const board=(await db.query('SELECT data FROM m_boards WHERE id=$1',[data.boardId])).rows[0];if(board?.data?.powerUps?.length){const before=old?{...old.data,status:old.status,ownerId:old.owner_id||'',clientId:old.client_id||''}:{};const rules=firedRules(board.data,before,{...data,id:recordId},!old);if(rules.length)powerEffects=applyPowerUps(rules,data,agendaDay(new Date().toISOString()));}}
  if(!old&&['tasks','events','socialPosts'].includes(resource)){
    const raw=(await db.query("SELECT value FROM settings WHERE key='creationDefaults'")).rows[0]?.value;
    const configured=normalizeCreationDefaults(raw).ownerIds;
    const active=(await db.query('SELECT id FROM users WHERE active')).rows.map(row=>row.id);
    const defaults=resolveCreationPeople(configured,user.id,active);
    if(defaults.length){
      const chosen=[data.ownerId,...(Array.isArray(data.assignees)?data.assignees:[])].filter(Boolean);
      const merged=mergeCreationPeople(chosen,defaults);
      data.ownerId=merged[0]||'';
      data.assignees=merged.slice(1);
    }
  }
  const {title,status='',clientId='',ownerId='', ...payload} = data;
  if(resource==='socialPosts'&&old&&(status!==old.status||(clientId||null)!==old.client_id)&&(await db.query("SELECT 1 FROM social_targets WHERE post_id=$1 AND status IN ('Agendado','Em processamento','Resultado incerto') LIMIT 1",[recordId])).rowCount)
    fail(409,'Esta publicação está agendada nas redes. Cancele ou conclua os destinos antes de mudar o status ou o cliente.');
  if(resource==='leads'&&(!old||old.status!==status))payload.stageEnteredAt=new Date().toISOString();
  if(resource==='tasks'&&status==='Concluída'&&old?.status!=='Concluída')payload.completedAt=new Date().toISOString();
  if(resource==='tasks'&&status!=='Concluída')payload.completedAt=null;
  if(resource==='tasks'&&(!old||String(data.requestInfo||'')!==String(old.data.requestInfo||''))){
    if(String(data.requestInfo||'').trim()){extra.requestInfoStatus='Aguardando cliente';delete extra.requestInfoResponse;}
    else {delete extra.requestInfoStatus;delete extra.requestInfoResponse;}
  }
  let row;
  if (old) row = (await db.query(`UPDATE ${tables[resource]} SET title=$2,status=$3,client_id=$4,owner_id=$5,data=$6,version=version+1,updated_at=now() WHERE id=$1 RETURNING *`, [recordId,title,status,clientId||null,ownerId||null,{...extra,...payload}])).rows[0];
  else row = (await db.query(`INSERT INTO ${tables[resource]}(id,title,status,client_id,owner_id,created_by,data) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *`, [recordId,title,status,clientId||null,ownerId||null,user.id,payload])).rows[0];
  if(resource==='contracts'&&status==='Encerrado')await db.query("UPDATE contract_signing SET status='Cancelado' WHERE contract_id=$1 AND status='Ativo'",[recordId]);
  if(resource==='boards'&&boardColumnRemap)for(const [from,to] of Object.entries(boardColumnRemap))if(to)await db.query("UPDATE m_tasks SET data=jsonb_set(data,'{column}',$3::jsonb),version=version+1,updated_at=now() WHERE data->>'boardId'=$1 AND data->>'column'=$2",[recordId,from,JSON.stringify(to)]);
  await audit(db,user,old?'update':'create',resource,recordId,{version:row.version});
  if(resource==='clients'&&old?.status!==status)
    await audit(db,user,'client_status',resource,recordId,{from:old?.status||'',to:status});
  if(resource==='leads'&&(!old||old.status!==status))await audit(db,user,'crm_stage',resource,recordId,{from:old?.status||'',to:status,amount:payload.amount||0,previousEnteredAt:old?.data.stageEnteredAt||old?.created_at||null});
  if(resource==='onboardings')for(const item of data.checkItems||[]){const previous=old?.data.checkItems?.find(x=>x.id===item.id);if(item.ownerId&&item.ownerId!==previous?.ownerId)await notify(db,item.ownerId,`Etapa de onboarding atribuída: ${item.title}`,`/app/${moduleMap.onboardings.path}?item=${recordId}`);}
  if(resource==='clients'&&status!=='Ativo')await db.query('DELETE FROM portal_sessions WHERE account_id IN (SELECT id FROM portal_accounts WHERE client_id=$1)',[recordId]);
  if (ownerId && ownerId !== old?.owner_id) await notify(db,ownerId,`Você é responsável: ${title}`,`/app/${moduleMap[resource].path}?item=${recordId}`);
  for(const id of data.assignees||[])if(id!==ownerId&&!old?.data.assignees?.includes(id))await notify(db,id,`Você é responsável: ${title}`,`/app/${moduleMap[resource].path}?item=${recordId}`);
  if(powerEffects.length)await executeEffects(db,user,{...unpack(row),id:recordId},powerEffects,saveRecord);
  if(resource==='tasks')await awardTask(db,user,row,old);
  if(['tasks','checklists'].includes(resource))await awardChecks(db,user,resource,row,old);
  emitToAgency('records:changed',{resource});
  return unpack(row);
}
const clientDeleteTables=[
  ['client_vault_entries','Cofre do cliente'],['drive_folders','Pastas do Drive'],['drive_files','Arquivos do Drive'],
  ['social_accounts','Contas sociais'],['social_connections','Conexões Meta'],
  ['portal_accounts','Contas do portal'],['portal_messages','Mensagens do portal'],['portal_notes','Notas do portal']
];
async function buildClientDeletionPlan(db,user,client){
  const taskRows=(await db.query('SELECT id,version FROM m_tasks WHERE client_id=$1 ORDER BY id',[client.id])).rows;
  const postRows=(await db.query('SELECT id,version FROM m_social_posts WHERE client_id=$1 ORDER BY id',[client.id])).rows;
  const taskIds=taskRows.map(row=>row.id),postIds=postRows.map(row=>row.id);
  const socialAssets=(await db.query('SELECT id,filename FROM social_assets WHERE client_id=$1 ORDER BY id',[client.id])).rows;
  const crossAssetRefs=socialAssets.length?(await db.query(`SELECT DISTINCT s.id FROM social_assets s WHERE s.client_id=$1 AND (
    EXISTS(SELECT 1 FROM m_social_posts p WHERE p.client_id<>$1 AND p.data->'mediaIds' ? s.id::text)
    OR EXISTS(SELECT 1 FROM social_targets t JOIN m_social_posts p ON p.id=t.post_id WHERE p.client_id<>$1 AND t.snapshot->'media' @> jsonb_build_array(jsonb_build_object('id',s.id::text)))
  ) ORDER BY s.id`,[client.id])).rows.map(row=>row.id):[];
  const attachments=(await db.query(`SELECT id,resource,record_id FROM attachments WHERE (resource='clients' AND record_id=$1)
    OR (resource='tasks' AND record_id=ANY($2::uuid[])) OR (resource='socialPosts' AND record_id=ANY($3::uuid[])) ORDER BY id`,[client.id,taskIds,postIds])).rows;
  const approvals=taskIds.length?(await db.query('SELECT id,task_id,round,status FROM approvals WHERE task_id=ANY($1::uuid[]) ORDER BY id',[taskIds])).rows:[];
  const approvalIds=approvals.map(row=>row.id);
  const hours=taskIds.length?(await db.query('SELECT id,task_id FROM time_entries WHERE task_id=ANY($1::uuid[]) ORDER BY id',[taskIds])).rows:[];
  const comments=(await db.query(`SELECT id,resource,record_id FROM comments WHERE (resource='clients' AND record_id=$1)
    OR (resource='tasks' AND record_id=ANY($2::uuid[])) OR (resource='socialPosts' AND record_id=ANY($3::uuid[])) ORDER BY id`,[client.id,taskIds,postIds])).rows;
  const reviews=(await db.query(`SELECT id,resource,record_id FROM shared_review_decisions WHERE (resource='clients' AND record_id=$1)
    OR (resource='tasks' AND record_id=ANY($2::uuid[])) OR (resource='socialPosts' AND record_id=ANY($3::uuid[])) ORDER BY id`,[client.id,taskIds,postIds])).rows;
  const shares=(await db.query(`SELECT token_hash,resource,record_id,revoked_at FROM share_links WHERE (resource='clients' AND record_id=$1)
    OR (resource='tasks' AND record_id=ANY($2::uuid[])) OR (resource='socialPosts' AND record_id=ANY($3::uuid[])) ORDER BY token_hash`,[client.id,taskIds,postIds])).rows;
  const requests=taskIds.length?(await db.query('SELECT client_id,request_key,task_id FROM portal_requests WHERE task_id=ANY($1::uuid[]) ORDER BY request_key',[taskIds])).rows:[];
  const orphanRequests=(await db.query('SELECT request_key AS id FROM portal_requests WHERE client_id=$1 AND NOT (task_id=ANY($2::uuid[])) ORDER BY request_key',[client.id,taskIds])).rows;
  const targets=postIds.length?(await db.query('SELECT id,post_id,status FROM social_targets WHERE post_id=ANY($1::uuid[]) ORDER BY id',[postIds])).rows:[];
  const approvalHistory=approvalIds.length?(await db.query('SELECT id,approval_id FROM approval_decision_history WHERE approval_id=ANY($1::uuid[]) ORDER BY id',[approvalIds])).rows:[];
  const orphanApprovalHistory=(await db.query(`SELECT h.id FROM approval_decision_history h WHERE h.client_id=$1
    AND NOT EXISTS(SELECT 1 FROM approvals a WHERE a.id=h.approval_id AND a.task_id=ANY($2::uuid[])) ORDER BY h.id`,[client.id,taskIds])).rows;
  const blockers=new Map();
  const addBlocker=(resource,label,ids)=>{
    if(!ids.length)return;const found=blockers.get(resource)||{resource,label,ids:new Set()};for(const id of ids)found.ids.add(String(id));blockers.set(resource,found);
  };
  for(const mod of modules){
    if(['clients','tasks','socialPosts'].includes(mod.key))continue;
    const ids=new Set();
    for(const field of mod.fields.filter(item=>item.resource==='clients')){
      const sql=field.type==='refs'?`data->$1 ? $2`:field.key==='clientId'?'client_id=$1':`data->>$1=$2`;
      const values=field.key==='clientId'?[client.id]:[field.key,client.id];
      for(const row of (await db.query(`SELECT id FROM ${tables[mod.key]} WHERE ${sql}`,values)).rows)ids.add(row.id);
    }
    addBlocker(mod.key,mod.title,[...ids]);
  }
  for(const [table,label] of clientDeleteTables){
    const ids=(await db.query(`SELECT id FROM ${table} WHERE client_id=$1 ORDER BY id`,[client.id])).rows.map(row=>row.id);
    addBlocker(table,label,ids);
  }
  addBlocker('socialAssetReferences','Mídias sociais vinculadas a outros clientes',crossAssetRefs);
  addBlocker('portalRequests','Pedidos do portal sem demanda correspondente',orphanRequests.map(row=>row.id));
  addBlocker('approvalDecisionHistory','Histórico de aprovação sem demanda correspondente',orphanApprovalHistory.map(row=>row.id));
  addBlocker('socialDeliveries','Envios em andamento ou com resultado incerto',targets.filter(row=>!['Agendado','Publicado','Cancelado','Falhou'].includes(row.status)).map(row=>row.id));
  const blockerRows=[...blockers.values()].map(({resource,label,ids})=>({resource,label,count:ids.size,ids:[...ids].sort()})).sort((a,b)=>a.resource.localeCompare(b.resource));
  const signature={
    client:[client.id,client.version],tasks:taskRows.map(row=>[row.id,row.version]),posts:postRows.map(row=>[row.id,row.version]),
    socialAssets:socialAssets.map(row=>[row.id,row.filename]),
    attachments:attachments.map(row=>[row.id,row.resource,row.record_id]),approvals:approvals.map(row=>[row.id,row.task_id,row.round,row.status]),
    hours:hours.map(row=>[row.id,row.task_id]),comments:comments.map(row=>[row.id,row.resource,row.record_id]),
    reviews:reviews.map(row=>[row.id,row.resource,row.record_id]),shares:shares.map(row=>[row.token_hash,row.resource,row.record_id,row.revoked_at]),
    requests:requests.map(row=>[row.client_id,row.request_key,row.task_id]),targets:targets.map(row=>[row.id,row.post_id,row.status]),
    approvalHistory:approvalHistory.map(row=>[row.id,row.approval_id]),
    blockers:blockerRows.map(row=>[row.resource,row.ids])
  };
  return {
    client:{id:client.id,title:client.title,version:client.version},
    socialAssets,
    tasks:taskRows,posts:postRows,blockers:blockerRows.map(({ids,...row})=>row),
    willDelete:{demands:taskRows.length,posts:postRows.length,attachments:attachments.length,socialAssets:socialAssets.length,approvals:approvals.length,hours:hours.length,comments:comments.length,links:shares.filter(row=>!row.revoked_at).length},
    impactHash:digest(JSON.stringify(signature))
  };
}
export async function clientDeletionImpact(user,id){
  authorize(user,'clients',true);
  if(user.role!=='admin')fail(403,'Somente o administrador pode excluir um cliente.');
  const client=await getRecord(pool,user,'clients',id);
  const plan=await buildClientDeletionPlan(pool,user,client);
  return {client:plan.client,willDelete:plan.willDelete,blockers:plan.blockers,impactHash:plan.impactHash};
}
export async function removeRecord(db,user,resource,id,version,options={}) {
  emitToAgency('records:changed',{resource});
  authorize(user,resource,true);
  if(resource==='clients'&&user.role!=='admin')fail(403,'Somente o administrador pode excluir um cliente.');
  if(resource==='tasks')await db.query('SELECT user_id FROM timers WHERE task_id=$1 ORDER BY user_id FOR UPDATE',[uuid.parse(id)]);
  let socialTargets=[];
  if(resource==='socialPosts'){
    await getRecord(db,user,resource,id);
    socialTargets=(await db.query('SELECT id,status FROM social_targets WHERE post_id=$1 ORDER BY id FOR UPDATE',[id])).rows;
    const unsafe=socialTargets.find(target=>!['Agendado','Publicado','Cancelado','Falhou'].includes(target.status));
    if(unsafe)fail(409,unsafe.status==='Resultado incerto'?'Confira o resultado incerto na rede antes de excluir esta publicação.':'Um destino está sendo publicado ou tem estado desconhecido. Aguarde a conferência antes de excluir.');
  }
  const old = await getRecord(db,user,resource,id,true);
  if(['notes','checklists'].includes(resource)&&old.created_by!==user.id&&user.role!=='admin')fail(403,'Somente o criador pode excluir este registro compartilhado.');
  if(old.version!==version) fail(409,'O registro mudou. Recarregue antes de excluir.');
  if(resource==='leads'&&(await db.query('SELECT id FROM crm_cadence_enrollments WHERE lead_id=$1 LIMIT 1',[id])).rowCount)
    fail(409,'Esta oportunidade tem histórico de cadência e não pode ser excluída. Marque-a como perdida ou mantenha o registro para preservar o histórico.');
  if(resource==='cadences'&&(await db.query('SELECT id FROM crm_cadence_enrollments WHERE cadence_id=$1 LIMIT 1',[id])).rowCount)
    fail(409,'Esta cadência já foi usada e não pode ser excluída. Altere o status para Inativa para preservar o histórico.');
  const childFiles=[];
  if(resource==='clients'){
    const plan=await buildClientDeletionPlan(db,user,old);
    if(plan.blockers.length)fail(409,'Remova ou arquive os outros vínculos antes de excluir o cliente: '+plan.blockers.map(item=>`${item.label} (${item.count})`).join(', ')+'.');
    if(!options.impactHash||options.impactHash!==plan.impactHash)fail(409,'Os vínculos do cliente mudaram. Atualize a prévia antes de confirmar.');
    for(const task of plan.tasks)childFiles.push(...await removeRecord(db,user,'tasks',task.id,task.version));
    for(const post of plan.posts)childFiles.push(...await removeRecord(db,user,'socialPosts',post.id,post.version));
    const assets=(await db.query('DELETE FROM social_assets WHERE client_id=$1 RETURNING filename',[id])).rows;
    childFiles.push(...assets.map(row=>row.filename).filter(Boolean));
  }
  for(const mod of modules) for(const field of mod.fields.filter(f=>f.resource===resource)) {
    const sql = field.type==='refs' ? `data->$1 ? $2` : field.key==='clientId' ? 'client_id=$2::uuid' : `data->>$1=$2`;
    const values = field.key==='clientId' ? [null,id] : [field.key,id];
    // Preserve parameter numbering for the foreign-key column case.
    const result = field.key==='clientId'
      ? await db.query(`SELECT id FROM ${tables[mod.key]} WHERE client_id=$1 LIMIT 1`,[id])
      : await db.query(`SELECT id FROM ${tables[mod.key]} WHERE ${sql} LIMIT 1`,values);
    if(result.rowCount) fail(409,`Existe vínculo em ${mod.title}. Arquive o registro ou remova o vínculo primeiro.`);
  }
  if(resource==='tasks'){
    const approvalIds=(await db.query('SELECT id FROM approvals WHERE task_id=$1',[id])).rows.map(row=>row.id);
    if(approvalIds.length){
      await db.query('DELETE FROM approval_decision_history WHERE approval_id=ANY($1::uuid[])',[approvalIds]);
      await db.query('DELETE FROM approval_decisions WHERE approval_id=ANY($1::uuid[])',[approvalIds]);
    }
    await db.query('DELETE FROM approvals WHERE task_id=$1',[id]);
    await db.query('DELETE FROM timers WHERE task_id=$1',[id]);
    await db.query('DELETE FROM time_entries WHERE task_id=$1',[id]);
    await db.query('DELETE FROM portal_requests WHERE task_id=$1',[id]);
  }
  if(['tasks','socialPosts','clients'].includes(resource)){
    await db.query('DELETE FROM comments WHERE resource=$1 AND record_id=$2',[resource,id]);
    await db.query('DELETE FROM shared_review_decisions WHERE resource=$1 AND record_id=$2',[resource,id]);
  }
  if(resource==='socialPosts')await db.query('DELETE FROM social_targets WHERE post_id=$1',[id]);
  await db.query(`DELETE FROM ${tables[resource]} WHERE id=$1`,[id]);
  await db.query('UPDATE share_links SET revoked_at=now() WHERE resource=$1 AND record_id=$2',[resource,id]);
  // Os anexos saem junto com o registro; quem chama apaga os arquivos depois que a transação confirmar.
  const files=[...childFiles,...(await db.query('DELETE FROM attachments WHERE resource=$1 AND record_id=$2 RETURNING filename',[resource,id])).rows.map(row=>row.filename).filter(Boolean)];
  await audit(db,user,'delete',resource,id,{title:old.title,...(files.length?{files:files.length}:{})});
  if(resource==='clients')await audit(db,user,'client_status',resource,id,{from:old.status,to:'Excluído'});
  return files;
}
export async function listRecords(user,resource,query={}) {
  authorize(user,resource);
  const limit=Math.min(1000,Math.max(1,Number(query.limit)||1000));
  const offset=Math.max(0,Number(query.offset)||0);
  const q=String(query.q||'').slice(0,200);
  const {rows}=await pool.query(`SELECT * FROM ${tables[resource]} WHERE ($1='' OR title ILIKE '%' || $1 || '%')
    AND ($6::boolean=false OR COALESCE(data->>'scope','Equipe')<>'Pessoal' OR created_by=$4::uuid OR owner_id=$4::uuid OR ($7::boolean AND data->'sharedWith' ? $4::text) OR ($8::boolean AND data->'assignees' ? $4::text))
    AND ($5::boolean=false OR created_by=$4::uuid OR data->'members' ? $4::text)
    ORDER BY updated_at DESC LIMIT $2 OFFSET $3`,[q,query.all===true?2147483647:limit,offset,user.id,resource==='conversations',['events','notes','checklists'].includes(resource),['notes','checklists'].includes(resource),resource==='events']);
  return rows.filter(row=>visible(user,row,resource)).map(unpack);
}

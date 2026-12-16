import {powerUpEvent} from './powerUps.js';
import {awardFirstApproval,reconcileRewardTime} from './rewards.js';
import {publicAgency} from './publicAgency.js';
import {ensureLinkCover,isCanvaLink} from './linkCover.js';
import {enrichApprovalLinks} from './approvalLinks.js';
import {sealSecret,openSecret} from './secretStore.js';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { pool, transaction, unpack, tables } from './db.js';
import { authorize, getRecord, audit, notify, saveRecord,visible } from './records.js';
import { editable, uuid } from './validation.js';
import { fail, digest, token, localToday } from './security.js';

export async function approvalList(user) {
  try { authorize(user,'approvals'); authorize(user,'tasks'); } catch (error) { if (error.status===403) return []; throw error; }
  const rows=(await pool.query(`SELECT a.id,a.task_id AS "taskId",a.batch_id AS "batchId",batch.name AS "batchName",a.round,a.snapshot,a.status,a.created_at AS "createdAt",
    sender.name AS "sentBy",d.id AS "decisionId",d.name AS "decidedBy",(d.user_id IS NOT NULL) AS "decidedByTeam",d.reason,d.components,d.created_at AS "decidedAt",
    (SELECT COALESCE(jsonb_agg(jsonb_build_object('id',h.data->>'id','name',h.data->>'name','decision',h.data->>'decision',
      'reason',h.data->>'reason','components',h.data->'components','createdAt',h.data->>'created_at') ORDER BY h.created_at),'[]'::jsonb)
      FROM approval_decision_history h WHERE h.approval_id=a.id) AS "pastDecisions"
    FROM approvals a LEFT JOIN approval_decisions d ON d.approval_id=a.id
    LEFT JOIN users sender ON sender.id=a.created_by
    LEFT JOIN approval_batch_submissions batch ON batch.id=a.batch_id ORDER BY a.created_at DESC LIMIT 1000`)).rows;
  // Task access is checked as well, rather than trusting a copied snapshot.
  const rowsWithLinks=await enrichApprovalLinks(rows,pool);
  const out=[];
  for(const row of rowsWithLinks){
    try{
      const task=await getRecord(pool,user,'tasks',row.taskId);
      out.push({...row,snapshot:{...row.snapshot,workTypeId:task.data.workTypeId||'',projectId:task.data.projectId||''}});
    }catch(e){if(e.status!==404)throw e;}
  }
  return out;
}
export async function requestApproval(user, taskId, batch, options={}) {
  authorize(user,'tasks',true);
  authorize(user,'approvals',true);
  return transaction(db=>createApprovalRound(db,user,taskId,batch,options));
}
export async function createApprovalRound(db,user,taskId,batch,options={}) {
    const task=unpack(await getRecord(db,user,'tasks',taskId,true));
    if(batch&&(task.status==='Arquivada'||(batch.boardId&&task.boardId!==batch.boardId)||(task.kind||'Demanda')!==batch.kind))
      fail(422,'Este conteúdo não está disponível para este lote.');
    if(task.kind==='Post'&&user?.id) {
      const pending=await db.query("SELECT id,name,url,record_id FROM attachments WHERE resource='tasks' AND record_id=$1 AND url IS NOT NULL AND role='final' ORDER BY created_at,id",[taskId]);
      for(const link of pending.rows.filter(link=>isCanvaLink(link.url))) await ensureLinkCover(db,user,{...link,role:'final'},{fetchImpl:options.fetchImpl||globalThis.fetch});
    }
    const files=(await db.query("SELECT a.id,a.name,a.role,a.source_attachment_id FROM attachments a LEFT JOIN attachments src ON src.id=a.source_attachment_id WHERE a.resource='tasks' AND a.record_id=$1 AND a.url IS NULL AND (a.source_attachment_id IS NULL OR src.role='final') ORDER BY a.created_at,a.id",[taskId])).rows;
    const finalFiles=files.filter(file=>file.role==='final');
    // Links de Arte pronta (http/https) também valem como peça a revisar e vão para o cliente na rodada.
    const finalLinks=(await db.query("SELECT id,name,url,thumbnail_url FROM attachments WHERE resource='tasks' AND record_id=$1 AND url IS NOT NULL AND role='final' ORDER BY created_at,id",[taskId])).rows.filter(link=>/^https?:\/\//i.test(link.url));
    const selectedIds=task.kind==='Post'&&Array.isArray(task.mediaIds)?[...new Set([...task.mediaIds,...files.filter(file=>file.source_attachment_id).map(file=>file.id)])]:files.map(file=>file.id);
    const selectedFiles=(task.kind==='Post'?files.filter(file=>selectedIds.includes(file.id)):finalFiles.length?finalFiles:files).map(({id,name})=>({id,name}));
    if(task.kind==='Post'&&Array.isArray(task.mediaIds)&&selectedFiles.length!==selectedIds.length) fail(422,'Uma das mídias selecionadas não pertence a este post. Atualize a lista de anexos.');
    if(task.kind==='Post') {
      if(!task.clientId) fail(422,'Post para aprovação precisa de cliente.');
      if(!selectedFiles.length && !finalLinks.length && !task.description?.match(/https?:\/\//)) fail(422,'Selecione ao menos uma mídia ou inclua o link da mídia na descrição antes de enviar o post.');
      const publishMode=task.publishMode||'Não programado';
      if(publishMode!=='Não programado') {
        if(!task.scheduledAt) fail(422,'Escolha a data e o horário da programação.');
        if(!task.networks?.length) fail(422,'Escolha ao menos uma rede social para esta publicação.');
      }
    }
    if((await db.query("SELECT id FROM approvals WHERE task_id=$1 AND status='Pendente'",[taskId])).rowCount) fail(409,'Já existe uma rodada aguardando resposta.');
    const round=Number((await db.query('SELECT COALESCE(max(round),0)+1 AS n FROM approvals WHERE task_id=$1',[taskId])).rows[0].n);
    const id=randomUUID(), raw=token();
    const board=unpack(await getRecord(db,user,'boards',task.boardId));
    const settings=(await db.query("SELECT value FROM settings WHERE key='approvalDestinations'")).rows[0]?.value||{};
    const responseDestinations={};
    if(task.kind==='Post') for(const [decision,key,boardKey] of [['Aprovado','approvalDestinationApproved','routeApproved'],['Alterações','approvalDestinationChanges','routeChanges'],['Reprovado','approvalDestinationRejected','routeRejected']]) {
      let target,explicitRoute=false;
      const configured=task[key];
      if(configured==='@none') target=null;
      else if(configured) { explicitRoute=true;try { target=JSON.parse(configured); } catch { fail(422,'Escolha um destino válido para cada resposta do cliente.'); } }
      else if(board[boardKey]) target=board[boardKey]==='@none'?null:board[boardKey];
      else target=Object.hasOwn(settings,decision)?settings[decision]:(decision==='Aprovado'?'Feito':'A fazer');
      if(typeof target==='string') target=target&&board.columns?.includes(target)?{boardId:task.boardId,column:target}:null;
      if(target) {
        if(!target.boardId||!target.column) fail(422,'Complete o quadro e a etapa de cada destino configurado.');
        let targetBoard;
        try { targetBoard=unpack(await getRecord(db,user,'boards',target.boardId)); }
        catch(error) { if(explicitRoute||![403,404].includes(error.status)) throw error;target=null; }
        if(targetBoard&&!targetBoard.columns?.includes(target.column)) {
          if(explicitRoute)fail(422,`A etapa “${target.column}” não existe no quadro escolhido.`);
          target=null;
        }
        if(targetBoard&&target)target={boardId:targetBoard.id,column:target.column};
      }
      responseDestinations[decision]=target||null;
    }
    const components=(task.approvalMode==='Detalhada')
      ? (task.approvalComponents?.length?task.approvalComponents:[...new Set(selectedFiles.map(file=>file.name))])
      : [];
    if(task.kind==='Post'&&task.approvalMode==='Detalhada'&&!components.length) fail(422,'Adicione ao menos um item para a aprovação detalhada.');
    const snapshot={title:task.title,description:task.description||'',caption:task.caption||'',kind:task.kind,format:task.format||'Feed',version:task.version,
      components,files:selectedFiles,links:finalLinks.map(({id,name,url,thumbnail_url})=>({id,name,url,thumbnail_url:thumbnail_url||''})),mediaIds:selectedFiles.map(file=>file.id),clientId:task.clientId||'',boardId:task.boardId,column:task.column||'',priority:task.priority||'',
      startDate:task.startDate||'',dueDate:task.dueDate||'',scheduledAt:task.scheduledAt||'',publishMode:task.publishMode||'Não programado',networks:task.networks||[],
      approvalMode:task.approvalMode||((components.length)?'Detalhada':'Rápida'),...(options.changeNote&&round>1?{changeNote:options.changeNote}:{}),...(task.kind==='Post'?{responseDestinations,markApprovalTags:!!task.markApprovalTags}:{})};
    await db.query('INSERT INTO approvals(id,task_id,round,snapshot,token_hash,expires_at,created_by,token_cipher,batch_id) VALUES($1,$2,$3,$4,$5,now()+interval \'30 days\',$6,$7,$8)',[id,taskId,round,snapshot,digest(raw),user.id,await sealSecret(raw,'approval:'+id),batch?.id||null]);
    await db.query("UPDATE m_tasks SET data=data-'batchQueued' WHERE id=$1 AND data ? 'batchQueued'",[taskId]);
    if(board.columns?.includes('Aprovação')) await saveRecord(db,user,'tasks',{...editable('tasks',task),column:'Aprovação'},task.id,task.version);
    await audit(db,user,'request_approval','tasks',taskId,{round});
    return {id,round,url:`/public/approval/${raw}`};
}
export async function decideApproval({user,approvalId,rawToken,input,portalClientId}) {
  if(!user&&!rawToken&&!portalClientId)fail(401,'Acesso necessário para registrar uma decisão.');
  const data=z.object({previousDecisionId:z.string().uuid().optional(),name:z.string().trim().min(2).max(200),decision:z.enum(['Aprovado','Alterações','Reprovado']).optional(),reason:z.string().max(10000).default(''),components:z.record(z.string(),z.object({decision:z.enum(['Aprovado','Alterações','Reprovado']),reason:z.string().max(5000).default('')}).strict()).optional()}).strict().parse(input);
  if(user) { authorize(user,'tasks',true); authorize(user,'approvals',true); }
  return transaction(async db=>{
    const lookup=rawToken
      ? await db.query('SELECT id,task_id,created_by FROM approvals WHERE token_hash=$1 AND expires_at>now()',[digest(rawToken)])
      : await db.query('SELECT id,task_id,created_by FROM approvals WHERE id=$1',[uuid.parse(approvalId)]);
    const candidate=lookup.rows[0];
    if(!candidate) fail(404,'Link expirado, revogado ou aprovação não encontrada.');
    const actor=user || (await db.query('SELECT * FROM users WHERE id=$1',[candidate.created_by])).rows[0];
    // Keep a consistent lock order with task deletion: task first, then approval.
    const task=unpack(await getRecord(db,actor,'tasks',candidate.task_id,true));
    const result=rawToken
      ? await db.query('SELECT * FROM approvals WHERE id=$1 AND token_hash=$2 AND expires_at>now() FOR UPDATE',[candidate.id,digest(rawToken)])
      : await db.query('SELECT * FROM approvals WHERE id=$1 FOR UPDATE',[candidate.id]);
    const approval=result.rows[0];
    if(!approval) fail(404,'Link expirado, revogado ou aprovação não encontrada.');
    if(approval.status!=='Pendente'&&(!(portalClientId||rawToken)||!data.previousDecisionId)) fail(409,'Esta rodada já recebeu uma decisão.');
    const componentNames=approval.snapshot.components||[];
    let decision=data.decision||'Aprovado';
    let components={};
    if(componentNames.length){
      const keys=Object.keys(data.components||{});
      if(keys.length!==componentNames.length||componentNames.some(name=>!data.components?.[name]))fail(422,'Registre uma decisão para cada item da aprovação.');
      components=Object.fromEntries(componentNames.map(name=>[name,data.components[name]]));
      for(const [name,result] of Object.entries(components))if(result.decision!=='Aprovado'&&!result.reason.trim())fail(422,`Informe o motivo em: ${name}`);
      decision=componentNames.some(name=>components[name].decision==='Reprovado')?'Reprovado':componentNames.some(name=>components[name].decision==='Alterações')?'Alterações':'Aprovado';
      if(data.decision&&data.decision!==decision)fail(422,'A decisão geral deve corresponder aos itens revisados.');
    }
    const reason=data.reason.trim()||Object.entries(components).filter(([,result])=>result.reason).map(([name,result])=>`${name}: ${result.reason}`).join('\n');
    if(decision!=='Aprovado'&&!reason.trim())fail(422,'Informe a justificativa para alteração ou reprovação.');
    if(portalClientId&&task.clientId!==portalClientId)fail(404,'Aprovação não encontrada.');
    if(approval.status!=='Pendente'){
      if(portalClientId&&approval.snapshot.clientId!==portalClientId)fail(404,'Aprovação não encontrada.');
      const previous=(await db.query('SELECT * FROM approval_decisions WHERE approval_id=$1',[approval.id])).rows[0];
      const latest=(await db.query('SELECT id FROM approvals WHERE task_id=$1 ORDER BY round DESC LIMIT 1',[task.id])).rows[0];
      if(previous?.id!==data.previousDecisionId||latest?.id!==approval.id)fail(409,'A revisão mudou. Atualize a página antes de responder.');
      await db.query('INSERT INTO approval_decision_history(id,approval_id,client_id,data) VALUES($1,$2,$3,$4)',[randomUUID(),approval.id,approval.snapshot.clientId||null,previous]);
      await db.query('DELETE FROM approval_decisions WHERE id=$1',[previous.id]);
    }
    // A public link may only decide the immutable round it displays.
    await db.query('INSERT INTO approval_decisions(id,approval_id,name,decision,reason,components,user_id) VALUES($1,$2,$3,$4,$5,$6,$7)',[randomUUID(),approval.id,data.name,decision,reason,JSON.stringify(components),user?.id||null]);
    await db.query('UPDATE approvals SET status=$2 WHERE id=$1',[approval.id,decision]);
    const board=unpack(await getRecord(db,actor,'boards',task.boardId));
    const patch={...editable('tasks',task)};
    const hasSnapshotRoute=Object.hasOwn(approval.snapshot,'responseDestinations');
    const destinations=approval.snapshot.responseDestinations;
    const dest=hasSnapshotRoute?destinations?.[decision]:undefined;
    if(hasSnapshotRoute) {
      if(dest?.boardId&&dest.column) {
        try { const targetBoard=unpack(await getRecord(db,actor,'boards',dest.boardId)); if(targetBoard.columns?.includes(dest.column)){patch.boardId=targetBoard.id;patch.column=dest.column;} }
        catch(error) { if(error.status!==404&&error.status!==403) throw error; }
      }
    } else {
      const settings=(await db.query("SELECT value FROM settings WHERE key='approvalDestinations'")).rows[0]?.value||{};
      const legacyDest=Object.hasOwn(settings,decision)?settings[decision]:(decision==='Aprovado'?'Feito':'A fazer');
      if(legacyDest&&typeof legacyDest==='object'){
        if(legacyDest.boardId&&legacyDest.column){
          try { const targetBoard=unpack(await getRecord(db,actor,'boards',legacyDest.boardId));if(targetBoard.columns?.includes(legacyDest.column)){patch.boardId=targetBoard.id;patch.column=legacyDest.column;} }
          catch(error) { if(error.status!==404&&error.status!==403) throw error; }
        }
      }else if(board.columns?.includes(legacyDest))patch.column=legacyDest;
    }
    patch.status=decision==='Aprovado'?'Concluída':'Aberta';
    if(decision==='Aprovado'&&approval.snapshot.markApprovalTags){
      const tagPalette=(await db.query("SELECT value FROM settings WHERE key='tagPalette'")).rows[0]?.value||[];
      const tagColor=Array.isArray(tagPalette)?tagPalette[0]:'#6958cf';
      const tags=Array.isArray(patch.tags)?patch.tags:[];
      const names=new Set(tags.map(tag=>typeof tag==='string'?tag.toLocaleLowerCase():tag.name?.toLocaleLowerCase()).filter(Boolean));
      if(!names.has('aprovado'))tags.push({name:'Aprovado',color:tagColor});
      if(!approval.snapshot.scheduledAt&&!names.has('agendamento pendente'))tags.push({name:'Agendamento pendente',color:tagColor});
      patch.tags=tags;
    }
    await saveRecord(db,actor,'tasks',patch,task.id,task.version);
    await powerUpEvent(db,actor,task.id,'approval',decision,saveRecord,task.column);
    await awardFirstApproval(db,task,approval,decision);
    await notify(db,task.ownerId||approval.created_by,`${decision}: ${task.title}`,`/app/aprovacoes`);
    await audit(db,actor,'approval_decision','tasks',task.id,{approvalId:approval.id,round:approval.round,name:data.name,decision,components,external:!user});
    return {status:decision,components};
  });
}
// O link de uma rodada antiga aponta para a rodada atual da mesma demanda, se ela ainda estiver ativa.
export async function latestApprovalPath(db,taskId,currentId) {
  const latest=(await db.query('SELECT id,token_cipher,token_hash,expires_at FROM approvals WHERE task_id=$1 ORDER BY round DESC LIMIT 1',[taskId])).rows[0];
  if(!latest||latest.id===currentId||!latest.token_cipher||!latest.token_hash||new Date(latest.expires_at)<=new Date())return null;
  return '/public/approval/'+await openSecret(latest.token_cipher,'approval:'+latest.id);
}
export async function rotateApproval(user,id,revoke=false,reuse=false) {
  authorize(user,'tasks',true);
  authorize(user,'approvals',true);
  return transaction(async db=>{
    const approvalId=uuid.parse(id),candidate=(await db.query('SELECT task_id FROM approvals WHERE id=$1',[approvalId])).rows[0];
    if(!candidate)fail(404,'Aprovação não encontrada.');
    await getRecord(db,user,'tasks',candidate.task_id,true);
    const row=(await db.query('SELECT * FROM approvals WHERE id=$1 FOR UPDATE',[approvalId])).rows[0];
    if(!row)fail(404,'Aprovação não encontrada.');
    if(reuse&&row.token_cipher&&row.token_hash&&new Date(row.expires_at)>new Date())return {url:'/public/approval/'+await openSecret(row.token_cipher,'approval:'+id),reused:true};
    const raw=token();
    await db.query('UPDATE approvals SET token_hash=$2,token_cipher=$3,expires_at=now()+interval \'30 days\' WHERE id=$1',[id,revoke?null:digest(raw),revoke?null:await sealSecret(raw,'approval:'+id)]);
    await audit(db,user,revoke?'revoke_link':'rotate_link','tasks',row.task_id);
    return {url:revoke?null:`/public/approval/${raw}`};
  });
}
export async function taskTimer(user,taskId,action) {
  authorize(user,'tasks',true);
  return transaction(async db=>{
    // Serialize starts and stops for a user, including when no timer row exists yet.
    await db.query('SELECT id FROM users WHERE id=$1 FOR NO KEY UPDATE',[user.id]);
    const current=(await db.query('SELECT * FROM timers WHERE user_id=$1 FOR UPDATE',[user.id])).rows[0];
    if(action==='start') {
      await getRecord(db,user,'tasks',uuid.parse(taskId));
      if(current) fail(409,'Pause o cronômetro em andamento antes de iniciar outro.');
      await db.query('INSERT INTO timers(user_id,task_id) VALUES($1,$2)',[user.id,taskId]);
    } else if(current) {
      const row=(await db.query(`INSERT INTO time_entries(id,user_id,task_id,started_at,ended_at,seconds)
        VALUES($1,$2,$3,$4,now(),GREATEST(0,EXTRACT(EPOCH FROM now()-$4::timestamptz)::integer)) RETURNING *`,[randomUUID(),user.id,current.task_id,current.started_at])).rows[0];
      await db.query('DELETE FROM timers WHERE user_id=$1',[user.id]);
      await reconcileRewardTime(db);
      await audit(db,user,'timer_stop','tasks',current.task_id,{seconds:row.seconds});
    }
    return {ok:true};
  });
}
export async function convertRecord(user,resource,id,input={}) {
  authorize(user,resource,true);
  const options=z.object({boardId:uuid.optional()}).strict().parse(input||{});
  return transaction(async db=>{
    const row=unpack(await getRecord(db,user,resource,id,true));
    if(resource==='proposals') {
      authorize(user,'contracts',true);
      if(row.contractId) return {resource:'contracts',id:row.contractId};
      if(row.status!=='Aceita' || !row.clientId) fail(422,'A proposta precisa estar aceita e vinculada a um cliente.');
      const amount=(row.items||[]).reduce((sum,x)=>sum+x.price*x.quantity,0);
      const contract=await saveRecord(db,user,'contracts',{title:row.title,clientId:row.clientId,status:'Rascunho',amount,scope:(row.items||[]).map(x=>`${x.quantity} × ${x.title}`).join('\n')});
      await db.query("UPDATE m_proposals SET data=data || $2::jsonb,version=version+1,updated_at=now() WHERE id=$1",[id,JSON.stringify({contractId:contract.id})]);
      return {resource:'contracts',id:contract.id};
    }
    if(!['ideas','editorialPlans'].includes(resource)) fail(422,'Este registro não pode ser convertido.');
    if(row.derivedTaskId) return {resource:'tasks',id:row.derivedTaskId};
    const board=options.boardId?unpack(await getRecord(db,user,'boards',options.boardId)):unpack((await db.query('SELECT * FROM m_boards ORDER BY created_at')).rows.find(row=>visible(user,row,'boards')));
    if(!board)fail(422,'Crie um quadro antes de converter.');
    const task=await saveRecord(db,user,'tasks',{title:row.title,clientId:row.clientId,ownerId:row.ownerId,status:'Aberta',boardId:board.id,column:board.columns[0],kind:'Demanda',description:[row.description||row.content||'',...(row.links||[])].filter(Boolean).join('\n\n'),tags:row.tags||[],priority:'Normal'});
    await db.query(`UPDATE ${tables[resource]} SET data=data || $2::jsonb,status=$3,version=version+1,updated_at=now() WHERE id=$1`,[id,JSON.stringify({derivedTaskId:task.id}),resource==='ideas'?'Usada':'Em produção']);
    return {resource:'tasks',id:task.id};
  });
}
export async function createShare(user,resource,id,input={}) {
  if(!['forms','proposals','services','strategies','scripts','editorialPlans','contracts'].includes(resource))fail(422,'Compartilhamento não disponível para este módulo.');
  authorize(user,resource,true);
  const {version,rotate=false}=z.object({version:z.number().int().positive().optional(),rotate:z.boolean().optional()}).strict().parse(input||{});
  return transaction(async db=>{
    const record=await getRecord(db,user,resource,id,true);
    if(resource==='contracts'&&!['Aguardando assinatura','Assinado externamente','Assinado no sistema'].includes(record.status))fail(422,'Compartilhe apenas contratos disponibilizados ao cliente.');
    if(resource==='proposals'&&record.data.archived)fail(409,'Restaure a proposta antes de compartilhar.');
    if(version!==undefined&&record.version!==version)fail(409,'O registro mudou. Reabra a versão atual antes de compartilhar.');
    const existing=(await db.query('SELECT token_cipher,expires_at FROM share_links WHERE resource=$1 AND record_id=$2 AND revoked_at IS NULL AND expires_at>now() ORDER BY expires_at DESC LIMIT 1 FOR UPDATE',[resource,id])).rows[0];
    if(existing?.token_cipher&&!rotate)return {url:'/public/share/'+await openSecret(existing.token_cipher,resource+':'+id),reused:true,expiresAt:existing.expires_at};
    await db.query('UPDATE share_links SET revoked_at=now() WHERE resource=$1 AND record_id=$2',[resource,id]);
    const raw=token();
    await db.query('INSERT INTO share_links(token_hash,resource,record_id,expires_at,created_by,token_cipher) VALUES($1,$2,$3,now()+interval \'30 days\',$4,$5)',[digest(raw),resource,id,user.id,await sealSecret(raw,resource+':'+id)]);
    await audit(db,user,'share',''+resource,id);
    return {url:`/public/share/${raw}`};
  });
}
export async function resolveShare(raw,db=pool,lock=false) {
  const link=(await db.query(`SELECT * FROM share_links WHERE token_hash=$1 AND expires_at>now() AND revoked_at IS NULL ${lock?'FOR UPDATE':''}`,[digest(raw)])).rows[0];
  if(!link)fail(404,'Link expirado ou revogado.');
  const row=unpack((await db.query(`SELECT * FROM ${tables[link.resource]} WHERE id=$1 ${lock?'FOR UPDATE':''}`,[link.record_id])).rows[0]);
  if(!row)fail(404,'Registro indisponível.');
  if(link.resource==='contracts'&&!['Aguardando assinatura','Assinado externamente','Assinado no sistema'].includes(row.status))fail(410,'Este contrato não está disponível para consulta.');
  if(link.resource==='proposals'&&row.archived)fail(410,'Esta proposta foi arquivada.');
  if(link.resource==='forms' && row.status!=='Ativo')fail(410,'Este formulário não está recebendo respostas.');
  if(link.resource==='services' && (row.status!=='Ativo' || !row.public))fail(410,'Serviço não disponível publicamente.');
  // Explicit allow-lists prevent internal notes, users, clients and prices from leaking across link types.
  const keys=link.resource==='contracts'?['title','scope','contractText','amount','cadence','startDate','renewalDate','status','version','sourceMode','sourcePdfId','includeManual','manualTitle','manualContent']:link.resource==='scripts'?['title','kind','scriptFormat','objective','audience','tone','cta','hashtags','caption','scenes','displayFields','showNotes','content','status','version','updatedAt']:link.resource==='editorialPlans'?['title','planType','date','channel','content','status','version','planning']:link.resource==='strategies'?['title','overview','persona','moodboard','xray','competitors','positioning','visualIdentity','editorialLine']:link.resource==='forms'?['title','description','questions','version']:link.resource==='services'?['title','description','inclusions','amount','cadence','delivery','audience']:['title','number','contact','createdAt','coverId','items','proposalText','terms','expiresAt','status','version','paymentCondition','setupFee','installments','paymentMethods','observations','paymentSchedule'];
  if(link.resource==='scripts'&&!row.showNotes)row.scenes=(row.scenes||[]).map(({notes,...scene})=>scene);
  const agency=await publicAgency(db);
  const client=row.clientId?(await db.query('SELECT title FROM m_clients WHERE id=$1',[row.clientId])).rows[0]:null;
  const review=['scripts','editorialPlans'].includes(link.resource)?(await db.query('SELECT id,name,decision,reason,created_at AS "createdAt" FROM shared_review_decisions WHERE resource=$1 AND record_id=$2 AND record_version=$3 AND section_key IS NULL ORDER BY created_at DESC,id DESC LIMIT 1',[link.resource,link.record_id,row.version])).rows[0]||null:null;
  let sectionReviews={};if(link.resource==='editorialPlans'&&row.planning){const allowed=new Set(row.planning.sections.filter(s=>s.visible).map(s=>s.key));const rows=(await db.query('SELECT DISTINCT ON(section_key) section_key,id,name,decision,reason,created_at AS "createdAt" FROM shared_review_decisions WHERE resource=$1 AND record_id=$2 AND record_version=$3 AND section_key IS NOT NULL ORDER BY section_key,created_at DESC,id DESC',[link.resource,row.id,row.version])).rows;sectionReviews=Object.fromEntries(rows.filter(r=>allowed.has(r.section_key)).map(r=>[r.section_key,r]));}
  let entryFormUrl='';
  if(link.resource==='proposals'&&row.status==='Aceita'&&row.intakeFormId){const intake=(await db.query("SELECT token_cipher FROM share_links WHERE resource='forms' AND record_id=$1 AND expires_at>now() AND revoked_at IS NULL ORDER BY expires_at DESC LIMIT 1",[row.intakeFormId])).rows[0];if(intake?.token_cipher)entryFormUrl='/public/share/'+await openSecret(intake.token_cipher,'forms:'+row.intakeFormId);}
  if(row.planning)row.planning={...row.planning,sections:row.planning.sections.filter(s=>s.visible),ideas:row.planning.ideas.filter(i=>i.visible).map(({ownerId,...i})=>i)};
  return {link,record:row,public:{resource:link.resource,agency,...(entryFormUrl?{entryFormUrl}:{}),...(['scripts','editorialPlans'].includes(link.resource)?{review,...(link.resource==='editorialPlans'?{sectionReviews}:{})}:{}),clientName:client?.title||'',...Object.fromEntries(keys.map(k=>[k,row[k]]))}};
}
export async function decideProposal(raw,input) {
  const data=z.object({version:z.number().int().positive(),name:z.string().trim().min(2).max(200),decision:z.enum(['Aceita','Recusada','Pediu alterações']),reason:z.string().max(10000).default('')}).strict().parse(input);
  return transaction(async db=>{
    const {link,record,public:shared}=await resolveShare(raw,db,true);
    if(link.resource!=='proposals')fail(422,'Este link não é uma proposta.');
    if(record.version!==data.version)fail(409,'A proposta mudou. Recarregue para consultar a versão atual.');
    if(record.status!=='Enviada')fail(409,'Esta proposta não está aguardando resposta.');
    if(record.expiresAt&&record.expiresAt<localToday())fail(410,'A validade desta proposta terminou.');
    if(data.decision!=='Aceita'&&!data.reason.trim())fail(422,'Informe o motivo da recusa.');
    await db.query('INSERT INTO proposal_decisions(id,proposal_id,version,snapshot,name,decision,reason) VALUES($1,$2,$3,$4,$5,$6,$7)',[randomUUID(),record.id,record.version,shared,data.name,data.decision,data.reason]);
    await db.query('UPDATE m_proposals SET status=$2,version=version+1,updated_at=now() WHERE id=$1',[record.id,data.decision]);
    const actor=(await db.query('SELECT * FROM users WHERE id=$1',[link.created_by])).rows[0];
    await audit(db,actor,'proposal_decision','proposals',record.id,{name:data.name,decision:data.decision,version:record.version});
    await notify(db,link.created_by,`Proposta ${data.decision.toLowerCase()}: ${record.title}`,'/app/propostas?item='+record.id);
  let entryFormUrl='';
    if(data.decision==='Aceita'){
      const options=(await db.query("SELECT value FROM settings WHERE key='agencyAutomation'")).rows[0]?.value;
      if(options?.entryFormId){
        const form=unpack((await db.query("SELECT * FROM m_forms WHERE id=$1 AND status='Ativo'",[options.entryFormId])).rows[0]);
        const admin=(await db.query("SELECT * FROM users WHERE role='admin' AND active ORDER BY created_at LIMIT 1")).rows[0];
        if(form&&admin){const intake=await saveRecord(db,admin,'forms',{title:'Entrada do cliente — '+record.title.slice(0,470),status:'Ativo',clientId:record.clientId||'',description:form.description||'',questions:form.questions});const raw=token();await db.query("INSERT INTO share_links(token_hash,resource,record_id,expires_at,created_by,token_cipher) VALUES($1,'forms',$2,now()+interval '30 days',$3,$4)",[digest(raw),intake.id,admin.id,await sealSecret(raw,'forms:'+intake.id)]);await db.query("UPDATE m_proposals SET data=data||$2::jsonb WHERE id=$1",[record.id,JSON.stringify({intakeFormId:intake.id})]);entryFormUrl='/public/share/'+raw;}
      }
    }
    return {status:data.decision,...(entryFormUrl?{entryFormUrl}:{})};
  });
}
export async function activateContract(user,id,input={}) {
  authorize(user,'contracts',true);
  const options=z.object({createProject:z.boolean().optional(),createRevenue:z.boolean().optional(),createBoard:z.boolean().optional()}).strict().parse(input||{});
  const {createProject=true,createRevenue=true,createBoard=false}=options;
  return transaction(async db=>{
    const contract=unpack(await getRecord(db,user,'contracts',id,true));
    if(contract.activation)return contract.activation;
    if(!['Assinado externamente','Assinado no sistema'].includes(contract.status))fail(422,'Registre primeiro o documento assinado e a data da assinatura.');
    const project=createProject?await saveRecord(db,user,'projects',{title:contract.title,clientId:contract.clientId,status:'Em andamento',description:contract.scope||'',...(contract.startDate?{startDate:contract.startDate}:{}),...(contract.renewalDate?{dueDate:contract.renewalDate}:{})}):null;
    let transactionId=null;
    if(createRevenue&&contract.amount>0){
      const account=(await db.query("SELECT id FROM m_accounts WHERE status='Ativa' ORDER BY created_at LIMIT 1")).rows[0];
      if(!account)fail(422,'Cadastre uma conta financeira ativa.');
      const tx=await saveRecord(db,user,'transactions',{title:contract.title,clientId:contract.clientId,...(project?{projectId:project.id}:{}),status:'Pendente',type:'Receita',amount:contract.amount,accountId:account.id,dueDate:contract.startDate||localToday()});transactionId=tx.id;
    }
    let boardId=null;
    if(createBoard){
      authorize(user,'boards',true);
      await db.query('SELECT id FROM m_clients WHERE id=$1 FOR UPDATE',[contract.clientId]);
      const existing=(await db.query('SELECT id FROM m_boards WHERE client_id=$1 ORDER BY created_at LIMIT 1 FOR UPDATE',[contract.clientId])).rows[0];
      boardId=existing?.id||(await saveRecord(db,user,'boards',{title:contract.title,clientId:contract.clientId,columns:['A fazer','Fazendo','Feito'],template:'Kanban padrão'})).id;
    }
    const activation={projectId:project?.id||null,transactionId,boardId,options:{createProject,createRevenue,createBoard}};
    await db.query('UPDATE m_contracts SET data=data||$2::jsonb,version=version+1,updated_at=now() WHERE id=$1',[id,JSON.stringify({activation})]);
    await audit(db,user,'contract_activation','contracts',id,activation);return activation;
  });
}
export async function submitForm(raw,input) {
  const data=z.object({version:z.number().int(),submissionKey:z.string().min(10).max(100),answers:z.record(z.string(),z.union([z.string().max(20000),z.number().finite(),z.boolean(),z.array(z.string().max(500)).max(100)]))}).strict().parse(input);
  return transaction(async db=>{
    const {link,record}=await resolveShare(raw,db,true);
    if(link.resource!=='forms')fail(422,'Este link não é um formulário.');
    const existing=(await db.query('SELECT id FROM form_responses WHERE form_id=$1 AND submission_key=$2',[record.id,data.submissionKey])).rows[0];
    if(existing)return {id:existing.id};
    if(record.version!==data.version)fail(409,'As perguntas mudaram. Recarregue o formulário antes de responder.');
    const questions=record.questions;
    if(Object.keys(data.answers).some(k=>!questions.some(q=>q.id===k)))fail(422,'Resposta para pergunta desconhecida.');
    for(const q of questions) {
      const v=data.answers[q.id];
      const absent=v===undefined||v===''||(Array.isArray(v)&&v.length===0);
      if(q.required && absent)fail(422,`Responda: ${q.title}`);
      if(absent)continue;
      if(['text','textarea','email','tel','date','select','yesno','emoji'].includes(q.type) && typeof v!=='string')fail(422,`Resposta inválida: ${q.title}`);
      if(q.type==='email' && !z.email().safeParse(v).success)fail(422,'E-mail inválido.');
      if(q.type==='date' && !z.iso.date().safeParse(v).success)fail(422,'Data inválida.');
      if(['number','rating','stars','slider','scale','nps'].includes(q.type) && typeof v!=='number')fail(422,'Informe um número.');
      if(['rating','nps'].includes(q.type) && (v<0||v>10))fail(422,'A nota deve estar entre 0 e 10.');
      if(q.type==='stars' && (v<1||v>5))fail(422,'Escolha de uma a cinco estrelas.');
      if(q.type==='slider' && (v<0||v>100))fail(422,'A escala deve estar entre 0 e 100.');
      if(q.type==='scale' && (v<1||v>5))fail(422,'A escala deve estar entre 1 e 5.');
      if(q.type==='select' && !q.options.includes(v))fail(422,'Escolha uma opção válida.');
      if(q.type==='emoji' && !(q.options.length?q.options:['😞','😐','🙂','😃','🤩']).includes(v))fail(422,'Escolha uma opção válida.');
      if(q.type==='yesno' && !['Sim','Não'].includes(v))fail(422,'Escolha Sim ou Não.');
      if(q.type==='checkbox' && (!Array.isArray(v)||v.some(x=>!q.options.includes(x))))fail(422,'Escolha opções válidas.');
    }
    const id=randomUUID();
    await db.query('INSERT INTO form_responses(id,form_id,form_version,questions,answers,submission_key) VALUES($1,$2,$3,$4,$5,$6)',[id,record.id,record.version,JSON.stringify(questions),data.answers,data.submissionKey]);
    await notify(db,record.createdBy,`Nova resposta: ${record.title}`,`/app/formularios?item=${record.id}`);
    return {id};
  });
}
export async function runAutomations(user) {
  authorize(user,'automations',true);
  return transaction(async db=>{
    await db.query('SELECT pg_advisory_xact_lock(884499)');
    const rules=(await db.query("SELECT * FROM m_automations WHERE status='Ativa'")).rows.map(unpack);
    const leads=(await db.query("SELECT * FROM m_leads WHERE status NOT IN ('Fechado','Perdido') FOR UPDATE")).rows;
    let count=0;
    for(const rule of rules)for(const raw of leads) {
      const lead=unpack(await getRecord(db,user,'leads',raw.id,true));
      if(['Fechado','Perdido'].includes(lead.status))continue;
      if(rule.stage && rule.stage!==lead.status)continue;
      const since=rule.condition==='Dias sem contato'?(lead.lastContact||lead.createdAt):(lead.stageEnteredAt||lead.createdAt);
      if(Date.now()-new Date(since).getTime()<rule.days*86400000)continue;
      if(!(await db.query('INSERT INTO automation_runs(rule_id,lead_id,lead_version) VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING rule_id',[rule.id,lead.id,lead.version])).rowCount)continue;
      if(rule.action==='Marcar perdido')await saveRecord(db,user,'leads',{...editable('leads',lead),status:'Perdido'},lead.id,lead.version);
      else if(rule.action==='Criar tarefa') {
        const board=unpack((await db.query('SELECT * FROM m_boards ORDER BY created_at LIMIT 1')).rows[0]);
        if(!board)fail(422,'Crie um quadro para a ação de tarefa.');
        await saveRecord(db,user,'tasks',{title:`Retomar contato: ${lead.title}`,status:'Aberta',boardId:board.id,column:board.columns[0],kind:'Demanda',ownerId:lead.ownerId||'',description:rule.title});
      } else await notify(db,lead.ownerId||user.id,`${rule.title}: ${lead.title}`,'/app/comercial');
      await audit(db,user,'automation_run','leads',lead.id,{ruleId:rule.id,action:rule.action});count++;
    }
    return {executed:count};
  });
}

export async function reviewShared(raw,input){
 const data=z.object({version:z.number().int().positive(),name:z.string().trim().min(2).max(200),decision:z.enum(['Aprovado','Alterações']),reason:z.string().trim().max(10000).default(''),previousDecisionId:z.uuid().optional(),sectionKey:z.string().max(50).optional()}).strict().parse(input);
 return transaction(async db=>{const resolved=await resolveShare(raw,db,true),{link,record}=resolved;if(!['scripts','editorialPlans'].includes(link.resource))fail(422,'Este conteúdo não recebe revisão por este endereço.');if(record.version!==data.version)fail(409,'O conteúdo mudou. Atualize a página antes de responder.');if(data.sectionKey&&(link.resource!=='editorialPlans'||!resolved.public.planning?.sections.some(s=>s.key===data.sectionKey)))fail(422,'Seção indisponível para revisão.');const previous=data.sectionKey?resolved.public.sectionReviews?.[data.sectionKey]:resolved.public.review;if(previous&&previous.id!==data.previousDecisionId)fail(409,'Esta versão já recebeu uma resposta. Atualize para conferir.');if(data.decision==='Alterações'&&!data.reason)fail(422,'Descreva o ajuste solicitado.');const id=randomUUID();await db.query('INSERT INTO shared_review_decisions(id,resource,record_id,record_version,name,decision,reason,snapshot,section_key) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)',[id,link.resource,link.record_id,record.version,data.name,data.decision,data.reason,resolved.public,data.sectionKey||null]);await notify(db,record.createdBy,`Revisão de ${record.title}: ${data.decision}`,'/app/'+modulePath(link.resource)+'?item='+record.id);const actor=(await db.query('SELECT * FROM users WHERE id=$1',[link.created_by])).rows[0];await audit(db,actor,'public_review',link.resource,record.id,{decision:data.decision,version:record.version});return {id,name:data.name,decision:data.decision,reason:data.reason,createdAt:new Date().toISOString()};});
}
const modulePath=resource=>resource==='scripts'?'roteiros':'planejamento';

import {installPortalPeople} from './portalPeople.js';
import {installPortalDelegation} from './portalDelegation.js';
import {portalMailReady,sendPortalInvitation} from './portalMail.js';
import multer from 'multer';
import {removeStoredFile as unlink} from './blobStorage.js';
import {attachmentResponse} from './attachmentResponse.js';
import {enrichApprovalLinks} from './approvalLinks.js';
import {approvalLinkThumbnail} from '../shared/approvalPresentation.js';
import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import {rateLimit} from 'express-rate-limit';
import {pool,transaction} from './db.js';
import {resolve} from 'node:path';
import {getRecord,listRecords,audit,saveRecord,notify} from './records.js';
import {uuid} from './validation.js';
import {digest,token,fail,hashPassword,verifyPassword} from './security.js';
import {decideApproval} from './workflows.js';
import {portalVaultEntries} from './vault.js';
import {publicAgency} from './publicAgency.js';
import {hasCapability} from '../shared/permissions.js';
const areas=['aprovações','agenda','andamento','mensagens','arquivos','serviços','faturas','métricas','relatórios','acessos','anotações'];
const readCookie=req=>(req.headers.cookie||'').match(/(?:^|;\s*)m88_portal=([^;]+)/)?.[1]||'';
async function issue(res,account,method='password',remember=true) {
 const raw=token();await pool.query("INSERT INTO portal_sessions(token_hash,account_id,expires_at,auth_method,remember) VALUES($1,$2,now()+($4 * interval '1 day'),$3,$5)",[digest(raw),account.id,method,remember?7:1,remember]);
 setPortalCookie(res,raw,remember);
}
function setPortalCookie(res,raw,remember){
 res.cookie('m88_portal',raw,{httpOnly:true,sameSite:'lax',secure:process.env.COOKIE_SECURE==='true',...(remember?{maxAge:7*86400000}:{}),path:'/'});
}
async function portalAuth(req,_res,next){
 const raw=readCookie(req);
 const account=(await pool.query(`SELECT a.*,root.areas AS root_areas,s.auth_method,s.remember,c.title AS client_title FROM portal_sessions s JOIN portal_accounts a ON a.id=s.account_id JOIN m_clients c ON c.id=a.client_id JOIN portal_accounts root ON root.client_id=a.client_id AND root.is_primary AND root.enabled WHERE s.token_hash=$1 AND s.expires_at>now() AND a.enabled AND c.status='Ativo'`,[digest(raw)])).rows[0];
 if(!account)fail(401,'Entre no portal ou solicite um novo acesso à agência.');if(account.must_change_password&&!['/api/portal/data','/api/portal/password'].includes(req.path))fail(428,'Troque a senha provisória para continuar.');req.portal=account;req.portal.areas=account.areas.filter(area=>account.root_areas.includes(area));req.portal.configuredAreas=req.portal.areas;if(account.auth_method==='direct')req.portal.areas=req.portal.areas.filter(area=>!['faturas','serviços','acessos'].includes(area));next();
}
const manage=user=>{if(user.role==='viewer')fail(403,'Acesso somente leitura.');if(!hasCapability(user,'clientData'))fail(403,'A permissão Dados dos clientes é necessária para gerenciar o portal.');};
export function installPublicPortal(app) {
 installPortalDelegation(app,portalAuth);
 const limit=rateLimit({windowMs:15*60000,limit:40,standardHeaders:'draft-8',legacyHeaders:false,message:{error:'Muitas tentativas. Tente novamente em alguns minutos.'}});
 app.post('/api/portal/confirm-password',limit,portalAuth,async(req,res)=>{
  const {password}=z.object({password:z.string().min(1).max(200)}).strict().parse(req.body);
  const raw=token(),currentHash=digest(readCookie(req));
  const remember=await transaction(async db=>{
   const account=(await db.query(`SELECT a.*,s.auth_method,s.remember FROM portal_sessions s
    JOIN portal_accounts a ON a.id=s.account_id JOIN m_clients c ON c.id=a.client_id
    JOIN portal_accounts root ON root.client_id=a.client_id AND root.is_primary AND root.enabled
    WHERE s.token_hash=$1 AND s.expires_at>now() AND a.enabled AND c.status='Ativo' FOR UPDATE OF a,s`,[currentHash])).rows[0];
   if(!account)fail(401,'Seu acesso expirou. Abra novamente o link do portal.');
   if(account.auth_method!=='direct')fail(409,'Este acesso já foi confirmado. Atualize o portal.');
   const valid=verifyPassword(password,account.password_hash||'00000000000000000000000000000000:'+'00'.repeat(64));
   if(!account.password_hash||!valid)fail(401,'Senha inválida para este acesso.');
   if(account.must_change_password)fail(428,'Troque a senha provisória antes de continuar.');
   await db.query("INSERT INTO portal_sessions(token_hash,account_id,expires_at,auth_method,remember) VALUES($1,$2,now()+($3 * interval '1 day'),'password',$4)",[digest(raw),account.id,account.remember?7:1,account.remember]);
   await db.query('DELETE FROM portal_sessions WHERE token_hash=$1',[currentHash]);
   await db.query('UPDATE portal_accounts SET last_access_at=now() WHERE id=$1',[account.id]);
   await db.query("INSERT INTO audit_log(user_id,action,resource,record_id,detail) VALUES(NULL,'portal_password_confirmed','clients',$1,$2)",[account.client_id,JSON.stringify({accountId:account.id,method:'password'})]);
   return account.remember;
  });setPortalCookie(res,raw,remember);res.json({ok:true});
 });
 app.post('/api/portal/direct/:token',limit,async(req,res)=>{
  const account=(await pool.query("SELECT a.* FROM portal_access_links l JOIN portal_accounts a ON a.id=l.account_id JOIN m_clients c ON c.id=a.client_id JOIN portal_accounts root ON root.client_id=a.client_id AND root.is_primary AND root.enabled WHERE l.token_hash=$1 AND l.revoked_at IS NULL AND l.expires_at>now() AND a.enabled AND c.status='Ativo'",[digest(req.params.token)])).rows[0];
  if(!account)fail(404,'Link expirado ou revogado. Solicite um novo acesso.');await issue(res,account,'direct');res.json({ok:true});
 });
 app.get('/api/portal/invite/:token',limit,async(req,res)=>{
  const row=(await pool.query("SELECT a.email,c.title FROM portal_invites i JOIN portal_accounts a ON a.id=i.account_id JOIN m_clients c ON c.id=a.client_id JOIN portal_accounts root ON root.client_id=a.client_id AND root.is_primary AND root.enabled WHERE i.token_hash=$1 AND i.used_at IS NULL AND i.expires_at>now() AND a.enabled AND c.status='Ativo'",[digest(req.params.token)])).rows[0];
  if(!row)fail(404,'Convite expirado, usado ou revogado.');res.json(row);
 });
 app.post('/api/portal/invite/:token',limit,async(req,res)=>{
  const password=z.string().min(12).max(200).parse(req.body.password);
  const account=await transaction(async db=>{
   const invite=(await db.query("SELECT * FROM portal_invites WHERE token_hash=$1 AND used_at IS NULL AND expires_at>now() FOR UPDATE",[digest(req.params.token)])).rows[0];
   if(!invite)fail(404,'Convite expirado, usado ou revogado.');
   const a=(await db.query("SELECT a.* FROM portal_accounts a JOIN m_clients c ON c.id=a.client_id JOIN portal_accounts root ON root.client_id=a.client_id AND root.is_primary AND root.enabled WHERE a.id=$1 AND a.enabled AND c.status='Ativo' FOR UPDATE OF a",[invite.account_id])).rows[0];
   if(!a)fail(403,'Acesso não disponível.');
   await db.query('UPDATE portal_accounts SET password_hash=$2,must_change_password=false,password_changed_at=now() WHERE id=$1',[a.id,hashPassword(password)]);
   await db.query('UPDATE portal_invites SET used_at=now() WHERE token_hash=$1',[digest(req.params.token)]);
   await db.query('DELETE FROM portal_sessions WHERE account_id=$1',[a.id]);return a;
  });await issue(res,account);res.json({ok:true});
 });
 app.post('/api/portal/login',limit,async(req,res)=>{
  const data=z.object({email:z.string().trim().min(3).max(200).transform(v=>v.toLowerCase()),password:z.string().min(1).max(200),remember:z.boolean().default(true)}).strict().parse(req.body);
  const account=(await pool.query("SELECT a.* FROM portal_accounts a JOIN m_clients c ON c.id=a.client_id JOIN portal_accounts root ON root.client_id=a.client_id AND root.is_primary AND root.enabled WHERE (a.email=$1 OR a.slug=$1) AND a.enabled AND c.status='Ativo'",[data.email])).rows[0];
  const valid=verifyPassword(data.password,account?.password_hash||'00000000000000000000000000000000:'+'00'.repeat(64));
  if(!account||!account.password_hash||!valid)fail(401,'E-mail ou senha inválidos.');await issue(res,account,'password',data.remember);await pool.query('UPDATE portal_accounts SET last_access_at=now() WHERE id=$1',[account.id]);await pool.query("INSERT INTO audit_log(user_id,action,resource,record_id,detail) VALUES(NULL,'portal_login','clients',$1,$2)",[account.client_id,JSON.stringify({method:'password',accountId:account.id,person:account.display_name||account.email})]);res.json({ok:true,mustChangePassword:account.must_change_password});
 });
 app.post('/api/portal/logout',async(req,res)=>{await pool.query('DELETE FROM portal_sessions WHERE token_hash=$1',[digest(readCookie(req))]);res.clearCookie('m88_portal',{path:'/'});res.json({ok:true});});
 app.get('/api/portal/data',portalAuth,async(req,res)=>{
  const a=req.portal;if(a.must_change_password)return res.json({title:a.client_title,personName:a.display_name||a.client_title,email:a.email,slug:a.slug,areas:[],authMethod:a.auth_method,mustChangePassword:true});const out={title:a.client_title,personName:a.display_name||a.client_title,email:a.email,slug:a.slug,personRole:a.job_title||'Cliente',isPrimary:a.is_primary,areas:a.areas,authMethod:a.auth_method,lockedAreas:(a.configuredAreas||[]).filter(area=>!a.areas.includes(area))};
  const rows=async(sql)=>(await pool.query(sql,[a.client_id])).rows;
  if(a.areas.includes('aprovações'))out.approvals=await rows(`SELECT a.id,a.task_id AS "taskId",a.round,CASE WHEN a.snapshot->>'kind'='Post' THEN a.snapshot-'responseDestinations'-'description' ELSE a.snapshot-'responseDestinations' END AS snapshot,a.status,a.created_at AS "createdAt",u.name AS "sentBy",d.id AS "decisionId",d.name AS "decidedBy",d.reason,d.components,d.created_at AS "decidedAt",(SELECT coalesce(jsonb_agg(h.data ORDER BY h.created_at),'[]'::jsonb) FROM approval_decision_history h WHERE h.approval_id=a.id AND h.client_id=t.client_id) AS "pastDecisions" FROM approvals a JOIN m_tasks t ON t.id=a.task_id LEFT JOIN approval_decisions d ON d.approval_id=a.id LEFT JOIN users u ON u.id=a.created_by WHERE t.client_id=$1 AND a.snapshot->>'clientId'=$1::text ORDER BY a.created_at DESC LIMIT 500`);
  if(out.approvals)out.approvals=await enrichApprovalLinks(out.approvals,pool);
  if(a.areas.includes('anotações'))out.notes=(await pool.query('SELECT id,title,kind,data,version FROM portal_notes WHERE client_id=$1 AND account_id=$2 ORDER BY updated_at DESC',[a.client_id,a.id])).rows;
  if(a.areas.includes('agenda'))out.events=await rows("SELECT id,title,data->>'startAt' AS start,data->>'endAt' AS end,status FROM m_events WHERE client_id=$1 AND data->>'scope'='Equipe' ORDER BY data->>'startAt' LIMIT 500");
  if(a.areas.includes('andamento')){
   const tasks=await pool.query(`SELECT t.id,t.title,t.status,t.data,t.version,split_part(coalesce(u.name,''),' ',1) AS owner
    FROM m_tasks t LEFT JOIN users u ON u.id=t.owner_id
    WHERE t.client_id=$1 AND t.status<>'Arquivada' AND t.data->>'portalVisible'='true'
    ORDER BY t.updated_at DESC LIMIT 500`,[a.client_id]);
   out.tasks=tasks.rows.map(t=>{const checklists=t.data.checklists||[],items=checklists.flatMap(list=>list.items||[]);return {id:t.id,title:t.title,status:t.status,column:t.data.column,due:t.data.dueDate,owner:t.owner,progress:{done:items.filter(x=>x.done).length,total:items.length},requestInfo:t.data.requestInfo||'',requestInfoStatus:t.data.requestInfoStatus||'',requestInfoResponse:t.data.requestInfoResponse||'',version:t.version};});
  }
  if(a.areas.includes('mensagens'))out.messages=await rows('SELECT id,author,body,created_at,(internal_user IS NULL) AS mine,portal_account_id AS "portalAccountId",reactions,audio_id AS "audioId" FROM (SELECT * FROM portal_messages WHERE client_id=$1 ORDER BY created_at DESC,id DESC LIMIT 1000) recent_messages ORDER BY created_at,id');
  if(out.messages)out.messages=out.messages.map(m=>({...m,mine:m.mine&&(m.portalAccountId===a.id||(!m.portalAccountId&&a.is_primary))}));
  if(a.areas.includes('serviços'))out.contracts=await rows(`SELECT id,title,status,data->>'scope' AS scope,data->>'amount' AS amount,data->>'cadence' AS period,data->>'renewalDate' AS renewal,(SELECT name FROM attachments WHERE id::text=m_contracts.data->>'sourcePdfId' AND resource='contracts' AND record_id=m_contracts.id) AS "pdfName",data->>'startDate' AS start,data->>'contractText' AS content,CASE WHEN data->>'includeManual'='true' THEN data->>'manualContent' ELSE '' END AS manual,CASE WHEN data->>'includeManual'='true' THEN data->>'manualTitle' ELSE '' END AS "manualTitle",data->>'sourcePdfId' AS "pdfId" FROM m_contracts WHERE client_id=$1 AND status IN ('Aguardando assinatura','Assinado externamente','Assinado no sistema') ORDER BY created_at DESC LIMIT 500`);
  if(a.areas.includes('faturas'))out.invoices=await rows("SELECT id,title,status,data->>'amount' AS amount,data->>'dueDate' AS due,data->>'paidDate' AS paid FROM m_transactions WHERE client_id=$1 AND data->>'type'='Receita' ORDER BY data->>'dueDate' DESC LIMIT 500");
  if(a.areas.includes('arquivos'))out.files=await rows("SELECT id,name,size FROM attachments WHERE resource='clients' AND record_id=$1");
  if(a.areas.includes('métricas')){
   const posts=(await pool.query("SELECT id,title,data FROM m_social_posts WHERE client_id=$1 AND status='Publicado' ORDER BY coalesce(data->>'publishedDate',data->>'scheduledAt','') DESC LIMIT 500",[a.client_id])).rows;
   const keys=['reach','impressions','likes','comments','saves','shares','linkClicks'];
   const metricValue=(item,key)=>{const value=Number(item.data[key]);return Number.isFinite(value)?Math.max(0,Math.floor(value)):0;};
   const totals=Object.fromEntries(keys.map(key=>[key,posts.reduce((sum,item)=>sum+metricValue(item,key),0)]));
   out.metrics={posts:posts.map(item=>({id:item.id,title:item.title,network:item.data.network||'',publishedDate:item.data.publishedDate||item.data.scheduledAt||'',publishedUrl:item.data.publishedUrl||'',...Object.fromEntries(keys.map(key=>[key,metricValue(item,key)]))})),totals};
  }
  if(a.areas.includes('relatórios')){
   const tasks=(await pool.query("SELECT title,status,data->>'column' AS column,data->>'dueDate' AS due FROM m_tasks WHERE client_id=$1 AND status<>'Arquivada' AND data->>'portalVisible'='true' ORDER BY nullif(data->>'dueDate','') ASC NULLS LAST,updated_at DESC LIMIT 500",[a.client_id])).rows;
   const projects=(await pool.query("SELECT status,count(*)::int AS count FROM m_projects WHERE client_id=$1 GROUP BY status",[a.client_id])).rows;
   const approvals=a.areas.includes('aprovações')?(await pool.query("SELECT a.status,count(*)::int AS count FROM approvals a JOIN m_tasks t ON t.id=a.task_id WHERE t.client_id=$1 AND t.data->>'portalVisible'='true' GROUP BY a.status",[a.client_id])).rows:[];
   const seconds=(await pool.query("SELECT coalesce(sum(e.seconds),0)::int AS seconds FROM time_entries e JOIN m_tasks t ON t.id=e.task_id WHERE t.client_id=$1 AND t.status<>'Arquivada' AND t.data->>'portalVisible'='true'",[a.client_id])).rows[0].seconds;
   out.report={tasks:{total:tasks.length,open:tasks.filter(item=>item.status!=='Concluída').length,completed:tasks.filter(item=>item.status==='Concluída').length,byColumn:Object.entries(tasks.reduce((counts,item)=>({...counts,[item.column||item.status]:(counts[item.column||item.status]||0)+1}),{})),dueDates:tasks.filter(item=>item.due).slice(0,10)},projects,approvals,hours:Number(seconds)/3600};
  }
  if(a.areas.includes('acessos')){
   out.accesses=await portalVaultEntries(a.client_id);
   await pool.query("INSERT INTO audit_log(user_id,action,resource,record_id,detail) VALUES(NULL,'portal_credentials_view','clients',$1,$2)",[a.client_id,JSON.stringify({entries:out.accesses.length})]);
  }
  const agency=await publicAgency(pool);out.agencyName=agency.name||'88MarkPro';out.agencyBrand=agency.brand;out.agencyLogo=agency.logoDataUrl;
  if(a.areas.includes('agenda')){
   const calendarRows=await rows(`SELECT a.id,a.task_id AS "taskId",a.round,jsonb_build_object('title',a.snapshot->>'title','kind',a.snapshot->>'kind','format',coalesce(a.snapshot->>'format','Feed'),'scheduledAt',a.snapshot->>'scheduledAt') AS snapshot,a.status,coalesce(a.snapshot->'files','[]'::jsonb) AS "__files",coalesce(a.snapshot->'links','[]'::jsonb) AS "__links" FROM approvals a JOIN m_tasks t ON t.id=a.task_id WHERE t.client_id=$1 AND a.snapshot->>'clientId'=$1::text ORDER BY a.round DESC LIMIT 500`);
   const linked=await enrichApprovalLinks(calendarRows.map(row=>({snapshot:{links:row.__links}})),pool);
   out.calendarPosts=calendarRows.map((row,index)=>{
    const files=Array.isArray(row.__files)?row.__files:[],firstImage=files.find(file=>/\.(png|jpe?g|webp|gif)$/i.test(file?.name||''));
    const thumbnailUrl=firstImage?`/portal/calendar/${row.id}/thumbnail`:approvalLinkThumbnail(linked[index].snapshot.links);
    return {id:row.id,taskId:row.taskId,round:row.round,snapshot:row.snapshot,status:row.status,thumbnailUrl};
   });
  }
  res.json(out);
 });
 app.get('/api/portal/calendar/:id/thumbnail',portalAuth,async(req,res)=>{
  if(!req.portal.areas.includes('agenda'))fail(403,'Área não habilitada.');
  const approval=(await pool.query('SELECT a.task_id,a.snapshot FROM approvals a JOIN m_tasks t ON t.id=a.task_id WHERE a.id=$1 AND t.client_id=$2',[uuid.parse(req.params.id),req.portal.client_id])).rows[0];
  if(!approval||approval.snapshot.clientId!==req.portal.client_id)fail(404,'Conteúdo não encontrado neste calendário.');
  const first=(Array.isArray(approval.snapshot.files)?approval.snapshot.files:[]).find(file=>/\.(png|jpe?g|webp|gif)$/i.test(file?.name||''));
  if(!first)fail(404,'Miniatura não encontrada.');
  const file=(await pool.query("SELECT * FROM attachments WHERE id=$1 AND resource='tasks' AND record_id=$2",[uuid.parse(first.id),approval.task_id])).rows[0];
  if(!file)fail(404,'Arquivo não encontrado.');
  attachmentResponse(req,res,file);
 });
 app.get('/api/portal/approvals/:id/files/:fileId',portalAuth,async(req,res)=>{
  if(!req.portal.areas.includes('aprovações'))fail(403,'Área não habilitada.');
  const approval=(await pool.query('SELECT a.task_id,a.snapshot FROM approvals a JOIN m_tasks t ON t.id=a.task_id WHERE a.id=$1 AND t.client_id=$2',[uuid.parse(req.params.id),req.portal.client_id])).rows[0];
  const fileId=uuid.parse(req.params.fileId);
  if(!approval||approval.snapshot.clientId!==req.portal.client_id||!approval.snapshot.files?.some(file=>file.id===fileId))fail(404,'Arquivo não encontrado nesta revisão.');
  const file=(await pool.query("SELECT * FROM attachments WHERE id=$1 AND resource='tasks' AND record_id=$2",[fileId,approval.task_id])).rows[0];
  if(!file)fail(404,'Arquivo não encontrado.');
  attachmentResponse(req,res,file);
 });
 app.post('/api/portal/approvals/:id/decision',portalAuth,async(req,res)=>{
  const a=req.portal;if(!a.areas.includes('aprovações'))fail(403,'Área não habilitada.');
  const approval=(await pool.query("SELECT a.id,a.created_by FROM approvals a JOIN m_tasks t ON t.id=a.task_id WHERE a.id=$1 AND t.client_id=$2 AND a.snapshot->>'clientId'=$2::text",[uuid.parse(req.params.id),a.client_id])).rows[0];
  if(!approval)fail(404,'Aprovação não encontrada.');
  // The creator is used only to execute the already authorized task transition; external identity is kept in the decision.
  // A separate internal parameter avoids rotating or disclosing an existing public link.
  const input={...req.body,name:a.display_name||a.client_title};
  res.json(await decideApproval({approvalId:approval.id,input,portalClientId:a.client_id}));
 });
 app.post('/api/portal/tasks/:id/response',portalAuth,async(req,res)=>{
  const a=req.portal;if(!a.areas.includes('andamento'))fail(403,'Área não habilitada.');
  const response=z.string().trim().min(1).max(10000).parse(req.body.response),id=uuid.parse(req.params.id);
  const result=await transaction(async db=>{
   const task=(await db.query("SELECT * FROM m_tasks WHERE id=$1 AND client_id=$2 AND data->>'portalVisible'='true' FOR UPDATE",[id,a.client_id])).rows[0];
   if(!task||task.status==='Arquivada')fail(404,'Entrega não encontrada.');
   if(!task.data.requestInfo?.trim())fail(409,'Esta entrega não tem um pedido de informação aberto.');
   if(task.data.requestInfoStatus!=='Aguardando cliente')fail(409,'Este pedido já recebeu uma resposta ou foi atualizado.');
   await db.query("UPDATE m_tasks SET data=data||$2::jsonb,version=version+1,updated_at=now() WHERE id=$1",[id,JSON.stringify({requestInfoResponse:response,requestInfoStatus:'Respondido'})]);
   const targets=[...new Set([task.owner_id,task.created_by].filter(Boolean))];
   for(const userId of targets)await notify(db,userId,`Resposta do cliente: ${task.title}`,`/app/demandas?item=${id}`,{body:response});
   await db.query("INSERT INTO audit_log(user_id,action,resource,record_id,detail) VALUES(NULL,'portal_task_response','tasks',$1,$2)",[id,JSON.stringify({client:a.client_title})]);
   return {ok:true};
  });res.json(result);
 });
 app.post('/api/portal/requests',portalAuth,async(req,res)=>{
  if(!req.portal.areas.includes('andamento')&&!req.portal.areas.includes('mensagens'))fail(403,'Área não habilitada.');
  const data=z.object({key:z.string().uuid(),type:z.enum(['Post','Stories','Reels','Arte','Outro']),timing:z.enum(['Nesta semana','Próxima semana','Sem urgência']),body:z.string().trim().min(5).max(10000)}).strict().parse(req.body);
  const result=await transaction(async db=>{
   await db.query('SELECT pg_advisory_xact_lock(hashtext($1))',[req.portal.client_id+data.key]);
   const existing=(await db.query('SELECT task_id FROM portal_requests WHERE client_id=$1 AND request_key=$2',[req.portal.client_id,data.key])).rows[0];if(existing)return {id:existing.task_id};
   const client=(await db.query('SELECT created_by FROM m_clients WHERE id=$1',[req.portal.client_id])).rows[0];const actor=(await db.query('SELECT * FROM users WHERE id=$1 AND active',[client.created_by])).rows[0];if(!actor)fail(409,'A agência precisa atualizar o responsável pelo atendimento.');
   const board=(await db.query('SELECT * FROM m_boards WHERE client_id=$1 OR client_id IS NULL ORDER BY client_id NULLS LAST,created_at LIMIT 1',[req.portal.client_id])).rows[0];if(!board?.data.columns?.length)fail(409,'A agência precisa configurar um quadro de atendimento.');
   const task=await saveRecord(db,actor,'tasks',{title:'Pedido do cliente: '+data.type,kind:'Demanda',status:'Aberta',clientId:req.portal.client_id,boardId:board.id,column:board.data.columns[0],description:data.body+'\nPrazo solicitado: '+data.timing,portalVisible:true});
   await db.query('INSERT INTO portal_requests(client_id,request_key,task_id) VALUES($1,$2,$3)',[req.portal.client_id,data.key,task.id]);
   await notify(db,actor.id,'Novo pedido de '+req.portal.client_title,'/app/demandas?item='+task.id,{body:data.body});
   await audit(db,actor,'portal_request','tasks',task.id,{clientId:req.portal.client_id});return {id:task.id};
  });res.status(201).json(result);
 });
 app.post('/api/portal/messages/:id/reaction',portalAuth,async(req,res)=>{
  if(!req.portal.areas.includes('mensagens'))fail(403,'Área não habilitada.');const emoji=z.enum(['👍','❤️','😊','👏','✅']).parse(req.body.emoji);
  await transaction(async db=>{const row=(await db.query('SELECT reactions FROM portal_messages WHERE id=$1 AND client_id=$2 FOR UPDATE',[uuid.parse(req.params.id),req.portal.client_id])).rows[0];if(!row)fail(404,'Mensagem não encontrada.');const reactions={...row.reactions};if(reactions[req.portal.id]===emoji)delete reactions[req.portal.id];else reactions[req.portal.id]=emoji;await db.query('UPDATE portal_messages SET reactions=$2 WHERE id=$1',[req.params.id,reactions]);});res.json({ok:true});
 });
 app.post('/api/portal/messages',portalAuth,async(req,res)=>{
  if(!req.portal.areas.includes('mensagens'))fail(403,'Área não habilitada.');const body=z.string().trim().min(1).max(20000).parse(req.body.body);
  await transaction(async db=>{await db.query('INSERT INTO portal_messages(id,client_id,author,body,portal_account_id) VALUES($1,$2,$3,$4,$5)',[randomUUID(),req.portal.client_id,req.portal.display_name||req.portal.client_title,body,req.portal.id]);const client=(await db.query('SELECT created_by FROM m_clients WHERE id=$1',[req.portal.client_id])).rows[0];await notify(db,client.created_by,`${req.portal.client_title} enviou uma mensagem no portal`,'/app/clientes/'+req.portal.client_id+'?tab=mensagens',{eventKey:'portal.message',category:'general',body});});res.status(201).json({ok:true});
 });
 app.get('/api/portal/contracts/:id/pdf',portalAuth,async(req,res)=>{
  if(!req.portal.areas.includes('serviços'))fail(403,'Área não habilitada.');
  const row=(await pool.query("SELECT a.* FROM attachments a JOIN m_contracts c ON a.id::text=c.data->>'sourcePdfId' AND a.record_id=c.id AND a.resource='contracts' WHERE c.id=$1 AND c.client_id=$2 AND c.data->>'sourceMode'='PDF' AND c.status IN ('Aguardando assinatura','Assinado externamente','Assinado no sistema') AND a.mime='application/pdf'",[uuid.parse(req.params.id),req.portal.client_id])).rows[0];if(!row)fail(404,'Documento indisponível.');attachmentResponse(req,res,row);
 });
 app.post('/api/portal/password',portalAuth,async(req,res)=>{
  const data=z.object({current:z.string(),password:z.string().min(12).max(200)}).strict().parse(req.body);
  await transaction(async db=>{const a=(await db.query('SELECT * FROM portal_accounts WHERE id=$1 FOR UPDATE',[req.portal.id])).rows[0];if(!verifyPassword(data.current,a.password_hash||''))fail(403,'Senha atual incorreta.');if(verifyPassword(data.password,a.password_hash||''))fail(422,'Escolha uma senha diferente da senha atual.');await db.query('UPDATE portal_accounts SET password_hash=$2,must_change_password=false,password_changed_at=now() WHERE id=$1',[a.id,hashPassword(data.password)]);await db.query('DELETE FROM portal_sessions WHERE account_id=$1',[a.id]);});await pool.query("INSERT INTO audit_log(user_id,action,resource,record_id,detail) VALUES(NULL,'portal_password_changed','clients',$1,$2)",[req.portal.client_id,JSON.stringify({accountId:req.portal.id,person:req.portal.display_name||req.portal.client_title})]);await issue(res,req.portal,'password',req.portal.remember);res.json({ok:true});
 });
 app.post('/api/portal/notes',portalAuth,async(req,res)=>{
  if(!req.portal.areas.includes('anotações'))fail(403,'Área não habilitada.');
  const data=z.object({id:z.string().uuid().optional(),title:z.string().trim().min(1).max(200),kind:z.enum(['Nota','Checklist']),content:z.string().max(20000).default(''),shared:z.boolean().default(false),items:z.array(z.object({title:z.string().trim().min(1).max(500),done:z.boolean(),owner:z.enum(['Cliente','Agência']).default('Cliente'),due:z.union([z.iso.date(),z.literal('')]).default('')}).strict()).max(200).default([]),version:z.number().int().optional()}).strict().parse(req.body);
  const id=data.id||randomUUID(),value={content:data.content,items:data.items,shared:data.shared};
  if(data.id){const changed=await pool.query('UPDATE portal_notes SET title=$3,kind=$4,data=$5,version=version+1,updated_at=now() WHERE id=$1 AND client_id=$2 AND version=$6 AND account_id=$7 RETURNING id',[id,req.portal.client_id,data.title,data.kind,value,data.version,req.portal.id]);if(!changed.rowCount)fail(409,'Anotação alterada ou indisponível. Atualize.');}
  else await pool.query('INSERT INTO portal_notes(id,client_id,title,kind,data,account_id) VALUES($1,$2,$3,$4,$5,$6)',[id,req.portal.client_id,data.title,data.kind,value,req.portal.id]);res.json({id});
 });
 app.delete('/api/portal/notes/:id',portalAuth,async(req,res)=>{if(!req.portal.areas.includes('anotações'))fail(403,'Área não habilitada.');const result=await pool.query('DELETE FROM portal_notes WHERE id=$1 AND client_id=$2 AND account_id=$3',[uuid.parse(req.params.id),req.portal.client_id,req.portal.id]);if(!result.rowCount)fail(404,'Anotação não encontrada.');res.json({ok:true});});
 const upload=multer({storage:multer.diskStorage({destination:process.env.UPLOAD_DIR||'uploads',filename:(_r,_f,cb)=>cb(null,randomUUID())}),limits:{fileSize:20*1024*1024,files:1}});
 app.post('/api/portal/messages/audio',portalAuth,(req,_res,next)=>{if(!req.portal.areas.includes('mensagens'))fail(403,'Área não habilitada.');next();},upload.single('file'),async(req,res)=>{
  if(!req.file)fail(422,'Selecione uma gravação.');
  try{if(!['audio/webm','audio/ogg','audio/mp4'].includes(req.file.mimetype))fail(422,'Formato de áudio inválido.');await transaction(async db=>{const client=(await db.query('SELECT created_by FROM m_clients WHERE id=$1',[req.portal.client_id])).rows[0];const fileId=randomUUID(),id=randomUUID();await db.query('INSERT INTO attachments(id,resource,record_id,user_id,name,filename,mime,size) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',[fileId,'portal_messages',id,client.created_by,'Mensagem de voz',req.file.filename,req.file.mimetype,req.file.size]);await db.query('INSERT INTO portal_messages(id,client_id,author,body,audio_id,portal_account_id) VALUES($1,$2,$3,$4,$5,$6)',[id,req.portal.client_id,req.portal.display_name||req.portal.client_title,'Mensagem de voz',fileId,req.portal.id]);});}catch(e){await unlink(req.file.path);throw e;}res.status(201).json({ok:true});
 });
 app.get('/api/portal/messages/:id/audio',portalAuth,async(req,res)=>{
  if(!req.portal.areas.includes('mensagens'))fail(403,'Área não habilitada.');const file=(await pool.query('SELECT a.* FROM attachments a JOIN portal_messages m ON m.audio_id=a.id WHERE m.id=$1 AND m.client_id=$2',[uuid.parse(req.params.id),req.portal.client_id])).rows[0];if(!file)fail(404,'Áudio não encontrado.');res.type(file.mime).sendFile(resolve(process.env.UPLOAD_DIR||'uploads',file.filename));
 });
 app.post('/api/portal/files',portalAuth,(req,_res,next)=>{if(!req.portal.areas.includes('arquivos'))fail(403,'Área não habilitada.');next();},upload.single('file'),async(req,res)=>{
  if(!req.file)fail(422,'Escolha um arquivo de até 20 MB.');
  try{const client=(await pool.query('SELECT created_by FROM m_clients WHERE id=$1',[req.portal.client_id])).rows[0];await pool.query('INSERT INTO attachments(id,resource,record_id,user_id,name,filename,mime,size) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',[randomUUID(),'clients',req.portal.client_id,client.created_by,req.file.originalname.slice(0,250),req.file.filename,req.file.mimetype,req.file.size]);}catch(e){await unlink(req.file.path);throw e;}res.status(201).json({ok:true});
 });
 app.get('/api/portal/files/:id',portalAuth,async(req,res)=>{
  if(!req.portal.areas.includes('arquivos'))fail(403,'Área não habilitada.');
  const file=(await pool.query("SELECT * FROM attachments WHERE id=$1 AND resource='clients' AND record_id=$2",[uuid.parse(req.params.id),req.portal.client_id])).rows[0];
  if(!file)fail(404,'Arquivo não encontrado.');
  res.download(resolve(process.env.UPLOAD_DIR||'uploads',file.filename),file.name);
 });
}
export function installInternalPortal(app){
 installPortalPeople(app);
 app.get('/api/client-portals',async(req,res)=>{
  manage(req.user);
  const clients=await listRecords(req.user,'clients',{all:true});
  const ids=clients.map(client=>client.id);
  const accounts=ids.length?(await pool.query('SELECT client_id AS "clientId",email,slug,enabled,(SELECT max(p.last_access_at) FROM portal_accounts p WHERE p.client_id=portal_accounts.client_id) AS "lastAccess",(SELECT count(*)::int FROM portal_accounts p WHERE p.client_id=portal_accounts.client_id) AS "loginCount" FROM portal_accounts WHERE is_primary AND client_id=ANY($1::uuid[])',[ids])).rows:[];
  // Account ids, password hashes and invitation/direct-link tokens never belong in the index.
  res.json({mailReady:portalMailReady(),accounts:accounts.map(account=>({...account,enabled:account.enabled&&clients.find(client=>client.id===account.clientId)?.status==='Ativo'}))});
 });
 app.get('/api/clients/:id/portal',async(req,res)=>{
  manage(req.user);await getRecord(pool,req.user,'clients',req.params.id);
  const account=(await pool.query('SELECT id,email,slug,enabled,areas,must_change_password AS "mustChangePassword",last_access_at AS "lastAccess",password_changed_at AS "passwordChangedAt",(password_hash IS NOT NULL) AS "hasPassword" FROM portal_accounts WHERE is_primary AND client_id=$1',[req.params.id])).rows[0]||null;
  const messages=(await pool.query('SELECT id,author,body,created_at,(internal_user IS NULL) AS mine,reactions,audio_id AS "audioId" FROM (SELECT * FROM portal_messages WHERE client_id=$1 ORDER BY created_at DESC,id DESC LIMIT 1000) recent_messages ORDER BY created_at,id',[req.params.id])).rows;
  const notes=(await pool.query("SELECT id,title,kind,data,version FROM portal_notes WHERE client_id=$1 AND data->>'shared'='true'",[req.params.id])).rows;
  const history=(await pool.query("SELECT l.id,l.action,l.created_at AS \"createdAt\",coalesce(u.name,l.detail->>'person') AS actor FROM audit_log l LEFT JOIN users u ON u.id=l.user_id WHERE l.resource='clients' AND l.record_id=$1 AND l.action IN ('portal_config','portal_direct_link','portal_password_reset','portal_invitation_email','portal_login','portal_password_changed','portal_sessions_revoked','portal_person_created','portal_person_updated','portal_person_invited','portal_person_revoked') ORDER BY l.created_at DESC LIMIT 100",[req.params.id])).rows;
  const activeSessions=account?Number((await pool.query('SELECT count(*) FROM portal_sessions WHERE account_id IN (SELECT id FROM portal_accounts WHERE client_id=$1) AND expires_at>now()',[req.params.id])).rows[0].count):0;res.json({account,messages,notes,history,activeSessions,mailReady:portalMailReady()});
 });
 app.patch('/api/clients/:id/portal/notes/:noteId/item',async(req,res)=>{
  manage(req.user);const clientId=uuid.parse(req.params.id),noteId=uuid.parse(req.params.noteId),input=z.object({index:z.number().int().min(0).max(199),done:z.boolean(),version:z.number().int().positive()}).strict().parse(req.body);
  await transaction(async db=>{await getRecord(db,req.user,'clients',clientId,true);const note=(await db.query("SELECT * FROM portal_notes WHERE id=$1 AND client_id=$2 AND kind='Checklist' AND data->>'shared'='true' FOR UPDATE",[noteId,clientId])).rows[0];if(!note)fail(404,'Checklist compartilhada não encontrada.');if(note.version!==input.version)fail(409,'A checklist mudou. Atualize antes de continuar.');if(!note.data.items?.[input.index])fail(404,'Item não encontrado.');const items=note.data.items.map((item,index)=>index===input.index?{...item,done:input.done}:item);await db.query('UPDATE portal_notes SET data=$2,version=version+1,updated_at=now() WHERE id=$1',[note.id,{...note.data,items}]);await audit(db,req.user,'portal_checklist_item','clients',clientId,{noteId,index:input.index,done:input.done});});res.json({ok:true});
 });
 app.post('/api/clients/:id/portal/revoke-sessions',async(req,res)=>{
  manage(req.user);await getRecord(pool,req.user,'clients',req.params.id);
  await transaction(async db=>{const a=(await db.query('SELECT id FROM portal_accounts WHERE is_primary AND client_id=$1 FOR UPDATE',[req.params.id])).rows[0];if(!a)fail(404,'Painel não configurado.');await db.query('DELETE FROM portal_sessions WHERE account_id IN (SELECT id FROM portal_accounts WHERE client_id=$1)',[req.params.id]);await audit(db,req.user,'portal_sessions_revoked','clients',req.params.id,{});});res.json({ok:true});
 });
 app.put('/api/clients/:id/portal',async(req,res)=>{
  manage(req.user);
  const data=z.object({email:z.email().transform(v=>v.trim().toLowerCase()),slug:z.string().min(3).max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),enabled:z.boolean(),areas:z.array(z.enum(areas)).max(areas.length).refine(values=>new Set(values).size===values.length,'Remova áreas repetidas.')}).strict().parse(req.body);
  const out=await transaction(async db=>{
   const client=await getRecord(db,req.user,'clients',req.params.id,true);if(data.enabled&&client.status!=='Ativo')fail(422,'O cliente deve estar ativo para acessar o portal.');
   const account=(await db.query('INSERT INTO portal_accounts(id,client_id,email,slug,enabled,areas) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(client_id) WHERE is_primary DO UPDATE SET email=$3,slug=$4,enabled=$5,areas=$6 RETURNING *',[randomUUID(),client.id,data.email,data.slug,data.enabled,JSON.stringify(data.areas)])).rows[0];
   await db.query('DELETE FROM portal_sessions WHERE account_id IN (SELECT id FROM portal_accounts WHERE client_id=$1)',[client.id]);await db.query('UPDATE portal_access_links SET revoked_at=now() WHERE account_id=$1',[account.id]);await db.query('UPDATE portal_invites SET used_at=now() WHERE account_id=$1 AND used_at IS NULL',[account.id]);
   let url=null;
   if(data.enabled){const raw=token();await db.query("INSERT INTO portal_invites(token_hash,account_id,expires_at) VALUES($1,$2,now()+interval '7 days')",[digest(raw),account.id]);url=`/portal/convite/${raw}`;}
   await audit(db,req.user,'portal_config','clients',client.id,{enabled:data.enabled,areas:data.areas});return {url};
  });res.json(out);
 });
 app.post('/api/clients/:id/portal/access-link',async(req,res)=>{
  manage(req.user);await getRecord(pool,req.user,'clients',req.params.id);const revoke=req.body.revoke===true;
  const result=await transaction(async db=>{const a=(await db.query("SELECT a.id FROM portal_accounts a JOIN m_clients c ON c.id=a.client_id JOIN portal_accounts root ON root.client_id=a.client_id AND root.is_primary AND root.enabled WHERE a.is_primary AND a.client_id=$1 AND a.enabled AND c.status='Ativo' FOR UPDATE OF a",[req.params.id])).rows[0];if(!a)fail(404,'Habilite o painel primeiro.');await db.query('UPDATE portal_access_links SET revoked_at=now() WHERE account_id=$1',[a.id]);await db.query("DELETE FROM portal_sessions WHERE account_id=$1 AND auth_method='direct'",[a.id]);if(revoke)return {url:null};const raw=token();await db.query("INSERT INTO portal_access_links(token_hash,account_id,expires_at) VALUES($1,$2,now()+interval '30 days')",[digest(raw),a.id]);await audit(db,req.user,'portal_direct_link','clients',req.params.id,{});return {url:'/portal/direto/'+raw};});res.json(result);
 });
 app.post('/api/clients/:id/portal/send-invite',async(req,res)=>{
  manage(req.user);const client=await getRecord(pool,req.user,'clients',req.params.id);
  if(!portalMailReady())fail(503,'Serviço de e-mail não configurado. Informe RESEND_API_KEY e MAIL_FROM.');
  const a=(await pool.query("SELECT a.* FROM portal_accounts a JOIN m_clients c ON c.id=a.client_id JOIN portal_accounts root ON root.client_id=a.client_id AND root.is_primary AND root.enabled WHERE a.is_primary AND a.client_id=$1 AND a.enabled AND c.status='Ativo'",[client.id])).rows[0];if(!a)fail(404,'Habilite o painel primeiro.');
  const raw=token();await pool.query("INSERT INTO portal_invites(token_hash,account_id,expires_at) VALUES($1,$2,now()+interval '7 days')",[digest(raw),a.id]);
  try{await sendPortalInvitation({to:a.email,title:client.title,url:(process.env.PUBLIC_ORIGIN||'http://127.0.0.1:8088')+'/portal/convite/'+raw});}catch(e){await pool.query('DELETE FROM portal_invites WHERE token_hash=$1',[digest(raw)]);throw e;}
  await audit(pool,req.user,'portal_invitation_email','clients',client.id,{accepted:true});res.json({accepted:true});
 });
 app.post('/api/clients/:id/portal/password',async(req,res)=>{
  manage(req.user);await getRecord(pool,req.user,'clients',req.params.id);const password=z.string().min(12).max(200).parse(req.body.password);
  await transaction(async db=>{const a=(await db.query('SELECT id FROM portal_accounts WHERE is_primary AND client_id=$1 AND enabled FOR UPDATE',[req.params.id])).rows[0];if(!a)fail(404,'Habilite o painel primeiro.');await db.query('UPDATE portal_accounts SET password_hash=$2,must_change_password=false,password_changed_at=now() WHERE id=$1',[a.id,hashPassword(password)]);await db.query('UPDATE portal_accounts SET must_change_password=true WHERE id=$1',[a.id]);await db.query('DELETE FROM portal_sessions WHERE account_id=$1',[a.id]);await db.query('UPDATE portal_access_links SET revoked_at=now() WHERE account_id=$1',[a.id]);await db.query('UPDATE portal_invites SET used_at=now() WHERE account_id=$1 AND used_at IS NULL',[a.id]);await audit(db,req.user,'portal_password_reset','clients',req.params.id,{});});res.json({ok:true});
 });
 app.get('/api/clients/:id/portal/messages/:messageId/audio',async(req,res)=>{
  await getRecord(pool,req.user,'clients',req.params.id);const file=(await pool.query('SELECT a.* FROM attachments a JOIN portal_messages m ON m.audio_id=a.id WHERE m.id=$1 AND m.client_id=$2',[uuid.parse(req.params.messageId),req.params.id])).rows[0];if(!file)fail(404,'Áudio não encontrado.');res.type(file.mime).sendFile(resolve(process.env.UPLOAD_DIR||'uploads',file.filename));
 });
 app.post('/api/clients/:id/portal/messages',async(req,res)=>{
  await getRecord(pool,req.user,'clients',req.params.id);if(req.user.role==='viewer')fail(403,'Acesso de leitura.');
  const body=z.string().trim().min(1).max(20000).parse(req.body.body);
  await pool.query('INSERT INTO portal_messages(id,client_id,author,internal_user,body) VALUES($1,$2,$3,$4,$5)',[randomUUID(),req.params.id,req.user.name,req.user.id,body]);res.status(201).json({ok:true});
 });
}

import {installContractSigning,installPublicContractSigning} from './contractSigning.js';
import {reconcileRewardTime,closeRewardDay} from './rewards.js';
import {installLabels} from './labels.js';
import {installRewards} from './rewards.js';
import {publicAgency} from './publicAgency.js';
import {attachmentResponse} from './attachmentResponse.js';
import {installPublicServiceCatalog,installInternalServiceCatalog} from './serviceCatalog.js';
import {installNotifications,sendNotification} from './notifications.js';
import express from 'express';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import multer from 'multer';
import { randomUUID } from 'node:crypto';
import {mkdir,access} from 'node:fs/promises';
import {constants} from 'node:fs';
const unlink=removeStoredFile;
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { z } from 'zod';
import { modules } from '../shared/catalog.js';
import { capabilityKeys, userCapabilities, clientScope, hasCapability } from '../shared/permissions.js';
import { pool, migrate, transaction, unpack } from './db.js';
import { currentUser,publicUser, hashPassword, verifyPassword, token, digest, cookie, fail } from './security.js';
import { uuid,editable as editableRecord } from './validation.js';
import { authorize, getRecord, listRecords, saveRecord, removeRecord, clientDeletionImpact, audit, visible } from './records.js';
import {normaliseTags} from '../shared/tags.js';
import { approvalList, requestApproval, decideApproval, rotateApproval, latestApprovalPath, taskTimer, convertRecord, createShare, resolveShare,reviewShared, submitForm, runAutomations,decideProposal,activateContract } from './workflows.js';
import {installPublicPortal,installInternalPortal} from './portal.js';
import {installFinance,generateOpenEndedSeries} from './finance.js';
import {installImports} from './imports.js';
import {installVault} from './vault.js';
import {installDrive,installDrivePublic} from './drive.js';
import {installCadences,runCadences} from './cadences.js';
import {installCRM} from './crm.js';
import {installAccountSettings,accountProfileSchema} from './accountSettings.js';
import {installAgenda,installAgendaPublic} from './agenda.js';
import {installGoogleIntegration} from './googleIntegration.js';
import {installAgencyDrive} from './agencyDrive.js';
import {installSocialMeta,installSocialMetaPublic} from './socialMeta.js';
import {installSocialInstagram,refreshInstagramTokens} from './socialInstagram.js';
import {installSocialPublishing,installSocialPublishingPublic,runSocialPublications} from './socialPublishing.js';
import {installSocialLibrary} from './socialLibrary.js';
import {installSocialInsights,installSocialWebhooks,runSocialMetrics} from './socialInsights.js';
import {addComment,addMentions} from './comments.js';
import {attachRealtime,emitToUsers} from './realtime.js';
import {installTaskChecklists} from './taskChecklists.js';
import {installDemandApprovalBatches} from './demandApprovalBatches.js';
import {installWorkspaceFolders} from './workspaceFolders.js';
import {clientOnboardingFacts} from './onboardingFacts.js';
import {installWorkspaceSettings,workspaceSetting} from './workspaceSettings.js';
import {installTwoFactor,consumeFactor} from './twoFactor.js';
import {installPasswordRecovery} from './passwordRecovery.js';
import {installBlobStorage,removeStoredFile} from './blobStorage.js';
import {ensureLinkCover,isCanvaLink,resolveCanvaThumbnailUrl} from './linkCover.js';
import {enrichApprovalLinks} from './approvalLinks.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const uploadDir=resolve(process.env.UPLOAD_DIR||resolve(root,'uploads'));
const strongPassword=z.string().min(12,'Use pelo menos 12 caracteres.').max(200);
const credentials=z.object({email:z.email().transform(v=>v.toLowerCase().trim()),password:z.string().min(1).max(200),otp:z.string().max(50).optional(),remember:z.boolean().default(true)}).strict();
const contractTemplateNames=['Gestão de Redes Sociais','Gestão de Tráfego Pago','Gestão de Instagram','Gestão de Redes Sociais + Tráfego Pago','Gestão de Marketing 360','Criação de Conteúdo','Produção Audiovisual','Identidade Visual e Branding','Criação de Site e Landing Page'];
const proposalTemplateNames=['Serviços mensais','Projeto pontual','Plano de mídia'];
const starterContractText=name=>`<h1>Contrato — {{Serviço}}</h1><h2>Partes</h2><p>Cliente: {{Cliente}}</p><p>Agência: {{Agência}}</p><h2>Objeto e escopo</h2><p>{{Escopo}}</p><h2>Entregas e cronograma</h2><p>{{Entregas e prazos}}</p><h2>Investimento</h2><p>{{Valor}} · {{Período}}</p><h2>Vigência</h2><p>{{Data de início}} — {{Data de renovação}}</p><h2>Condições acordadas</h2><p>{{Condições}}</p><h2>Assinaturas</h2><p>{{Representantes e forma de assinatura}}</p>`.replace('{{Serviço}}',name);
const starterProposalText=name=>`<h1>${name} — {{Cliente}}</h1><p>{{Agência}}</p><h2>Apresentação</h2><p>{{Resumo}}</p><h2>Serviços e entregas</h2><p>{{Itens}}</p><h2>Investimento</h2><p>{{Valor total}}</p><h2>Condições</h2><p>{{Condições}}</p><h2>Validade</h2><p>{{Validade}}</p>`;
// Pasta de rede fora do ar (caminho A do plano de armazenamento): aviso claro em vez de erro interno.
const storageErrors=new Set(['EIO','EHOSTDOWN','EHOSTUNREACH','ESTALE','ENOTCONN','EROFS','ENOSPC']);
async function storageState(){
  let timer;
  try{await Promise.race([access(uploadDir,constants.W_OK),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('tempo esgotado')),2000);})]);return 'ok';}
  catch{return 'unavailable';}
  finally{clearTimeout(timer);}
}
// Sem "manter conectado", o cookie morre ao fechar o navegador e a sessão vence em 12 h no servidor.
function issueCookie(res,raw,remember=true) {res.cookie('m88_session',raw,{httpOnly:true,sameSite:'lax',secure:process.env.COOKIE_SECURE==='true',...(remember?{maxAge:7*86400000}:{}),path:'/'});}
async function session(res,user,remember=true) {
  const raw=token();
  await transaction(async db=>{
    if(!(await db.query('SELECT id FROM users WHERE id=$1 AND active FOR SHARE',[user.id])).rowCount)fail(401,'Conta indisponível.');
    await db.query('INSERT INTO sessions(token_hash,user_id,expires_at) VALUES($1,$2,now()+$3::interval)',[digest(raw),user.id,remember?'7 days':'12 hours']);
  });
  issueCookie(res,raw,remember);
}
export async function buildApp({runMigrations=true,fetchImpl=globalThis.fetch}={}) {
  if(runMigrations) await migrate(); await mkdir(uploadDir,{recursive:true});
  const app=express();
  app.disable('x-powered-by');
  if(process.env.VERCEL) app.set('trust proxy',1);
  // Browser uploads go directly to private Blob; Functions accept only their small JSON tickets.
  if(process.env.VERCEL) app.use('/api',(req,res,next)=>{
    if(/^multipart\/form-data/i.test(req.headers['content-type']||''))
      return res.status(503).json({error:'Use o envio direto de arquivos pelo aplicativo.'});
    next();
  });
  const pickerEnabled=Boolean(process.env.GOOGLE_PICKER_API_KEY);
  app.use(helmet({referrerPolicy:{policy:pickerEnabled?'strict-origin-when-cross-origin':'no-referrer'},contentSecurityPolicy:{directives:{defaultSrc:["'self'"],scriptSrc:["'self'",...(pickerEnabled?['https://apis.google.com']:[])],styleSrc:["'self'","'unsafe-inline'"],imgSrc:["'self'",'data:','https:'],connectSrc:["'self'",...(process.env.GOOGLE_DRIVE_CLIENT_ID?['https://www.googleapis.com']:[]),...(process.env.BLOB_READ_WRITE_TOKEN?["https://*.blob.vercel-storage.com"]:[])],frameSrc:["'self'",...(pickerEnabled?['https://docs.google.com','https://drive.google.com','https://apis.google.com']:[])],upgradeInsecureRequests:null}},crossOriginEmbedderPolicy:false}));
  // O webhook da Meta assina o corpo bruto; só essa rota guarda o original.
  app.use(express.json({limit:'2mb',verify:(req,_res,buf)=>{if(req.originalUrl?.startsWith('/api/social/meta/webhook'))req.rawBody=buf;}}));
  app.use('/api',(req,res,next)=>{
    res.set('Cache-Control','no-store');
    const allowed=new Set([process.env.PUBLIC_ORIGIN,...(process.env.CORS_ALLOWED_ORIGINS||'').split(',').filter(Boolean)]);
    const origin=req.headers.origin;
    let sameOrigin=false;
    try{sameOrigin=!!origin&&new URL(origin).origin===`${req.protocol}://${req.headers.host}`;}catch{return next(Object.assign(new Error('Origem não autorizada.'),{status:403}));}
    if(origin&&!sameOrigin&&!allowed.has(origin))return next(Object.assign(new Error('Origem não autorizada.'),{status:403}));
    if(origin&&allowed.has(origin)){
      res.set('Access-Control-Allow-Origin',origin);res.set('Access-Control-Allow-Credentials','true');res.vary('Origin');
      res.set('Access-Control-Allow-Headers','Content-Type,X-Direct-Upload');res.set('Access-Control-Allow-Methods','GET,POST,PUT,PATCH,DELETE,OPTIONS');
    }
    if(req.method==='OPTIONS')return res.sendStatus(204);
    next();
  });
  const authLimit=rateLimit({windowMs:15*60000,limit:30,standardHeaders:'draft-8',legacyHeaders:false,message:{error:'Muitas tentativas. Tente novamente em alguns minutos.'}});
  const publicRate={windowMs:60000,limit:80,standardHeaders:'draft-8',legacyHeaders:false,message:{error:'Muitas solicitações. Tente novamente em um minuto.'}};
  const publicLimit=rateLimit(publicRate);
  const agendaLimit=rateLimit(publicRate);
  // As chamadas da Meta (mídia, webhook, exclusão) não disputam cota com o portal.
  const socialLimit=rateLimit(publicRate);
  installPasswordRecovery(app,{authLimit});
  const uploadLimit=rateLimit({...publicRate,limit:100});
  installBlobStorage(app,{uploadDir,limit:uploadLimit});
  installDrivePublic(app,{uploadDir,publicLimit});
  app.get('/api/health',async(_req,res)=>{await pool.query('SELECT 1');res.json({status:'ok',database:'connected',storage:await storageState(),version:'1.0.0'});});
  app.get('/api/auth/status',async(_req,res)=>res.json({needsSetup:!(await pool.query('SELECT id FROM users LIMIT 1')).rowCount}));
  app.post('/api/auth/setup',authLimit,async(req,res)=>{
    if(process.env.VERCEL&&(!process.env.SETUP_TOKEN||req.headers['x-setup-token']!==process.env.SETUP_TOKEN))fail(403,'Use o comando administrativo para configurar a instalacao.');
    const data=z.object({name:z.string().trim().min(2).max(200),agency:z.string().trim().min(2).max(200),email:z.email().transform(v=>v.toLowerCase().trim()),password:strongPassword}).strict().parse(req.body);
    const user=await transaction(async db=>{
      await db.query('SELECT pg_advisory_xact_lock(884400)');
      if((await db.query('SELECT id FROM users LIMIT 1')).rowCount)fail(409,'A instalação já foi configurada. Entre com sua conta.');
      const user=(await db.query("INSERT INTO users(id,name,email,password_hash,role) VALUES($1,$2,$3,$4,'admin') RETURNING *",[randomUUID(),data.name,data.email,hashPassword(data.password)])).rows[0];
      await db.query("INSERT INTO settings(key,value) VALUES('agency',$1),('approvalDestinations',$2)",[JSON.stringify({name:data.agency,timezone:'America/Sao_Paulo'}),JSON.stringify({Aprovado:'Feito',Alterações:'A fazer',Reprovado:'A fazer'})]);
      await saveRecord(db,user,'boards',{title:'Quadro principal',columns:['A fazer','Fazendo','Aprovação','Feito']});
      await saveRecord(db,user,'accounts',{title:'Caixa',status:'Ativa',openingBalance:0});
      return user;
    });
    await session(res,user);res.status(201).json(publicUser(user));
  });
  app.get('/api/auth/invite/:token',authLimit,async(req,res)=>{
    const row=(await pool.query("SELECT u.name,u.email FROM user_invites i JOIN users u ON u.id=i.user_id WHERE i.token_hash=$1 AND i.used_at IS NULL AND i.expires_at>now() AND NOT u.active",[digest(req.params.token)])).rows[0];
    if(!row)fail(404,'Convite expirado, usado ou revogado.');res.json(row);
  });
  app.post('/api/auth/invite/:token',authLimit,async(req,res)=>{
    const password=strongPassword.parse(req.body.password);
    const user=await transaction(async db=>{
      const invite=(await db.query("SELECT * FROM user_invites WHERE token_hash=$1 AND used_at IS NULL AND expires_at>now() FOR UPDATE",[digest(req.params.token)])).rows[0];
      if(!invite)fail(404,'Convite expirado, usado ou revogado.');
      const row=(await db.query('SELECT * FROM users WHERE id=$1 FOR UPDATE',[invite.user_id])).rows[0];
      if(!row||row.active)fail(409,'Esta conta já foi ativada.');
      const next=(await db.query('UPDATE users SET password_hash=$2,active=true WHERE id=$1 RETURNING *',[row.id,hashPassword(password)])).rows[0];
      await db.query('UPDATE user_invites SET used_at=now() WHERE token_hash=$1',[digest(req.params.token)]);
      await audit(db,next,'accept_invite','users',next.id);return next;
    });
    await session(res,user);res.status(201).json(publicUser(user));
  });
  app.post('/api/auth/login',authLimit,async(req,res)=>{
    const data=credentials.parse(req.body);
    const user=(await pool.query('SELECT * FROM users WHERE email=$1 AND active',[data.email])).rows[0];
    const valid=verifyPassword(data.password,user?.password_hash||'00000000000000000000000000000000:'+ '00'.repeat(64));
    if(!user||!valid)fail(401,'E-mail ou senha inválidos.');
    await transaction(db=>consumeFactor(db,user.id,data.otp));
    await session(res,user,data.remember);await audit(pool,user,'login','users',user.id);res.json(currentUser(user));
  });
  app.get('/api/public/approval/:token',publicLimit,async(req,res)=>{
    const row=(await pool.query(`SELECT a.id,a.task_id AS "taskId",a.round,a.snapshot,a.status,a.created_at AS "createdAt",u.name AS "sentBy",c.title AS "clientName",d.id AS "decisionId",d.name AS "decidedBy",d.reason,d.components,d.created_at AS "decidedAt",(a.id=(SELECT latest.id FROM approvals latest WHERE latest.task_id=a.task_id ORDER BY latest.round DESC LIMIT 1)) AS "canRevise" FROM approvals a LEFT JOIN users u ON u.id=a.created_by LEFT JOIN m_clients c ON c.id=nullif(a.snapshot->>'clientId','')::uuid LEFT JOIN approval_decisions d ON d.approval_id=a.id WHERE a.token_hash=$1 AND a.expires_at>now()`,[digest(req.params.token)])).rows[0];
    if(!row)fail(404,'Link expirado ou revogado.');
    let publicSnapshot={...(row.snapshot||{})};delete publicSnapshot.responseDestinations;if(publicSnapshot.kind==='Post')delete publicSnapshot.description;
    publicSnapshot=(await enrichApprovalLinks([{snapshot:publicSnapshot}],pool))[0].snapshot;
    const agency=await publicAgency(pool);
    const history=(await pool.query(`SELECT data->>'id' AS id,data->>'name' AS name,data->>'decision' AS decision,data->>'reason' AS reason,data->>'created_at' AS "createdAt" FROM approval_decision_history WHERE approval_id=$1 ORDER BY created_at`,[row.id])).rows;
    const latestPath=row.canRevise?null:await latestApprovalPath(pool,row.taskId,row.id);delete row.taskId;
    res.json({...row,snapshot:publicSnapshot,agency,pastDecisions:history,latestPath});
  });
  app.post('/api/public/approval/:token',publicLimit,async(req,res)=>res.json(await decideApproval({rawToken:req.params.token,input:req.body})));
  app.get('/api/public/share/:token',publicLimit,async(req,res)=>res.json((await resolveShare(req.params.token)).public));
  app.post('/api/public/share/:token/review',publicLimit,async(req,res)=>res.json(await reviewShared(req.params.token,req.body)));
  app.get('/api/public/share/:token/cover',publicLimit,async(req,res)=>{const {link,record}=await resolveShare(req.params.token);if(link.resource!=='proposals'||!record.coverId)fail(404,'Capa indisponível.');const file=(await pool.query("SELECT * FROM attachments WHERE id=$1 AND resource='proposals' AND record_id=$2 AND mime IN ('image/png','image/jpeg','image/webp')",[record.coverId,link.record_id])).rows[0];if(!file)fail(404,'Capa indisponível.');res.type(file.mime).sendFile(resolve(uploadDir,file.filename));});
  app.get('/api/public/share/:token/document',publicLimit,async(req,res)=>{const {link,record}=await resolveShare(req.params.token);if(link.resource!=='contracts'||record.sourceMode!=='PDF'||!record.sourcePdfId)fail(404,'Documento indisponível.');const file=(await pool.query("SELECT * FROM attachments WHERE id=$1 AND resource='contracts' AND record_id=$2 AND mime='application/pdf'",[record.sourcePdfId,link.record_id])).rows[0];if(!file)fail(404,'Documento indisponível.');attachmentResponse(req,res,file,uploadDir);});
  app.post('/api/public/share/:token/responses',publicLimit,async(req,res)=>res.status(201).json(await submitForm(req.params.token,req.body)));
  app.post('/api/public/share/:token/decision',publicLimit,async(req,res)=>res.json(await decideProposal(req.params.token,req.body)));
  app.get('/api/public/approval/:token/files/:id',publicLimit,async(req,res)=>{
    const a=(await pool.query('SELECT snapshot FROM approvals WHERE token_hash=$1 AND expires_at>now()',[digest(req.params.token)])).rows[0];
    if(!a||!a.snapshot.files?.some(f=>f.id===req.params.id))fail(404,'Arquivo não encontrado.');
    const file=(await pool.query('SELECT * FROM attachments WHERE id=$1',[uuid.parse(req.params.id)])).rows[0];
    if(!file)fail(404,'Arquivo não encontrado.');attachmentResponse(req,res,file,uploadDir);
  });
  installPublicPortal(app);
  installPublicContractSigning(app,{publicLimit,uploadDir});
  installPublicServiceCatalog(app,publicLimit);
  installAgendaPublic(app,agendaLimit);
  installSocialMetaPublic(app,{publicLimit:socialLimit});
  installSocialPublishingPublic(app,{uploadDir,publicLimit:socialLimit});
  installSocialWebhooks(app,{publicLimit:socialLimit});
  app.use('/api',async(req,res,next)=>{
    const raw=cookie(req); if(!raw)fail(401,'Entre na sua conta para continuar.');
    const user=(await pool.query('SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>now() AND u.active',[digest(raw)])).rows[0];
    if(!user)fail(401,'Sua sessão expirou. Entre novamente.'); req.user=user;next();
  });
  app.get('/api/auth/me',async(req,res)=>res.json(currentUser(req.user)));
  app.get('/api/integrations/status',async(_req,res)=>res.json({resend:{configured:Boolean(process.env.RESEND_API_KEY&&process.env.MAIL_FROM)}}));
  installInternalServiceCatalog(app);
  installWorkspaceSettings(app);
  installRewards(app);
  installContractSigning(app,{publicLimit,uploadDir});
  installLabels(app);
  installTwoFactor(app);
  app.get('/api/onboarding/:id/facts',async(req,res)=>{const item=await getRecord(pool,req.user,'onboardings',req.params.id);res.json(await clientOnboardingFacts(pool,item.client_id));});
  app.patch('/api/auth/profile',async(req,res)=>{
    const input=accountProfileSchema.parse(req.body);
    const user=await transaction(async db=>{
      const current=(await db.query('SELECT * FROM users WHERE id=$1 FOR UPDATE',[req.user.id])).rows[0];
      if(input.email!==current.email&&!verifyPassword(input.currentPassword||'',current.password_hash))fail(403,'Confirme sua senha atual para alterar o e-mail.');
      if(input.newPassword&&!verifyPassword(input.currentPassword||'',current.password_hash))fail(403,'Confirme sua senha atual para alterar a senha.');
      if((await db.query('SELECT id FROM users WHERE email=$1 AND id<>$2',[input.email,current.id])).rowCount)fail(409,'Este e-mail já está em uso.');
      const profile={...current.profile,phone:input.phone,jobTitle:input.jobTitle};
      for(const key of ['document','department','avatarDataUrl','signatureStyle','signatureDataUrl','financeEmails'])if(input[key]!==undefined)profile[key]=input[key];
      if(profile.signatureStyle==='Personalizada'&&!profile.signatureDataUrl)fail(422,'Envie ou desenhe sua assinatura antes de salvar.');
      const row=(await db.query('UPDATE users SET name=$2,email=$3,profile=$4 WHERE id=$1 RETURNING *',[current.id,input.name,input.email,profile])).rows[0];
      if(input.newPassword){await db.query('UPDATE users SET password_hash=$2 WHERE id=$1',[current.id,hashPassword(input.newPassword)]);await db.query('DELETE FROM sessions WHERE user_id=$1 AND token_hash<>$2',[current.id,digest(cookie(req))]);await audit(db,req.user,'password_changed','users',current.id);}
      await audit(db,req.user,'update_profile','users',row.id,{emailChanged:input.email!==current.email});return row;
    });res.json(currentUser(user));
  });
  app.get('/api/preferences/navigation',async(req,res)=>res.json((await pool.query('SELECT preferences FROM user_navigation WHERE user_id=$1',[req.user.id])).rows[0]?.preferences||null));
  app.get('/api/preferences/clients',async(req,res)=>{
    authorize(req.user,'clients');const stored=(await pool.query('SELECT preferences FROM client_board_preferences WHERE user_id=$1',[req.user.id])).rows[0]?.preferences||{pins:[],order:[]};
    const visible=new Set((await listRecords(req.user,'clients',{all:true})).map(c=>c.id));
    res.json({pins:stored.pins.filter(id=>visible.has(id)),order:stored.order.filter(id=>visible.has(id))});
  });
  app.put('/api/preferences/clients',async(req,res)=>{
    authorize(req.user,'clients');const input=z.object({pins:z.array(uuid).max(2000),order:z.array(uuid).max(2000)}).strict().parse(req.body);
    const preferences={pins:[...new Set(input.pins)],order:[...new Set(input.order)]};
    await transaction(async db=>{for(const id of new Set([...preferences.pins,...preferences.order]))await getRecord(db,req.user,'clients',id);await db.query('INSERT INTO client_board_preferences(user_id,preferences) VALUES($1,$2) ON CONFLICT(user_id) DO UPDATE SET preferences=$2,updated_at=now()',[req.user.id,preferences]);});
    res.json(preferences);
  });
  app.put('/api/preferences/navigation',async(req,res)=>{
    const path=z.string().max(100).regex(/^[a-z0-9-]*$/);
    const preferences=z.object({collapsed:z.boolean(),order:z.array(path).max(200),hidden:z.array(path).max(200),shown:z.array(path).max(200).optional(),quickMenu:z.boolean().optional(),groupCollapsed:z.boolean().optional()}).strict().parse(req.body);
    await pool.query('INSERT INTO user_navigation(user_id,preferences) VALUES($1,$2) ON CONFLICT(user_id) DO UPDATE SET preferences=$2,updated_at=now()',[req.user.id,preferences]);
    res.json(preferences);
  });
  installInternalPortal(app);
  installTaskChecklists(app);
  installWorkspaceFolders(app);
  installFinance(app);
  installImports(app);
  installVault(app);
  installDrive(app,{uploadDir});
  installCadences(app);
  installCRM(app);
  installAccountSettings(app);
  installAgenda(app);
  installAgencyDrive(app,{uploadDir});
  installSocialMeta(app);
  installSocialInstagram(app);
  installSocialPublishing(app,{uploadDir});
  installSocialInsights(app);
  installSocialLibrary(app);
  installGoogleIntegration(app);
  app.post('/api/contracts/:id/activate',async(req,res)=>res.json(await activateContract(req.user,req.params.id,req.body)));
  app.post('/api/auth/logout',async(req,res)=>{await pool.query('DELETE FROM sessions WHERE token_hash=$1',[digest(cookie(req))]);res.clearCookie('m88_session',{path:'/'});res.json({ok:true});});
  app.post('/api/auth/password',async(req,res)=>{
    const data=z.object({current:z.string(),password:strongPassword}).strict().parse(req.body);
    if(!verifyPassword(data.current,req.user.password_hash))fail(422,'Senha atual incorreta.');
    await transaction(async db=>{await db.query('UPDATE users SET password_hash=$2 WHERE id=$1',[req.user.id,hashPassword(data.password)]);await db.query('DELETE FROM sessions WHERE user_id=$1',[req.user.id]);await audit(db,req.user,'password_changed','users',req.user.id);});
    await session(res,req.user);res.json({ok:true});
  });
  app.get('/api/bootstrap',async(req,res)=>{
    const entries=await Promise.all(modules.map(async m=>{try{return [m.key,await listRecords(req.user,m.key,{all:true})];}catch(e){if(e.status===403)return [m.key,[]];throw e;}}));
    // Contagem de comentários para o rodapé do card de demanda.
    const taskList=entries.find(([key])=>key==='tasks')?.[1];if(taskList?.length){const counts=new Map((await pool.query("SELECT record_id::text AS id,count(*)::int AS n FROM comments WHERE resource='tasks' AND record_id=ANY($1::uuid[]) GROUP BY record_id",[taskList.map(t=>t.id)])).rows.map(r=>[r.id,r.n]));for(const t of taskList)t.commentCount=counts.get(t.id)||0;
      // Prévia do card como na referência: primeiro a Arte pronta; sem ela, a primeira imagem anexada.
      const ids=taskList.map(t=>t.id);
      const previews=new Map((await pool.query(`SELECT DISTINCT ON (a.record_id) a.record_id::text AS id,a.id::text AS preview,a.name FROM attachments a WHERE a.resource='tasks' AND a.record_id=ANY($1::uuid[]) AND ((a.url IS NULL AND a.mime IN ('image/png','image/jpeg','image/webp','image/gif')) OR (a.url IS NOT NULL AND a.thumbnail_url IS NOT NULL)) ORDER BY a.record_id,(COALESCE(a.role,'team')='final') DESC,(a.url IS NULL) DESC,a.created_at,a.id`,[ids])).rows.map(r=>[r.id,r]));
      const files=new Map((await pool.query("SELECT record_id::text AS id,count(*)::int AS n FROM attachments WHERE resource='tasks' AND record_id=ANY($1::uuid[]) GROUP BY record_id",[ids])).rows.map(r=>[r.id,r.n]));
      for(const t of taskList){const preview=previews.get(t.id);t.attachmentCount=files.get(t.id)||0;t.previewId=preview?.preview||'';t.previewName=preview?.name||'';}}
    const settings=Object.fromEntries((await pool.query('SELECT key,value FROM settings')).rows.map(x=>[x.key,x.value]));
    const rawUsers=(await pool.query('SELECT u.id,u.name,u.email,u.role,u.active,u.permissions,u.client_scope,u.profile->>\'deleted\' AS deleted,u.profile->>\'department\' AS department,u.profile->>\'jobTitle\' AS job_title,EXISTS(SELECT 1 FROM user_invites i WHERE i.user_id=u.id AND i.used_at IS NULL AND i.expires_at>now()) AS invite_pending FROM users u WHERE u.active OR u.profile->>\'deleted\'=\'true\' OR $1 ORDER BY u.name',[req.user.role==='admin'])).rows;
    const users=rawUsers.map(x=>req.user.role==='admin'?{id:x.id,name:x.name,email:x.email,role:x.role,active:x.active,deleted:x.deleted==='true',permissions:userCapabilities(x),clientScope:clientScope(x),invitePending:x.invite_pending,department:x.department||'',jobTitle:x.job_title||''}:{id:x.id,name:x.name,active:x.active,deleted:x.deleted==='true',department:x.department||'',jobTitle:x.job_title||''});
    const approvals=await approvalList(req.user);
    const timeEntries=(await pool.query(`SELECT t.*,u.name AS "userName",k.title AS "taskTitle",k.client_id AS "clientId" FROM time_entries t JOIN users u ON u.id=t.user_id JOIN m_tasks k ON k.id=t.task_id WHERE ($1 OR t.user_id=$2) ORDER BY t.started_at DESC LIMIT 1000`,[hasCapability(req.user,'timesheet'),req.user.id])).rows;
    const timeEntryHistory=(await pool.query(`SELECT h.*,u.name AS author FROM time_entry_history h JOIN time_entries t ON t.id=h.time_entry_id JOIN users u ON u.id=h.user_id WHERE ($1 OR t.user_id=$2) ORDER BY h.created_at DESC LIMIT 2000`,[hasCapability(req.user,'timesheet'),req.user.id])).rows;
    const timer=(await pool.query('SELECT task_id AS "taskId",started_at AS "startedAt" FROM timers WHERE user_id=$1',[req.user.id])).rows[0]||null;
    const notifications=(await pool.query('SELECT * FROM notifications WHERE user_id=$1 ORDER BY created_at DESC LIMIT 100',[req.user.id])).rows;
    const storage=(await pool.query('SELECT (SELECT COALESCE(sum(size),0) FROM attachments)+(SELECT COALESCE(sum(size),0) FROM drive_files)+(SELECT COALESCE(sum(size),0) FROM social_assets) AS bytes')).rows[0];
    const records=Object.fromEntries(entries.map(([key,value])=>[key,key==='clients'&&req.user.role!=='admin'&&!hasCapability(req.user,'clientData')?value.map(c=>({id:c.id,title:c.title,status:c.status,color:c.color,segment:c.segment,avatarId:c.avatarId,darkAvatarId:c.darkAvatarId,coverId:c.coverId,version:c.version,createdAt:c.createdAt,updatedAt:c.updatedAt})):value]));
    const safeSettings=req.user.role==='admin'?settings:{...(['monthlyPlanning','storyCalendar','internalPlanning'].some(c=>hasCapability(req.user,c))?{planningLibrary:settings.planningLibrary,planningDefaults:settings.planningDefaults}:{}),brand:settings.brand,teamStructure:settings.teamStructure,agency:{name:settings.agency?.name,logoDataUrl:settings.agency?.logoDataUrl,timezone:settings.agency?.timezone},approvalDestinations:settings.approvalDestinations,tagPalette:settings.tagPalette};
    const clientIds=records.clients.map(c=>c.id);
    const onboardingFacts=req.user.role==='admin'?(await pool.query(`SELECT
      EXISTS(SELECT 1 FROM portal_accounts WHERE enabled AND client_id=ANY($1::uuid[])) AS portal,
      EXISTS(SELECT 1 FROM social_accounts WHERE status='Conectada' AND (expires_at IS NULL OR expires_at>now()) AND client_id=ANY($1::uuid[])) AS social,
      EXISTS(SELECT 1 FROM social_targets t JOIN m_social_posts p ON p.id=t.post_id WHERE t.status IN ('Agendado','Publicado') AND p.client_id=ANY($1::uuid[])) AS post`,[clientIds])).rows[0]:null;
    const creationDefaults=(await workspaceSetting('creationDefaults',pool)).value;
    res.json({records,settings:safeSettings,users,approvals,timeEntries,timeEntryHistory,timer,notifications,creationDefaults,storageBytes:Number(storage.bytes),onboardingFacts});
  });
  app.post('/api/contracts/templates/seed',async(req,res)=>{
    authorize(req.user,'contractTemplates',true);
    const created=await transaction(async db=>{
      const existing=new Set((await db.query('SELECT lower(title) AS title FROM m_contract_templates')).rows.map(row=>row.title));let count=0;
      for(const title of contractTemplateNames){if(existing.has(title.toLocaleLowerCase()))continue;const id=randomUUID();
        await db.query("INSERT INTO m_contract_templates(id,title,status,client_id,owner_id,created_by,data) VALUES($1,$2,'',NULL,NULL,$3,$4)",[id,title,req.user.id,{content:starterContractText(title),isDefault:false}]);
        await audit(db,req.user,'template_seed','contractTemplates',id,{title});existing.add(title.toLocaleLowerCase());count++;
      }
      return count;
    });res.json({created,total:contractTemplateNames.length});
  });
  app.post('/api/proposals/templates/seed',async(req,res)=>{
    authorize(req.user,'proposalTemplates',true);
    const created=await transaction(async db=>{
      const existing=new Set((await db.query('SELECT lower(title) AS title FROM m_proposal_templates')).rows.map(row=>row.title));let count=0;
      for(const title of proposalTemplateNames){if(existing.has(title.toLocaleLowerCase()))continue;const id=randomUUID();
        await db.query("INSERT INTO m_proposal_templates(id,title,status,client_id,owner_id,created_by,data) VALUES($1,$2,'',NULL,NULL,$3,$4)",[id,title,req.user.id,{content:starterProposalText(title),isDefault:false}]);
        await audit(db,req.user,'template_seed','proposalTemplates',id,{title});existing.add(title.toLocaleLowerCase());count++;
      }
      return count;
    });res.json({created,total:proposalTemplateNames.length});
  });
  app.get('/api/records/:resource',async(req,res)=>res.json(await listRecords(req.user,req.params.resource,req.query)));
  const savedViewConfig=z.object({query:z.string().max(200).optional(),status:z.string().max(100).optional(),clientId:z.string().max(80).optional(),boardId:z.string().max(80).optional(),view:z.string().max(30).optional(),planType:z.string().max(60).optional(),format:z.string().max(60).optional(),ownerId:z.string().max(80).optional(),priority:z.string().max(30).optional(),compact:z.boolean().optional(),kind:z.enum(['Post','Demanda','']).optional(),sort:z.enum(['board','client','title','due','scheduled']).optional(),workTypeId:z.union([uuid,z.literal('')]).optional(),datePeriod:z.enum(['','today','tomorrow','week','nextWeek','month','nextMonth','overdue','none','custom']).optional(),dateField:z.enum(['due','start','post','created']).optional(),dateFrom:z.union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/),z.literal('')]).optional(),dateTo:z.union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/),z.literal('')]).optional()}).strict();
  const savedViewResource=z.enum([...modules.map(item=>item.key),'approvals']);
  app.get('/api/views',async(req,res)=>{
    const resource=savedViewResource.parse(req.query.resource);authorize(req.user,resource);
    res.json((await pool.query('SELECT id,name,config,created_at,updated_at FROM saved_views WHERE user_id=$1 AND resource=$2 ORDER BY updated_at DESC',[req.user.id,resource])).rows);
  });
  app.post('/api/views',async(req,res)=>{
    const input=z.object({resource:savedViewResource,name:z.string().trim().min(1).max(100),config:savedViewConfig}).strict().parse(req.body);
    authorize(req.user,input.resource,true);
    const row=(await pool.query('INSERT INTO saved_views(id,user_id,resource,name,config) VALUES($1,$2,$3,$4,$5) RETURNING id,name,config,created_at,updated_at',[randomUUID(),req.user.id,input.resource,input.name,input.config])).rows[0];
    await audit(pool,req.user,'save_view',input.resource,row.id,{name:row.name});res.status(201).json(row);
  });
  app.delete('/api/views/:id',async(req,res)=>{
    const id=uuid.parse(req.params.id),row=(await pool.query('SELECT * FROM saved_views WHERE id=$1 AND user_id=$2',[id,req.user.id])).rows[0];
    if(!row)fail(404,'Visualização não encontrada.');authorize(req.user,row.resource,true);
    await pool.query('DELETE FROM saved_views WHERE id=$1',[id]);await audit(pool,req.user,'delete_view',row.resource,id,{name:row.name});res.json({ok:true});
  });
  app.get('/api/records/:resource/:id',async(req,res)=>{
    const record=unpack(await getRecord(pool,req.user,req.params.resource,req.params.id));
    if(req.params.resource==='clients'&&req.user.role!=='admin'&&!hasCapability(req.user,'clientData'))return res.json({id:record.id,title:record.title,status:record.status,color:record.color,segment:record.segment,avatarId:record.avatarId,darkAvatarId:record.darkAvatarId,coverId:record.coverId,version:record.version,createdAt:record.createdAt,updatedAt:record.updatedAt});
    res.json(record);
  });
  app.get('/api/records/clients/:id/delete-impact',async(req,res)=>res.json(await clientDeletionImpact(req.user,req.params.id)));
  app.post('/api/records/:resource',async(req,res)=>res.status(201).json(await transaction(db=>saveRecord(db,req.user,req.params.resource,req.body))));
  app.put('/api/records/:resource/:id',async(req,res)=>{
    const {version,...data}=req.body;z.number().int().positive().parse(version);
    res.json(await transaction(db=>saveRecord(db,req.user,req.params.resource,data,req.params.id,version)));
  });
  app.delete('/api/records/:resource/:id',async(req,res)=>{
    const input=z.object({version:z.number().int().positive(),confirmed:z.boolean().optional(),impactHash:z.string().regex(/^[a-f0-9]{64}$/).optional()}).parse(req.body||{});
    if(['tasks','socialPosts','clients'].includes(req.params.resource)&&input.confirmed!==true)fail(422,'Confirme explicitamente a exclusão para continuar.');
    if(req.params.resource==='clients'&&!input.impactHash)fail(422,'Recalcule o impacto e confirme a exclusão do cliente.');
    const files=await transaction(db=>removeRecord(db,req.user,req.params.resource,req.params.id,input.version,{impactHash:input.impactHash}));
    for(const name of files)await unlink(resolve(uploadDir,name)).catch(error=>console.error('Arquivo do registro excluído não foi apagado:',error.message));
    res.json({ok:true});
  });
  app.post('/api/records/:resource/:id/convert',async(req,res)=>res.json(await convertRecord(req.user,req.params.resource,req.params.id,req.body)));
  app.post('/api/records/:resource/:id/share',async(req,res)=>res.json(await createShare(req.user,req.params.resource,req.params.id,req.body||{})));
  app.delete('/api/records/:resource/:id/share',async(req,res)=>{
    authorize(req.user,req.params.resource,true);await getRecord(pool,req.user,req.params.resource,req.params.id);
    await pool.query('UPDATE share_links SET revoked_at=now() WHERE resource=$1 AND record_id=$2',[req.params.resource,req.params.id]);res.json({ok:true});
  });
  app.get('/api/records/:resource/:id/reviews',async(req,res)=>{await getRecord(pool,req.user,req.params.resource,req.params.id);res.json((await pool.query('SELECT id,name,decision,reason,record_version AS version,section_key AS "sectionKey",created_at AS "createdAt" FROM shared_review_decisions WHERE resource=$1 AND record_id=$2 ORDER BY created_at DESC',[req.params.resource,req.params.id])).rows);});
  app.get('/api/records/:resource/:id/detail',async(req,res)=>{
    await getRecord(pool,req.user,req.params.resource,req.params.id);
    const comments=(await pool.query('SELECT c.*,u.name AS author FROM comments c JOIN users u ON u.id=c.user_id WHERE resource=$1 AND record_id=$2 ORDER BY created_at',[req.params.resource,req.params.id])).rows;
    let attachments=(await pool.query('SELECT id,name,size,mime,created_at,role,url,source_attachment_id,thumbnail_url FROM attachments WHERE resource=$1 AND record_id=$2 ORDER BY created_at,id',[req.params.resource,req.params.id])).rows;
    if(req.params.resource==='tasks'){
      const pending=attachments.filter(a=>a.url&&isCanvaLink(a.url)&&!a.thumbnail_url&&!attachments.some(c=>c.source_attachment_id===a.id));
      if(pending.length){
        await Promise.all(pending.map(async link=>{
          const coverId=await ensureLinkCover(pool,req.user,{...link,record_id:req.params.id,role:link.role||'team'},{fetchImpl}).catch(()=>null);
          if(!coverId){
            const thumbnailUrl=await resolveCanvaThumbnailUrl(link.url,{fetchImpl}).catch(()=> '');
            if(thumbnailUrl)await pool.query('UPDATE attachments SET thumbnail_url=$2 WHERE id=$1 AND thumbnail_url IS NULL',[link.id,thumbnailUrl]).catch(error=>console.error('Não foi possível salvar miniatura do link:',error.message));
          }
        }));
        attachments=(await pool.query('SELECT id,name,size,mime,created_at,role,url,source_attachment_id,thumbnail_url FROM attachments WHERE resource=$1 AND record_id=$2 ORDER BY created_at,id',[req.params.resource,req.params.id])).rows;
      }
    }
    const responses=req.params.resource==='forms'?(await pool.query('SELECT * FROM form_responses WHERE form_id=$1 ORDER BY created_at DESC',[req.params.id])).rows:[];
    const history=(await pool.query('SELECT a.action,a.detail,a.created_at,u.name AS author FROM audit_log a LEFT JOIN users u ON u.id=a.user_id WHERE resource=$1 AND record_id=$2 ORDER BY a.created_at DESC LIMIT 100',[req.params.resource,req.params.id])).rows;
    const trackedSeconds=req.params.resource==='tasks'?Number((await pool.query('SELECT COALESCE(sum(seconds),0)::int AS total FROM time_entries WHERE task_id=$1',[req.params.id])).rows[0].total):undefined;
    res.json({comments,attachments,responses,history,trackedSeconds});
  });
  app.post('/api/records/:resource/:id/comments',async(req,res)=>{
    res.status(201).json(await transaction(db=>addComment(db,req.user,req.params.resource,req.params.id,req.body)));
  });
  app.post('/api/records/:resource/:id/mentions',async(req,res)=>{
    res.json(await transaction(db=>addMentions(db,req.user,req.params.resource,req.params.id,req.body)));
  });
  const upload=multer({storage:multer.diskStorage({destination:uploadDir,filename:(_req,_file,cb)=>cb(null,randomUUID())}),limits:{fileSize:20*1024*1024,files:1}});
  app.post('/api/records/:resource/:id/attachments',async(req,_res,next)=>{authorize(req.user,req.params.resource,true);await getRecord(pool,req.user,req.params.resource,req.params.id);next();},upload.single('file'),async(req,res)=>{
    if(!req.file)fail(422,'Selecione um arquivo de até 20 MB.');
    const id=randomUUID();
    const role=req.query.role==='final'?'final':'team';
    try {await pool.query('INSERT INTO attachments(id,resource,record_id,user_id,name,filename,mime,size,role) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)',[id,req.params.resource,req.params.id,req.user.id,req.file.originalname.slice(0,250),req.file.filename,req.file.mimetype,req.file.size,role]);}
    catch(e){await unlink(req.file.path);throw e;} res.status(201).json({ok:true,id});
  });
  app.post('/api/records/:resource/:id/attachment-links',async(req,res)=>{
    authorize(req.user,req.params.resource,true);await getRecord(pool,req.user,req.params.resource,req.params.id);
    const body=z.object({url:z.string().trim().max(2000).url().refine(v=>/^https?:\/\//i.test(v),'Use um link que comece com http:// ou https://.'),name:z.string().trim().max(250).optional(),role:z.enum(['final','team']).optional()}).strict().parse(req.body||{});
    const id=randomUUID();let name=body.name;if(!name){try{name=new URL(body.url).hostname;}catch{name='Link';}}
    await pool.query("INSERT INTO attachments(id,resource,record_id,user_id,name,filename,mime,size,role,url) VALUES($1,$2,$3,$4,$5,'','text/uri-list',0,$6,$7)",[id,req.params.resource,req.params.id,req.user.id,name.slice(0,250),body.role||'team',body.url]);
    let coverId=null,coverWarning='',thumbnailUrl='',role=body.role||'team';
    if(req.params.resource==='tasks'&&isCanvaLink(body.url)){
      coverId=await ensureLinkCover(pool,req.user,{id,name:name.slice(0,250),url:body.url,record_id:req.params.id,role},{fetchImpl}).catch(error=>{console.error('Não foi possível buscar a capa do link:',error.message);return null;});
      if(!coverId){
        thumbnailUrl=await resolveCanvaThumbnailUrl(body.url,{fetchImpl}).catch(()=> '');
        if(thumbnailUrl)await pool.query('UPDATE attachments SET thumbnail_url=$2 WHERE id=$1',[id,thumbnailUrl]).catch(error=>console.error('Não foi possível salvar miniatura do link:',error.message));
      }
      if(!coverId&&(role==='final'||!thumbnailUrl))coverWarning=role==='final'?'Link anexado, mas a capa do Canva não pôde ser importada. Use “Adicionar capa”.':'Link anexado, mas não foi possível carregar a miniatura do Canva.';
    }
    await audit(pool,req.user,'attach_link',req.params.resource,req.params.id);
    res.status(201).json({ok:true,id,coverId,coverWarning,thumbnailUrl});
  });
  app.get('/api/attachments/:id/image',async(req,res)=>{
    const file=(await pool.query('SELECT * FROM attachments WHERE id=$1',[uuid.parse(req.params.id)])).rows[0];
    if(!file)fail(404,'Imagem não encontrada.');await getRecord(pool,req.user,file.resource,file.record_id);
    if(!['image/png','image/jpeg','image/webp'].includes(file.mime))fail(422,'Este arquivo não é uma imagem compatível.');
    res.type(file.mime).sendFile(resolve(uploadDir,file.filename));
  });
  app.get('/api/attachments/:id',async(req,res)=>{
    const file=(await pool.query('SELECT * FROM attachments WHERE id=$1',[uuid.parse(req.params.id)])).rows[0];
    if(!file)fail(404,'Arquivo não encontrado.');await getRecord(pool,req.user,file.resource,file.record_id);
    if(file.url){
      if(req.query.preview==='1'&&file.thumbnail_url&&/^https:\/\//i.test(file.thumbnail_url))return res.redirect(302,file.thumbnail_url);
      fail(404,'Este anexo é um link; abra o endereço salvo.');
    }
    attachmentResponse(req,res,file,uploadDir);
  });
  // Anexo usado numa rodada de aprovação fica no histórico do cliente: não sai da demanda.
  const attachmentInApproval=async(file)=>(await pool.query("SELECT 1 FROM approvals WHERE task_id=$1 AND snapshot->'files' @> $2::jsonb LIMIT 1",[file.record_id,JSON.stringify([{id:file.id}])])).rowCount>0;
  const loadAttachment=async(req)=>{
    const file=(await pool.query('SELECT * FROM attachments WHERE id=$1',[uuid.parse(req.params.id)])).rows[0];
    if(!file)fail(404,'Anexo não encontrado.');
    // Logos, PDFs de contrato e áudios do portal têm fluxo próprio; aqui só anexos de demandas.
    if(file.resource!=='tasks')fail(422,'Este arquivo é gerenciado na tela de origem.');
    authorize(req.user,file.resource,true);await getRecord(pool,req.user,file.resource,file.record_id);
    return file;
  };
  // Tira o anexo das referências da demanda de origem (capa e mídias escolhidas do post).
  const detachFromTask=(db,taskId,fileId)=>db.query("UPDATE m_tasks SET data=CASE WHEN data->>'coverId'=$2 THEN data-'coverId' ELSE data END || CASE WHEN jsonb_typeof(data->'mediaIds')='array' THEN jsonb_build_object('mediaIds',COALESCE((SELECT jsonb_agg(v) FROM jsonb_array_elements(data->'mediaIds') v WHERE v<>to_jsonb($2::text)),'[]'::jsonb)) ELSE '{}'::jsonb END,version=version+1,updated_at=now() WHERE id=$1 AND (data->>'coverId'=$2 OR data->'mediaIds' ? $2)",[taskId,fileId]);
  app.patch('/api/attachments/:id',async(req,res)=>{
    const body=z.object({name:z.string().trim().min(1).max(250).optional(),role:z.enum(['final','team']).optional(),recordId:uuid.optional()}).strict().parse(req.body||{});
    const file=await loadAttachment(req);
    const moving=body.recordId&&body.recordId!==String(file.record_id);
    if(moving){
      await getRecord(pool,req.user,'tasks',body.recordId);
      if(await attachmentInApproval(file))fail(409,'Este arquivo foi enviado para aprovação e fica guardado no histórico da rodada. Baixe e anexe na outra demanda.');
    }
    const row=await transaction(async db=>{
      const updated=(await db.query('UPDATE attachments SET name=COALESCE($2,name),role=COALESCE($3,role),record_id=COALESCE($4,record_id) WHERE id=$1 RETURNING id,name,size,mime,created_at,role,url,record_id',[file.id,body.name||null,body.role||null,moving?body.recordId:null])).rows[0];
      if(moving){await detachFromTask(db,file.record_id,file.id);await audit(db,req.user,'move_attachment','tasks',file.record_id,{to:body.recordId,name:file.name});await audit(db,req.user,'receive_attachment','tasks',body.recordId,{name:file.name});}
      else await audit(db,req.user,'update_attachment',file.resource,file.record_id,{name:updated.name});
      return updated;
    });
    res.json(row);
  });
  app.delete('/api/attachments/:id',async(req,res)=>{
    const file=await loadAttachment(req);
    if(await attachmentInApproval(file))fail(409,'Este arquivo foi enviado para aprovação e fica guardado no histórico da rodada.');
    await transaction(async db=>{
      await db.query('DELETE FROM attachments WHERE id=$1',[file.id]);
      await detachFromTask(db,file.record_id,file.id);
      await audit(db,req.user,'remove_attachment',file.resource,file.record_id,{name:file.name});
    });
    if(file.filename)await unlink(resolve(uploadDir,file.filename)).catch(error=>console.error('Arquivo do anexo não foi apagado:',error.message));
    res.json({ok:true});
  });
  // Armazenamento: onde está o espaço (tipo, origem, clientes e maiores arquivos). Lista nomes de arquivos, então é só para administradores.
  app.get('/api/storage/usage',async(req,res)=>{
    if(req.user.role!=='admin')fail(403,'Somente administradores veem o detalhe do armazenamento.');
    const files=`SELECT a.id::text AS id,a.name,a.size::bigint AS size,a.mime,CASE a.resource WHEN 'tasks' THEN 'tasks' WHEN 'clients' THEN 'clients' ELSE 'other' END AS source,a.record_id::text AS record_id,CASE a.resource WHEN 'tasks' THEN t.client_id WHEN 'clients' THEN a.record_id END AS client_id,'attachment' AS origin
      FROM attachments a LEFT JOIN m_tasks t ON a.resource='tasks' AND t.id=a.record_id WHERE a.url IS NULL
      UNION ALL SELECT f.id::text,f.name,f.size,f.mime,CASE WHEN f.client_id IS NULL THEN 'drive' ELSE 'clients' END,f.folder_id::text,f.client_id,'drive' FROM drive_files f
      UNION ALL SELECT s.id::text,s.name,s.size,s.mime,'clients',s.client_id::text,s.client_id,'social' FROM social_assets s`;
    const kind="CASE WHEN mime LIKE 'video/%' THEN 'video' WHEN mime LIKE 'image/%' THEN 'image' ELSE 'other' END";
    const [types,sources,clients,largest]=await Promise.all([
      pool.query(`SELECT ${kind} AS kind,COALESCE(sum(size),0)::bigint AS bytes,count(*)::int AS files FROM (${files}) x GROUP BY 1`),
      pool.query(`SELECT source,COALESCE(sum(size),0)::bigint AS bytes,count(*)::int AS files FROM (${files}) x GROUP BY 1`),
      pool.query(`SELECT x.client_id::text AS id,c.title,sum(x.size)::bigint AS bytes,count(*)::int AS files FROM (${files}) x JOIN m_clients c ON c.id=x.client_id GROUP BY 1,2 ORDER BY 3 DESC LIMIT 5`),
      pool.query(`SELECT id,name,size,mime,source,origin,record_id AS "recordId" FROM (${files}) x ORDER BY size DESC,name LIMIT 10`)
    ]);
    const num=r=>({bytes:Number(r?.bytes||0),files:Number(r?.files||0)});
    const byType=Object.fromEntries(['video','image','other'].map(k=>[k,num(types.rows.find(r=>r.kind===k))]));
    const bySource=Object.fromEntries(['tasks','clients','drive','other'].map(k=>[k,num(sources.rows.find(r=>r.source===k))]));
    res.json({total:Object.values(byType).reduce((n,v)=>n+v.bytes,0),byType,bySource,topClients:clients.rows.map(r=>({id:r.id,title:r.title,bytes:Number(r.bytes),files:r.files})),largest:largest.rows.map(r=>({...r,size:Number(r.size)}))});
  });
  app.post('/api/tasks/:id/approval',async(req,res)=>{
    const {changeNote}=z.object({changeNote:z.string().trim().max(2000).optional()}).strict().parse(req.body||{});
    res.status(201).json(await requestApproval(req.user,req.params.id,undefined,{changeNote:changeNote||'',fetchImpl}));
  });
  installDemandApprovalBatches(app,uploadDir);
  app.post('/api/approval-batches',async(req,res)=>{
    authorize(req.user,'tasks',true);
    authorize(req.user,'approvals',true);
    const {taskIds,kind,boardId}=z.object({
      taskIds:z.array(uuid).min(1).max(100).refine(ids=>new Set(ids).size===ids.length),
      kind:z.enum(['Post','Demanda']),boardId:uuid.optional()
    }).strict().parse(req.body);
    if(boardId)await getRecord(pool,req.user,'boards',boardId);
    const id=randomUUID(),results=[];
    for(const taskId of taskIds){
      try{results.push({taskId,...await requestApproval(req.user,taskId,{id,kind,boardId},{fetchImpl})});}
      catch(error){results.push({taskId,error:error.status&&error.status<500?error.message:'Não foi possível criar a rodada.'});}
    }
    res.status(201).json({id,results});
  });
  app.post('/api/ideas/:id/vote',async(req,res)=>{
    authorize(req.user,'ideas',true);
    res.json(await transaction(async db=>{const row=await getRecord(db,req.user,'ideas',req.params.id,true);const votes=row.data.votes||[];const next=votes.includes(req.user.id)?votes.filter(id=>id!==req.user.id):[...votes,req.user.id];
      await db.query('UPDATE m_ideas SET data=data||$2::jsonb,version=version+1,updated_at=now() WHERE id=$1',[row.id,JSON.stringify({votes:next})]);return {votes:next.length};}));
  });
  app.post('/api/ideas/tags/update',async(req,res)=>{
    authorize(req.user,'ideas',true);
    const input=z.object({name:z.string().trim().min(1).max(80),nextName:z.string().trim().min(1).max(80).optional(),color:z.string().regex(/^#[\da-fA-F]{6}$/).optional(),remove:z.boolean().optional()}).strict().parse(req.body);
    const result=await transaction(async db=>{
      const rows=(await db.query('SELECT * FROM m_ideas ORDER BY id FOR UPDATE')).rows;let updated=0;
      for(const raw of rows){if(!visible(req.user,raw,'ideas'))continue;const tags=normaliseTags(raw.data.tags);if(!tags.some(t=>t.name.toLocaleLowerCase()===input.name.toLocaleLowerCase()))continue;
        const changed=tags.flatMap(tag=>tag.name.toLocaleLowerCase()!==input.name.toLocaleLowerCase()?[tag]:input.remove?[]:[{name:input.nextName||tag.name,color:input.color||tag.color}]);
        const unique=changed.filter((tag,index)=>changed.findIndex(other=>other.name.toLocaleLowerCase()===tag.name.toLocaleLowerCase())===index);
        await saveRecord(db,req.user,'ideas',{...editableRecord('ideas',unpack(raw)),status:raw.status,tags:unique},raw.id,raw.version);updated++;
      }return {updated};
    });res.json(result);
  });
  app.post('/api/approvals/:id/decision',async(req,res)=>res.json(await decideApproval({user:req.user,approvalId:req.params.id,input:req.body})));
  app.post('/api/approvals/:id/link/copy',async(req,res)=>res.json(await rotateApproval(req.user,req.params.id,false,true)));
  app.post('/api/approvals/:id/link',async(req,res)=>res.json(await rotateApproval(req.user,req.params.id,req.body?.revoke===true)));
  app.post('/api/timer/start',async(req,res)=>res.json(await taskTimer(req.user,req.body.taskId,'start')));
  app.post('/api/timer/stop',async(req,res)=>res.json(await taskTimer(req.user,null,'stop')));
  app.patch('/api/time-entries/:id',async(req,res)=>{
    if(!hasCapability(req.user,'timesheet')||req.user.role==='viewer')fail(403,'Seu perfil não pode corrigir apontamentos de horas.');
    const id=uuid.parse(req.params.id),input=z.object({startedAt:z.iso.datetime({offset:true}),endedAt:z.iso.datetime({offset:true}),reason:z.string().trim().min(5).max(1000),note:z.string().trim().max(2000).optional()}).strict().parse(req.body);
    const result=await transaction(async db=>{
      const row=(await db.query('SELECT * FROM time_entries WHERE id=$1 FOR UPDATE',[id])).rows[0];
      if(!row)fail(404,'Apontamento não encontrado.');if(row.user_id!==req.user.id&&req.user.role!=='admin')fail(403,'Você só pode corrigir seus próprios apontamentos.');
      const start=new Date(input.startedAt),end=new Date(input.endedAt),seconds=Math.round((end-start)/1000);
      if(seconds<0||seconds>604800)fail(422,'O período corrigido deve durar de zero a sete dias.');
      const before={startedAt:row.started_at.toISOString(),endedAt:row.ended_at.toISOString(),seconds:row.seconds,note:row.note};
      const updated=(await db.query('UPDATE time_entries SET started_at=$2,ended_at=$3,seconds=$4,note=COALESCE($5,note) WHERE id=$1 RETURNING *',[id,start.toISOString(),end.toISOString(),seconds,input.note??null])).rows[0];
      const after={startedAt:updated.started_at.toISOString(),endedAt:updated.ended_at.toISOString(),seconds:updated.seconds,note:updated.note};
      await db.query('INSERT INTO time_entry_history(id,time_entry_id,user_id,reason,before_data,after_data) VALUES($1,$2,$3,$4,$5,$6)',[randomUUID(),id,req.user.id,input.reason,before,after]);
      await reconcileRewardTime(db);
      await audit(db,req.user,'time_entry_corrected','timesheet',id,{reason:input.reason,before,after});return updated;
    });res.json(result);
  });
  app.post('/api/automations/run',async(req,res)=>{
    const rules=await runAutomations(req.user);
    const cadences=await runCadences(req.user);
    res.json({...rules,cadencesExecuted:cadences.executed});
  });
  installNotifications(app);
  app.get('/api/conversations/summary',async(req,res)=>{
    const conversations=await listRecords(req.user,'conversations');const ids=conversations.map(c=>c.id);
    const rows=(await pool.query(`SELECT c.id,l.body AS "lastBody",l.created_at AS "lastAt",l.user_id AS "lastUserId",(SELECT count(*)::int FROM messages m WHERE m.conversation_id=c.id AND m.user_id<>$2 AND m.created_at>coalesce(r.read_at,'epoch'::timestamptz)) AS "unreadCount" FROM unnest($1::uuid[]) AS c(id) LEFT JOIN conversation_reads r ON r.conversation_id=c.id AND r.user_id=$2 LEFT JOIN LATERAL(SELECT body,created_at,user_id FROM messages WHERE conversation_id=c.id ORDER BY created_at DESC LIMIT 1) l ON true`,[ids,req.user.id])).rows;res.json(rows);
  });
  app.post('/api/conversations/:id/read',async(req,res)=>{
    await getRecord(pool,req.user,'conversations',req.params.id);const input=z.object({lastMessageId:z.uuid().nullable().optional()}).strict().parse(req.body||{});
    if(input.lastMessageId===null)return res.json({ok:true});
    const updated=await pool.query(`WITH last AS (SELECT created_at FROM messages WHERE conversation_id=$2 AND ($3::uuid IS NULL OR id=$3) ORDER BY created_at DESC LIMIT 1) INSERT INTO conversation_reads(user_id,conversation_id,read_at) SELECT $1,$2,created_at FROM last ON CONFLICT(user_id,conversation_id) DO UPDATE SET read_at=greatest(conversation_reads.read_at,excluded.read_at) RETURNING user_id`,[req.user.id,req.params.id,input.lastMessageId||null]);
    if(input.lastMessageId&&!updated.rowCount)fail(404,'Mensagem não encontrada.');res.json({ok:true});
  });
  app.get('/api/conversations/:id/messages',async(req,res)=>{
    await getRecord(pool,req.user,'conversations',req.params.id);
    res.json((await pool.query('SELECT recent.*,u.name AS author FROM (SELECT * FROM messages WHERE conversation_id=$1 ORDER BY created_at DESC,id DESC LIMIT 1000) recent JOIN users u ON u.id=recent.user_id ORDER BY recent.created_at,recent.id',[req.params.id])).rows);
  });
  app.post('/api/conversations/:id/messages',async(req,res)=>{
    authorize(req.user,'conversations',true);await getRecord(pool,req.user,'conversations',req.params.id);
    const body=z.string().trim().min(1).max(20000).parse(req.body.body);
    await transaction(async db=>{const conversation=await getRecord(db,req.user,'conversations',req.params.id,true);await db.query('INSERT INTO messages(id,conversation_id,user_id,body) VALUES($1,$2,$3,$4)',[randomUUID(),req.params.id,req.user.id,body]);emitToUsers(conversation.data?.members||conversation.members||[],'conversation:message',{conversationId:req.params.id});
      const recipients=[...new Set([conversation.created_by,...(conversation.data.members||[])])].filter(id=>id!==req.user.id);
      for(const id of recipients){const recipient=(await db.query('SELECT * FROM users WHERE id=$1 AND active',[id])).rows[0];if(!recipient)continue;try{authorize(recipient,'conversations');}catch{continue;}if(visible(recipient,conversation,'conversations'))await sendNotification(db,id,`${req.user.name} enviou uma mensagem`, '/app/comunicacao?item='+req.params.id,{eventKey:'chat.message',body});}
    });res.status(201).json({ok:true});
  });
  app.patch('/api/conversations/:id/messages/:messageId',async(req,res)=>{
    authorize(req.user,'conversations',true);await getRecord(pool,req.user,'conversations',req.params.id);
    const id=uuid.parse(req.params.messageId),body=z.string().trim().min(1).max(20000).parse(req.body.body);
    const message=await transaction(async db=>{
      const old=(await db.query('SELECT id,user_id FROM messages WHERE id=$1 AND conversation_id=$2 FOR UPDATE',[id,req.params.id])).rows[0];
      if(!old)fail(404,'Mensagem não encontrada.');if(old.user_id!==req.user.id)fail(403,'Você só pode editar as próprias mensagens.');
      const updated=(await db.query('UPDATE messages SET body=$2,edited_at=now() WHERE id=$1 RETURNING id,body,edited_at',[id,body])).rows[0];
      await audit(db,req.user,'message_edit','conversations',req.params.id,{messageId:id});return updated;
    });res.json(message);
  });
  app.delete('/api/conversations/:id/messages/:messageId',async(req,res)=>{
    authorize(req.user,'conversations',true);await getRecord(pool,req.user,'conversations',req.params.id);
    const id=uuid.parse(req.params.messageId);
    await transaction(async db=>{
      const old=(await db.query('SELECT id,user_id FROM messages WHERE id=$1 AND conversation_id=$2 FOR UPDATE',[id,req.params.id])).rows[0];
      if(!old)fail(404,'Mensagem não encontrada.');if(old.user_id!==req.user.id)fail(403,'Você só pode excluir as próprias mensagens.');
      await db.query('DELETE FROM messages WHERE id=$1',[id]);await audit(db,req.user,'message_delete','conversations',req.params.id,{messageId:id});
    });res.json({ok:true});
  });
  app.get('/api/audit',async(req,res)=>{if(req.user.role!=='admin')fail(403,'Acesso administrativo necessário.');res.json((await pool.query('SELECT a.*,u.name AS author FROM audit_log a LEFT JOIN users u ON u.id=a.user_id ORDER BY a.created_at DESC LIMIT 500')).rows);});
  app.put('/api/settings/:key',async(req,res)=>{
    if(req.user.role!=='admin')fail(403,'Acesso administrativo necessário.');
    let value;
    if(req.params.key==='agency')value=z.object({name:z.string().min(2).max(200),email:z.union([z.email(),z.literal('')]).optional(),phone:z.string().max(100).optional(),document:z.string().max(100).optional(),address:z.string().max(2000).optional(),pixKey:z.string().trim().max(200).optional(),logoDataUrl:z.union([z.literal(''),z.string().max(400000).regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/)]).optional(),timezone:z.literal('America/Sao_Paulo')}).strict().parse(req.body);
    else if(req.params.key==='approvalDestinations'){
      const destination=z.union([z.string().max(200),z.object({boardId:z.union([uuid,z.literal('')]).optional(),column:z.string().max(200)}).strict()]);
      value=z.object({Aprovado:destination,Alterações:destination,Reprovado:destination}).strict().parse(req.body);
    }
    else if(req.params.key==='tagPalette'){
      value=z.array(z.string().regex(/^#[\da-fA-F]{6}$/)).min(1).max(24).parse(req.body);
      if(new Set(value.map(color=>color.toLowerCase())).size!==value.length)fail(422,'Remova cores repetidas da paleta.');
    }
    else fail(404,'Configuração não encontrada.');
    await transaction(async db=>{await db.query('INSERT INTO settings(key,value) VALUES($1,$2) ON CONFLICT(key) DO UPDATE SET value=$2,version=settings.version+1',[req.params.key,value]);await audit(db,req.user,'settings','settings',null,{key:req.params.key});});res.json({ok:true});
  });
  app.post('/api/users',async(req,res)=>{
    if(req.user.role!=='admin')fail(403,'Acesso administrativo necessário.');
    const data=z.object({name:z.string().min(2).max(200),email:z.email().transform(v=>v.toLowerCase()),password:strongPassword,role:z.enum(['admin','manager','member','viewer'])}).strict().parse(req.body);
    const user=await transaction(async db=>{const row=(await db.query('INSERT INTO users(id,name,email,password_hash,role) VALUES($1,$2,$3,$4,$5) RETURNING *',[randomUUID(),data.name,data.email,hashPassword(data.password),data.role])).rows[0];await audit(db,req.user,'create_user','users',row.id);return row;});res.status(201).json(publicUser(user));
  });
  app.post('/api/users/invites',async(req,res)=>{
    if(req.user.role!=='admin')fail(403,'Acesso administrativo necessário.');
    const data=z.object({name:z.string().trim().min(2).max(200),email:z.email().transform(v=>v.toLowerCase()),role:z.enum(['admin','manager','member','viewer']),department:z.string().max(100).optional(),jobTitle:z.string().max(100).optional(),birthday:z.union([z.iso.date(),z.literal('')]).optional(),hiredAt:z.union([z.iso.date(),z.literal('')]).optional(),permissions:z.array(z.enum(capabilityKeys)).max(capabilityKeys.length).optional(),clientScope:z.object({all:z.boolean(),clientIds:z.array(uuid).max(1000)}).strict().optional()}).strict().parse(req.body);
    if(data.permissions&&new Set(data.permissions).size!==data.permissions.length)fail(422,'Remova permissões repetidas.');
    const raw=token();
    const user=await transaction(async db=>{
      const scope=data.clientScope||{all:true,clientIds:[]};
      if(!scope.all&&scope.clientIds.length){const count=(await db.query('SELECT count(*) FROM m_clients WHERE id=ANY($1::uuid[])',[scope.clientIds])).rows[0].count;if(Number(count)!==new Set(scope.clientIds).size)fail(422,'A seleção de clientes contém um cadastro indisponível.');}
      const row=(await db.query('INSERT INTO users(id,name,email,password_hash,role,active,permissions,client_scope) VALUES($1,$2,$3,$4,$5,false,$6,$7) RETURNING *',[randomUUID(),data.name,data.email,hashPassword(token()),data.role,data.permissions?JSON.stringify(data.permissions):null,JSON.stringify(scope)])).rows[0];
      row.profile={department:data.department||'',jobTitle:data.jobTitle||'',birthday:data.birthday||'',hiredAt:data.hiredAt||''};await db.query('UPDATE users SET profile=$2 WHERE id=$1',[row.id,row.profile]);
      await db.query("INSERT INTO user_invites(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '7 days')",[digest(raw),row.id]);
      await audit(db,req.user,'invite_user','users',row.id,{role:row.role});return row;
    });
    res.status(201).json({user:publicUser(user),url:`/convite/${raw}`,expiresInDays:7});
  });
  app.patch('/api/users/:id',async(req,res)=>{
    if(req.user.role!=='admin')fail(403,'Acesso administrativo necessário.');
    const id=uuid.parse(req.params.id),data=z.object({active:z.boolean().optional(),role:z.enum(['admin','manager','member','viewer']).optional(),password:strongPassword.optional(),permissions:z.array(z.enum(capabilityKeys)).max(capabilityKeys.length).optional(),clientScope:z.object({all:z.boolean(),clientIds:z.array(uuid).max(1000)}).strict().optional()}).strict().parse(req.body);
    if(data.permissions&&new Set(data.permissions).size!==data.permissions.length)fail(422,'Remova permissões repetidas.');
    if(id===req.user.id && (data.active===false||data.role && data.role!=='admin'))fail(422,'Você não pode remover seu próprio acesso administrativo.');
    await transaction(async db=>{
      await db.query('SELECT pg_advisory_xact_lock(884401)');
      const user=(await db.query('SELECT * FROM users WHERE id=$1 FOR UPDATE',[id])).rows[0];if(!user)fail(404,'Usuário não encontrado.');
      if(data.clientScope&&!data.clientScope.all&&data.clientScope.clientIds.length){const count=(await db.query('SELECT count(*) FROM m_clients WHERE id=ANY($1::uuid[])',[data.clientScope.clientIds])).rows[0].count;if(Number(count)!==new Set(data.clientScope.clientIds).size)fail(422,'A seleção de clientes contém um cadastro indisponível.');}
      await db.query('UPDATE users SET active=$2,role=$3,password_hash=$4,permissions=COALESCE($5,permissions),client_scope=COALESCE($6,client_scope) WHERE id=$1',[id,data.active??user.active,data.role??user.role,data.password?hashPassword(data.password):user.password_hash,data.permissions?JSON.stringify(data.permissions):null,data.clientScope?JSON.stringify(data.clientScope):null]);
      await db.query('DELETE FROM sessions WHERE user_id=$1',[id]);if(data.active===false)await db.query('UPDATE user_invites SET used_at=now() WHERE user_id=$1 AND used_at IS NULL',[id]);await audit(db,req.user,'update_user','users',id);
    });res.json({ok:true});
  });
  app.delete('/api/users/:id',async(req,res)=>{
    if(req.user.role!=='admin')fail(403,'Acesso administrativo necessário.');
    z.object({confirmed:z.literal(true)}).strict().parse(req.body||{});
    const id=uuid.parse(req.params.id);
    if(id===req.user.id)fail(422,'Você não pode excluir sua própria conta administrativa.');
    await transaction(async db=>{
      await db.query('SELECT pg_advisory_xact_lock(884401)');
      await db.query('SELECT token_hash FROM user_invites WHERE user_id=$1 ORDER BY token_hash FOR UPDATE',[id]);
      const target=(await db.query('SELECT * FROM users WHERE id=$1 FOR UPDATE',[id])).rows[0];
      if(!target)fail(404,'Usuário não encontrado.');
      if(target.profile?.deleted===true)fail(409,'Esta conta já foi excluída.');
      if(target.role==='admin'&&target.active){
        const activeAdmins=Number((await db.query("SELECT count(*) FROM users WHERE active AND role='admin'")).rows[0].count);
        if(activeAdmins<=1)fail(409,'Não é possível excluir o último administrador ativo.');
      }
      const timer=(await db.query('SELECT * FROM timers WHERE user_id=$1 FOR UPDATE',[id])).rows[0];
      if(timer){
        const entry=(await db.query(`INSERT INTO time_entries(id,user_id,task_id,started_at,ended_at,seconds)
          VALUES($1,$2,$3,$4,now(),GREATEST(0,EXTRACT(EPOCH FROM now()-$4::timestamptz)::integer)) RETURNING seconds`,[randomUUID(),id,timer.task_id,timer.started_at])).rows[0];
        await db.query('DELETE FROM timers WHERE user_id=$1',[id]);
        await audit(db,req.user,'timer_stop','tasks',timer.task_id,{seconds:entry.seconds,reason:'user_deleted'});
      }
      for(const statement of [
        'DELETE FROM sessions WHERE user_id=$1','DELETE FROM user_invites WHERE user_id=$1','DELETE FROM staff_password_resets WHERE user_id=$1',
        'DELETE FROM user_two_factor WHERE user_id=$1','DELETE FROM google_connections WHERE user_id=$1','DELETE FROM google_oauth_attempts WHERE user_id=$1',
        'DELETE FROM social_oauth_states WHERE user_id=$1','DELETE FROM user_navigation WHERE user_id=$1','DELETE FROM client_board_preferences WHERE user_id=$1',
        'DELETE FROM notification_preferences WHERE user_id=$1','DELETE FROM notifications WHERE user_id=$1','DELETE FROM saved_views WHERE user_id=$1',
        'DELETE FROM workspace_folders WHERE user_id=$1','DELETE FROM agenda_availability WHERE user_id=$1'
      ]) await db.query(statement,[id]);
      await db.query('DELETE FROM blob_upload_tickets WHERE actor=$1',['user:'+id]);
      await db.query('DELETE FROM agency_google_drive WHERE id AND connected_by=$1',[id]);
      const profile={deleted:true,deletedAt:new Date().toISOString()};
      await db.query('UPDATE users SET name=$2,email=$3,password_hash=$4,role=$5,active=false,permissions=$6::jsonb,client_scope=$7::jsonb,profile=$8::jsonb WHERE id=$1',
        [id,'Usuário excluído','deleted-'+randomUUID()+'@example.invalid',hashPassword(token()),'viewer','[]',JSON.stringify({all:false,clientIds:[]}),JSON.stringify(profile)]);
      await audit(db,req.user,'delete_user','users',id,{anonymized:true});
    });
    res.json({ok:true});
  });
  app.use('/api',(_req,res)=>res.status(404).json({error:'Rota não encontrada.'}));
  app.use('/agendar/reserva',(_req,res,next)=>{res.set({'Cache-Control':'no-store','Referrer-Policy':'no-referrer'});next();});
  app.use(express.static(resolve(root,'app/dist'),{index:false}));
  app.use((req,res,next)=>{if(req.method==='GET')res.sendFile(resolve(root,'app/dist/index.html'));else next();});
  app.use((err,_req,res,_next)=>{
    if(err instanceof z.ZodError)return res.status(422).json({error:err.issues.map(x=>`${x.path.join('.')}: ${x.message}`).join('; ')});
    if(err.code==='23505')return res.status(409).json({error:'Já existe um registro com estes dados ou uma jornada ativa para este cliente.'});
    if(err.code==='23503')return res.status(409).json({error:'Registro vinculado a outros dados. Preserve o histórico arquivando ou removendo os vínculos.'});
    if(err.code==='LIMIT_FILE_SIZE')return res.status(413).json({error:'O arquivo excede 20 MB.'});
    if(storageErrors.has(err.code)){console.error('Armazenamento:',err.code);return res.status(503).json({error:'O armazenamento de arquivos está indisponível. Nada foi perdido; tente de novo em instantes.'});}
    const status=err.status||500;
    if(status>=500)console.error(err);
    res.status(status).json({error:status>=500?'Erro interno ao processar a solicitação.':err.message,...(err.needsCode?{needsCode:true}:{})});
  });
  return app;
}
if(process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url) {
  const app=await buildApp();const port=Number(process.env.PORT||4000);
  const server=app.listen(port,'0.0.0.0',()=>console.log(`88MarkPro disponível na porta ${port}`));
  attachRealtime(server);
  let runningRules=false;
  const rulesInterval=setInterval(async()=>{if(runningRules)return;runningRules=true;try{const admin=(await pool.query("SELECT * FROM users WHERE active AND role='admin' ORDER BY created_at LIMIT 1")).rows[0];if(admin){for(const [name,job] of [['recompensas',()=>closeRewardDay()],['automações',()=>runAutomations(admin)],['cadências',()=>runCadences(admin)],['agenda',()=>generateOpenEndedSeries(admin)],['publicações sociais',()=>runSocialPublications()],['métricas sociais',()=>runSocialMetrics()],['acesso do Instagram',()=>refreshInstagramTokens()]])try{await job();}catch(error){console.error('Falha na execução de '+name+':',error.message);}}}catch(error){console.error('Falha na execução de regras:',error.message);}finally{runningRules=false;}},60000);
  rulesInterval.unref();
  for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{clearInterval(rulesInterval);server.close(()=>pool.end().then(()=>process.exit(0)));});
}

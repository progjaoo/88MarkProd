import {reconcileRewardTime} from '../server/rewards.js';
import {newPlanning} from '../shared/planning.js';
import {commemorativeDates,specialDateOccurrenceKey} from '../shared/agenda.js';
import {totp} from '../server/twoFactor.js';
import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {createHmac,randomBytes,randomUUID} from 'node:crypto';
import {pool,transaction} from '../server/db.js';
import {buildApp} from '../server/index.js';
import {verifyPassword} from '../server/security.js';
import {SchedulesApiError} from '@vercel/schedules';
import {processScheduledTarget} from '../server/socialPublishing.js';
import {setSchedulesClientForTests} from '../server/socialSchedules.js';

if(!process.env.DATABASE_URL || !new URL(process.env.DATABASE_URL).pathname.endsWith('_test'))throw new Error('Os testes exigem um banco exclusivo com nome terminado em _test.');
const scheduleMock=new Map(),scheduleCalls=[];
setSchedulesClientForTests({
 async create(spec){scheduleCalls.push(['create',spec]);const key=spec.namespace+'/'+spec.name;if(scheduleMock.has(key))throw new SchedulesApiError(409,'Já existe',{code:'schedule_already_exists'});const row={...spec,scheduleId:'test-'+spec.name};scheduleMock.set(key,row);return row;},
 async get({name,namespace}){const row=scheduleMock.get(namespace+'/'+name);if(!row)throw new SchedulesApiError(404,'Não existe',{code:'not_found'});return row;},
 async update(spec){scheduleCalls.push(['update',spec]);const key=spec.namespace+'/'+spec.name;const row={...scheduleMock.get(key),...spec};scheduleMock.set(key,row);return row;},
 async delete({name,namespace}){scheduleCalls.push(['delete',name]);const key=namespace+'/'+name;if(!scheduleMock.delete(key))throw new SchedulesApiError(404,'Não existe',{code:'not_found'});}
});
process.env.CORS_ALLOWED_ORIGINS='http://127.0.0.1:56252';
await pool.query('DROP SCHEMA public CASCADE');await pool.query('CREATE SCHEMA public');
let linkCoverFetch=globalThis.fetch;const app=await buildApp({fetchImpl:(...args)=>linkCoverFetch(...args)});const server=app.listen(0,'0.0.0.0');await new Promise(resolve=>server.once('listening',resolve));
const base=`http://127.0.0.1:${server.address().port}/api`;
const jar={};
async function req(path,method='GET',body,who='admin',headers={}){
 const response=await fetch(base+path,{method,headers:{...(body?{'Content-Type':'application/json'}:{}),...(jar[who]?{Cookie:jar[who]}:{}),...headers},...(body?{body:JSON.stringify(body)}:{})});
 const cookie=response.headers.get('set-cookie');if(cookie)jar[who]=cookie.split(';')[0];
 const value=await response.json().catch(()=>null);return {status:response.status,body:value,headers:response.headers};
}
async function create(resource,body,who='admin'){const result=await req('/records/'+resource,'POST',body,who);assert.equal(result.status,201,JSON.stringify(result.body));return result.body;}
function edit(resource,item,patch){const fields={...item,...patch};for(const k of ['id','createdAt','updatedAt','createdBy','version','completedAt'])delete fields[k];
 // Canonical records contain empty foreign columns which are not editable in every module.
 const allowed=Object.keys(modules.find(m=>m.key===resource).fields.reduce((o,f)=>({...o,[f.key]:true}),{})).concat(['status','checkItems','nodes','edges']);
 return Object.fromEntries(Object.entries(fields).filter(([key])=>allowed.includes(key)).concat([['version',item.version]]));}
import {modules} from '../shared/catalog.js';
after(async()=>{await new Promise(resolve=>server.close(resolve));await pool.end();});
await test('Fluxos integrados com PostgreSQL e autorização',async t=>{
 let client,board,task,approval,form,proposal,member,viewer;
 await t.test('saúde confirma o PostgreSQL',async()=>assert.equal((await req('/health')).body.database,'connected'));
 await t.test('API rejeita acesso anônimo',async()=>assert.equal((await req('/bootstrap','GET',undefined,'anon')).status,401));
 await t.test('situação de e-mail exige autenticação e não devolve credenciais',async()=>{assert.equal((await req('/integrations/status','GET',undefined,'anon')).status,401);});
 await t.test('configuração inicial cria administrador sem senha padrão',async()=>{const r=await req('/auth/setup','POST',{name:'Administrador de teste',agency:'Agência de teste',email:'admin@example.test',password:'Teste-Local-12345'});assert.equal(r.status,201,JSON.stringify(r.body));assert.equal(r.body.role,'admin');assert.equal(r.body.password,undefined);assert.equal(r.body.password_hash,undefined);assert.match(r.headers.get('set-cookie'),/HttpOnly/i);assert.match(r.headers.get('set-cookie'),/SameSite=Lax/i);});
 await t.test('Blob privado exige sessão, destino autorizado e ticket válido antes de acessar storage',async()=>{
  const previous=process.env.BLOB_READ_WRITE_TOKEN;
  process.env.BLOB_READ_WRITE_TOKEN='vercel_blob_rw_test_test-only';
  try{
   assert.deepEqual((await req('/storage/config','GET',undefined,'anon')).body,{direct:true});
   const input={type:'blob.generate-client-token',payload:{pathname:'files/'+randomUUID(),multipart:false,clientPayload:JSON.stringify({target:'/api/drive/files',name:'teste.txt',mime:'text/plain',size:5})}};
   assert.equal((await req('/storage/upload','POST',input,'anon')).status,401);
   input.payload.clientPayload=JSON.stringify({target:'/api/admin/invalid',name:'teste.txt',mime:'text/plain',size:5});
   assert.equal((await req('/storage/upload','POST',input)).status,422);
   assert.equal((await req('/drive/files','POST',{fields:{},uploads:[{field:'file',filename:randomUUID()}]},'admin',{'X-Direct-Upload':'1'})).status,422);
   assert.equal((await pool.query('SELECT count(*)::int AS n FROM blob_upload_tickets')).rows[0].n,0);
  }finally{if(previous===undefined)delete process.env.BLOB_READ_WRITE_TOKEN;else process.env.BLOB_READ_WRITE_TOKEN=previous;}
 });
 await t.test('configuração inicial não pode ser repetida',async()=>assert.equal((await req('/auth/setup','POST',{name:'Outra pessoa',agency:'Outra agência',email:'other@example.test',password:'Teste-Local-12345'})).status,409));
 await t.test('agendador conclui rotinas sem colidir com a trava de automações',{timeout:10000},async()=>{
  const {runRulesCheck}=await import('../server/scheduledJobs.js');
  const result=await runRulesCheck();assert.deepEqual(result.errors,[]);
  assert.ok(result.completed.includes('automations'));
 });
 await t.test('senha incorreta e e-mail arbitrário não autenticam',async()=>{assert.equal((await req('/auth/login','POST',{email:'admin@example.test',password:'errada'},'bad')).status,401);assert.equal((await req('/auth/login','POST',{email:'unknown@example.test',password:'1234'},'bad')).status,401);});
 await t.test('login: manter conectado define validade da sessão e do cookie',async()=>{
  const login=remember=>fetch(base+'/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'admin@example.test',password:'Teste-Local-12345',...(remember===undefined?{}:{remember})})});
  assert.match((await login(true)).headers.get('set-cookie'),/Max-Age=604800/);
  assert.match((await login()).headers.get('set-cookie'),/Max-Age=604800/);
  const short=await login(false);assert.equal(short.status,200);assert.doesNotMatch(short.headers.get('set-cookie'),/Max-Age|Expires/);
  const hours=Number((await pool.query('SELECT round(extract(epoch FROM min(expires_at)-now())/3600) AS h FROM sessions')).rows[0].h);assert.ok(hours<=12,String(hours));
  assert.equal((await login('sim')).status,422);
 });
 await t.test('origem externa não pode alterar dados autenticados',async()=>assert.equal((await req('/records/clients','POST',{title:'Bloqueado',status:'Ativo'},'admin',{Origin:'https://evil.example'})).status,403));
 await t.test('frontend estático do Craft recebe CORS com credenciais somente na origem prevista',async()=>{
  const headers={Origin:'http://127.0.0.1:56252'};const preflight=await req('/auth/login','OPTIONS',undefined,'anon',headers);assert.equal(preflight.status,204);assert.equal(preflight.headers.get('access-control-allow-origin'),headers.Origin);assert.equal(preflight.headers.get('access-control-allow-credentials'),'true');
  const r=await req('/auth/me','GET',undefined,'admin',headers);assert.equal(r.status,200);assert.equal(r.headers.get('access-control-allow-origin'),headers.Origin);
  assert.equal((await req('/auth/me','GET',undefined,'admin',{Origin:'http://127.0.0.1:9999'})).status,403);
 });
 await t.test('cadastro de cliente persiste e pode ser relido',async()=>{client=await create('clients',{title:'Cliente de teste',status:'Ativo',email:'cliente@example.test',phone:'11900000000',notes:'Observação interna privada'});const r=await req('/records/clients');assert.equal(r.body[0].id,client.id);});
 await t.test('Google OAuth exige sessão e rejeita retorno sem tentativa vinculada',async()=>{
  assert.equal((await req('/integrations/google','GET',undefined,'anon')).status,401);
  const status=await req('/integrations/google');
  assert.equal(status.status,200);
  assert.equal(status.body.drive.connection,null);
  assert.equal(status.body.calendar.connection,null);
  assert.equal((await req('/integrations/google/invalid/start','POST',{})).status,404);
  if(!status.body.drive.configured)assert.equal((await req('/integrations/google/drive/start','POST',{})).status,503);
  const response=await fetch(base+'/integrations/google/callback?state=invalid&code=unused',{headers:{Cookie:jar.admin},redirect:'manual'});
  assert.equal(response.status,302);
  assert.match(response.headers.get('location'),/google=invalid$/);
  const entries=['GOOGLE_CALENDAR_CLIENT_ID','GOOGLE_CALENDAR_CLIENT_SECRET','GOOGLE_OAUTH_REDIRECT_URI'];
  const previous=entries.map(key=>process.env[key]);
  try{
   process.env.GOOGLE_CALENDAR_CLIENT_ID='calendar-test-client';
   process.env.GOOGLE_CALENDAR_CLIENT_SECRET='calendar-test-secret';
   process.env.GOOGLE_OAUTH_REDIRECT_URI='http://127.0.0.1/api/integrations/google/callback';
   const cancel=async returnTo=>{
    const started=await req('/integrations/google/calendar/start','POST',{returnTo});
    assert.equal(started.status,200);
    const state=new URL(started.body.url).searchParams.get('state');
    const callback=await fetch(base+'/integrations/google/callback?error=access_denied&state='+state,
     {headers:{Cookie:jar.admin},redirect:'manual'});
    assert.equal(callback.status,302);
    return callback.headers.get('location');
   };
   assert.equal(await cancel('agenda'),'/app/agenda?googleAgenda=1&google=cancelled');
   assert.match(await cancel('https://example.test'),/^\/app\/configuracoes\?.*&google=cancelled$/);
  }finally{
   entries.forEach((key,index)=>{
    if(previous[index]===undefined)delete process.env[key];
    else process.env[key]=previous[index];
   });
  }
 });
 await t.test('validação recusa campos desconhecidos e referências inexistentes',async()=>{assert.equal((await req('/records/clients','POST',{title:'A',status:'Ativo',role:'admin'})).status,422);assert.equal((await req('/records/projects','POST',{title:'Inválido',status:'Planejado',clientId:randomUUID()})).status,404);});
 await t.test('quadro inicial é criado com quatro colunas',async()=>{board=(await req('/records/boards')).body[0];assert.deepEqual(board.columns,['A fazer','Fazendo','Aprovação','Feito']);});
 await t.test('demanda vinculada ao cliente e quadro',async()=>{task=await create('tasks',{title:'Demanda de teste',status:'Aberta',kind:'Demanda',boardId:board.id,column:'A fazer',clientId:client.id,description:'Versão inicial'});});
 await t.test('coluna fora do quadro é rejeitada',async()=>assert.equal((await req('/records/tasks/'+task.id,'PUT',edit('tasks',task,{column:'Inexistente'}))).status,422));
 await t.test('pastas, cópia de quadro e destino da aprovação preservam as associações',async()=>{
  const folder=await create('boardFolders',{title:'Pasta QA produção'});
  const source=await create('boards',{
   title:'Quadro QA de origem',clientId:client.id,folderId:folder.id,
   columns:['Produção','Aceite'],columnColors:{Aceite:'#28866b'},routeApproved:'Aceite'
  });
  const post=await create('tasks',{
   title:'Post QA para duplicação',status:'Aberta',kind:'Post',
   boardId:source.id,column:'Produção',clientId:client.id,description:'https://example.test/midia.png'
  });
  const entered=await req('/approval-batches','POST',{taskIds:[post.id,task.id],kind:'Post',boardId:source.id});
  assert.equal(entered.status,201,JSON.stringify(entered.body));
  assert.equal(entered.body.results[0].taskId,post.id);
  assert.equal(entered.body.results[1].error,'Este conteúdo não está disponível para este lote.');
  const round=(await pool.query('SELECT snapshot,batch_id FROM approvals WHERE id=$1',[entered.body.results[0].id])).rows[0];
  assert.equal(round.batch_id,entered.body.id);
  assert.deepEqual(round.snapshot.responseDestinations.Aprovado,{boardId:source.id,column:'Aceite'});
  const payload={title:'Quadro QA duplicado',clientId:client.id,folderId:folder.id,copyCards:true,version:source.version};
  assert.equal((await req('/boards/'+source.id+'/duplicate','POST',{...payload,version:source.version+1})).status,409);
  assert.equal((await req('/boards/'+source.id+'/duplicate','POST',{...payload,clientId:''})).status,422);
  const cloned=await req('/boards/'+source.id+'/duplicate','POST',payload);
  assert.equal(cloned.status,201,JSON.stringify(cloned.body));
  assert.equal(cloned.body.folderId,folder.id);
  assert.equal(cloned.body.routeApproved,'Aceite');
  assert.deepEqual(cloned.body.columnColors,source.columnColors);
  const saved=(await req('/records/tasks')).body.filter(row=>row.boardId===cloned.body.id);
  assert.equal(saved.length,1);
  assert.notEqual(saved[0].id,post.id);
  assert.equal(saved[0].status,'Aberta');
  assert.equal(saved[0].portalVisible,false);
  assert.equal((await req('/records/boardFolders/'+folder.id,'DELETE',{version:folder.version})).status,409);
 });
 await t.test('edição concorrente retorna 409 sem sobrescrever',async()=>{const r=await req('/records/tasks/'+task.id,'PUT',edit('tasks',task,{column:'Fazendo'}));assert.equal(r.status,200);assert.equal((await req('/records/tasks/'+task.id,'PUT',edit('tasks',task,{title:'Edição antiga'}))).status,409);task=r.body;});
 await t.test('coluna em uso não pode ser removida',async()=>assert.equal((await req('/records/boards/'+board.id,'PUT',edit('boards',board,{columns:['A fazer','Feito']}))).status,409));
 await t.test('reordenar colunas preserva demandas e renomear atualiza a associação',async()=>{
  const reversed=[...board.columns].reverse();let r=await req('/records/boards/'+board.id,'PUT',edit('boards',board,{columns:reversed}));assert.equal(r.status,200);board=r.body;
  task=(await req('/records/tasks/'+task.id)).body;assert.equal(task.column,'Fazendo');
  r=await req('/records/boards/'+board.id,'PUT',edit('boards',board,{columns:reversed.map(c=>c==='Fazendo'?'Em produção':c),columnColors:{'Em produção':'#4b9fda'}}));assert.equal(r.status,200);board=r.body;
  task=(await req('/records/tasks/'+task.id)).body;assert.equal(task.column,'Em produção');
  r=await req('/records/boards/'+board.id,'PUT',edit('boards',board,{columns:['A fazer','Fazendo','Aprovação','Feito']}));assert.equal(r.status,200);board=r.body;task=(await req('/records/tasks/'+task.id)).body;assert.equal(task.column,'Fazendo');
  assert.equal((await req('/records/boards/'+board.id,'PUT',edit('boards',board,{columns:[]}))).status,422);
  assert.equal((await req('/records/boards/'+board.id,'PUT',edit('boards',board,{columns:['A fazer','A fazer']}))).status,422);
 });
  await t.test('cliente com outros vínculos fica bloqueado pela prévia de exclusão',async()=>{
   const impact=await req('/records/clients/'+client.id+'/delete-impact');assert.equal(impact.status,200,JSON.stringify(impact.body));assert.ok(impact.body.blockers.length>0);
   assert.equal((await req('/records/clients/'+client.id,'DELETE',{version:client.version,confirmed:true,impactHash:impact.body.impactHash})).status,409);
  });
 await t.test('aprovação cria snapshot e link público',async()=>{const r=await req('/tasks/'+task.id+'/approval','POST');assert.equal(r.status,201,JSON.stringify(r.body));approval=r.body;const publicView=await req(r.body.url.replace('/public/','/public/'));assert.equal(publicView.status,200);assert.equal(publicView.body.snapshot.description,'Versão inicial');});
 await t.test('impede duas rodadas pendentes simultâneas',async()=>assert.equal((await req('/tasks/'+task.id+'/approval','POST')).status,409));
 await t.test('ajuste sem justificativa é rejeitado',async()=>assert.equal((await req('/public/approval/'+approval.url.split('/').at(-1),'POST',{name:'Revisor de teste',decision:'Alterações',reason:''},'anon')).status,422));
 await t.test('decisão pública atualiza a demanda e preserva a rodada',async()=>{const r=await req('/public/approval/'+approval.url.split('/').at(-1),'POST',{name:'Revisor de teste',decision:'Alterações',reason:'Ajustar o texto'},'anon');assert.equal(r.status,200,JSON.stringify(r.body));task=(await req('/records/tasks')).body.find(x=>x.id===task.id);assert.equal(task.column,'A fazer');assert.equal(task.status,'Aberta');assert.equal((await req('/bootstrap')).body.approvals[0].reason,'Ajustar o texto');});
 await t.test('decisão não pode ser duplicada',async()=>assert.equal((await req('/public/approval/'+approval.url.split('/').at(-1),'POST',{name:'Revisor de teste',decision:'Aprovado',reason:''},'anon')).status,409));
 await t.test('renovar link revoga o anterior',async()=>{const old=approval.url;const r=await req('/approvals/'+approval.id+'/link','POST');assert.equal(r.status,200);assert.equal((await req(old)).status,404);assert.equal((await req(r.body.url)).status,200);});
 await t.test('cronômetro permite apenas um por pessoa',async()=>{assert.equal((await req('/timer/start','POST',{taskId:task.id})).status,200);assert.equal((await req('/timer/start','POST',{taskId:task.id})).status,409);});
 await t.test('pausar duas vezes grava um apontamento',async()=>{await req('/timer/stop','POST');await req('/timer/stop','POST');const r=await req('/bootstrap');assert.equal(r.body.timeEntries.length,1);assert.equal(r.body.timer,null);});
 await t.test('nota do timesheet persiste com histórico e payload antigo preserva nota',async()=>{
  const entry=(await req('/bootstrap')).body.timeEntries[0],input={startedAt:entry.started_at,endedAt:entry.ended_at,reason:'Revisão do apontamento de QA',note:'Reunião fictícia da campanha'};
  const saved=await req('/time-entries/'+entry.id,'PATCH',input);assert.equal(saved.status,200);assert.equal(saved.body.note,input.note);assert.equal(saved.body.seconds,entry.seconds);
  const history=(await req('/bootstrap')).body.timeEntryHistory.find(h=>h.time_entry_id===entry.id);assert.equal(history.before_data.note,'');assert.equal(history.after_data.note,input.note);
  const {note,...legacy}=input;assert.equal((await req('/time-entries/'+entry.id,'PATCH',legacy)).body.note,note);
  assert.equal((await req('/time-entries/'+entry.id,'PATCH',{...input,note:'x'.repeat(2001)})).status,422);
  assert.equal((await req('/time-entries/'+entry.id,'PATCH',{...input,note:''})).body.note,'');
 });
 await t.test('cadastro de equipe usa hash e perfis',async()=>{let r=await req('/users','POST',{name:'Membro de teste',email:'member@example.test',password:'Membro-Local-12345',role:'member'});assert.equal(r.status,201);member=r.body;r=await req('/users','POST',{name:'Leitura de teste',email:'viewer@example.test',password:'Leitura-Local-12345',role:'viewer'});assert.equal(r.status,201);viewer=r.body;await req('/auth/login','POST',{email:member.email,password:'Membro-Local-12345'},'member');await req('/auth/login','POST',{email:viewer.email,password:'Leitura-Local-12345'},'viewer');const hashes=await pool.query('SELECT password_hash FROM users');assert.ok(hashes.rows.every(x=>!x.password_hash.includes('Local')));});
 await t.test('Drive da agência: só administrador conecta e a equipe recebe 409 enquanto não há conta',async()=>{
  const status=await req('/integrations/google');
  assert.equal(status.body.agencyDrive.connected,false);
  assert.equal((await req('/integrations/google/agency-drive/start','POST',{},'member')).status,403);
  assert.equal((await req('/integrations/google/agency-drive','DELETE',undefined,'member')).status,403);
  if(!status.body.agencyDrive.configured)assert.equal((await req('/integrations/google/agency-drive/start','POST',{})).status,503);
  assert.equal((await req('/agency-drive/files')).status,409);
  assert.equal((await req('/agency-drive/picker','POST',{})).status,503);
  assert.equal((await req('/agency-drive/folders','POST',{name:'Pasta'},'viewer')).status,403);
  assert.equal((await req('/agency-drive/upload-session','POST',{name:'a.png',mime:'image/png',size:0})).status,422);
  assert.equal((await req('/agency-drive/upload-session','POST',{name:'a.png',mime:'image/png',size:10})).status,409);
  assert.equal((await req('/agency-drive/files/bad id!','DELETE')).status,422);
  assert.equal((await req('/attachments/'+randomUUID()+'/copy-to-drive','POST',{},'viewer')).status,403);
  assert.equal((await req('/attachments/'+randomUUID()+'/copy-to-drive','POST',{})).status,404);
  assert.equal((await req('/integrations/google/agency-drive','DELETE')).status,200);
  const entries=['GOOGLE_DRIVE_CLIENT_ID','GOOGLE_DRIVE_CLIENT_SECRET','GOOGLE_OAUTH_REDIRECT_URI'];
  const previous=entries.map(key=>process.env[key]);
  try{
   process.env.GOOGLE_DRIVE_CLIENT_ID='drive-test-client';
   process.env.GOOGLE_DRIVE_CLIENT_SECRET='drive-test-secret';
   process.env.GOOGLE_OAUTH_REDIRECT_URI='http://127.0.0.1/api/integrations/google/callback';
   const started=await req('/integrations/google/agency-drive/start','POST',{});
   assert.equal(started.status,200);
   const url=new URL(started.body.url);
   assert.match(url.searchParams.get('scope'),/drive\.file/);
   const callback=await fetch(base+'/integrations/google/callback?error=access_denied&state='+url.searchParams.get('state'),{headers:{Cookie:jar.admin},redirect:'manual'});
   assert.match(callback.headers.get('location'),/google=cancelled$/);
  }finally{
   entries.forEach((key,index)=>{if(previous[index]===undefined)delete process.env[key];else process.env[key]=previous[index];});
  }
 });
 await t.test('Social Meta: OAuth com estado de uso único, ativos por cliente e nenhum token exposto',async()=>{
  const cfg=await req('/social/config');assert.equal(cfg.status,200);assert.equal(cfg.body.meta.configured,false);
  assert.equal((await req('/social/oauth/meta/start','POST',{clientId:client.id,mode:'meta'})).status,503);
  assert.equal((await req('/social/oauth/meta/start','POST',{clientId:client.id,mode:'meta'},'viewer')).status,403);
  const env={META_APP_ID:'111',META_APP_SECRET:'app-secret-test',META_CONFIG_ID:'222',META_REDIRECT_URI:'http://127.0.0.1/api/social/oauth/meta/callback'};
  const previous=Object.fromEntries(Object.keys(env).map(k=>[k,process.env[k]]));
  const realFetch=globalThis.fetch,calls=[];
  const json=(b,status=200)=>new Response(JSON.stringify(b),{status,headers:{'content-type':'application/json'}});
  globalThis.fetch=async(input,init)=>{
   const url=String(input instanceof URL?input.href:input?.url||input);
   if(!url.startsWith('https://graph.facebook.com/'))return realFetch(input,init);
   const u=new URL(url);calls.push(u);const path=u.pathname.replace(/^\/v[\d.]+/,'');
   if(path==='/oauth/access_token')return json(u.searchParams.get('grant_type')==='fb_exchange_token'?{access_token:'LONG-USER-TOKEN',expires_in:5184000}:{access_token:'SHORT-USER-TOKEN',expires_in:3600});
   if(path==='/me/permissions')return json({data:['pages_show_list','business_management','instagram_basic','pages_read_engagement','instagram_content_publish','pages_manage_posts'].map(permission=>({permission,status:'granted'}))});
   if(path==='/me/accounts')return json({data:[{id:'1001',name:'Página QA',access_token:'PAGE-TOKEN-1001',tasks:['CREATE_CONTENT','MANAGE'],instagram_business_account:{id:'17841',username:'qa.instagram',name:'QA IG',followers_count:12}}]});
   if(path==='/me')return json({id:'9001',name:'Pessoa QA'});
   if(path==='/17841/content_publishing_limit')return json({data:[{quota_usage:1,config:{quota_total:100}}]});
   if(path==='/17841')return json({username:'qa.instagram',name:'QA IG',followers_count:15,media_count:3});
   if(path==='/1001')return json({name:'Página QA',followers_count:40});
   return json({error:{message:'não simulado',code:100}},400);
  };
  const connect=async clientId=>{
   const started=await req('/social/oauth/meta/start','POST',{clientId,mode:'meta'});assert.equal(started.status,200,JSON.stringify(started.body));
   const url=new URL(started.body.url);assert.equal(url.hostname,'www.facebook.com');assert.equal(url.searchParams.get('config_id'),'222');
   return url.searchParams.get('state');
  };
  const callback=(state,who='admin')=>fetch(base+'/social/oauth/meta/callback?code=CODE&state='+state,{headers:{Cookie:jar[who]},redirect:'manual'}).then(r=>r.headers.get('location'));
  try{
   Object.assign(process.env,env);
   const state=await connect(client.id);
   assert.match(await callback(state,'member'),/meta=invalid$/);
   const location=await callback(state);
   assert.match(location,/meta=connected&conexao=/);
   assert.match(await callback(state),/meta=invalid$/);
   const connId=new URLSearchParams(location.split('?')[1]).get('conexao');
   const stored=(await pool.query('SELECT token_cipher,assets::text AS assets FROM social_connections WHERE id=$1',[connId])).rows[0];
   assert.ok(stored.token_cipher&&!stored.token_cipher.includes('LONG-USER-TOKEN'));assert.ok(!stored.assets.includes('PAGE-TOKEN-1001'));
   const assets=await req('/social/connections/'+connId+'/assets');
   assert.equal(assets.status,200);assert.equal(assets.body.assets[0].instagram.username,'qa.instagram');assert.ok(!JSON.stringify(assets.body).includes('TOKEN'));
   assert.equal((await req('/social/connections/'+connId+'/assets',undefined,undefined,'member')).status,403);
   assert.equal((await req('/social/accounts','POST',{connectionId:connId,items:[{network:'Facebook',id:'555'}]})).status,422);
   const linked=await req('/social/accounts','POST',{connectionId:connId,items:[{network:'Instagram',id:'17841'},{network:'Facebook',id:'1001'}]});
   assert.equal(linked.status,201,JSON.stringify(linked.body));assert.equal(linked.body.length,2);assert.ok(!JSON.stringify(linked.body).includes('TOKEN'));
   const other=await create('clients',{title:'Outro cliente Social QA',status:'Ativo'});
   const location2=await callback(await connect(other.id));
   const conn2=new URLSearchParams(location2.split('?')[1]).get('conexao');
   assert.equal((await req('/social/accounts','POST',{connectionId:conn2,items:[{network:'Instagram',id:'17841'}]})).status,409);
   const ig=linked.body.find(a=>a.network==='Instagram'),page=linked.body.find(a=>a.network==='Facebook');
   const checked=await req('/social/accounts/'+ig.id+'/check','POST',{});
   assert.equal(checked.status,200,JSON.stringify(checked.body));assert.equal(checked.body.status,'Conectada');assert.equal(checked.body.capabilities.publish,true);assert.equal(checked.body.capabilities.followers,15);
   const pageCall=calls.find(u=>u.pathname.endsWith('/17841'));assert.equal(pageCall.searchParams.get('access_token'),'PAGE-TOKEN-1001');assert.ok(pageCall.searchParams.get('appsecret_proof'));
   const list=await req('/social/accounts?clientId='+client.id);assert.equal(list.status,200);assert.equal(list.body.length,2);assert.ok(!JSON.stringify(list.body).includes('TOKEN'));
   assert.equal((await req('/social/accounts/'+page.id,'DELETE',undefined,'viewer')).status,403);
   assert.equal((await req('/social/accounts/'+page.id,'DELETE')).status,200);
   assert.equal((await req('/social/accounts?clientId='+client.id)).body.length,1);
   const sign=payload=>{const body=Buffer.from(JSON.stringify(payload)).toString('base64url');return createHmac('sha256','app-secret-test').update(body).digest('base64url')+'.'+body;};
   const form=(path,value)=>fetch(base+path,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({signed_request:value})});
   assert.equal((await form('/social/meta/deauthorize','x.y')).status,400);
   assert.equal((await form('/social/meta/deauthorize',sign({algorithm:'HMAC-SHA256',user_id:'9001'}))).status,200);
   assert.equal((await req('/social/accounts?clientId='+client.id)).body[0].status,'Reconectar');
   const deletion=await form('/social/meta/data-deletion',sign({algorithm:'HMAC-SHA256',user_id:'9001'}));
   assert.equal(deletion.status,200);const receipt=await deletion.json();assert.ok(receipt.confirmation_code&&receipt.url.includes(receipt.confirmation_code));
   const status=await fetch(base+'/public/social/deletion/'+receipt.confirmation_code).then(r=>r.json());assert.equal(status.status,'Concluída');
   assert.equal((await req('/social/accounts?clientId='+client.id)).body.length,0);
   assert.equal((await pool.query("SELECT count(*)::int n FROM social_connections WHERE external_user_id='9001'")).rows[0].n,0);
  }finally{
   globalThis.fetch=realFetch;
   for(const [k,v] of Object.entries(previous)){if(v===undefined)delete process.env[k];else process.env[k]=v;}
  }
 });
 await t.test('Social: publica por destino, não repete envio incerto, mede e modera comentários',{timeout:60000},async()=>{
  const {sealSecret}=await import('../server/secretStore.js');
  const {runSocialPublications}=await import('../server/socialPublishing.js');
  const {runSocialMetrics}=await import('../server/socialInsights.js');
  const env={META_APP_ID:'111',META_APP_SECRET:'app-secret-test',META_CONFIG_ID:'222',META_REDIRECT_URI:'http://127.0.0.1/api/social/oauth/meta/callback',PUBLIC_ORIGIN:'https://social.example.test',META_WEBHOOK_VERIFY_TOKEN:'verificacao-teste'};
  const previous=Object.fromEntries(Object.keys(env).map(k=>[k,process.env[k]])),realFetch=globalThis.fetch;
  const json=(b,status=200)=>new Response(JSON.stringify(b),{status,headers:{'content-type':'application/json'}});
  let limited=false,calls=[],publish=()=>json({id:'17999'}),statusCode='FINISHED',feed=()=>json({id:'1001_55'}),mediaCreate=n=>json({id:'90'+n});
  globalThis.fetch=async(input,init={})=>{
   const url=String(input instanceof URL?input.href:input?.url||input);
   if(!url.startsWith('https://graph.facebook.com/'))return realFetch(input,init);
   const u=new URL(url),path=u.pathname.replace(/^\/v[\d.]+/,''),method=init.method||'GET',params=method==='POST'?Object.fromEntries(new URLSearchParams(String(init.body))):Object.fromEntries(u.searchParams);
   calls.push({path,method,params});
   if(method==='POST'&&path==='/17841/media')return mediaCreate(calls.filter(c=>c.path==='/17841/media').length);
   if(method==='POST'&&path==='/17841/media_publish')return publish();
   if(method==='POST'&&path==='/1001/feed')return feed();
   if(method==='POST'&&path==='/1001/photos')return json({id:'700'});
   if(method==='POST'&&path==='/1001/subscribed_apps')return json({success:true});
   if(/^\/90\d+$/.test(path))return json({status_code:statusCode});
   if(path==='/17999')return json({permalink:'https://www.instagram.com/p/teste/'});
   if(path==='/1001_55')return json({permalink_url:'/1001/posts/55'});
   if(path==='/17999/comments'&&method==='POST')return json({id:'300'});
   if(path==='/17999/comments')return json({data:[{id:'400',text:'Comentário de teste',username:'pessoa.teste',timestamp:'2026-12-02T10:00:00+0000',hidden:false,like_count:0,replies:{data:[{id:'401',text:'Resposta',username:'qa.instagram',timestamp:'2026-12-02T10:05:00+0000'}]}}]});
   if(path==='/400/replies'||path==='/400')return json({success:true});
   if(path==='/17841')return json({followers_count:15,media_count:3});
   if(path==='/17841/stories')return json({data:[{id:'6001',media_type:'IMAGE',permalink:'https://www.instagram.com/stories/x/',timestamp:new Date(Date.now()-3600000).toISOString()}]});
   if(path==='/17841/media')return json({data:[{id:'5001',caption:'Feita fora do sistema',media_type:'VIDEO',media_product_type:'REELS',permalink:'https://www.instagram.com/reel/fora/',timestamp:new Date(Date.now()-2*86400000).toISOString(),like_count:7,comments_count:0},{id:'17999',caption:'Do sistema',media_type:'IMAGE',media_product_type:'FEED',timestamp:new Date(Date.now()-86400000).toISOString()}]});
   if(path==='/1001/published_posts')return json({data:[{id:'1001_55',message:'Postagem da Página',created_time:new Date(Date.now()-86400000).toISOString(),permalink_url:'https://www.facebook.com/1001/posts/55',reactions:{summary:{total_count:3}},comments:{summary:{total_count:0}}}]});
   if(path==='/1001')return json({followers_count:40});
   if(path==='/5001/comments')return json({data:[{id:'450',text:'Em postagem de fora',username:'pessoa.teste',timestamp:'2026-12-02T10:00:00+0000'}]});
   if(path.endsWith('/insights')){
    if(limited)return json({error:{message:'limite',code:4}},400);
    if(params.metric.includes(','))return json({error:{message:'conjunto inválido',code:100}},400);
    if(params.breakdown==='follow_type'&&params.metric==='follows_and_unfollows')return json({data:[{name:params.metric,total_value:{breakdowns:[{results:[{dimension_values:['FOLLOWER'],value:4},{dimension_values:['NON_FOLLOWER'],value:1}]}]}}]});
    if(params.breakdown==='age')return json({data:[{name:params.metric,total_value:{breakdowns:[{results:[{dimension_values:['25-34'],value:9}]}]}}]});
    if(params.metric==='reach')return json({data:[{name:'reach',total_value:{value:0}}]});
    if(params.metric==='post_media_view')return json({data:[{name:'post_media_view',values:[{value:12}]}]});
    if(params.metric==='saved')return json({error:{message:'sem permissão',code:10}},400);
    return json({data:[]});
   }
   return json({error:{message:'não simulado '+path,code:100}},400);
  };
  const scopes=['instagram_content_publish','pages_manage_posts','instagram_manage_comments','instagram_manage_insights','pages_manage_metadata'];
  const admin=(await pool.query("SELECT id FROM users WHERE role='admin' LIMIT 1")).rows[0].id;
  const cli=await create('clients',{title:'Cliente publicação QA',status:'Ativo'}),other=await create('clients',{title:'Outro cliente publicação QA',status:'Ativo'});
  const conn=randomUUID();
  await pool.query("INSERT INTO social_connections(id,provider,client_id,external_user_id,name,scopes,created_by) VALUES($1,'meta',$2,'9100','QA',$3,$4)",[conn,cli.id,scopes,admin]);
  const account=async(network,providerId,username)=>{const id=randomUUID();await pool.query("INSERT INTO social_accounts(id,client_id,network,provider_id,name,username,page_id,encrypted_credentials,connection_id,created_by,status) VALUES($1,$2,$3,$4,'QA',$5,'1001',$6,$7,$8,'Conectada')",[id,cli.id,network,providerId,username,JSON.stringify({pageTokenCipher:await sealSecret('PAGE-TOKEN','social:meta:page:1001')}),conn,admin]);return id;};
  const ig=await account('Instagram','17841','qa.instagram'),fb=await account('Facebook','1001','');
  const jpeg=new Uint8Array([0xff,0xd8,0xff,0xe0,1,2,3,4,5,6,7,8]),png=new Uint8Array([137,80,78,71,13,10,26,10,0,0,0,0]),mp4=new Uint8Array([0,0,0,24,0x66,0x74,0x79,0x70,0x69,0x73,0x6f,0x6d]);
  const upload=async(bytes,type,who='admin',clientId=cli.id)=>{const form=new FormData();form.append('file',new Blob([bytes],{type}),'arquivo');const r=await realFetch(base+'/social/assets/'+clientId,{method:'POST',headers:{Cookie:jar[who]},body:form});return {status:r.status,body:await r.json()};};
  const later=min=>new Date(Date.now()+min*60000).toISOString();
  const post=(body,who='admin')=>req('/social/posts','POST',{clientId:cli.id,accountIds:[ig],caption:'Legenda QA',format:'Automático',media:[],scheduledAt:later(60),...body},who);
  const target=(p,network)=>p.targets.find(t=>t.network===network);
  const makeDue=id=>pool.query("UPDATE social_targets SET scheduled_at=now()-interval '1 minute' WHERE id=$1",[id]);
  const row=async id=>(await pool.query('SELECT * FROM social_targets WHERE id=$1',[id])).rows[0];
  try{
   Object.assign(process.env,env);
   // Mídia: tipo conferido pelo conteúdo, cliente certo e papel de edição.
   const image=await upload(jpeg,'image/jpeg');assert.equal(image.status,201,JSON.stringify(image.body));
   assert.equal((await upload(png,'image/jpeg')).status,422);
   assert.equal((await upload(jpeg,'image/jpeg','viewer')).status,403);
   const image2=(await upload(jpeg,'image/jpeg')).body,pngAsset=(await upload(png,'image/png')).body,video=(await upload(mp4,'video/mp4')).body;
   const foreign=(await upload(jpeg,'image/jpeg','admin',other.id)).body,media=[{id:image.body.id,alt:'Arte de teste'}];
   assert.equal((await req('/social/assets/'+foreign.id,'DELETE')).status,200);
   // Regras por rede e permissões.
   assert.equal((await post({})).status,422);
   assert.equal((await post({media:[{id:pngAsset.id}]})).status,422);
   assert.equal((await post({media:[{id:video.id}],format:'Feed'})).status,422);
   assert.equal((await post({media:[{id:randomUUID()}]})).status,422);
   assert.equal((await post({media,clientId:other.id})).status,422);
   assert.equal((await post({media,scheduledAt:later(-5)})).status,422);
   assert.equal((await post({media},'viewer')).status,403);
   process.env.PUBLIC_ORIGIN='http://127.0.0.1:8089';assert.equal((await post({media})).status,503);process.env.PUBLIC_ORIGIN=env.PUBLIC_ORIGIN;
   // Agendar nas duas redes; a Página recebe só texto e imagem depois da hora.
   const made=await post({media,accountIds:[ig,fb],captions:{[fb]:'Legenda só da Página'},firstComment:'Primeiro comentário',collaborators:['@parceiro.qa']});
   assert.equal(made.status,201,JSON.stringify(made.body));assert.equal(made.body.targets.length,2);assert.ok(made.body.targets.every(x=>x.status==='Agendado'));assert.ok(!JSON.stringify(made.body).includes('TOKEN'));
   assert.equal(scheduleCalls.filter(([kind])=>kind==='create').length,2);assert.equal(scheduleCalls[0][1].timezone,'America/Sao_Paulo');assert.equal(scheduleCalls[0][1].target.topic,'social-publish');
   calls=[];await runSocialPublications();assert.equal(calls.length,0);
   const record=(await req('/records/socialPosts')).body.find(p=>p.id===made.body.id);
   assert.equal((await req('/records/socialPosts/'+record.id,'PUT',{...edit('socialPosts',record,{}),status:'Cancelado'})).status,409);
    assert.equal((await req('/records/socialPosts/'+record.id,'DELETE',{version:record.version})).status,422,'exclusão sem confirmação é recusada');
    const queued=await post({caption:'Publicação agendada para exclusão QA',media});assert.equal(queued.status,201,JSON.stringify(queued.body));
    const queuedRecord=(await req('/records/socialPosts/'+queued.body.id)).body;
    const queuedDelete=await req('/records/socialPosts/'+queued.body.id,'DELETE',{version:queuedRecord.version,confirmed:true});assert.equal(queuedDelete.status,200,JSON.stringify(queuedDelete.body));
    assert.equal((await pool.query('SELECT id FROM m_social_posts WHERE id=$1',[queued.body.id])).rowCount,0);
    assert.equal((await pool.query('SELECT id FROM social_targets WHERE post_id=$1',[queued.body.id])).rowCount,0);
   // Salvar alterações antes do envio atualiza o que será publicado.
   const edited=await post({postId:made.body.id,version:made.body.version,media,accountIds:[ig,fb],caption:'Legenda nova',captions:{[fb]:'Legenda só da Página'},firstComment:'Primeiro comentário',collaborators:['parceiro.qa']});
   assert.equal(edited.status,200,JSON.stringify(edited.body));assert.equal(edited.body.targets.length,2);assert.ok(scheduleCalls.some(([kind])=>kind==='update'));
   assert.equal((await post({postId:made.body.id,version:made.body.version,media})).status,409);
   const igT=target(edited.body,'Instagram'),fbT=target(edited.body,'Facebook');
   assert.equal(await processScheduledTarget(igT.id,new Date(Date.now()+2*60*60*1000).toISOString()),null,'payload de horário desatualizado é descartado');
   const cancelledResponse=await post({caption:'Agendamento cancelado QA',media});assert.equal(cancelledResponse.status,201,JSON.stringify(cancelledResponse.body));
   const cancelled=cancelledResponse.body,cancelledTarget=target(cancelled,'Instagram');
   assert.equal((await req('/social/targets/'+cancelledTarget.id+'/cancel','POST',{})).status,200);
   calls=[];assert.equal(await processScheduledTarget(cancelledTarget.id,cancelledTarget.scheduledAt),null,'entrega após cancelamento não publica');assert.equal(calls.length,0);
   // Envio do Instagram: contêiner, estado, publicação, link e primeiro comentário; o outro destino continua agendado.
   await makeDue(igT.id);calls=[];await runSocialPublications();
   const container=calls.find(c=>c.path==='/17841/media');
   assert.equal(container.params.caption,'Legenda nova');assert.equal(container.params.alt_text,'Arte de teste');assert.equal(container.params.collaborators,'["parceiro.qa"]');assert.ok(container.params.appsecret_proof);
   assert.match(container.params.image_url,/^https:\/\/social\.example\.test\/api\/public\/social\/media\//);
   const bytes=await realFetch(base.replace(/\/api$/,'')+new URL(container.params.image_url).pathname);assert.equal(bytes.status,200);assert.equal(bytes.headers.get('content-type'),'image/jpeg');assert.equal((await bytes.arrayBuffer()).byteLength,jpeg.length);
   assert.equal((await realFetch(base+'/public/social/media/'+'x'.repeat(43))).status,404);
   assert.equal(calls.filter(c=>c.path==='/17841/media_publish').length,1);assert.equal(calls.find(c=>c.path==='/17999/comments').params.message,'Primeiro comentário');
   const half=(await req('/social/posts/'+made.body.id)).body;
   assert.equal(target(half,'Instagram').status,'Publicado');assert.equal(target(half,'Instagram').permalink,'https://www.instagram.com/p/teste/');assert.equal(target(half,'Facebook').status,'Agendado');assert.equal(half.status,'Pronto para conexão');
   calls=[];await runSocialPublications();assert.equal(calls.length,0);
   const now=await req('/social/targets/'+fbT.id+'/publish-now','POST',{});assert.equal(now.status,200,JSON.stringify(now.body));
   assert.equal(target(now.body,'Facebook').permalink,'https://www.facebook.com/1001/posts/55');assert.equal(now.body.status,'Publicado');
   const fbCall=calls.find(c=>c.path==='/1001/feed');assert.equal(fbCall.params.message,'Legenda só da Página');assert.equal(fbCall.params.attached_media,'[{"media_fbid":"700"}]');
   assert.equal((await req('/social/targets/'+fbT.id+'/publish-now','POST',{})).status,409);
   // Resposta 5xx ou sem identificador: resultado incerto, sem repetição automática nem "publicar agora".
   for(const answer of [()=>json({error:{message:'instável',code:2}},500),()=>json({}),()=>{throw new Error('rede');}]){
    publish=answer;const p=(await post({media})).body,id=target(p,'Instagram').id;await makeDue(id);calls=[];
    await runSocialPublications();await runSocialPublications();
    assert.equal((await row(id)).status,'Resultado incerto');assert.equal(calls.filter(c=>c.path==='/17841/media_publish').length,1);
    assert.equal((await req('/social/targets/'+id+'/publish-now','POST',{})).status,409);
    assert.equal((await req('/social/targets/'+id+'/resolve','POST',{outcome:'failed'})).status,200);
    assert.equal((await req('/social/targets/'+id+'/cancel','POST',{})).status,200);
   }
   // Recusa clara da Meta é falha e pode ser tentada de novo por uma pessoa.
   publish=()=>json({error:{message:'Limite diário',code:9}},400);
   const refusedPost=(await post({media})).body,refusedId=target(refusedPost,'Instagram').id;await makeDue(refusedId);await runSocialPublications();
   assert.equal((await row(refusedId)).status,'Falhou');
   // Interrompido depois do envio: ninguém repete.
   await pool.query("UPDATE social_targets SET status='Em processamento',step='publishing',locked_at=now()-interval '10 minutes' WHERE id=$1",[refusedId]);
   calls=[];await runSocialPublications();assert.equal((await row(refusedId)).status,'Resultado incerto');assert.equal(calls.length,0);
   assert.equal((await req('/social/targets/'+refusedId+'/resolve','POST',{outcome:'published'})).body.status,'Publicado');
   // Falha passageira antes do envio volta à fila; duas execuções ao mesmo tempo publicam uma vez só.
   publish=()=>json({id:'17999'});mediaCreate=()=>json({error:{message:'instável',code:2}},500);
   const retry=(await post({media})).body,retryId=target(retry,'Instagram').id;await makeDue(retryId);await runSocialPublications();
   assert.equal((await row(retryId)).status,'Em processamento');
   mediaCreate=n=>json({id:'90'+n});calls=[];await Promise.all([runSocialPublications(),runSocialPublications(),runSocialPublications()]);
   assert.equal((await row(retryId)).status,'Publicado');assert.equal(calls.filter(c=>c.path==='/17841/media_publish').length,1);
   // Carrossel, Reels e publicar agora.
   calls=[];const carousel=await post({media:[{id:image.body.id},{id:image2.id}],scheduledAt:null});
   assert.equal(carousel.status,201,JSON.stringify(carousel.body));assert.equal(carousel.body.status,'Publicado');
   assert.equal(calls.filter(c=>c.params.is_carousel_item==='true').length,2);assert.ok(calls.some(c=>c.params.media_type==='CAROUSEL'&&c.params.children.split(',').length===2));
   calls=[];const reels=await post({media:[{id:video.id}],scheduledAt:null});assert.equal(reels.body.status,'Publicado');assert.ok(calls.some(c=>c.params.media_type==='REELS'&&c.params.video_url));
   // Cancelar e reagendar um destino; horário perdido não sai atrasado.
   const c1=(await post({media})).body,c1t=target(c1,'Instagram').id;
   assert.equal((await req('/social/targets/'+c1t+'/cancel','POST',{},'viewer')).status,403);
   assert.equal((await req('/social/targets/'+c1t+'/cancel','POST',{})).body.status,'Cancelado');
   assert.equal((await req('/social/targets/'+c1t+'/reschedule','POST',{scheduledAt:later(-1)})).status,422);
   assert.equal((await req('/social/targets/'+c1t+'/reschedule','POST',{scheduledAt:later(30)})).body.status,'Pronto para conexão');
   await pool.query("UPDATE social_targets SET scheduled_at=now()-interval '7 hours' WHERE id=$1",[c1t]);calls=[];await runSocialPublications();
   assert.equal((await row(c1t)).status,'Falhou');assert.equal(calls.length,0);
   assert.equal((await req('/social/assets/'+image.body.id,'DELETE')).status,409);
   // Token vencido pede reconexão.
   mediaCreate=()=>json({error:{message:'sessão expirada',code:190}},400);
   const dead=(await post({media})).body;await makeDue(target(dead,'Instagram').id);await runSocialPublications();
   assert.equal((await pool.query('SELECT status FROM social_accounts WHERE id=$1',[ig])).rows[0].status,'Reconectar');
   assert.equal((await post({media})).status,422);
   await pool.query("UPDATE social_accounts SET status='Conectada' WHERE id=$1",[ig]);
   // Métricas: zero é zero, indisponível é nulo.
   await pool.query("UPDATE social_accounts SET metrics_tried_at=now() WHERE id<>$1",[ig]);
   assert.equal((await runSocialMetrics()).collected,1);assert.equal((await runSocialMetrics()).collected,0);
   const metrics=(await req('/social/metrics?accountId='+ig)).body,latest=metrics.series.at(-1).metrics;
   assert.ok(metrics.series.length>=4);assert.equal(latest.followers,15);assert.equal(latest.reach,0);assert.equal(latest.views,null);assert.equal(latest.follows,4);assert.equal(latest.unfollows,1);assert.equal(metrics.insightsGranted,true);
   // Biblioteca: postagem de fora entra uma vez, a do sistema fica ligada, story medido, público por idade.
   const library=(await req('/social/library?accountId='+ig)).body,outside=library.items.find(x=>x.permalink.includes('/reel/fora/'));
   assert.equal(library.items.length,3);assert.equal(outside.kind,'REELS');assert.equal(outside.fromSystem,false);assert.equal(outside.metrics.reach,0);assert.equal(outside.metrics.saved,null);assert.equal(outside.metrics.likes,7);
   assert.equal(library.items.filter(x=>x.fromSystem).length,1);assert.equal(library.items.find(x=>x.kind==='STORY').metrics.reach,0);
   assert.equal(library.audience.data.follower_demographics.age['25-34'],9);assert.equal(library.audience.data.follower_demographics.city,null);assert.equal(library.lastRun.status,'ok');
   assert.equal((await req('/social/items/'+outside.id)).body.series.length,1);assert.equal((await req('/social/items/'+randomUUID())).status,404);
   assert.equal((await req('/social/items/'+outside.id+'/comments')).body.comments[0].text,'Em postagem de fora');
   assert.equal((await req('/social/items/'+outside.id+'/comments/400/delete','POST',{})).status,404);
   const fbSync=await req('/social/accounts/'+fb+'/sync','POST',{});assert.equal(fbSync.status,429);
   await pool.query('UPDATE social_accounts SET metrics_tried_at=NULL WHERE id=$1',[fb]);
   assert.equal((await req('/social/accounts/'+fb+'/sync','POST',{})).status,200);
   const page=(await req('/social/library?accountId='+fb)).body.items[0];assert.equal(page.kind,'PAGE');assert.equal(page.metrics.reactions,3);assert.equal(page.metrics.post_media_view,12);assert.equal(page.metrics.shares,null);
   // Limite de chamadas interrompe sem apagar o que existe.
   limited=true;await pool.query('UPDATE social_accounts SET metrics_tried_at=NULL WHERE id=$1',[ig]);
   assert.equal((await req('/social/accounts/'+ig+'/sync','POST',{})).status,502);limited=false;
   assert.equal((await req('/social/library?accountId='+ig)).body.items.length,3);assert.equal((await req('/social/library?accountId='+ig)).body.lastRun.status,'erro');
   assert.equal((await req('/social/accounts/'+ig+'/sync','POST',{})).status,429);
   assert.equal((await req('/social/accounts/'+ig+'/sync','POST',{},'viewer')).status,403);
   // Webhook: verificação, assinatura e repetição.
   const hook='/social/meta/webhook';
   assert.equal((await realFetch(base+hook+'?hub.mode=subscribe&hub.verify_token=errado&hub.challenge=123')).status,403);
   assert.equal(await (await realFetch(base+hook+'?hub.mode=subscribe&hub.verify_token=verificacao-teste&hub.challenge=123')).text(),'123');
   const payload=JSON.stringify({object:'instagram',entry:[{id:'17841',time:1,changes:[{field:'comments',value:{id:'400',text:'não guardar',media:{id:'17999'}}}]}]});
   const send=signature=>realFetch(base+hook,{method:'POST',headers:{'Content-Type':'application/json','X-Hub-Signature-256':signature},body:payload});
   assert.equal((await send('sha256=00')).status,401);
   const good='sha256='+createHmac('sha256','app-secret-test').update(payload).digest('hex');
   assert.equal((await send(good)).status,200);assert.equal((await send(good)).status,200);
   const events=(await pool.query('SELECT * FROM social_events')).rows;assert.equal(events.length,1);assert.ok(!JSON.stringify(events).includes('não guardar'));
   assert.equal(target((await req('/social/posts/'+made.body.id)).body,'Instagram').unread,1);
   // Comentários só da publicação do destino.
   const list=await req('/social/targets/'+igT.id+'/comments');assert.equal(list.status,200,JSON.stringify(list.body));assert.equal(list.body.canManage,true);assert.equal(list.body.comments[0].replies.length,1);
   assert.equal(target((await req('/social/posts/'+made.body.id)).body,'Instagram').unread,0);
   const action=(path,body={},who='admin')=>req('/social/targets/'+igT.id+'/comments/'+path,'POST',body,who);
   assert.equal((await action('999/delete')).status,404);assert.equal((await action('400/delete',{},'viewer')).status,403);assert.equal((await action('400/reply',{message:' '})).status,422);
   calls=[];assert.equal((await action('400/reply',{message:'Obrigado'})).status,200);assert.equal(calls.find(c=>c.path==='/400/replies').params.message,'Obrigado');
   calls=[];assert.equal((await action('400/hide')).status,200);assert.equal(calls.find(c=>c.path==='/400').params.hide,'true');
   calls=[];assert.equal((await action('400/delete')).status,200);assert.equal(calls.find(c=>c.path==='/400').method,'DELETE');
   const subscribed=await req('/social/accounts/'+fb+'/subscribe','POST',{});assert.equal(subscribed.status,200,JSON.stringify(subscribed.body));assert.equal(subscribed.body.capabilities.webhooks,true);
   // Exclusão de dados na Meta: agendamento cancelado, histórico mantido.
   const pending=(await post({media,accountIds:[fb]})).body;
   const body=Buffer.from(JSON.stringify({algorithm:'HMAC-SHA256',user_id:'9100'})).toString('base64url');
   const deletion=await realFetch(base+'/social/meta/data-deletion',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({signed_request:createHmac('sha256','app-secret-test').update(body).digest('base64url')+'.'+body})});
   assert.equal(deletion.status,200);assert.equal((await row(target(pending,'Facebook').id)).status,'Cancelado');assert.equal((await row(fbT.id)).status,'Publicado');
  }finally{
   globalThis.fetch=realFetch;
   // Os demais testes partem de um Social sem publicações.
   await pool.query('DELETE FROM social_metrics');await pool.query('DELETE FROM social_targets');await pool.query('DELETE FROM m_social_posts WHERE client_id=$1',[cli.id]);
   for(const [k,v] of Object.entries(previous)){if(v===undefined)delete process.env[k];else process.env[k]=v;}
  }
 });
 await t.test('Social: login do próprio Instagram conecta, publica, renova e recusa o que não é do cliente',{timeout:30000},async()=>{
  const {refreshInstagramTokens}=await import('../server/socialInstagram.js');
  const env={INSTAGRAM_APP_ID:'555',INSTAGRAM_APP_SECRET:'ig-secret-test',PUBLIC_ORIGIN:'https://social.example.test'};
  const previous=Object.fromEntries(Object.keys(env).map(k=>[k,process.env[k]])),realFetch=globalThis.fetch,calls=[];
  const json=(b,status=200)=>new Response(JSON.stringify(b),{status,headers:{'content-type':'application/json'}});
  let permissions='instagram_business_basic,instagram_business_content_publish,instagram_business_manage_comments',refresh=()=>json({access_token:'IG-RENOVADO',expires_in:5184000});
  globalThis.fetch=async(input,init={})=>{
   const url=String(input instanceof URL?input.href:input?.url||input);
   if(!/^https:\/\/(graph|api)\.instagram\.com\//.test(url)){assert.ok(!url.startsWith('https://graph.facebook.com/'),'não pode usar o servidor do Facebook');return realFetch(input,init);}
   const u=new URL(url),path=u.pathname.replace(/^\/v[\d.]+/,''),params=init.method==='POST'?Object.fromEntries(new URLSearchParams(String(init.body))):Object.fromEntries(u.searchParams);
   calls.push({host:u.hostname,path,params});
   if(path==='/oauth/access_token')return json({data:[{access_token:'IG-CURTO',user_id:'777',permissions}]});
   if(path==='/access_token')return json({access_token:'IG-LONGO',expires_in:5184000});
   if(path==='/refresh_access_token')return refresh();
   if(path==='/me')return json({user_id:'17850',username:'cliente.ig',name:'Cliente IG'});
   if(path==='/17850/media')return json({id:'901'});
   if(path==='/901')return json({status_code:'FINISHED'});
   if(path==='/17850/media_publish')return json({id:'9100'});
   if(path==='/9100')return json({permalink:'https://www.instagram.com/p/ig/'});
   if(path==='/17850/subscribed_apps')return json({success:true});
   if(path==='/17850/content_publishing_limit')return json({data:[{quota_usage:0,config:{quota_total:100}}]});
   if(path==='/17850')return json({username:'cliente.ig',followers_count:9,media_count:1});
   return json({error:{message:'não simulado',code:100}},400);
  };
  const cli=await create('clients',{title:'Cliente login Instagram QA',status:'Ativo'}),other=await create('clients',{title:'Outro login Instagram QA',status:'Ativo'});
  const start=async(id,who='admin')=>{const r=await req('/social/oauth/instagram/start','POST',{clientId:id},who);return r.status===200?new URL(r.body.url):r.status;};
  const back=(query,who='admin')=>realFetch(base+'/social/oauth/instagram/callback?'+query,{headers:{Cookie:jar[who]},redirect:'manual'}).then(r=>r.headers.get('location'));
  try{
   for(const k of Object.keys(env))delete process.env[k];
   assert.equal(await start(cli.id),503);
   Object.assign(process.env,env);
   assert.equal(await start(cli.id,'viewer'),403);assert.equal(await start(randomUUID()),404);
   const url=await start(cli.id);
   assert.equal(url.origin+url.pathname,'https://www.instagram.com/oauth/authorize');assert.equal(url.searchParams.get('client_id'),'555');assert.equal(url.searchParams.get('force_reauth'),'true');
   assert.equal(url.searchParams.get('redirect_uri'),'https://social.example.test/api/social/oauth/instagram/callback');
   const state=url.searchParams.get('state');
   assert.match(await back('code=C&state='+state,'member'),/meta=invalid$/);
   assert.match(await back('code=C&state='+state),/meta=instagram$/);
   assert.match(await back('code=C&state='+state),/meta=invalid$/);
   assert.match(await back('error=access_denied&state='+(await start(cli.id)).searchParams.get('state')),/meta=cancelled$/);
   const list=(await req('/social/accounts?clientId='+cli.id)).body;assert.equal(list.length,1);assert.equal(list[0].username,'cliente.ig');assert.equal(list[0].login,'instagram');assert.ok(!JSON.stringify(list).includes('IG-LONGO'));
   assert.ok(!JSON.stringify((await pool.query('SELECT * FROM social_accounts WHERE id=$1',[list[0].id])).rows).includes('IG-LONGO'));
   assert.match(await back('code=C&state='+(await start(other.id)).searchParams.get('state')),/meta=taken$/);
   assert.match(await back('code=C&state='+(await start(cli.id)).searchParams.get('state')),/meta=instagram$/);
   assert.equal((await req('/social/accounts?clientId='+cli.id)).body.length,1);
   permissions='';assert.match(await back('code=C&state='+(await start(cli.id)).searchParams.get('state')),/meta=scope$/);
   const checked=await req('/social/accounts/'+list[0].id+'/check','POST',{});assert.equal(checked.body.status,'Conectada',JSON.stringify(checked.body));assert.equal(checked.body.capabilities.publish,true);assert.equal(checked.body.capabilities.insights,false);
   assert.equal((await req('/social/accounts/'+list[0].id+'/subscribe','POST',{})).status,200);assert.equal(calls.find(c=>c.path==='/17850/subscribed_apps').params.subscribed_fields,'comments');
   const form=new FormData();form.append('file',new Blob([new Uint8Array([0xff,0xd8,0xff,0xe0,1,2,3,4,5,6,7,8])],{type:'image/jpeg'}),'a.jpg');
   const asset=await (await realFetch(base+'/social/assets/'+cli.id,{method:'POST',headers:{Cookie:jar.admin},body:form})).json();
   const made=await req('/social/posts','POST',{clientId:cli.id,accountIds:[list[0].id],caption:'IG próprio',media:[{id:asset.id}],scheduledAt:null});
   assert.equal(made.status,201,JSON.stringify(made.body));assert.equal(made.body.targets[0].status,'Publicado',JSON.stringify(made.body));
   const container=calls.find(c=>c.path==='/17850/media');assert.equal(container.host,'graph.instagram.com');assert.equal(container.params.access_token,'IG-LONGO');assert.equal(container.params.appsecret_proof,undefined);
   await pool.query("UPDATE social_connections SET expires_at=now()+interval '5 days',updated_at=now()-interval '1 day' WHERE provider='instagram'");
   assert.equal((await refreshInstagramTokens()).refreshed,1);assert.equal((await refreshInstagramTokens()).refreshed,0);
   refresh=()=>json({error:{message:'venceu',code:190}},400);
   await pool.query("UPDATE social_connections SET expires_at=now()+interval '5 days',updated_at=now()-interval '1 day' WHERE provider='instagram'");
   await refreshInstagramTokens();assert.equal((await req('/social/accounts?clientId='+cli.id)).body[0].status,'Reconectar');
   const body=Buffer.from(JSON.stringify({algorithm:'HMAC-SHA256',user_id:'777'})).toString('base64url');
   const gone=await realFetch(base+'/social/meta/data-deletion',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({signed_request:createHmac('sha256','ig-secret-test').update(body).digest('base64url')+'.'+body})});
   assert.equal(gone.status,200);assert.equal((await req('/social/accounts?clientId='+cli.id)).body.length,0);
  }finally{
   globalThis.fetch=realFetch;
   await pool.query('DELETE FROM social_targets');await pool.query('DELETE FROM m_social_posts WHERE client_id=$1',[cli.id]);
   for(const [k,v] of Object.entries(previous)){if(v===undefined)delete process.env[k];else process.env[k]=v;}
  }
 });
 await t.test('Social: login unificado liga o Instagram compartilhado, sem Página e sem expor token',async()=>{
  const env={META_APP_ID:'111',META_APP_SECRET:'app-secret-test',META_CONFIG_ID:'222',META_REDIRECT_URI:'https://social.example.test/api/social/oauth/meta/callback',INSTAGRAM_CONFIG_ID:'333',PUBLIC_ORIGIN:'https://social.example.test'};
  const previous=Object.fromEntries(Object.keys(env).map(k=>[k,process.env[k]])),realFetch=globalThis.fetch,calls=[];
  const json=(b,status=200)=>new Response(JSON.stringify(b),{status,headers:{'content-type':'application/json'}});
  let scopes=['instagram_basic','instagram_content_publish','instagram_manage_comments'];
  globalThis.fetch=async(input,init={})=>{
   const url=String(input instanceof URL?input.href:input?.url||input);if(!url.startsWith('https://graph.facebook.com/'))return realFetch(input,init);
   const u=new URL(url),path=u.pathname.replace(/^\/v[\d.]+/,''),params=init.method==='POST'?Object.fromEntries(new URLSearchParams(String(init.body))):Object.fromEntries(u.searchParams);calls.push({path,params});
   if(path==='/oauth/access_token')return json({access_token:'SUAT-TOKEN'});
   if(path==='/debug_token')return json({data:{scopes,expires_at:0}});
   if(path==='/me')return json({client_business_id:'8800',id:'1'});
   if(path==='/me/assigned_instagram_accounts')return json({data:[{id:'17860',username:'cliente.unificado'}]});
   if(path==='/17860/subscribed_apps')return json({success:true});
   return json({error:{message:'não simulado',code:100}},400);
  };
  const cli=await create('clients',{title:'Cliente login unificado QA',status:'Ativo'});
  const start=async()=>new URL((await req('/social/oauth/instagram/start','POST',{clientId:cli.id})).body.url);
  const back=state=>realFetch(base+'/social/oauth/instagram/callback?code=C&state='+state,{headers:{Cookie:jar.admin},redirect:'manual'}).then(r=>r.headers.get('location'));
  try{
   Object.assign(process.env,env);
   const url=await start();assert.equal(url.hostname,'www.facebook.com');assert.equal(url.searchParams.get('config_id'),'333');assert.equal(url.searchParams.get('prompt'),'login');
   const location=await back(url.searchParams.get('state'));assert.match(location,/meta=connected&conexao=/);
   assert.equal(calls.find(c=>c.path==='/oauth/access_token').params.redirect_uri,url.searchParams.get('redirect_uri'));
   const id=new URLSearchParams(location.split('?')[1]).get('conexao'),found=await req('/social/connections/'+id+'/assets');
   assert.equal(found.body.assets[0].kind,'instagram');assert.deepEqual(found.body.connection.missingScopes,['instagram_manage_insights']);assert.ok(!JSON.stringify(found.body).includes('SUAT'));
   assert.equal((await req('/social/accounts','POST',{connectionId:id,items:[{network:'Facebook',id:'17860'}]})).status,422);
   const linked=await req('/social/accounts','POST',{connectionId:id,items:[{network:'Instagram',id:'17860'}]});assert.equal(linked.status,201,JSON.stringify(linked.body));assert.equal(linked.body[0].username,'cliente.unificado');assert.equal(linked.body[0].ownLogin,true);assert.ok(!JSON.stringify(linked.body).includes('SUAT'));
   assert.ok(!JSON.stringify((await pool.query('SELECT * FROM social_connections WHERE id=$1',[id])).rows).includes('SUAT'));
   assert.equal((await req('/social/accounts/'+linked.body[0].id+'/subscribe','POST',{})).status,200);
   const sub=calls.find(c=>c.path==='/17860/subscribed_apps');assert.equal(sub.params.subscribed_fields,'comments');assert.equal(sub.params.access_token,'SUAT-TOKEN');assert.ok(sub.params.appsecret_proof);
   scopes=[];assert.match(await back((await start()).searchParams.get('state')),/meta=scope$/);
   assert.equal((await req('/social/accounts/'+linked.body[0].id,'DELETE')).status,200);
  }finally{globalThis.fetch=realFetch;for(const [k,v] of Object.entries(previous)){if(v===undefined)delete process.env[k];else process.env[k]=v;}}
 });
 await t.test('assinatura pessoal aceita estilos e imagem privada sem exposição na equipe',async()=>{
  const image='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a1N8AAAAASUVORK5CYII=';
  const base={name:member.name,email:member.email};
  for(const signatureStyle of ['Elegante','Fluida','Manuscrita','Descontraída','Clássica','Inicial e sobrenome','Simples'])assert.equal((await req('/auth/profile','PATCH',{...base,signatureStyle},'member')).status,200);
  assert.equal((await req('/auth/profile','PATCH',{...base,signatureStyle:'Personalizada',signatureDataUrl:image},'member')).status,200);
  assert.equal((await req('/auth/me','GET',undefined,'member')).body.signatureDataUrl,image);
  assert.equal((await req('/auth/login','POST',{email:member.email,password:'Membro-Local-12345'},'signature-member')).body.signatureDataUrl,image);
  assert.notEqual((await req('/auth/me')).body.signatureDataUrl,image);
  assert.ok(!(await req('/bootstrap')).body.users.some(u=>Object.hasOwn(u,'signatureDataUrl')));
  assert.doesNotMatch(JSON.stringify((await req('/audit')).body),/iVBORw0KGgoAAAANS/);
  assert.equal((await req('/auth/profile','PATCH',{...base,signatureStyle:'Personalizada',signatureDataUrl:'https://example.test/signature.png'},'member')).status,422);
  assert.equal((await req('/auth/profile','PATCH',{...base,signatureStyle:'Personalizada',signatureDataUrl:''},'member')).status,422);
  assert.equal((await req('/auth/profile','PATCH',{...base,signatureStyle:'Elegante',signatureDataUrl:''},'member')).status,200);
  assert.equal((await req('/auth/me','GET',undefined,'member')).body.signatureDataUrl,'');
 });
 await t.test('datas especiais são persistentes e versionadas, com proteção por capacidade', async () => {
  const input = {title:'Data editorial de QA',date:'2026-11-18',repeat:'Anual',repeatUntil:'2028-11-18',notes:'Observação interna'};
  assert.equal((await req('/records/specialDates','POST',input,'viewer')).status,403);
  assert.equal((await req('/records/specialDates','GET',undefined,'anon')).status,401);
  assert.equal((await req('/records/specialDates','POST',{...input,repeatUntil:'2026-11-17'})).status,422);
  assert.equal((await req('/records/specialDates','POST',{...input,date:'2026-02-29'})).status,422);
  const item = await create('specialDates',input);
  const boot = await req('/bootstrap','GET',undefined,'viewer');
  assert.ok(boot.body.records.specialDates.some(d => d.id === item.id && d.repeatUntil === input.repeatUntil));
  const scoped = (await req('/users','POST',{name:'Calendário sem acesso',email:'no-calendar@example.test',password:'Calendario-Teste-12345',role:'member'})).body;
  assert.equal((await req('/users/'+scoped.id,'PATCH',{permissions:['production']})).status,200);
  await req('/auth/login','POST',{email:scoped.email,password:'Calendario-Teste-12345'},'no-holidays');
  assert.equal((await req('/records/specialDates','GET',undefined,'no-holidays')).status,403);
  assert.deepEqual((await req('/bootstrap','GET',undefined,'no-holidays')).body.records.specialDates,[]);
  const changed = await req('/records/specialDates/'+item.id,'PUT',edit('specialDates',item,{notes:'Alterada'}));
  assert.equal(changed.status,200);
  assert.equal((await req('/records/specialDates/'+item.id,'DELETE',{version:item.version})).status,409);
  assert.equal((await req('/records/specialDates/'+item.id,'DELETE',{version:changed.body.version})).status,200);
  assert.equal((await req('/records/specialDates/'+item.id)).status,404);
 });
 await t.test('membro não acessa financeiro nem administração',async()=>{assert.equal((await req('/records/transactions','GET',undefined,'member')).status,403);assert.equal((await req('/audit','GET',undefined,'member')).status,403);assert.equal((await req('/settings/agency','PUT',{name:'Ataque',timezone:'America/Sao_Paulo'},'member')).status,403);});
 await t.test('primeiros passos projeta fatos apenas ao administrador e valida logo seguro',async()=>{
  const admin=await req('/bootstrap');assert.equal(admin.status,200);assert.deepEqual(admin.body.onboardingFacts,{portal:false,social:false,post:false});
  assert.equal((await req('/bootstrap','GET',undefined,'member')).body.onboardingFacts,null);
  const agency=admin.body.settings.agency;
  assert.equal((await req('/settings/agency','PUT',{...agency,logoDataUrl:'data:image/svg+xml;base64,PHN2Zz4='})).status,422);
  assert.equal((await req('/settings/agency','PUT',{...agency,logoDataUrl:'data:image/png;base64,AA=='})).status,200);
  assert.equal((await req('/bootstrap')).body.settings.agency.logoDataUrl,'data:image/png;base64,AA==');
  assert.equal((await req('/settings/agency','PUT',agency)).status,200);
 });
 await t.test('perfil pessoal salva dados próprios e exige senha para trocar e-mail',async()=>{
  const me=(await req('/auth/me','GET',undefined,'member')).body;
  const body={name:me.name,email:me.email,phone:'1111',jobTitle:'Marketing'};
  assert.equal((await req('/auth/profile','PATCH',body,'member')).status,200);
  assert.equal((await req('/auth/me','GET',undefined,'member')).body.jobTitle,'Marketing');
  assert.equal((await req('/auth/profile','PATCH',{...body,email:'outro@example.test'},'member')).status,403);
  assert.equal((await req('/auth/profile','PATCH',{...body,role:'admin'},'member')).status,422);
  assert.equal((await req('/auth/me','GET',undefined,'member')).body.role,'member');
 });
 await t.test('notificações isolam usuários, persistem preferências e respeitam desligamento',async()=>{
  const admin=(await req('/auth/me')).body;const ownId=randomUUID(),otherId=randomUUID();
  await pool.query('INSERT INTO notifications(id,user_id,title,href) VALUES($1,$2,$3,$4),($5,$6,$7,$4)',[ownId,admin.id,'Própria','/app',otherId,member.id,'De outro usuário']);
  assert.equal((await req('/notifications/preferences','PUT',{'task.assigned':false})).status,200);
  assert.equal((await req('/notifications/preferences')).body['task.assigned'],false);
  assert.equal((await req('/notifications/preferences','PUT',{'unknown':false})).status,422);
  assert.equal((await req('/notifications/preferences','GET',undefined,'member')).body['task.assigned'],undefined);
  const {notify}=await import('../server/records.js');const before=Number((await pool.query('SELECT count(*) FROM notifications WHERE user_id=$1',[admin.id])).rows[0].count);
  await notify(pool,admin.id,'Você é responsável: teste desligado','/app/demandas');assert.equal(Number((await pool.query('SELECT count(*) FROM notifications WHERE user_id=$1',[admin.id])).rows[0].count),before);
  await req('/notifications/preferences','PUT',{'task.assigned':true});await notify(pool,admin.id,'Você é responsável: teste ligado','/app/demandas');assert.equal(Number((await pool.query('SELECT count(*) FROM notifications WHERE user_id=$1',[admin.id])).rows[0].count),before+1);
  assert.equal((await req('/notifications/read','POST',{ids:[ownId,otherId]})).status,200);
  assert.ok((await pool.query('SELECT read_at FROM notifications WHERE id=$1',[ownId])).rows[0].read_at);assert.equal((await pool.query('SELECT read_at FROM notifications WHERE id=$1',[otherId])).rows[0].read_at,null);
  await req('/notifications/read','POST',{ids:[ownId],read:false});assert.equal((await pool.query('SELECT read_at FROM notifications WHERE id=$1',[ownId])).rows[0].read_at,null);
  assert.equal((await req('/notifications','DELETE',{})).status,422);await req('/notifications','DELETE',{ids:[ownId,otherId]});assert.equal((await pool.query('SELECT id FROM notifications WHERE id=$1',[ownId])).rowCount,0);assert.equal((await pool.query('SELECT id FROM notifications WHERE id=$1',[otherId])).rowCount,1);
 });
 await t.test('resumo e leitura de chat respeitam participação e contagem real',async()=>{
  const conversation=await create('conversations',{title:'Chat de auditoria',members:[member.id]});
  assert.equal((await req('/conversations/'+conversation.id+'/messages','POST',{body:'Olá equipe'})).status,201);
  let summary=(await req('/conversations/summary','GET',undefined,'member')).body;assert.equal(summary.find(c=>c.id===conversation.id).unreadCount,1);assert.equal(summary.find(c=>c.id===conversation.id).lastBody,'Olá equipe');
  assert.equal((await req('/conversations/'+conversation.id+'/read','POST',{},'member')).status,200);summary=(await req('/conversations/summary','GET',undefined,'member')).body;assert.equal(summary.find(c=>c.id===conversation.id).unreadCount,0);
  assert.equal((await req('/conversations/'+conversation.id+'/read','POST',{},'viewer')).status,404);
  assert.equal((await req('/conversations/summary','GET',undefined,'viewer')).body.some(c=>c.id===conversation.id),false);
 });
 await t.test('conversa longa entrega as mil mensagens mais recentes em ordem cronológica',async()=>{
  const conversation=await create('conversations',{title:'Histórico longo de teste',members:[member.id]});
  const admin=(await req('/auth/me')).body;
  await pool.query("INSERT INTO messages(id,conversation_id,user_id,body,created_at) SELECT gen_random_uuid(),$1,$2,'mensagem-'||n,timestamptz '2026-01-01' + n*interval '1 second' FROM generate_series(1,1005) n",[conversation.id,admin.id]);
  const response=await req('/conversations/'+conversation.id+'/messages');
  assert.equal(response.status,200);assert.equal(response.body.length,1000);assert.equal(response.body[0].body,'mensagem-6');assert.equal(response.body.at(-1).body,'mensagem-1005');
  assert.equal((await req('/conversations/'+conversation.id+'/messages','GET',undefined,'viewer')).status,404);
 });
 await t.test('ativação comercial respeita opções e não duplica quadro ao repetir',async()=>{
  const contract=await create('contracts',{title:'Contrato opções fictício',clientId:client.id,status:'Assinado externamente',signedDate:'2026-11-11',signedUrl:'https://example.test/assinado',amount:10});
  const first=await req('/contracts/'+contract.id+'/activate','POST',{createProject:false,createRevenue:false,createBoard:true});
  assert.equal(first.status,200,JSON.stringify(first.body));assert.equal(first.body.projectId,null);assert.equal(first.body.transactionId,null);assert.ok(first.body.boardId);
  const again=await req('/contracts/'+contract.id+'/activate','POST',{createProject:true,createRevenue:true,createBoard:true});assert.deepEqual(again.body,first.body);
 });
 await t.test('perfil de leitura não altera registros',async()=>assert.equal((await req('/records/clients','POST',{title:'Bloqueado',status:'Ativo'},'viewer')).status,403));
 await t.test('nota pessoal não aparece nem abre para outra pessoa',async()=>{const note=await create('notes',{title:'Nota privada',scope:'Pessoal',content:'Privado'});assert.ok(!(await req('/records/notes','GET',undefined,'member')).body.some(x=>x.id===note.id));assert.equal((await req('/records/notes/'+note.id+'/detail','GET',undefined,'member')).status,404);});
 await t.test('contato financeiro persiste, restringe acesso e protege vínculo de lançamento',async()=>{
  const contact=await create('financeContacts',{title:'Fornecedor QA financeiro',type:'Pagamento',status:'Ativo',email:'fornecedor@example.test',monthlyFee:200.01,paymentDay:15,pix:'qa@example.test'});
  assert.equal((await req('/records/financeContacts/'+contact.id)).body.monthlyFee,200.01);
  assert.equal((await req('/records/financeContacts','GET',undefined,'member')).status,403);
  assert.equal((await req('/bootstrap','GET',undefined,'member')).body.records.financeContacts.length,0);
  assert.equal((await req('/records/financeContacts','POST',{title:'Inválido',type:'Pagamento',status:'Ativo',paymentDay:2.5})).status,422);
  const changed=await req('/records/financeContacts/'+contact.id,'PUT',edit('financeContacts',contact,{notes:'Dados conferidos'}));assert.equal(changed.status,200);
  assert.equal((await req('/records/financeContacts/'+contact.id,'PUT',edit('financeContacts',contact,{title:'Alteração antiga'}))).status,409);
  const account=(await req('/records/accounts')).body[0];
  const tx=await create('transactions',{title:'Despesa vinculada ao fornecedor',type:'Despesa',status:'Pendente',amount:200.01,dueDate:'2026-11-17',accountId:account.id,supplierId:contact.id,supplier:contact.title});
  assert.equal((await req('/records/financeContacts/'+contact.id,'DELETE',{version:changed.body.version})).status,409);
  assert.equal((await req('/records/transactions/'+tx.id,'DELETE',{version:tx.version})).status,200);
  assert.equal((await req('/records/financeContacts/'+contact.id,'DELETE',{version:changed.body.version})).status,200);
 });
 await t.test('aparência e classificação financeira preservam compatibilidade e validam campos',async()=>{
  const category=await create('categories',{title:'Categoria QA',type:'Despesa',expenseKind:'Fixa',dreGroup:'Despesas operacionais',monthlyGoal:150.01,color:'#2563eb',icon:'Etiqueta'});
  const actual=(await req('/records/categories/'+category.id)).body;assert.equal(actual.expenseKind,'Fixa');assert.equal(actual.monthlyGoal,150.01);assert.equal(actual.icon,'Etiqueta');
  assert.equal((await req('/records/categories','POST',{title:'Cor inválida',type:'Despesa',color:'red'})).status,422);
  const old=await create('accounts',{title:'Conta no formato anterior',status:'Ativa',openingBalance:23.45});assert.equal(old.openingBalance,23.45);
  const card=await create('cards',{title:'Cartão QA',status:'Ativo',brand:'Visa',lastFour:'1234',accountId:old.id,color:'#2563eb',closingDay:5,dueDay:12,amount:1000});
  assert.equal((await req('/records/cards/'+card.id)).body.accountId,old.id);
  assert.equal((await req('/records/accounts/'+old.id,'DELETE',{version:old.version})).status,409);
  assert.equal((await req('/records/cards','POST',{title:'Dia inválido',status:'Ativo',closingDay:5.5})).status,422);
 });
 await t.test('financeiro exige pagamento e calcula resultados reais',async()=>{const account=(await req('/records/accounts')).body[0];assert.equal((await req('/records/transactions','POST',{title:'Receita inválida',type:'Receita',amount:100,accountId:account.id,status:'Pago',dueDate:'2026-11-09'})).status,422);const tx=await create('transactions',{title:'Receita real',type:'Receita',amount:1250.50,accountId:account.id,status:'Pago',dueDate:'2026-11-09',paidDate:'2026-11-09',clientId:client.id});assert.equal(tx.amount,1250.50);});
 await t.test('contrato requer cliente e assinatura externa comprovada',async()=>{assert.equal((await req('/records/contracts','POST',{title:'Inválido',status:'Rascunho'})).status,422);assert.equal((await req('/records/contracts','POST',{title:'Inválido',status:'Assinado externamente',clientId:client.id})).status,422);});
 await t.test('proposta aceita gera contrato apenas uma vez',async()=>{proposal=await create('proposals',{title:'Oferta de teste',status:'Aceita',clientId:client.id,items:[{title:'Produção',quantity:2,price:500}]});const a=await req('/records/proposals/'+proposal.id+'/convert','POST'),b=await req('/records/proposals/'+proposal.id+'/convert','POST');assert.equal(a.status,200,JSON.stringify(a.body));assert.equal(a.body.id,b.body.id);const contract=(await req('/records/contracts')).body[0];assert.equal(contract.amount,1000);assert.equal(contract.status,'Rascunho');});
 await t.test('onboarding expande setores e impede jornada ativa duplicada',async()=>{const journey=await create('onboardings',{title:'Implantação',status:'Em andamento',clientId:client.id,sectors:['Configuração','Criação']});assert.equal(journey.checkItems.length,13);assert.equal(journey.checkItems[0].source,'contract');assert.equal((await req('/records/onboardings','POST',{title:'Duplicada',status:'Em andamento',clientId:client.id,sectors:['Configuração']})).status,409);});
 await t.test('formulário público valida respostas e mantém versão',async()=>{form=await create('forms',{title:'Pesquisa de teste',status:'Ativo',questions:[{id:'email',title:'Seu e-mail',type:'email',required:true,options:[]},{id:'rate',title:'Nota',type:'rating',required:true,options:[]}]});const link=await req('/records/forms/'+form.id+'/share','POST');form.link=link.body.url;const key=randomUUID();assert.equal((await req(form.link+'/responses','POST',{version:form.version,submissionKey:key,answers:{email:'inválido',rate:8}},'anon')).status,422);const a=await req(form.link+'/responses','POST',{version:form.version,submissionKey:key,answers:{email:'answer@example.test',rate:8}},'anon');assert.equal(a.status,201,JSON.stringify(a.body));const b=await req(form.link+'/responses','POST',{version:form.version,submissionKey:key,answers:{email:'answer@example.test',rate:8}},'anon');assert.equal(a.body.id,b.body.id);});
 await t.test('formulário alterado rejeita versão anterior e preserva resposta antiga',async()=>{const update=edit('forms',form,{title:'Pesquisa revisada'});delete update.link;const r=await req('/records/forms/'+form.id,'PUT',update);assert.equal(r.status,200,JSON.stringify(r.body));const response=await req(form.link+'/responses','POST',{version:form.version,submissionKey:randomUUID(),answers:{email:'answer@example.test',rate:9}},'anon');assert.equal(response.status,409);const detail=await req('/records/forms/'+form.id+'/detail');assert.equal(detail.body.responses[0].form_version,form.version);form={...r.body,link:form.link};});
 await t.test('inativar formulário bloqueia novas respostas',async()=>{const r=await req('/records/forms/'+form.id,'PUT',edit('forms',form,{status:'Inativo'}));assert.equal(r.status,200);assert.equal((await req(form.link)).status,410);});
 await t.test('link público de proposta não expõe notas internas nem dados do cliente',async()=>{const share=await req('/records/proposals/'+proposal.id+'/share','POST');const r=await req(share.body.url);assert.equal(r.status,200);assert.ok(!JSON.stringify(r.body).includes('Observação interna'));assert.equal(r.body.clientId,undefined);});
 await t.test('conversa é restrita aos participantes',async()=>{const conversation=await create('conversations',{title:'Grupo de teste',members:[member.id]});assert.equal((await req('/conversations/'+conversation.id+'/messages','POST',{body:'Mensagem persistida'},'member')).status,201);assert.equal((await req('/conversations/'+conversation.id+'/messages','GET',undefined,'viewer')).status,404);assert.equal((await req('/conversations/'+conversation.id+'/messages')).body[0].body,'Mensagem persistida');});
 await t.test('automação é idempotente para a versão da oportunidade',async()=>{await create('leads',{title:'Lead antigo',status:'Novo Lead',lastContact:'2020-01-01',ownerId:member.id});await create('automations',{title:'Retomar leads',status:'Ativa',condition:'Dias sem contato',days:3,action:'Avisar responsável'});assert.equal((await req('/automations/run','POST')).body.executed,1);assert.equal((await req('/automations/run','POST')).body.executed,0);});
 await t.test('convite de portal é independente do contato e tem uso único',async()=>{
  const r=await req('/clients/'+client.id+'/portal','PUT',{email:'portal@example.test',slug:'cliente-teste',enabled:true,areas:['aprovações','andamento','mensagens']});assert.equal(r.status,200,JSON.stringify(r.body));const path='/portal/invite/'+r.body.url.split('/').at(-1);
  assert.equal((await req(path,'GET',undefined,'portal')).body.email,'portal@example.test');assert.equal((await req(path,'POST',{password:'Cliente-Portal-12345'},'portal')).status,200);assert.equal((await req(path,'POST',{password:'Cliente-Portal-12345'},'portal')).status,404);
 });
 await t.test('portal só recebe projeções e áreas explicitamente habilitadas',async()=>{
  const r=await req('/portal/data','GET',undefined,'portal');assert.equal(r.status,200,JSON.stringify(r.body));assert.equal(r.body.title,client.title);assert.equal(r.body.invoices,undefined);assert.equal(r.body.contracts,undefined);assert.ok(!JSON.stringify(r.body).includes('Observação interna'));assert.equal(r.body.tasks.length,0);const changed=await req('/records/tasks/'+task.id,'PUT',edit('tasks',task,{portalVisible:true}));assert.equal(changed.status,200);task=changed.body;assert.equal((await req('/portal/data','GET',undefined,'portal')).body.tasks.length,1);
 });
 await t.test('portal e agência trocam mensagens persistidas',async()=>{
  assert.equal((await req('/portal/messages','POST',{body:'Mensagem do cliente'},'portal')).status,201);assert.equal((await req('/clients/'+client.id+'/portal/messages','POST',{body:'Resposta da agência'})).status,201);
  const r=await req('/portal/data','GET',undefined,'portal');assert.equal(r.body.messages.length,2);
 });
 await t.test('cliente decide aprovação própria pelo portal e não pode decidir a de outro',async()=>{
  const approval=await req('/tasks/'+task.id+'/approval','POST');assert.equal(approval.status,201,JSON.stringify(approval.body));
  assert.equal((await req('/portal/approvals/'+approval.body.id+'/decision','POST',{decision:'Aprovado',reason:''},'portal')).status,200);
  const other=await create('clients',{title:'Outro cliente',status:'Ativo'});const otherTask=await create('tasks',{title:'Outra demanda',status:'Aberta',boardId:board.id,column:'A fazer',clientId:other.id,kind:'Demanda'});const otherApproval=await req('/tasks/'+otherTask.id+'/approval','POST');
  assert.equal((await req('/portal/approvals/'+otherApproval.body.id+'/decision','POST',{decision:'Aprovado',reason:''},'portal')).status,404);
 });
 await t.test('portal visualiza apenas mídia da rodada de seu cliente e exige sessão',async()=>{
  const own=await create('tasks',{title:'Mídia portal',status:'Aberta',boardId:board.id,column:'A fazer',clientId:client.id,kind:'Post'});
  const body=new FormData();body.append('file',new Blob([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jv1sAAAAASUVORK5CYII=','base64')],{type:'image/png'}),'preview.png');
  const uploaded=await fetch(base+'/records/tasks/'+own.id+'/attachments',{method:'POST',headers:{Cookie:jar.admin},body});assert.equal(uploaded.status,201);const file=await uploaded.json();
  const round=await req('/tasks/'+own.id+'/approval','POST');assert.equal(round.status,201);
  const path='/portal/approvals/'+round.body.id+'/files/'+file.id;
  const preview=await fetch(base+path+'?preview=1',{headers:{Cookie:jar.portal}});assert.equal(preview.status,200);assert.match(preview.headers.get('content-type'),/image\/png/);assert.ok((await preview.arrayBuffer()).byteLength>0);
  assert.equal((await fetch(base+path)).status,401);
  const unknown=await fetch(base+'/portal/approvals/'+round.body.id+'/files/'+randomUUID(),{headers:{Cookie:jar.portal}});assert.equal(unknown.status,404);
  const other=await create('clients',{title:'Mídia privada',status:'Ativo'});const otherTask=await create('tasks',{title:'Privada',status:'Aberta',boardId:board.id,column:'A fazer',clientId:other.id,kind:'Demanda'});const otherRound=await req('/tasks/'+otherTask.id+'/approval','POST');
  assert.equal((await fetch(base+'/portal/approvals/'+otherRound.body.id+'/files/'+file.id,{headers:{Cookie:jar.portal}})).status,404);
  const later=new FormData();later.append('file',new Blob(['fora do snapshot'],{type:'text/plain'}),'later.txt');const added=await fetch(base+'/records/tasks/'+own.id+'/attachments',{method:'POST',headers:{Cookie:jar.admin},body:later});const outside=await added.json();
  assert.equal((await fetch(base+'/portal/approvals/'+round.body.id+'/files/'+outside.id,{headers:{Cookie:jar.portal}})).status,404);
 });
 await t.test('arte pronta vai sozinha para a aprovação e links ficam só na demanda',async()=>{
  const own=await create('tasks',{title:'Arte final QA',status:'Aberta',boardId:board.id,column:'A fazer',clientId:client.id,kind:'Demanda'});
  const send=async(name,role)=>{const body=new FormData();body.append('file',new Blob(['arquivo fictício'],{type:'text/plain'}),name);const r=await fetch(base+'/records/tasks/'+own.id+'/attachments'+(role?'?role='+role:''),{method:'POST',headers:{Cookie:jar.admin},body});assert.equal(r.status,201);return (await r.json()).id;};
  const team=await send('briefing.txt'),final=await send('arte-final.txt','final');
  assert.equal((await req('/records/tasks/'+own.id+'/attachment-links','POST',{url:'javascript:alert(1)'})).status,422);
  const link=await req('/records/tasks/'+own.id+'/attachment-links','POST',{url:'https://example.com/arte',role:'final'});assert.equal(link.status,201);
  const detail=(await req('/records/tasks/'+own.id+'/detail')).body.attachments;
  assert.equal(detail.find(a=>a.id===final).role,'final');assert.equal(detail.find(a=>a.id===team).role,'team');assert.equal(detail.find(a=>a.id===link.body.id).url,'https://example.com/arte');
  assert.equal((await fetch(base+'/attachments/'+link.body.id,{headers:{Cookie:jar.admin}})).status,404);
  const round=await req('/tasks/'+own.id+'/approval','POST');assert.equal(round.status,201,JSON.stringify(round.body));
  const file=id=>fetch(base+'/portal/approvals/'+round.body.id+'/files/'+id,{headers:{Cookie:jar.portal}});
  assert.equal((await file(final)).status,200);assert.equal((await file(team)).status,404);assert.equal((await file(link.body.id)).status,404);
 });
 await t.test('itens entregues por tipo e vários responsáveis ficam na demanda',async()=>{
  const type=await create('taskTypes',{title:'Reels entregue QA',color:'#8b5cf6'});const id=randomUUID();
  const row=await create('tasks',{title:'Entrega QA',status:'Aberta',boardId:board.id,column:'A fazer',clientId:client.id,kind:'Demanda',deliveredItems:[{id,workTypeId:type.id,quantity:2}]});
  assert.deepEqual(row.deliveredItems,[{id,workTypeId:type.id,quantity:2}]);
  assert.equal((await req('/records/tasks','POST',{title:'Entrega zero',status:'Aberta',boardId:board.id,column:'A fazer',deliveredItems:[{id:randomUUID(),workTypeId:type.id,quantity:0}]})).status,422);
  assert.equal((await req('/records/tasks','POST',{title:'Entrega extra',status:'Aberta',boardId:board.id,column:'A fazer',deliveredItems:[{id:randomUUID(),workTypeId:type.id,quantity:1,price:9}]})).status,422);
 });
 await t.test('atividade pessoal aparece para quem está na equipe e mantém a duração ao mudar o horário',async()=>{
  const shared=await create('events',{title:'Reunião equipe QA',startAt:'2026-11-30T09:00:00-03:00',endAt:'2026-11-30T09:30:00-03:00',scope:'Pessoal',status:'Agendada',assignees:[member.id]});
  const hidden=await create('events',{title:'Reunião privada QA',startAt:'2026-11-30T10:00:00-03:00',endAt:'2026-11-30T10:30:00-03:00',scope:'Pessoal',status:'Agendada'});
  const list=await req('/records/events','GET',undefined,'member');assert.equal(list.status,200,JSON.stringify(list.body));
  assert.ok(list.body.some(e=>e.id===shared.id));assert.ok(!list.body.some(e=>e.id===hidden.id));
  const moved=await req('/records/events/'+shared.id,'PUT',{title:shared.title,startAt:'2026-12-01T14:00:00.000Z',endAt:'2026-12-01T14:30:00.000Z',scope:'Pessoal',status:'Agendada',assignees:[member.id],version:shared.version});
  assert.equal(moved.status,200,JSON.stringify(moved.body));assert.equal(Date.parse(moved.body.endAt)-Date.parse(moved.body.startAt),30*60000);assert.deepEqual(moved.body.assignees,[member.id]);
 });
 await t.test('power-up da coluna roda uma vez na entrada, respeita desativação e fica no próprio quadro',async()=>{
  const rule={id:randomUUID(),column:'Revisão',trigger:'enter',action:'addPeople',actionValue:[member.id],enabled:true},note={id:randomUUID(),column:'Revisão',trigger:'enter',action:'comment',actionValue:'Entrou em revisão',enabled:true};
  const b1=await create('boards',{title:'Quadro power-up QA',columns:['A fazer','Revisão'],powerUps:[rule,note]});
  const b2=await create('boards',{title:'Quadro sem power-up QA',columns:['A fazer','Revisão']});
  const t1=await create('tasks',{title:'Card power-up',status:'Aberta',kind:'Demanda',boardId:b1.id,column:'A fazer'});
  const moved=await req('/records/tasks/'+t1.id,'PUT',{title:t1.title,status:'Aberta',kind:'Demanda',boardId:b1.id,column:'Revisão',version:t1.version});
  assert.equal(moved.status,200,JSON.stringify(moved.body));assert.ok([moved.body.ownerId,...(moved.body.assignees||[])].includes(member.id));
  const again=await req('/records/tasks/'+t1.id,'PUT',{title:t1.title,status:'Aberta',kind:'Demanda',boardId:b1.id,column:'Revisão',ownerId:'',assignees:[],version:moved.body.version});
  assert.equal(again.status,200);assert.equal(again.body.ownerId||'','');
  const comments=(await pool.query("SELECT count(*)::int n FROM comments WHERE resource='tasks' AND record_id=$1 AND body='Entrou em revisão'",[t1.id])).rows[0].n;assert.equal(comments,1);
  const t2=await create('tasks',{title:'Card sem power-up',status:'Aberta',kind:'Demanda',boardId:b2.id,column:'Revisão'});assert.ok(!(t2.assignees||[]).includes(member.id)&&t2.ownerId!==member.id);
  const off=await req('/records/boards/'+b1.id,'PUT',{title:b1.title,columns:b1.columns,powerUps:[{...rule,enabled:false}],version:b1.version});assert.equal(off.status,200,JSON.stringify(off.body));
  const t3=await create('tasks',{title:'Card regra desligada',status:'Aberta',kind:'Demanda',boardId:b1.id,column:'Revisão'});assert.ok(!(t3.assignees||[]).includes(member.id)&&t3.ownerId!==member.id);
 });
 await t.test('power-up do card vale só para aquele card, em qualquer coluna',async()=>{
  const b=await create('boards',{title:'Quadro power-up do card QA',columns:['A fazer','Revisão']});
  const mine=await create('tasks',{title:'Card com regra própria',status:'Aberta',kind:'Demanda',boardId:b.id,column:'A fazer'});
  const other=await create('tasks',{title:'Card vizinho',status:'Aberta',kind:'Demanda',boardId:b.id,column:'A fazer'});
  const bad=await req('/records/boards/'+b.id,'PUT',{title:b.title,columns:b.columns,powerUps:[{id:randomUUID(),column:'A fazer',taskId:'nao-e-uuid',trigger:'enter',action:'comment',actionValue:'x',enabled:true}],version:b.version});
  assert.equal(bad.status,422);
  const rule={id:randomUUID(),column:'A fazer',taskId:mine.id,trigger:'enter',action:'comment',actionValue:'Regra do card',enabled:true};
  const saved=await req('/records/boards/'+b.id,'PUT',{title:b.title,columns:b.columns,powerUps:[rule],version:b.version});
  assert.equal(saved.status,200,JSON.stringify(saved.body));assert.equal(saved.body.powerUps[0].taskId,mine.id);
  for(const task of [mine,other]){const r=await req('/records/tasks/'+task.id,'PUT',{title:task.title,status:'Aberta',kind:'Demanda',boardId:b.id,column:'Revisão',version:task.version});assert.equal(r.status,200,JSON.stringify(r.body));}
  const count=async id=>(await pool.query("SELECT count(*)::int n FROM comments WHERE resource='tasks' AND record_id=$1 AND body='Regra do card'",[id])).rows[0].n;
  assert.equal(await count(mine.id),1);assert.equal(await count(other.id),0);
 });
 await t.test('power-ups de comentário, decisão do cliente e prazo vencido rodam uma vez',async()=>{
  const id=()=>randomUUID();
  const b=await create('boards',{title:'Quadro power-up eventos QA',columns:['A fazer','Aprovação','Feito','Acompanhar'],powerUps:[
   {id:id(),column:'A fazer',trigger:'comment',action:'checklist',actionValue:'Revisão\nConferir texto\nConferir imagem',enabled:true},
   {id:id(),column:'A fazer',trigger:'comment',action:'followUp',actionValue:'Acompanhar',enabled:true},
   {id:id(),column:'Aprovação',trigger:'approval',triggerValue:'Alterações',action:'urgent',enabled:true},
   {id:id(),column:'A fazer',trigger:'overdue',triggerValue:'2',action:'notifyPerson',actionValue:member.id,enabled:true},
   {id:id(),column:'A fazer',trigger:'overdue',triggerValue:'2',action:'top',enabled:true}]});
  const task=await create('tasks',{title:'Card eventos QA',status:'Aberta',kind:'Demanda',boardId:b.id,column:'A fazer'});
  assert.equal((await req('/records/tasks/'+task.id+'/comments','POST',{body:'Pode revisar?'})).status,201);
  const detail=(await req('/records/tasks')).body;const after=detail.find(x=>x.id===task.id);
  assert.equal(after.checklists?.[0]?.title,'Revisão');assert.equal(after.checklists[0].items.length,2);
  assert.ok(detail.some(x=>x.title==='Acompanhamento: Card eventos QA'&&x.column==='Acompanhar'));
  // decisão do cliente
  const post=await create('tasks',{title:'Post decisão QA',status:'Aberta',kind:'Demanda',boardId:b.id,column:'A fazer',clientId:client.id,description:'Texto para aprovar'});
  const round=await req('/tasks/'+post.id+'/approval','POST');assert.equal(round.status,201,JSON.stringify(round.body));
  assert.equal((await req('/approvals/'+round.body.id+'/decision','POST',{name:'Cliente QA',decision:'Alterações',reason:'Trocar'})).status,200);
  const decided=(await req('/records/tasks')).body.find(x=>x.id===post.id);assert.equal(decided.priority,'Urgente');
  // prazo vencido há 2 dias: roda uma vez mesmo chamando o agendador duas vezes
  const {agendaDay,addDays}=await import('../shared/agenda.js');const late=await create('tasks',{title:'Card vencido QA',status:'Aberta',kind:'Demanda',boardId:b.id,column:'A fazer',dueDate:addDays(agendaDay(new Date().toISOString()),-2)});
  const {runRulesCheck}=await import('../server/scheduledJobs.js');await runRulesCheck();await runRulesCheck();
  const notes=(await pool.query("SELECT count(*)::int n FROM notifications WHERE user_id=$1 AND title=$2",[member.id,'Power-up: Card vencido QA'])).rows[0].n;assert.equal(notes,1);
  const ranked=(await req('/records/tasks')).body.find(x=>x.id===late.id);assert.ok(Number(ranked.boardRank)<0);
 });
 await t.test('post só com link de arte pronta vai para aprovação e o cliente vê o link',async()=>{
  const post=await create('tasks',{title:'Post com link de arte QA',status:'Aberta',boardId:board.id,column:'A fazer',clientId:client.id,kind:'Post'});
  assert.equal((await req('/records/tasks/'+post.id+'/attachment-links','POST',{url:'https://example.com/briefing',role:'team'})).status,201);
  assert.equal((await req('/tasks/'+post.id+'/approval','POST')).status,422,'link interno da equipe não conta como arte do post');
  assert.equal((await req('/records/tasks/'+post.id+'/attachment-links','POST',{url:'https://example.com/arte-post',role:'final'})).status,201);
  const round=await req('/tasks/'+post.id+'/approval','POST');assert.equal(round.status,201,JSON.stringify(round.body));
  const view=(await req(round.body.url)).body.snapshot;assert.deepEqual(view.links.map(l=>l.url),['https://example.com/arte-post']);
 });
 await t.test('pastas e lixeira de funil e Threads como rede do post',async()=>{
  const folder=await create('canvasFolders',{title:'Pasta fictícia QA',color:'#8b5cf6',scope:'funnels'});
  assert.equal((await req('/records/canvasFolders','POST',{title:'Pasta inválida',scope:'outra'})).status,422);
  const funnel=await create('funnels',{title:'Funil fictício QA',folder:folder.title});
  const trashed=await req('/records/funnels/'+funnel.id,'PUT',edit('funnels',funnel,{trashedAt:new Date().toISOString()}));assert.equal(trashed.status,200,JSON.stringify(trashed.body));assert.ok(trashed.body.trashedAt);
  const restored=await req('/records/funnels/'+funnel.id,'PUT',edit('funnels',trashed.body,{trashedAt:''}));assert.equal(restored.status,200);assert.ok(!restored.body.trashedAt);
  const post=await create('tasks',{title:'Post Threads QA',status:'Aberta',boardId:board.id,column:'A fazer',clientId:client.id,kind:'Post',networks:['Instagram','Threads']});
  assert.deepEqual(post.networks,['Instagram','Threads']);
  assert.equal((await req('/records/tasks','POST',{title:'Post rede inválida',status:'Aberta',boardId:board.id,column:'A fazer',clientId:client.id,kind:'Post',networks:['Orkut']})).status,422);
 });
 await t.test('atividade guarda ícone, vários clientes e convidados; grupo guarda cor e ícone',async()=>{
  const event=await create('events',{title:'Atividade QA ícone',status:'Agendada',startAt:'2026-12-02T10:00:00-03:00',endAt:'2026-12-02T11:00:00-03:00',icon:'Reunião',clientIds:[client.id],clientId:client.id,guests:['convidado.qa@example.test']});
  assert.equal(event.icon,'Reunião');assert.deepEqual(event.clientIds,[client.id]);assert.deepEqual(event.guests,['convidado.qa@example.test']);
  assert.equal((await req('/records/events','POST',{title:'Ícone inválido',status:'Agendada',startAt:'2026-12-02T10:00:00-03:00',endAt:'2026-12-02T11:00:00-03:00',icon:'Inexistente'})).status,422);
  const group=await create('conversations',{title:'Grupo QA cor',members:[member.id],kind:'Grupo',color:'#22c55e',icon:'Pessoas'});
  assert.equal(group.color,'#22c55e');assert.equal(group.icon,'Pessoas');
 });
 await t.test('menção em comentário e descrição notifica só a pessoa marcada',async()=>{
  const own=await create('tasks',{title:'Menção QA',status:'Aberta',boardId:board.id,column:'A fazer',kind:'Demanda'});
  const before=(await pool.query('SELECT count(*)::int n FROM notifications WHERE user_id=$1',[member.id])).rows[0].n;
  assert.equal((await req('/records/tasks/'+own.id+'/comments','POST',{body:'Olhe isso @Membro',mentions:[member.id]})).status,201);
  assert.equal((await req('/records/tasks/'+own.id+'/mentions','POST',{mentions:[member.id],where:'na descrição de'})).status,200);
  assert.equal((await req('/records/tasks/'+own.id+'/mentions','POST',{mentions:['nao-e-uuid']})).status,422);
  const rows=(await pool.query('SELECT title FROM notifications WHERE user_id=$1 ORDER BY created_at DESC LIMIT 2',[member.id])).rows.map(r=>r.title);
  assert.equal((await pool.query('SELECT count(*)::int n FROM notifications WHERE user_id=$1',[member.id])).rows[0].n,before+2);
  assert.ok(rows.some(t=>t.includes('mencionou você no comentário de Menção QA')));assert.ok(rows.some(t=>t.includes('mencionou você na descrição de Menção QA')));
 });
 await t.test('portal permite rever decisão com histórico e rejeita resposta desatualizada',async()=>{
  const list=(await req('/portal/data','GET',undefined,'portal')).body.approvals;
  const row=list.find(a=>a.taskId===task.id&&a.status==='Aprovado');assert.ok(row?.decisionId);
  const input={previousDecisionId:row.decisionId,decision:'Alterações',reason:'Rever o texto'};
  assert.equal((await req('/portal/approvals/'+row.id+'/decision','POST',input,'portal')).status,200);
  assert.equal((await req('/portal/approvals/'+row.id+'/decision','POST',input,'portal')).status,409);
  const changed=(await req('/portal/data','GET',undefined,'portal')).body.approvals.find(a=>a.id===row.id);assert.equal(changed.status,'Alterações');assert.equal(changed.pastDecisions.length,1);assert.equal(changed.pastDecisions[0].decision,'Aprovado');
 });
 await t.test('portal notas, arquivos e senha respeitam área, versão e sessão',async()=>{
  assert.equal((await req('/portal/notes','POST',{title:'Negada',kind:'Nota'},'portal')).status,403);
  const config=await req('/clients/'+client.id+'/portal','PUT',{email:'portal@example.test',slug:'cliente-teste',enabled:true,areas:['aprovações','andamento','mensagens','arquivos','anotações']});assert.equal(config.status,200);
  assert.equal((await req('/portal/login','POST',{email:'cliente-teste',password:'Cliente-Portal-12345'},'portal')).status,200);
  const note=await req('/portal/notes','POST',{title:'Anotação',kind:'Nota',content:'Privada deste cliente'},'portal');assert.equal(note.status,200);
  const notes=(await req('/portal/data','GET',undefined,'portal')).body.notes;assert.ok(notes.some(n=>n.id===note.body.id));
  assert.equal((await req('/portal/notes','POST',{id:note.body.id,title:'Mudança',kind:'Nota',version:99},'portal')).status,409);
  assert.equal((await req('/portal/notes/'+randomUUID(),'DELETE',undefined,'portal')).status,404);
  assert.equal((await req('/portal/notes/'+note.body.id,'DELETE',undefined,'portal')).status,200);
  const body=new FormData();body.append('file',new Blob(['arquivo do cliente'],{type:'text/plain'}),'cliente.txt');assert.equal((await fetch(base+'/portal/files',{method:'POST',headers:{Cookie:jar.portal},body})).status,201);
  assert.ok((await req('/portal/data','GET',undefined,'portal')).body.files.some(f=>f.name==='cliente.txt'));
  assert.equal((await req('/portal/password','POST',{current:'errada',password:'Cliente-Portal-Nova-12345'},'portal')).status,403);
  assert.equal((await req('/portal/password','POST',{current:'Cliente-Portal-12345',password:'Cliente-Portal-Nova-12345'},'portal')).status,200);
  assert.equal((await req('/portal/data','GET',undefined,'portal')).status,200);
  assert.equal((await req('/portal/login','POST',{email:'portal@example.test',password:'Cliente-Portal-12345'},'badportal')).status,401);
 });
 await t.test('pedido autenticado entra no quadro do cliente sem duplicar',async()=>{
  const input={key:randomUUID(),type:'Arte',timing:'Nesta semana',body:'Preparar imagem demonstrativa para campanha'};
  const first=await req('/portal/requests','POST',input,'portal');assert.equal(first.status,201,JSON.stringify(first.body));
  const again=await req('/portal/requests','POST',input,'portal');assert.equal(again.body.id,first.body.id);
  const card=(await req('/records/tasks/'+first.body.id)).body;assert.equal(card.clientId,client.id);assert.equal(card.portalVisible,true);
  assert.equal((await req('/portal/requests','POST',input,'anon')).status,401);
 });
 await t.test('gestor define senha do portal com permissão e revoga acesso antigo',async()=>{
  assert.equal((await req('/clients/'+client.id+'/portal/password','POST',{password:'Portal-Reset-Local-12345'},'member')).status,403);
  assert.equal((await req('/clients/'+client.id+'/portal/password','POST',{password:'Portal-Reset-Local-12345'})).status,200);
  assert.equal((await req('/portal/data','GET',undefined,'portal')).status,401);
  assert.equal((await req('/portal/login','POST',{email:'cliente-teste',password:'Portal-Reset-Local-12345'},'portal')).status,200);
  const restricted=(await req('/portal/data','GET',undefined,'portal')).body;assert.equal(restricted.mustChangePassword,true);assert.deepEqual(restricted.areas,[]);assert.equal(restricted.approvals,undefined);
  assert.equal((await req('/portal/messages','POST',{body:'Bloqueada antes da troca'},'portal')).status,428);
  assert.equal((await req('/portal/password','POST',{current:'errada',password:'Portal-Pessoal-Nova-12345'},'portal')).status,403);
  assert.equal((await req('/portal/password','POST',{current:'Portal-Reset-Local-12345',password:'Portal-Reset-Local-12345'},'portal')).status,422);
  assert.equal((await req('/portal/password','POST',{current:'Portal-Reset-Local-12345',password:'Portal-Pessoal-Nova-12345'},'portal')).status,200);
  assert.equal((await req('/portal/data','GET',undefined,'portal')).body.mustChangePassword,undefined);
  const logs=(await req('/audit')).body;assert.ok(!JSON.stringify(logs).includes('Portal-Reset-Local-12345'));
 });
 await t.test('arquivamento de proposta preserva situação e bloqueia acesso público',async()=>{
  let p=await create('proposals',{title:'Arquivo comercial',status:'Enviada'});
  const share=await req('/records/proposals/'+p.id+'/share','POST',{version:p.version});assert.equal(share.status,200);
  const raw=share.body.url.split('/').at(-1);
  p=(await req('/records/proposals/'+p.id,'PUT',edit('proposals',p,{archived:true}))).body;
  assert.equal(p.status,'Enviada');assert.equal(p.archived,true);
  assert.equal((await req('/public/share/'+raw,'GET',undefined,'anon')).status,410);
  assert.equal((await req('/records/proposals/'+p.id+'/share','POST',{version:p.version})).status,409);
  p=(await req('/records/proposals/'+p.id,'PUT',edit('proposals',p,{archived:false}))).body;assert.equal(p.archived,false);
 });
 await t.test('gestão do portal mostra acesso real e encerra sessões com autorização',async()=>{
  const info=(await req('/clients/'+client.id+'/portal')).body;assert.ok(info.account.lastAccess);assert.ok(info.activeSessions>0);assert.ok(info.history.some(e=>e.action==='portal_login'));
  assert.equal((await req('/clients/'+client.id+'/portal/revoke-sessions','POST',{},'member')).status,403);
  assert.equal((await req('/clients/'+client.id+'/portal/revoke-sessions','POST',{})).status,200);
  assert.equal((await req('/portal/data','GET',undefined,'portal')).status,401);
  const login=await req('/portal/login','POST',{email:'cliente-teste',password:'Portal-Pessoal-Nova-12345',remember:false},'portal');assert.equal(login.status,200);assert.ok(!/Max-Age|Expires=/i.test(login.headers.get('set-cookie')));
 });
 await t.test('link direto é revogável e não libera faturas, serviços ou credenciais',async()=>{
  const config=await req('/clients/'+client.id+'/portal','PUT',{email:'portal@example.test',slug:'cliente-teste',enabled:true,areas:['aprovações','andamento','mensagens','arquivos','anotações','faturas','serviços','acessos']});assert.equal(config.status,200);
  assert.equal((await req('/portal/login','POST',{email:'portal@example.test',password:'Portal-Pessoal-Nova-12345'},'portal')).status,200);
  assert.equal((await req('/clients/'+client.id+'/portal/access-link','POST',{},'member')).status,403);
  const link=await req('/clients/'+client.id+'/portal/access-link','POST',{});assert.equal(link.status,200);const raw=link.body.url.split('/').at(-1);
  assert.equal((await req('/portal/direct/'+raw,'POST',{},'direct')).status,200);
  const out=(await req('/portal/data','GET',undefined,'direct')).body;assert.equal(out.authMethod,'direct');assert.ok(!out.areas.includes('faturas'));assert.ok(!out.areas.includes('acessos'));assert.ok(!out.areas.includes('serviços'));assert.ok(out.lockedAreas.includes('faturas'));assert.ok(out.lockedAreas.includes('serviços'));assert.equal(out.invoices,undefined);assert.equal(out.contracts,undefined);assert.equal(out.accesses,undefined);
  await req('/clients/'+client.id+'/portal/access-link','POST',{revoke:true});assert.equal((await req('/portal/direct/'+raw,'POST',{},'anon')).status,404);assert.equal((await req('/portal/data','GET',undefined,'direct')).status,401);assert.equal((await req('/portal/data','GET',undefined,'portal')).status,200);
 });
 await t.test('confirmar senha eleva somente a sessão direta atual e invalida cookie anterior',async()=>{
  const link=await req('/clients/'+client.id+'/portal/access-link','POST',{});const raw=link.body.url.split('/').at(-1);
  await req('/portal/direct/'+raw,'POST',{},'elevate');jar.oldDirect=jar.elevate;
  assert.equal((await req('/portal/confirm-password','POST',{password:'incorreta'},'elevate')).status,401);
  assert.equal((await req('/portal/data','GET',undefined,'elevate')).body.authMethod,'direct');
  assert.equal((await req('/portal/confirm-password','POST',{password:'Portal-Pessoal-Nova-12345',email:'outra@example.test'},'elevate')).status,422);
  assert.equal((await req('/portal/confirm-password','POST',{password:'Portal-Pessoal-Nova-12345'},'elevate')).status,200);
  const state=(await req('/portal/data','GET',undefined,'elevate')).body;assert.equal(state.authMethod,'password');assert.ok(state.areas.includes('serviços'));assert.ok(state.areas.includes('faturas'));
  assert.equal((await req('/portal/data','GET',undefined,'oldDirect')).status,401);
  assert.equal((await req('/portal/confirm-password','POST',{password:'Portal-Pessoal-Nova-12345'},'elevate')).status,409);
  await req('/portal/direct/'+raw,'POST',{},'revokedDirect');await req('/clients/'+client.id+'/portal/access-link','POST',{revoke:true});
  assert.equal((await req('/portal/confirm-password','POST',{password:'Portal-Pessoal-Nova-12345'},'revokedDirect')).status,401);
  assert.equal((await req('/portal/data','GET',undefined,'elevate')).status,200);
 });
 await t.test('calendário separa Story e projeta apenas dados de agenda sem permissão de revisão',async()=>{
  const post=await create('tasks',{title:'Story agendado',kind:'Post',format:'Story',boardId:board.id,column:'A fazer',status:'Aberta',clientId:client.id,description:'https://example.test/story.png briefing privado da revisão',scheduledAt:'2026-11-14T12:00:00-03:00'});
  const previousStoryFetch=linkCoverFetch;
  linkCoverFetch=async(url)=>{
   if(url==='https://canva.link/story-thumb')return new Response(null,{status:301,headers:{location:'https://www.canva.com/design/qa/story/edit'}});
   return new Response('blocked',{status:403,headers:{'content-type':'text/html'}});
  };
  try{
   const storyLink=await req('/records/tasks/'+post.id+'/attachment-links','POST',{url:'https://canva.link/story-thumb',role:'final'});
   assert.equal(storyLink.status,201,JSON.stringify(storyLink.body));
   assert.equal(storyLink.body.thumbnailUrl,'https://www.canva.com/design/qa/story/screen');
   assert.equal((await req('/tasks/'+post.id+'/approval','POST')).status,201);
   const cfg={email:'portal@example.test',slug:'cliente-teste',enabled:true,areas:['agenda']};await req('/clients/'+client.id+'/portal','PUT',cfg);await req('/portal/login','POST',{email:cfg.email,password:'Portal-Pessoal-Nova-12345'},'portal');
   const out=(await req('/portal/data','GET',undefined,'portal')).body;assert.equal(out.approvals,undefined);const row=out.calendarPosts.find(p=>p.taskId===post.id);assert.equal(row.snapshot.format,'Story');assert.equal(row.snapshot.description,undefined);assert.equal(row.snapshot.files,undefined);assert.equal(row.snapshot.links,undefined);assert.equal(row.thumbnailUrl,'https://www.canva.com/design/qa/story/screen');
   await req('/clients/'+client.id+'/portal','PUT',{...cfg,areas:['aprovações','andamento','mensagens','arquivos','anotações','faturas','acessos','agenda']});await req('/portal/login','POST',{email:cfg.email,password:'Portal-Pessoal-Nova-12345'},'portal');
  }finally{linkCoverFetch=previousStoryFetch;}
 });
 await t.test('reações pertencem à conversa do cliente e compartilhamento de notas é explícito',async()=>{
  const msg=await req('/portal/messages','POST',{body:'Mensagem com reação'},'portal');assert.equal(msg.status,201);
  const data=(await req('/portal/data','GET',undefined,'portal')).body;const message=data.messages.at(-1);assert.equal(message.mine,true);
  assert.equal((await req('/portal/messages/'+message.id+'/reaction','POST',{emoji:'👍'},'portal')).status,200);
  assert.equal(Object.values((await req('/portal/data','GET',undefined,'portal')).body.messages.at(-1).reactions)[0],'👍');
  assert.equal((await req('/portal/messages/'+randomUUID()+'/reaction','POST',{emoji:'👍'},'portal')).status,404);
  const note=await req('/portal/notes','POST',{title:'Compartilhada',kind:'Nota',shared:true,content:'Visível para a agência'},'portal');assert.equal(note.status,200);assert.ok((await req('/clients/'+client.id+'/portal')).body.notes.some(n=>n.id===note.body.id));
 });
 await t.test('checklist do portal preserva responsável e prazo; agência só marca itens compartilhados com versão atual',async()=>{
  const input={title:'Campanha compartilhada',kind:'Checklist',shared:true,items:[{title:'Preparar material',done:false,owner:'Agência',due:'2026-11-20'}]};
  const created=await req('/portal/notes','POST',input,'portal');assert.equal(created.status,200);const id=created.body.id;
  let note=(await req('/portal/data','GET',undefined,'portal')).body.notes.find(n=>n.id===id);assert.equal(note.data.items[0].owner,'Agência');assert.equal(note.data.items[0].due,'2026-11-20');
  const path='/clients/'+client.id+'/portal/notes/'+id+'/item',patch={index:0,done:true,version:note.version};
  assert.equal((await req(path,'PATCH',patch,'viewer')).status,403);assert.equal((await req(path,'PATCH',patch,'member')).status,403);
  assert.equal((await req(path,'PATCH',patch)).status,200);assert.equal((await req(path,'PATCH',patch)).status,409);
  note=(await req('/portal/data','GET',undefined,'portal')).body.notes.find(n=>n.id===id);assert.equal(note.data.items[0].done,true);assert.equal(note.data.items[0].due,'2026-11-20');
  assert.equal((await req('/portal/notes','POST',{...input,id,version:note.version,shared:false},'portal')).status,200);
  assert.equal((await req(path,'PATCH',{index:0,done:false,version:note.version+1})).status,404);
  assert.ok(!(await req('/clients/'+client.id+'/portal')).body.notes.some(n=>n.id===id));
  assert.equal((await req('/portal/notes','POST',{...input,items:[{title:'Data inválida',done:false,due:'2026-02-31'}]},'portal')).status,422);
 });
 await t.test('mensagem de voz é acessível somente ao cliente e à equipe autorizados',async()=>{
  const form=new FormData();form.append('file',new Blob(['test-audio-transport'],{type:'audio/webm'}),'voz.webm');const uploaded=await fetch(base+'/portal/messages/audio',{method:'POST',headers:{Cookie:jar.portal},body:form});assert.equal(uploaded.status,201);
  const row=(await req('/portal/data','GET',undefined,'portal')).body.messages.find(m=>m.audioId);assert.ok(row);const path='/portal/messages/'+row.id+'/audio';const audio=await fetch(base+path,{headers:{Cookie:jar.portal}});assert.equal(audio.status,200);assert.match(audio.headers.get('content-type'),/audio\/webm/);assert.equal((await fetch(base+path)).status,401);
  assert.equal((await fetch(base+'/clients/'+client.id+'/portal/messages/'+row.id+'/audio',{headers:{Cookie:jar.admin}})).status,200);
  const wrong=new FormData();wrong.append('file',new Blob(['not-audio'],{type:'text/html'}),'arquivo.html');assert.equal((await fetch(base+'/portal/messages/audio',{method:'POST',headers:{Cookie:jar.portal},body:wrong})).status,422);
 });
 await t.test('pausar cliente encerra portal e reativar não restaura a sessão antiga',async()=>{
  let r=await req('/records/clients/'+client.id,'PUT',edit('clients',client,{status:'Pausado'}));assert.equal(r.status,200);assert.equal((await req('/portal/data','GET',undefined,'portal')).status,401);
  r=await req('/records/clients/'+client.id,'PUT',edit('clients',r.body,{status:'Ativo'}));assert.equal(r.status,200);client=r.body;assert.equal((await req('/portal/data','GET',undefined,'portal')).status,401);
 });
 await t.test('aceite público preserva versão comercial e não pode ser duplicado',async()=>{
  const p=await create('proposals',{title:'Oferta pública',status:'Enviada',clientId:client.id,items:[{title:'Serviço',quantity:1,price:300}]});const share=await req('/records/proposals/'+p.id+'/share','POST');
  const a=await req(share.body.url+'/decision','POST',{version:p.version,name:'Cliente de teste',decision:'Aceita',reason:''},'anon');assert.equal(a.status,200,JSON.stringify(a.body));assert.equal((await req(share.body.url+'/decision','POST',{version:p.version,name:'Cliente de teste',decision:'Aceita',reason:''},'anon')).status,409);
  const saved=(await pool.query('SELECT * FROM proposal_decisions WHERE proposal_id=$1',[p.id])).rows[0];assert.equal(saved.snapshot.items[0].price,300);
 });
 await t.test('contrato assinado gera projeto e receita uma única vez',async()=>{
  const c=await create('contracts',{title:'Acordo assinado',clientId:client.id,status:'Assinado externamente',signedDate:'2026-11-09',signedUrl:'https://example.test/acordo.pdf',amount:800});
  const a=await req('/contracts/'+c.id+'/activate','POST'),b=await req('/contracts/'+c.id+'/activate','POST');assert.equal(a.status,200,JSON.stringify(a.body));assert.deepEqual(a.body,b.body);assert.ok(a.body.projectId);assert.ok(a.body.transactionId);
 });
 await t.test('parcelamento mantém centavos, última data do mês e idempotência',async()=>{
  const account=(await req('/records/accounts')).body[0];const tx=await create('transactions',{title:'Parcelamento',type:'Receita',amount:100.01,accountId:account.id,status:'Pendente',dueDate:'2027-01-31'});
  const body={transactionId:tx.id,version:tx.version,count:3,frequency:'Mensal',mode:'Parcelar total',operationId:randomUUID()};const a=await req('/finance/series','POST',body),b=await req('/finance/series','POST',body);assert.equal(a.status,200,JSON.stringify(a.body));assert.equal(a.body.id,b.body.id);
  const items=(await req('/records/transactions')).body.filter(x=>x.seriesId===a.body.id).sort((a,b)=>a.installment-b.installment);assert.deepEqual(items.map(x=>x.amount),[33.34,33.34,33.33]);assert.deepEqual(items.map(x=>x.dueDate),['2027-01-31','2027-02-28','2027-03-31']);
 });
 await t.test('transferência é atômica e não duplica na repetição do pedido',async()=>{
  const from=(await req('/records/accounts')).body[0],to=await create('accounts',{title:'Banco de teste',status:'Ativa',openingBalance:0});const operationId=randomUUID();const body={from:from.id,to:to.id,amount:42.50,date:'2026-11-09',description:'Transferência de teste',operationId};
  assert.equal((await req('/finance/transfer','POST',body)).status,200);assert.equal((await req('/finance/transfer','POST',body)).status,200);const items=(await req('/records/transactions')).body.filter(x=>x.transferId===operationId);assert.equal(items.length,2);assert.equal(items.reduce((n,x)=>n+(x.type==='Receita'?x.amount:-x.amount),0),0);
 });
 await t.test('extrato é deduplicado e conciliação pode criar, ignorar e reabrir',async()=>{
  const account=(await req('/records/accounts')).body[0];const input={accountId:account.id,rows:[{reference:'bank-1',date:'2026-11-09',title:'Entrada de extrato',amount:77.70}]};assert.equal((await req('/finance/bank-imports','POST',input)).body.imported,1);assert.equal((await req('/finance/bank-imports','POST',input)).body.imported,0);
  const line=(await req('/finance/bank-imports')).body[0];const a=await req('/finance/bank-imports/'+line.id+'/reconcile','POST',{create:true});assert.equal(a.status,200,JSON.stringify(a.body));assert.equal((await req('/finance/bank-imports/'+line.id+'/reconcile','POST',{create:true})).status,409);assert.equal((await req('/finance/bank-imports/'+line.id+'/reconcile','POST',{undo:true})).status,200);assert.equal((await req('/finance/bank-imports/'+line.id+'/reconcile','POST',{ignore:true})).status,200);
 });
 await t.test('importação de clientes valida em transação e ignora duplicados',async()=>{
  const payload={rows:[{title:'Cliente importado',status:'Ativo',email:'import@example.test'},{title:'Cliente importado',status:'Ativo',email:'import@example.test'}],duplicates:'skip'};const r=await req('/import/clients','POST',payload);assert.equal(r.status,200,JSON.stringify(r.body));assert.equal(r.body.imported,1);assert.equal(r.body.skipped,1);
  const invalid=await req('/import/clients','POST',{rows:[{title:'Não deve persistir',status:'Ativo'},{title:'',status:'Ativo'}],duplicates:'error'});assert.equal(invalid.status,422);assert.ok(!(await req('/records/clients')).body.some(x=>x.title==='Não deve persistir'));
 });
 await t.test('migração do protótipo preserva relações e não repete o mesmo conjunto',async()=>{
  const input={clients:[{id:'old-client',nome:'Contato antigo',empresa:'Empresa do protótipo',status:'Ativo',contato:'old@example.test'}],tasks:[{id:'old-task',titulo:'Demanda do protótipo',cliente:'Empresa do protótipo',coluna:'Concluído',prazo:'2026-11-12'}],propostas:[{id:'old-proposal',titulo:'Oferta antiga',cliente:'Empresa do protótipo',valor:333,status:'Em aberto'}]};
  const a=await req('/migration/craft','POST',input),b=await req('/migration/craft','POST',input);assert.equal(a.status,200,JSON.stringify(a.body));assert.equal(a.body.tasks,1);assert.equal(b.body.alreadyImported,true);
  const task=(await req('/records/tasks')).body.find(x=>x.title==='Demanda do protótipo');assert.equal(task.column,'Feito');assert.equal(task.status,'Concluída');assert.ok(task.clientId);
 });
 await t.test('anexos exigem sessão e links públicos só acessam arquivos do snapshot',async()=>{
  const tsk=await create('tasks',{title:'Revisão com anexo',status:'Aberta',kind:'Post',clientId:client.id,boardId:board.id,column:'A fazer'});
  const upload=async(name)=>{const body=new FormData();body.append('file',new Blob(['Conteúdo para teste de anexos.'],{type:'text/plain'}),name);const r=await fetch(base+'/records/tasks/'+tsk.id+'/attachments',{method:'POST',headers:{Cookie:jar.admin},body});assert.equal(r.status,201);};
  await upload('primeira-versao.txt');const first=(await req('/records/tasks/'+tsk.id+'/detail')).body.attachments[0];
  assert.equal((await fetch(base+'/attachments/'+first.id)).status,401);assert.equal((await fetch(base+'/attachments/'+first.id,{headers:{Cookie:jar.admin}})).status,200);
  const approval=await req('/tasks/'+tsk.id+'/approval','POST');assert.equal(approval.status,201);await upload('arquivo-posterior.txt');
  const publicView=await req(approval.body.url);assert.equal(publicView.body.snapshot.files.length,1);assert.equal((await fetch(base+approval.body.url+'/files/'+first.id)).status,200);
  const second=(await req('/records/tasks/'+tsk.id+'/detail')).body.attachments.find(x=>x.id!==first.id);assert.equal((await fetch(base+approval.body.url+'/files/'+second.id)).status,404);
 });
  await t.test('link final do Canva gera capa do post e some com a descricao do cliente',async()=>{
   const previousFetch=linkCoverFetch;
   const png=new Uint8Array([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a,1,2,3]);
   linkCoverFetch=async(url)=>{
    if(url==='https://canva.link/qa-cover')return new Response(null,{status:302,headers:{location:'https://www.canva.com/design/qa/view'}});
    if(url==='https://www.canva.com/design/qa/view')return new Response('<meta property="og:image" content="https://media.canva.com/qa.png">',{status:200,headers:{'content-type':'text/html'}});
    if(url==='https://media.canva.com/qa.png')return new Response(png,{status:200,headers:{'content-type':'image/png'}});
    return new Response(null,{status:404});
   };
   try{
    const tsk=await create('tasks',{title:'Post com capa Canva',status:'Aberta',kind:'Post',clientId:client.id,boardId:board.id,column:'A fazer',description:'Briefing interno do post',caption:'Legenda publica do post'});
    const link=await req('/records/tasks/'+tsk.id+'/attachment-links','POST',{url:'https://canva.link/qa-cover',role:'final'});
    assert.equal(link.status,201,JSON.stringify(link.body));
    assert.ok(link.body.coverId,'capa nao foi criada');
    const attachment=(await pool.query('SELECT * FROM attachments WHERE id=$1',[link.body.coverId])).rows[0];
    assert.equal(attachment.role,'final');
    assert.equal(attachment.mime,'image/png');
    assert.equal(attachment.source_attachment_id,link.body.id);
    const detail=(await req('/records/tasks/'+tsk.id+'/detail')).body;
    assert.ok(detail.attachments.some(x=>x.id===link.body.id));
    const taskState=(await req('/bootstrap')).body.records.tasks.find(x=>x.id===tsk.id);
    assert.equal(taskState.previewId,link.body.coverId);
    const round=await req('/tasks/'+tsk.id+'/approval','POST');
    assert.equal(round.status,201,JSON.stringify(round.body));
    const publicView=await req(round.body.url,'GET',undefined,'anon');
    assert.equal(publicView.status,200);
    assert.ok(publicView.body.snapshot.files.some(f=>f.id===link.body.coverId));
    assert.equal(publicView.body.snapshot.description,undefined);
    assert.equal(publicView.body.snapshot.caption,'Legenda publica do post');
    const failed=await create('tasks',{title:'Post capa bloqueada',status:'Aberta',kind:'Post',clientId:client.id,boardId:board.id,column:'A fazer'});
    linkCoverFetch=async(url)=>{
     if(url==='https://canva.link/blocked')return new Response(null,{status:301,headers:{location:'https://www.canva.com/design/qa/screen-token/edit'}});
     if(url==='https://canva.link/blocked-team')return new Response(null,{status:301,headers:{location:'https://www.canva.com/design/qa/team-token/edit'}});
     return new Response('blocked',{status:403,headers:{'content-type':'text/html'}});
    };
    const blocked=await req('/records/tasks/'+failed.id+'/attachment-links','POST',{url:'https://canva.link/blocked',role:'final'});
    assert.equal(blocked.status,201,JSON.stringify(blocked.body));
    assert.equal(blocked.body.coverId,null);
    assert.equal(blocked.body.thumbnailUrl,'https://www.canva.com/design/qa/screen-token/screen');
    assert.match(blocked.body.coverWarning,/capa do Canva/);
    const blockedDetail=(await req('/records/tasks/'+failed.id+'/detail')).body;
    assert.equal(blockedDetail.attachments.find(x=>x.id===blocked.body.id).thumbnail_url,'https://www.canva.com/design/qa/screen-token/screen');
    const demand=await create('tasks',{title:'Demanda com link Canva',status:'Aberta',kind:'Demanda',clientId:client.id,boardId:board.id,column:'A fazer'});
    const teamLink=await req('/records/tasks/'+demand.id+'/attachment-links','POST',{url:'https://canva.link/blocked-team',role:'team'});
    assert.equal(teamLink.status,201,JSON.stringify(teamLink.body));
    assert.equal(teamLink.body.coverId,null);
    assert.equal(teamLink.body.thumbnailUrl,'https://www.canva.com/design/qa/team-token/screen');
    assert.equal(teamLink.body.coverWarning,'');
    const demandDetail=(await req('/records/tasks/'+demand.id+'/detail')).body;
    const redirect=await fetch(base+'/attachments/'+blocked.body.id+'?preview=1',{redirect:'manual',headers:{Cookie:jar.admin}});
    assert.equal(redirect.status,302);
    assert.equal(redirect.headers.get('location'),'https://www.canva.com/design/qa/screen-token/screen');
    const kanban=(await req('/bootstrap')).body.records.tasks.find(x=>x.id===failed.id);
    assert.equal(kanban.previewId,blocked.body.id);
    const roundBlocked=await req('/tasks/'+failed.id+'/approval','POST');
    assert.equal(roundBlocked.status,201,JSON.stringify(roundBlocked.body));
    const publicBlocked=await req(roundBlocked.body.url,'GET',undefined,'anon');
    assert.equal(publicBlocked.body.snapshot.links[0].thumbnail_url,'https://www.canva.com/design/qa/screen-token/screen');
    const approvalCard=(await req('/bootstrap')).body.approvals.find(a=>a.id===roundBlocked.body.id);
    assert.equal(approvalCard.snapshot.links[0].thumbnail_url,'https://www.canva.com/design/qa/screen-token/screen');
    await pool.query("UPDATE approvals SET snapshot=jsonb_set(snapshot,'{links}',(SELECT coalesce(jsonb_agg(l - 'thumbnail_url'),'[]'::jsonb) FROM jsonb_array_elements(snapshot->'links') l)) WHERE id=$1",[roundBlocked.body.id]);
    const enriched=(await req('/bootstrap')).body.approvals.find(a=>a.id===roundBlocked.body.id);
    assert.equal(enriched.snapshot.links[0].thumbnail_url,'https://www.canva.com/design/qa/screen-token/screen');
    assert.equal(demandDetail.attachments.find(x=>x.id===teamLink.body.id).thumbnail_url,'https://www.canva.com/design/qa/team-token/screen');
   } finally { linkCoverFetch=previousFetch; }
  });
  await t.test('responsaveis padrao das criacoes sao configuraveis pelo administrador',async()=>{
   const me=(await req('/auth/me')).body;
   let setting=(await req('/workspace-settings/creationDefaults')).body;
   assert.deepEqual(setting.value.ownerIds,['@creator']);
   const save=async(ownerIds)=>{const r=await req('/workspace-settings/creationDefaults','PUT',{version:setting.version,value:{ownerIds}});assert.equal(r.status,200,JSON.stringify(r.body));setting=r.body;};
   assert.equal((await req('/workspace-settings/creationDefaults','PUT',{version:setting.version,value:{ownerIds:['@creator']}},'member')).status,403);
   const noticeCount=async(userId,title)=>Number((await pool.query("SELECT count(*) FROM notifications WHERE user_id=$1 AND title LIKE 'Voc%: ' || $2",[userId,title])).rows[0].count);
   await save([]);
   const none=await create('tasks',{title:'Demanda sem responsavel QA',status:'Aberta',kind:'Demanda',clientId:client.id,boardId:board.id,column:'A fazer'});
   assert.ok(!none.ownerId);
   assert.ok(!none.assignees?.length);
   await save([member.id,viewer.id]);
   const assigned=await create('tasks',{title:'Demanda responsaveis admin QA',status:'Aberta',kind:'Demanda',clientId:client.id,boardId:board.id,column:'A fazer'});
   assert.equal(assigned.ownerId,member.id);
   assert.deepEqual(assigned.assignees,[viewer.id]);
   assert.equal(await noticeCount(member.id,'Demanda responsaveis admin QA'),1);
   assert.equal(await noticeCount(viewer.id,'Demanda responsaveis admin QA'),1);
   await save(['@creator',member.id]);
   const chosen=await create('tasks',{title:'Demanda escolhida com padrao QA',status:'Aberta',kind:'Demanda',clientId:client.id,boardId:board.id,column:'A fazer',ownerId:viewer.id,assignees:[]});
   assert.equal(chosen.ownerId,viewer.id);
   assert.deepEqual(chosen.assignees,[me.id,member.id]);
   assert.equal(await noticeCount(viewer.id,'Demanda escolhida com padrao QA'),1);
   assert.equal(await noticeCount(me.id,'Demanda escolhida com padrao QA'),1);
   assert.equal(await noticeCount(member.id,'Demanda escolhida com padrao QA'),1);
   await save(['@creator']);
  });
 await t.test('decisões concorrentes têm somente um vencedor',async()=>{
  const tsk=await create('tasks',{title:'Revisão concorrente',status:'Aberta',kind:'Demanda',boardId:board.id,column:'A fazer'});const approval=await req('/tasks/'+tsk.id+'/approval','POST');
  const results=await Promise.all([1,2].map(n=>req(approval.body.url,'POST',{name:'Revisor '+n,decision:'Aprovado',reason:''},'anon')));assert.deepEqual(results.map(x=>x.status).sort(),[200,409]);
 });
 await t.test('módulos complementares gravam e reabrem dados estruturados',async()=>{
  for(const [resource,input]of [
    ['events',{title:'Reunião',status:'Agendada',startAt:'2026-11-10T12:00:00-03:00',endAt:'2026-11-10T13:00:00-03:00',scope:'Equipe'}],
    ['socialPosts',{title:'Planejamento social',status:'Rascunho',network:'Instagram',caption:'Legenda de teste'}],
    ['mediaPlans',{title:'Pedido de teste',status:'Aberto',kind:'Pedido de Inserção',mediaType:'Rádio',insertions:['Segunda, 10h']}],
    ['mindMaps',{title:'Mapa de teste',template:'Planejamento de campanha'}],
    ['funnels',{title:'Jornada de teste',template:'Captura de leads'}],
    ['squads',{title:'Squad de teste',status:'Ativo',members:[viewer.id],clientIds:[client.id]}],
    ['checklists',{title:'Conferência',status:'Em andamento',scope:'Equipe',initialItems:['Conferir briefing','Entregar material']}],
    ['scripts',{title:'Roteiro de teste',status:'Rascunho',kind:'Vídeo',content:'Cena 1'}],
    ['editorialPlans',{title:'Pauta de teste',status:'Planejado',content:'Conteúdo editorial'}]
  ]){const item=await create(resource,input);const saved=await req('/records/'+resource+'/'+item.id);assert.equal(saved.status,200,JSON.stringify(saved.body));assert.equal(saved.body.title,input.title);if(['mindMaps','funnels'].includes(resource))assert.ok(saved.body.nodes.length>1);}
 });
 await t.test('agenda pública persiste disponibilidade, protege versões e impede reserva concorrente',async()=>{
  const day=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(Date.now()+86400000));
  const weekday=new Date(day+'T12:00Z').getUTCDay();const config={enabled:true,version:0,windows:[{day:weekday,start:'09:00',end:'12:00'}]};
  assert.equal((await req('/agenda/availability','PUT',config,'viewer')).status,403);
  assert.equal((await req('/agenda/availability','PUT',{...config,windows:[{day:weekday,start:'12:00',end:'09:00'}]})).status,422);
  assert.equal((await req('/agenda/availability','PUT',{...config,windows:[...config.windows,{day:weekday,start:'10:00',end:'11:00'}]})).status,422);
  const saved=await req('/agenda/availability','PUT',config);assert.equal(saved.status,200,JSON.stringify(saved.body));assert.equal((await req('/agenda/availability','PUT',config)).status,409);
  const date=await create('specialDates',{title:'Data interna da agenda pública',date:day,repeat:'Nenhuma'});
  const key=specialDateOccurrenceKey({date:day,record:date});
  const input={month:day.slice(0,7),keys:[key],added:true};
  assert.equal((await req('/agenda/special-dates','PUT',input,'viewer')).status,403);
  const attempts=await Promise.all([req('/agenda/special-dates','PUT',input),req('/agenda/special-dates','PUT',input)]);
  assert.deepEqual(attempts.map(result=>result.body.changed).sort(),[0,1]);
  const item=(await req('/records/events')).body.find(event=>event.specialDateKey===key);
  assert.equal(item.scope,'Pessoal');
  assert.ok(!(await req('/bootstrap','GET',undefined,'member')).body.records.events.some(event=>event.id===item.id));
  assert.equal((await req('/agenda/special-dates','PUT',{...input,keys:['inexistente']})).status,422);
  const path='/public/agenda/'+saved.body.url.split('/').at(-1);const free=await req(path+'?day='+day,'GET',undefined,'anon');assert.equal(free.status,200);assert.ok(free.body.slots.length>0);assert.ok(!JSON.stringify(free.body).includes('description'));
  assert.ok(Array.isArray(free.body.openWeekdays)&&free.body.openWeekdays.includes(new Date(day+'T12:00Z').getUTCDay()));assert.ok(free.body.openWeekdays.every(n=>Number.isInteger(n)&&n>=0&&n<=6));
  assert.equal((await req('/agenda/special-dates','PUT',{...input,added:false})).body.changed,1);
  assert.equal((await req('/agenda/special-dates','PUT',{...input,added:false})).body.changed,0);
  const december={month:'2199-12',added:true};
  const decemberCount=commemorativeDates(2199).filter(item=>item.date.startsWith(december.month)).length;
  assert.equal((await req('/agenda/special-dates','PUT',december)).body.changed,decemberCount);
  assert.equal((await req('/agenda/special-dates','PUT',december)).body.changed,0);
  assert.ok((await req('/records/events')).body.some(event=>event.title==='Véspera de Natal'&&event.specialDateKey));
  assert.equal((await req(path+'?day=2026-02-31','GET',undefined,'anon')).status,422);
  const keyForBooking=()=>randomBytes(32).toString('hex');
  const inputs=[1,2].map(n=>({name:'Visitante '+n,email:'visitante@example.test',notes:'Contato privado',
   startAt:free.body.slots[0].startAt,requestId:randomUUID(),managementKey:keyForBooking()}));
  const booked=await Promise.all(inputs.map(input=>req(path,'POST',input,'anon')));
  assert.deepEqual(booked.map(x=>x.status).sort(),[201,409]);
  const winner=booked.findIndex(x=>x.status===201);
  const replay=await req(path,'POST',inputs[winner],'anon');
  assert.equal(replay.status,201);
  assert.equal(replay.body.manageUrl,booked[winner].body.manageUrl);
  assert.equal((await req(path,'POST',{...inputs[winner],managementKey:keyForBooking()},'anon')).status,409);
  const fresh=await req(path+'?day='+day,'GET',undefined,'anon');
  assert.ok(!fresh.body.slots.some(x=>x.startAt===inputs[0].startAt));
  assert.ok(!JSON.stringify(fresh.body).includes('visitante@example.test'));

  const reservationPath='/public/agenda-reservations/'+inputs[winner].managementKey;
  const reservation=await req(reservationPath+'?day='+day,'GET',undefined,'anon');
  assert.equal(reservation.headers.get('cache-control'),'no-store');
  assert.equal(reservation.body.reservation.canReschedule,true);
  assert.doesNotMatch(JSON.stringify(reservation.body),/visitante@example.test|Contato privado|Visitante [12]/);
  assert.equal((await req('/public/agenda-reservations/'+keyForBooking(),'GET',undefined,'anon')).status,404);
  const checkedVersion=reservation.body.reservation.version;
  const other=await req(path,'POST',{...inputs[winner],requestId:randomUUID(),managementKey:keyForBooking(),startAt:free.body.slots[1].startAt},'anon');
  assert.equal(other.status,201);
  assert.equal((await req(reservationPath,'POST',{action:'reschedule',version:checkedVersion,startAt:free.body.slots[1].startAt},'anon')).status,409);
  assert.equal((await req(reservationPath,'GET',undefined,'anon')).body.reservation.startAt,inputs[0].startAt);
  const target=free.body.slots[2].startAt;
  const moved=await req(reservationPath,'POST',{action:'reschedule',version:checkedVersion,startAt:target},'anon');
  assert.equal(moved.status,200,JSON.stringify(moved.body));
  assert.equal(moved.body.startAt,target);
  const movedAgain=await req(reservationPath,'POST',{action:'reschedule',version:checkedVersion,startAt:target},'anon');
  assert.equal(movedAgain.body.version,moved.body.version);
  const freed=await req(path+'?day='+day,'GET',undefined,'anon');
  assert.ok(freed.body.slots.some(x=>x.startAt===inputs[0].startAt));
  assert.ok(!freed.body.slots.some(x=>x.startAt===target));
  assert.equal((await req(reservationPath,'POST',{action:'cancel',version:checkedVersion},'anon')).status,409);
  const cancelled=await req(reservationPath,'POST',{action:'cancel',version:moved.body.version},'anon');
  assert.equal(cancelled.body.status,'Cancelada');
  assert.equal((await req(reservationPath,'POST',{action:'cancel',version:moved.body.version},'anon')).body.version,cancelled.body.version);
  assert.ok((await req(path+'?day='+day,'GET',undefined,'anon')).body.slots.some(x=>x.startAt===target));
  assert.equal((await req('/agenda/availability','PUT',{...config,enabled:false,version:saved.body.version})).status,200);assert.equal((await req(path+'?day='+day,'GET',undefined,'anon')).status,404);
  const secondPath='/public/agenda-reservations/'+other.body.manageUrl.split('/').at(-1);
  const second=(await req(secondPath,'GET',undefined,'anon')).body.reservation;
  assert.equal(second.canReschedule,false);
  assert.equal(second.canCancel,true);
  assert.equal((await req(secondPath,'POST',{action:'cancel',version:second.version},'anon')).body.status,'Cancelada');
 });
 await t.test('previsão de séries não materializadas é somente leitura e churn retorna dados agregados',async()=>{
  const account=await create('accounts',{title:'Conta QA projeção',openingBalance:0,status:'Ativa'});
  const date=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const draft=await create('transactions',{title:'Despesa recorrente da projeção',type:'Despesa',amount:0.25,
   status:'Pendente',accountId:account.id,clientId:client.id,dueDate:date});
  const series=await req('/finance/series','POST',{transactionId:draft.id,version:draft.version,count:2,
   frequency:'Diária',mode:'Repetir valor',openEnded:true,operationId:randomUUID()});
  assert.equal(series.status,200,JSON.stringify(series.body));
  const expected=(await pool.query('SELECT count FROM financial_series WHERE id=$1',[series.body.id])).rows[0].count;
  const report=await req('/finance/recurring-forecast');
  assert.equal(report.status,200);
  assert.ok(report.body.some(row=>row.type==='Despesa'&&row.clientId===client.id&&row.amount>0));
  assert.equal((await pool.query('SELECT count FROM financial_series WHERE id=$1',[series.body.id])).rows[0].count,expected);
  assert.equal((await req('/finance/client-churn','GET',undefined,'anon')).status,401);
  const churn=await req('/finance/client-churn?asOf='+date);
  assert.equal(churn.status,200,JSON.stringify(churn.body));
  assert.equal(churn.body.asOf,date);
  assert.equal(churn.body.partial,true);
  assert.deepEqual(Object.keys(churn.body).sort(),['asOf','base','from','lost','partial','rate'].sort());
 });
 await t.test('comentários entram no histórico e notificam responsáveis, sem autoaviso',async()=>{
  const row=await create('tasks',{title:'Colaboração de teste',kind:'Demanda',status:'Aberta',boardId:board.id,column:board.columns[0],ownerId:member.id,assignees:[member.id]});
  const before=(await req('/bootstrap','GET',undefined,'member')).body.notifications.length;
  assert.equal((await req('/records/tasks/'+row.id+'/comments','POST',{body:'Revisão da equipe'})).status,201);
  const detail=(await req('/records/tasks/'+row.id+'/detail')).body;assert.equal(detail.comments.length,1);assert.ok(detail.history.some(h=>h.action==='comment'));
  const alerts=(await req('/bootstrap','GET',undefined,'member')).body.notifications;assert.equal(alerts.length,before+1);assert.ok(alerts.some(n=>n.href==='/app/demandas?item='+row.id));
  assert.equal((await req('/records/tasks/'+row.id+'/comments','POST',{body:'Resposta do responsável'},'member')).status,201);
  assert.equal((await req('/bootstrap','GET',undefined,'member')).body.notifications.length,alerts.length);
 });
 await t.test('menu é persistido por usuário e valida os caminhos',async()=>{
  const prefs={collapsed:true,order:['clientes','demandas',''],hidden:['propostas']};
  assert.equal((await req('/preferences/navigation','PUT',prefs)).status,200);assert.deepEqual((await req('/preferences/navigation')).body,prefs);
  assert.equal((await req('/preferences/navigation','GET',undefined,'member')).body,null);
  assert.equal((await req('/preferences/navigation','PUT',{...prefs,hidden:['https://externo.test']})).status,422);
  assert.equal((await req('/preferences/navigation','GET',undefined,'anon')).status,401);
  const extended={...prefs,shown:['notas'],groupCollapsed:true};
  assert.equal((await req('/preferences/navigation','PUT',extended)).status,200);assert.deepEqual((await req('/preferences/navigation')).body,extended);
  assert.equal((await req('/preferences/navigation','GET',undefined,'member')).body,null);
  assert.equal((await req('/preferences/navigation','PUT',{...extended,shown:['../fora']})).status,422);
 });
 await t.test('visualização de demandas preserva filtros, formato e compactação',async()=>{
  const config={ownerId:member.id,priority:'Alta',boardId:board.id,view:'Gantt',compact:true};const saved=await req('/views','POST',{resource:'tasks',name:'Produção urgente',config});assert.equal(saved.status,201,JSON.stringify(saved.body));
  assert.deepEqual((await req('/views?resource=tasks')).body.find(v=>v.id===saved.body.id).config,config);
  assert.ok(!(await req('/views?resource=tasks','GET',undefined,'member')).body.some(v=>v.id===saved.body.id));
  const dated={boardId:board.id,datePeriod:'custom',dateField:'post',dateFrom:'2026-12-01',dateTo:'2026-12-15'};const withDate=await req('/views','POST',{resource:'tasks',name:'Postagens de dezembro',config:dated});assert.equal(withDate.status,201);assert.deepEqual(withDate.body.config,dated);
  assert.equal((await req('/views','POST',{resource:'tasks',name:'Inválida',config:{datePeriod:'sempre'}})).status,422);
  assert.equal((await req('/views','POST',{resource:'tasks',name:'Inválida',config:{dateFrom:'01/12/2026'}})).status,422);
  assert.equal((await req('/records/tasks/'+randomUUID(),'DELETE')).status,422,'exclusão sem versão é recusada sem erro interno');
 });
  await t.test('fotos de cliente exigem imagem própria e mantêm autorização no download',async()=>{
   const c=await create('clients',{title:'Identidade visual de teste',status:'Ativo',segment:'Tecnologia'});
   const file=new FormData();file.append('file',new Blob([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jv1sAAAAASUVORK5CYII=','base64')],{type:'image/png'}),'avatar.png');
   const response=await fetch(base+'/records/clients/'+c.id+'/attachments',{method:'POST',headers:{Cookie:jar.admin},body:file});assert.equal(response.status,201);const image=await response.json();assert.ok(image.id);
   const saved=await req('/records/clients/'+c.id,'PUT',edit('clients',c,{avatarId:image.id,color:'#ff6833'}));assert.equal(saved.status,200,JSON.stringify(saved.body));assert.equal(saved.body.avatarId,image.id);
   const loaded=await fetch(base+'/attachments/'+image.id+'/image',{headers:{Cookie:jar.admin}});assert.equal(loaded.status,200);assert.match(loaded.headers.get('content-type'),/image\/png/);
   assert.equal((await fetch(base+'/attachments/'+image.id+'/image')).status,401);
   const other=await create('clients',{title:'Outra identidade',status:'Ativo'});assert.equal((await req('/records/clients/'+other.id,'PUT',edit('clients',other,{avatarId:image.id}))).status,422);
  });
  await t.test('exclusão confirmada de demanda remove aprovações, snapshots, horas e anexos vinculados',async()=>{
   const work=await create('tasks',{title:'Demanda aprovada para exclusão QA',status:'Aberta',boardId:board.id,column:board.columns[0],clientId:client.id,kind:'Demanda'});
   const round=await req('/tasks/'+work.id+'/approval','POST');assert.equal(round.status,201,JSON.stringify(round.body));
   const token=round.body.url.split('/').at(-1);
   const decision=await req('/public/approval/'+token,'POST',{name:'Cliente de teste',decision:'Aprovado',reason:''},'anon');
   assert.equal(decision.status,200,JSON.stringify(decision.body));
   const actor=(await pool.query("SELECT id FROM users WHERE email='admin@example.test'")).rows[0].id,timeUser=randomUUID(),entryId=randomUUID();
   await pool.query("INSERT INTO users(id,name,email,password_hash,role) VALUES($1,'Timer QA',$2,'fixture','member')",[timeUser,timeUser+'@example.test']);
   await pool.query("INSERT INTO time_entries(id,user_id,task_id,started_at,ended_at,seconds) VALUES($1,$2,$3,now()-interval '1 hour',now(),3600)",[entryId,timeUser,work.id]);
   await pool.query("INSERT INTO time_entry_history(id,time_entry_id,user_id,reason,before_data,after_data) VALUES($1,$2,$3,'QA', '{}','{}')",[randomUUID(),entryId,timeUser]);
   await pool.query('INSERT INTO timers(user_id,task_id) VALUES($1,$2)',[timeUser,work.id]);
   await pool.query('INSERT INTO approval_decision_history(id,approval_id,client_id,data) VALUES($1,$2,$3,$4)',[randomUUID(),round.body.id,client.id,{decision:'Aprovado'}]);
   const commentId=randomUUID(),shareToken=randomUUID(),requestKey=randomUUID(),reviewId=randomUUID();
   await pool.query("INSERT INTO comments(id,resource,record_id,user_id,body) VALUES($1,'tasks',$2,$3,'Comentário local QA')",[commentId,work.id,actor]);
   await pool.query('INSERT INTO portal_requests(client_id,request_key,task_id) VALUES($1,$2,$3)',[client.id,requestKey,work.id]);
   await pool.query("INSERT INTO share_links(token_hash,resource,record_id,expires_at,created_by) VALUES($1,'tasks',$2,now()+interval '1 day',$3)",[shareToken,work.id,actor]);
   await pool.query("INSERT INTO shared_review_decisions(id,resource,record_id,record_version,name,decision,reason,snapshot) VALUES($1,'tasks',$2,1,'QA','Aprovado','','{}')",[reviewId,work.id]);
   const form=new FormData();form.append('file',new Blob([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jv1sAAAAASUVORK5CYII=','base64')],{type:'image/png'}),'aprovacao.png');
   const uploaded=await fetch(base+'/records/tasks/'+work.id+'/attachments',{method:'POST',headers:{Cookie:jar.admin},body:form});
   assert.equal(uploaded.status,201);const attachment=await uploaded.json(),current=(await req('/records/tasks/'+work.id)).body;
   assert.equal((await req('/records/tasks/'+work.id,'DELETE',{version:current.version})).status,422,'exclusão direta exige confirmação explícita');
   assert.equal((await pool.query('SELECT id FROM m_tasks WHERE id=$1',[work.id])).rowCount,1);
   const removed=await req('/records/tasks/'+work.id,'DELETE',{version:current.version,confirmed:true});
   assert.equal(removed.status,200,JSON.stringify(removed.body));
   assert.equal((await pool.query('SELECT id FROM m_tasks WHERE id=$1',[work.id])).rowCount,0);
   assert.equal((await pool.query('SELECT id FROM approvals WHERE task_id=$1',[work.id])).rowCount,0);
   assert.equal((await pool.query('SELECT id FROM approval_decisions WHERE approval_id=$1',[round.body.id])).rowCount,0);
   assert.equal((await pool.query('SELECT id FROM approval_decision_history WHERE approval_id=$1',[round.body.id])).rowCount,0);
   assert.equal((await pool.query('SELECT id FROM time_entries WHERE task_id=$1',[work.id])).rowCount,0);
   assert.equal((await pool.query('SELECT id FROM time_entry_history WHERE time_entry_id=$1',[entryId])).rowCount,0);
   assert.equal((await pool.query('SELECT user_id FROM timers WHERE task_id=$1',[work.id])).rowCount,0);
   assert.equal((await pool.query("SELECT id FROM comments WHERE resource='tasks' AND record_id=$1",[work.id])).rowCount,0);
   assert.equal((await pool.query('SELECT task_id FROM portal_requests WHERE task_id=$1',[work.id])).rowCount,0);
   assert.equal((await pool.query("SELECT id FROM shared_review_decisions WHERE resource='tasks' AND record_id=$1",[work.id])).rowCount,0);
   assert.ok((await pool.query('SELECT revoked_at FROM share_links WHERE token_hash=$1',[shareToken])).rows[0].revoked_at);
   assert.equal((await pool.query("SELECT id FROM attachments WHERE resource='tasks' AND record_id=$1",[work.id])).rowCount,0);
   assert.equal((await fetch(base+'/attachments/'+attachment.id,{headers:{Cookie:jar.admin}})).status,404);
   await pool.query('DELETE FROM users WHERE id=$1',[timeUser]);
   assert.equal((await pool.query('SELECT id FROM users WHERE id=$1',[actor])).rowCount,1);
  });
  await t.test('excluir publicação remove vínculos locais sem apagar a cópia externa e bloqueia entrega incerta',async()=>{
   const admin=(await pool.query("SELECT id FROM users WHERE email='admin@example.test'")).rows[0].id,accountId=randomUUID();
   await pool.query("INSERT INTO social_accounts(id,client_id,network,provider_id,name,encrypted_credentials,created_by) VALUES($1,$2,'Instagram',$3,'QA','{}',$4)",[accountId,client.id,'delete-'+accountId,admin]);
   const published=await create('socialPosts',{title:'Post publicado para exclusão QA',clientId:client.id,status:'Publicado',network:'Instagram'}),targetId=randomUUID(),mediaId=randomUUID();
   await pool.query("INSERT INTO social_targets(id,post_id,network,account_id,status,published_at,snapshot,version) VALUES($1,$2,'Instagram',$3,'Publicado',now(),'{}',1)",[targetId,published.id,accountId]);
   await pool.query("INSERT INTO social_metrics(id,account_id,target_id,day,metrics) VALUES($1,$2,$3,current_date,'{}')",[randomUUID(),accountId,targetId]);
   await pool.query("INSERT INTO social_media_items(id,account_id,external_id,kind,permalink,published_at,target_id) VALUES($1,$2,$3,'Post','https://social.example.test/published-qa',now(),$4)",[mediaId,accountId,'external-'+mediaId,targetId]);
   const fresh=(await req('/records/socialPosts/'+published.id)).body;
   assert.equal((await req('/records/socialPosts/'+published.id,'DELETE',{version:fresh.version})).status,422);
   const deleted=await req('/records/socialPosts/'+published.id,'DELETE',{version:fresh.version,confirmed:true});assert.equal(deleted.status,200,JSON.stringify(deleted.body));
   assert.equal((await pool.query('SELECT id FROM m_social_posts WHERE id=$1',[published.id])).rowCount,0);
   assert.equal((await pool.query('SELECT id FROM social_targets WHERE id=$1',[targetId])).rowCount,0);
   assert.equal((await pool.query('SELECT id FROM social_metrics WHERE target_id=$1',[targetId])).rowCount,0);
   const external=(await pool.query('SELECT target_id,permalink FROM social_media_items WHERE id=$1',[mediaId])).rows[0];
   assert.equal(external.target_id,null);assert.equal(external.permalink,'https://social.example.test/published-qa');

   const uncertain=await create('socialPosts',{title:'Post com resultado incerto QA',clientId:client.id,status:'Pronto para conexão',network:'Instagram'}),uncertainTarget=randomUUID();
   await pool.query("INSERT INTO social_targets(id,post_id,network,account_id,status,snapshot,version) VALUES($1,$2,'Instagram',$3,'Resultado incerto','{}',1)",[uncertainTarget,uncertain.id,accountId]);
   const blocked=await req('/records/socialPosts/'+uncertain.id,'DELETE',{version:uncertain.version,confirmed:true});
   assert.equal(blocked.status,409,JSON.stringify(blocked.body));
   assert.equal((await pool.query('SELECT id FROM m_social_posts WHERE id=$1',[uncertain.id])).rowCount,1);
   assert.equal((await pool.query('SELECT id FROM social_targets WHERE id=$1',[uncertainTarget])).rowCount,1);
  });
  await t.test('fixação e ordem de clientes persistem por conta e não aceitam IDs inexistentes',async()=>{
  const preferences={pins:[client.id,client.id],order:[client.id]};assert.equal((await req('/preferences/clients','PUT',preferences)).status,200);
  assert.deepEqual((await req('/preferences/clients')).body,{pins:[client.id],order:[client.id]});assert.deepEqual((await req('/preferences/clients','GET',undefined,'member')).body,{pins:[],order:[]});
  assert.equal((await req('/preferences/clients','PUT',{pins:[randomUUID()],order:[]})).status,404);assert.equal((await req('/preferences/clients','GET',undefined,'anon')).status,401);
 });
 await t.test('central estratégica salva por cliente e compartilha somente conteúdo escolhido',async()=>{
  const strategy=await create('strategies',{clientId:client.id,overview:'<p>Resumo aprovado</p>',persona:'Pessoa de referência'});
  assert.match(strategy.title,/Central Estratégica/);const link=await req('/records/strategies/'+strategy.id+'/share','POST');assert.equal(link.status,200,JSON.stringify(link.body));
  const publicView=await req(link.body.url,'GET',undefined,'anon');assert.equal(publicView.status,200);assert.equal(publicView.body.overview,'<p>Resumo aprovado</p>');assert.equal(publicView.body.clientId,undefined);assert.equal(publicView.body.ownerId,undefined);assert.ok(!JSON.stringify(publicView.body).includes('Observação interna'));
  await req('/records/strategies/'+strategy.id+'/share','DELETE');assert.equal((await req(link.body.url,'GET',undefined,'anon')).status,404);
 });
 await t.test('editor de etiquetas atualiza ideias, une duplicadas e preserva votos',async()=>{
  const rows=await Promise.all([1,2].map(i=>create('ideas',{title:'Etiqueta '+i,status:'Nova',description:'Preservar descrição',tags:[{name:'Teste global',color:'#123456'},{name:'Editorial',color:'#654321'}]})));
  await req('/ideas/'+rows[0].id+'/vote','POST');
  assert.equal((await req('/ideas/tags/update','POST',{name:'Teste global',nextName:'Editorial',color:'#aabbcc'},'viewer')).status,403);
  const renamed=await req('/ideas/tags/update','POST',{name:'Teste global',nextName:'Editorial',color:'#aabbcc'});assert.equal(renamed.status,200,JSON.stringify(renamed.body));assert.equal(renamed.body.updated,2);
  const saved=(await req('/records/ideas/'+rows[0].id)).body;assert.deepEqual(saved.tags,[{name:'Editorial',color:'#aabbcc'}]);assert.equal(saved.description,'Preservar descrição');assert.equal(saved.votes.length,1);
  assert.equal((await req('/ideas/tags/update','POST',{name:'Editorial',remove:true})).status,200);assert.deepEqual((await req('/records/ideas/'+rows[0].id)).body.tags,[]);
 });
 await t.test('ideia vai para o quadro escolhido, preserva referências e não duplica o card',async()=>{
  const destination=await create('boards',{title:'Destino da ideia',columns:['Recebidas','Finalizadas']});
  const idea=await create('ideas',{title:'Ideia com referências',status:'Nova',description:'Roteiro base',tags:[{name:'Conteúdo',color:'#aabbcc'}],links:['https://example.test/referencia']});
  const result=await req('/records/ideas/'+idea.id+'/convert','POST',{boardId:destination.id});assert.equal(result.status,200,JSON.stringify(result.body));
  const task=(await req('/records/tasks/'+result.body.id)).body;assert.equal(task.boardId,destination.id);assert.equal(task.column,'Recebidas');assert.match(task.description,/https:\/\/example.test\/referencia/);assert.equal(task.tags[0].name,'Conteúdo');
  assert.equal((await req('/records/ideas/'+idea.id+'/convert','POST',{boardId:board.id})).body.id,task.id);assert.equal((await req('/records/ideas/'+idea.id)).body.status,'Usada');
 });
 await t.test('checklists transitam entre a aba e demandas com versões, marcações e idempotência de concorrência',async()=>{
  let destination=await create('tasks',{title:'Transferências de checklist',status:'Aberta',kind:'Demanda',boardId:board.id,column:board.columns[0]});
  let source=await create('checklists',{title:'Lista transferível',status:'Em andamento',scope:'Pessoal',initialItems:['Primeira etapa','Segunda etapa']});
  source=(await req('/records/checklists/'+source.id,'PUT',edit('checklists',source,{checkItems:source.checkItems.map((item,i)=>({...item,done:i===0}))}))).body;
  const transfer=(task,input,who='admin')=>req('/tasks/'+task.id+'/checklists/transfer','POST',{taskVersion:task.version,...input},who);
  const copyInput={direction:'into-task',mode:'copy',sourceId:source.id,sourceVersion:source.version};
  const copied=await transfer(destination,copyInput);assert.equal(copied.status,200,JSON.stringify(copied.body));
  assert.equal(copied.body.task.checklists.length,1);assert.ok(copied.body.task.checklists[0].items.every(i=>!i.done));
  assert.notEqual(copied.body.task.checklists[0].items[0].id,source.checkItems[0].id);
  assert.equal((await req('/records/checklists/'+source.id)).status,200);
  assert.equal((await transfer(destination,copyInput)).status,409);destination=copied.body.task;
  const staleSource=await transfer(destination,{...copyInput,sourceVersion:source.version-1});assert.equal(staleSource.status,409);
  assert.equal((await req('/records/tasks/'+destination.id)).body.version,destination.version);
  const moved=await transfer(destination,{...copyInput,mode:'move'});assert.equal(moved.status,200,JSON.stringify(moved.body));destination=moved.body.task;
  const embedded=destination.checklists.find(l=>l.id===source.id);assert.deepEqual(embedded.items,source.checkItems);
  assert.equal((await req('/records/checklists/'+source.id)).status,404);
  const copyOut={direction:'out-of-task',mode:'copy',checklistId:embedded.id};
  const exported=await transfer(destination,copyOut);assert.equal(exported.status,200,JSON.stringify(exported.body));
  assert.equal(exported.body.task.checklists.length,2);assert.equal(exported.body.checklist.checkItems[0].done,true);
  assert.notEqual(exported.body.checklist.checkItems[0].id,embedded.items[0].id);
  assert.equal((await transfer(destination,copyOut)).status,409);destination=exported.body.task;
  const movedOut=await transfer(destination,{...copyOut,mode:'move'});assert.equal(movedOut.status,200,JSON.stringify(movedOut.body));
  assert.equal(movedOut.body.task.checklists.length,1);assert.deepEqual(movedOut.body.checklist.checkItems,embedded.items);
  assert.equal((await req('/records/checklists/'+movedOut.body.checklist.id)).body.checkItems[0].done,true);
  assert.equal((await transfer(movedOut.body.task,{direction:'into-task',mode:'copy',sourceId:movedOut.body.checklist.id,sourceVersion:movedOut.body.checklist.version},'viewer')).status,403);
  const raceSource=await create('checklists',{title:'Mover uma única vez',status:'Em andamento',scope:'Pessoal',initialItems:['Item único']});
  const destinations=await Promise.all([1,2].map(i=>create('tasks',{title:'Destino concorrente '+i,status:'Aberta',kind:'Demanda',boardId:board.id,column:board.columns[0]})));
  const race=await Promise.all(destinations.map(task=>transfer(task,{direction:'into-task',mode:'move',sourceId:raceSource.id,sourceVersion:raceSource.version})));
  assert.deepEqual(race.map(r=>r.status).sort(),[200,404]);
  const current=await Promise.all(destinations.map(task=>req('/records/tasks/'+task.id)));assert.equal(current.reduce((n,r)=>n+(r.body.checklists||[]).length,0),1);
 });
 await t.test('transferência de checklist respeita privacidade e recusa perdas de metadados e comentários',async()=>{
  const destination=await create('tasks',{title:'Destino protegido',status:'Aberta',kind:'Post',boardId:board.id,column:board.columns[0]});
  const transfer=source=>req('/tasks/'+destination.id+'/checklists/transfer','POST',{taskVersion:destination.version,direction:'into-task',mode:'move',sourceId:source.id,sourceVersion:source.version});
  const privateSource=await create('checklists',{title:'Lista privada de outra pessoa',status:'Em andamento',scope:'Pessoal',initialItems:['Preservar']});
  await pool.query('UPDATE m_checklists SET created_by=$2,owner_id=$2 WHERE id=$1',[privateSource.id,member.id]);
  assert.equal((await transfer(privateSource)).status,404);
  const dated=await create('checklists',{title:'Lista com prazo próprio',status:'Em andamento',scope:'Pessoal',dueDate:'2026-12-20',initialItems:['Preservar prazo']});
  assert.equal((await transfer(dated)).status,409);assert.equal((await req('/records/checklists/'+dated.id)).body.dueDate,'2026-12-20');
  const commented=await create('checklists',{title:'Lista com histórico de conversa',status:'Em andamento',scope:'Pessoal',initialItems:['Preservar conversa']});
  assert.equal((await req('/records/checklists/'+commented.id+'/comments','POST',{body:'Comentário que precisa permanecer'})).status,201);
  assert.equal((await transfer(commented)).status,409);assert.equal((await req('/records/checklists/'+commented.id+'/detail')).body.comments.length,1);
  const copied=await req('/tasks/'+destination.id+'/checklists/transfer','POST',{taskVersion:destination.version,direction:'into-task',mode:'copy',sourceId:commented.id,sourceVersion:commented.version,keepDone:true});
  assert.equal(copied.status,200,JSON.stringify(copied.body));assert.equal((await req('/records/checklists/'+commented.id)).status,200);
  assert.equal(copied.body.task.checklists.length,1);
 });
 await t.test('índice de portais exige permissão, respeita clientes e não retorna segredos',async()=>{
  assert.equal((await req('/client-portals','GET',undefined,'anon')).status,401);
  assert.equal((await req('/client-portals','GET',undefined,'viewer')).status,403);
  assert.equal((await req('/client-portals','GET',undefined,'member')).status,403);
  const other=await create('clients',{title:'Portal fora do escopo',status:'Ativo'});
  assert.equal((await req('/clients/'+other.id+'/portal','PUT',{email:'outro-portal@example.test',slug:'outro-portal-escopo',enabled:true,areas:['mensagens']})).status,200);
  const admin=await req('/client-portals');assert.equal(admin.status,200);assert.ok(admin.body.accounts.some(a=>a.clientId===other.id));
  const created=await req('/users','POST',{name:'Gestor portal escopado',email:'portal-manager@example.test',password:'PortalManager-Local-12345',role:'member'});assert.equal(created.status,201);
  assert.equal((await req('/users/'+created.body.id,'PATCH',{permissions:['clientData','clients'],clientScope:{all:false,clientIds:[client.id]}})).status,200);
  await req('/auth/login','POST',{email:'portal-manager@example.test',password:'PortalManager-Local-12345'},'portalManager');
  const scoped=await req('/client-portals','GET',undefined,'portalManager');assert.equal(scoped.status,200);assert.ok(scoped.body.accounts.length>0);assert.ok(scoped.body.accounts.every(a=>a.clientId===client.id));
  const fields=['clientId','email','slug','enabled','loginCount','lastAccess'];for(const account of scoped.body.accounts)assert.deepEqual(Object.keys(account).sort(),fields.sort());
  assert.doesNotMatch(JSON.stringify(scoped.body),/password_hash|token_hash|accessToken|passwordHash/);
 });
await t.test('CRM: configurações, contatos e conversão preservam permissões, versões e idempotência',async t=>{
 let lead,contact;
 const date=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 await t.test('configuração tem CAS e valida meta inteira e cores',async()=>{
  const config=(await req('/crm/config')).body;assert.ok(Array.isArray(config.value.origins));
  let r=await req('/crm/config','PUT',{...config.value,version:config.version,monthlyGoal:7,segments:['Serviços'],messageTemplates:[{id:randomUUID(),title:'Contato inicial',body:'Registro fictício de teste.'}]});assert.equal(r.status,200,JSON.stringify(r.body));assert.equal(r.body.version,config.version+1);
  assert.equal((await req('/crm/config','PUT',{...config.value,version:config.version})).status,409);
  assert.equal((await req('/crm/config','PUT',{...r.body.value,version:r.body.version,monthlyGoal:1.5})).status,422);
  assert.equal((await req('/crm/config','PUT',{...r.body.value,version:r.body.version,stageColors:{'Novo Lead':'red'}})).status,422);
 });
 await t.test('cadastro da oportunidade persiste campos comerciais observados',async()=>{
  lead=await create('leads',{title:'Lead fictício CRM completo',status:'Novo Lead',email:'crm-conversion@example.test',contact:'Pessoa de teste',document:'12345678000199',address:'Endereço fictício',amount:100.01,setupFee:10.02,source:'Indicação',expectedClose:date,tags:[{name:'Auditoria',color:'#6958cf'}]});
  assert.equal(lead.setupFee,10.02);assert.equal(lead.contact,'Pessoa de teste');assert.equal(lead.tags[0].name,'Auditoria');
  const h=(await req('/records/leads/'+lead.id+'/detail')).body.history;assert.ok(h.some(e=>e.action==='crm_stage'&&e.detail.from===''&&e.detail.to==='Novo Lead'));
 });
 await t.test('contato repetido simultâneo só incrementa uma versão e mantém uma atividade',async()=>{
  contact={version:lead.version,requestId:randomUUID(),channel:'Ligação',result:'Pediu retorno',note:'Contato fictício sem envio externo.',date,nextStep:'Retomar conversa',dueDate:date};
  const results=await Promise.all([req('/crm/leads/'+lead.id+'/contact','POST',contact),req('/crm/leads/'+lead.id+'/contact','POST',contact)]);assert.ok(results.every(r=>r.status===200),JSON.stringify(results));assert.equal(results[0].body.version,lead.version+1);assert.equal(results[1].body.version,lead.version+1);lead=results[0].body;
  const h=(await req('/records/leads/'+lead.id+'/detail')).body.history;assert.equal(h.filter(e=>e.action==='crm_contact').length,1);assert.equal(lead.lastContact,date);assert.equal(lead.nextStep,'Retomar conversa');
 });
 await t.test('contato recusa versão antiga, próximo passo sem data e data futura',async()=>{
  assert.equal((await req('/crm/leads/'+lead.id+'/contact','POST',{...contact,requestId:randomUUID()})).status,409);
  assert.equal((await req('/crm/leads/'+lead.id+'/contact','POST',{...contact,version:lead.version,requestId:randomUUID(),dueDate:''})).status,422);
  assert.equal((await req('/crm/leads/'+lead.id+'/contact','POST',{...contact,version:lead.version,requestId:randomUUID(),date:'2099-01-01'})).status,422);
 });
 await t.test('relatório inclui contato e mudanças reais de etapa sem duplicar movimento por edição simples',async()=>{
  let r=await req('/records/leads/'+lead.id,'PUT',edit('leads',lead,{status:'Contato Feito'}));assert.equal(r.status,200);lead=r.body;
  r=await req('/records/leads/'+lead.id,'PUT',edit('leads',lead,{notes:'Notas internas de teste'}));assert.equal(r.status,200);lead=r.body;
  const report=await req('/crm/report?from='+date+'&to='+date);assert.equal(report.status,200);assert.equal(report.body.events.filter(e=>e.leadId===lead.id&&e.action==='crm_contact').length,1);assert.equal(report.body.events.filter(e=>e.leadId===lead.id&&e.action==='crm_stage').length,2);
 });
 await t.test('CRM não é liberado por ausência de permissão; leitura não pode alterar nem converter',async()=>{
  for(const [who,permissions,role] of [['crm-only',['crm'],'member'],['crm-denied',[],'member'],['crm-viewer',['crm','clients','clientData'],'viewer'],['crm-scoped',['crm','clients','clientData'],'member']]){
   const r=await req('/users','POST',{name:who,email:who+'@example.test',password:'CRM-Teste-Local-12345',role});assert.equal(r.status,201);await pool.query('UPDATE users SET permissions=$2,client_scope=$3 WHERE id=$1',[r.body.id,JSON.stringify(permissions),JSON.stringify({all:who!=='crm-scoped',clientIds:[]})]);await req('/auth/login','POST',{email:who+'@example.test',password:'CRM-Teste-Local-12345'},who);
  }
  assert.equal((await req('/crm/config','GET',undefined,'crm-denied')).status,403);
  assert.equal((await req('/crm/report','GET',undefined,'crm-denied')).status,403);
  assert.equal((await req('/crm/leads/'+lead.id+'/contact','POST',{...contact,version:lead.version,requestId:randomUUID()},'crm-denied')).status,403);
  assert.equal((await req('/crm/leads/'+lead.id+'/contact','POST',{...contact,version:lead.version,requestId:randomUUID()},'crm-viewer')).status,403);
  assert.equal((await req('/crm/leads/'+lead.id+'/convert-client','POST',{version:lead.version},'crm-only')).status,403);
  assert.equal((await req('/crm/leads/'+lead.id+'/convert-client','POST',{version:lead.version},'crm-scoped')).status,403);
 });
 await t.test('conversão é atômica e idempotente sem convite nem receita automática',async()=>{
  const transactions=(await pool.query('SELECT count(*) FROM m_transactions')).rows[0].count,accounts=(await pool.query('SELECT count(*) FROM portal_accounts')).rows[0].count;
  assert.equal((await req('/crm/leads/'+lead.id+'/convert-client','POST',{version:lead.version-1})).status,409);
  const [a,b]=await Promise.all([req('/crm/leads/'+lead.id+'/convert-client','POST',{version:lead.version}),req('/crm/leads/'+lead.id+'/convert-client','POST',{version:lead.version})]);assert.equal(a.status,200,JSON.stringify(a.body));assert.equal(b.status,200,JSON.stringify(b.body));assert.equal(a.body.clientId,b.body.clientId);assert.notEqual(a.body.alreadyConverted,b.body.alreadyConverted);
  const client=(await req('/records/clients/'+a.body.clientId)).body;assert.equal(client.contact,'Pessoa de teste');assert.equal(client.monthlyFee,100.01);assert.equal(client.email,'crm-conversion@example.test');assert.equal((await pool.query("SELECT count(*) FROM m_clients WHERE data->>'email'='crm-conversion@example.test'")).rows[0].count,'1');assert.equal((await pool.query('SELECT count(*) FROM m_transactions')).rows[0].count,transactions);assert.equal((await pool.query('SELECT count(*) FROM portal_accounts')).rows[0].count,accounts);
  const duplicate=await create('leads',{title:'Lead duplicado fictício',status:'Novo Lead',email:client.email});assert.equal((await req('/crm/leads/'+duplicate.id+'/convert-client','POST',{version:duplicate.version})).status,409);
 });
});
 await t.test('configurações pessoais: perfil, sessões próprias e histórico sem segredos',async()=>{
  const password='Conta-Local-Segura-12345';
  const created=await req('/users','POST',{name:'Conta pessoal fictícia',email:'account-settings@example.test',password,role:'member'});assert.equal(created.status,201);
  const owner=created.body.id;
  await req('/auth/login','POST',{email:created.body.email,password},'account-a');
  await req('/auth/login','POST',{email:created.body.email,password},'account-b');
  let sessions=await req('/auth/sessions','GET',undefined,'account-a');assert.equal(sessions.status,200);assert.equal(sessions.body.total,2);assert.equal(sessions.body.sessions.filter(s=>s.current).length,1);assert.doesNotMatch(JSON.stringify(sessions.body),/token_hash|password_hash|m88_session/);
  const profile={name:'Conta pessoal fictícia',email:created.body.email,phone:'',jobTitle:'Designer',document:'000.000.000-00',department:'Criação'};
  let result=await req('/auth/profile','PATCH',profile,'account-a');assert.equal(result.status,200);assert.equal(result.body.document,profile.document);assert.equal(result.body.department,'Criação');assert.equal((await req('/auth/me','GET',undefined,'account-a')).body.department,'Criação');
  assert.equal((await req('/auth/profile','PATCH',{...profile,avatarDataUrl:'data:image/svg+xml;base64,PHN2Zz4='},'account-a')).status,422);
  assert.equal((await req('/auth/profile','PATCH',{...profile,avatarDataUrl:'data:image/png;base64,AA=='},'account-a')).status,422);
  const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Zl1sAAAAASUVORK5CYII=';
  result=await req('/auth/profile','PATCH',{...profile,avatarDataUrl:png},'account-a');assert.equal(result.status,200);assert.equal(result.body.avatarDataUrl,png);
  result=await req('/auth/profile','PATCH',{name:profile.name,email:profile.email,phone:'',jobTitle:'Designer'},'account-a');assert.equal(result.status,200);assert.equal(result.body.department,'Criação');assert.equal(result.body.avatarDataUrl,png);
  result=await req('/auth/sessions/revoke-others','POST',{currentPassword:'Senha incorreta'},'account-a');assert.equal(result.status,403);assert.equal((await req('/auth/me','GET',undefined,'account-b')).status,200);
  result=await req('/auth/sessions/revoke-others','POST',{currentPassword:password},'account-a');assert.equal(result.status,200);assert.equal(result.body.revoked,1);
  assert.equal((await req('/auth/me','GET',undefined,'account-a')).status,200);assert.equal((await req('/auth/me','GET',undefined,'account-b')).status,401);assert.equal((await req('/auth/me')).status,200);
  sessions=await req('/auth/sessions','GET',undefined,'account-a');assert.equal(sessions.body.total,1);assert.equal(sessions.body.sessions[0].current,true);
  const history=await req('/auth/access-history','GET',undefined,'account-a');assert.equal(history.status,200);assert.ok(history.body.items.some(e=>e.action==='sessions_revoked'));assert.ok(history.body.items.filter(e=>e.action==='login').length===2);assert.doesNotMatch(JSON.stringify(history.body),/token_hash|password_hash|currentPassword|Conta-Local/);
  const other=(await req('/auth/access-history')).body;const otherIds=new Set(other.items.map(e=>e.id));assert.ok(history.body.items.every(e=>!otherIds.has(e.id)));assert.equal((await req('/auth/access-history?page=0','GET',undefined,'account-a')).status,422);assert.equal((await req('/auth/sessions','GET',undefined,'anon')).status,401);
  assert.equal((await pool.query('SELECT count(*) FROM audit_log WHERE user_id=$1 AND action=\'sessions_revoked\'',[owner])).rows[0].count,'1');
 });
 await t.test('permissão isolada de aprovação mantém bootstrap saudável sem expor tarefas',async()=>{
  const u=(await req('/users','POST',{name:'Aprovação sem produção',email:'approval-only@example.test',password:'Approval-Only-Test-12345',role:'member'})).body;
  await req('/users/'+u.id,'PATCH',{permissions:['approval','clients']});await req('/auth/login','POST',{email:u.email,password:'Approval-Only-Test-12345'},'approvalOnly');
  const r=await req('/bootstrap','GET',undefined,'approvalOnly');assert.equal(r.status,200,JSON.stringify(r.body));assert.deepEqual(r.body.approvals,[]);assert.deepEqual(r.body.records.tasks,[]);
 });
 await t.test('compartilhamento de notas e checklist permite edição autorizada sem transferir exclusão',async()=>{
  for(const resource of ['notes','checklists']){
   const source=await create(resource,{title:'Compartilhado de teste '+resource,scope:'Pessoal',sharedWith:[member.id],...(resource==='checklists'?{status:'Em andamento',initialItems:['Item de teste']}:{content:'Texto inicial'})});
   assert.ok((await req('/records/'+resource,'GET',undefined,'member')).body.some(x=>x.id===source.id));assert.equal((await req('/records/'+resource+'/'+source.id,'GET',undefined,'viewer')).status,404);
   const changed=await req('/records/'+resource+'/'+source.id,'PUT',edit(resource,source,{title:'Edição pelo participante'}),'member');assert.equal(changed.status,200,JSON.stringify(changed.body));
   assert.equal((await req('/records/'+resource+'/'+source.id,'DELETE',{version:changed.body.version},'member')).status,403);
   assert.equal((await req('/records/'+resource+'/'+source.id,'PUT',edit(resource,changed.body,{scope:'Equipe'}),'member')).status,403);
   const revoked=await req('/records/'+resource+'/'+source.id,'PUT',edit(resource,changed.body,{sharedWith:[]}));assert.equal(revoked.status,200,JSON.stringify(revoked.body));assert.equal((await req('/records/'+resource+'/'+source.id,'GET',undefined,'member')).status,404);
  }
 });
 await t.test('pastas são pessoais e remoção preserva conteúdo com controle de versão',async()=>{
  const created=await req('/workspace-folders/notes','POST',{name:'Pasta editorial'});assert.equal(created.status,201);const folder=created.body;
  assert.equal((await req('/workspace-folders/notes','POST',{name:'pasta EDITORIAL'})).status,409);
  const note=await create('notes',{title:'Nota que permanece',scope:'Pessoal',folder:folder.name,content:'Preservar conteúdo'});
  assert.ok(!(await req('/workspace-folders/notes','GET',undefined,'member')).body.some(x=>x.id===folder.id));
  assert.equal((await req('/workspace-folders/notes/'+folder.id,'DELETE',{version:folder.version},'member')).status,404);
  const rename=await req('/workspace-folders/notes/'+folder.id,'PATCH',{version:folder.version,name:'Editorial revisado'});assert.equal(rename.status,200);assert.equal((await req('/records/notes/'+note.id)).body.folder,'Editorial revisado');
  assert.equal((await req('/workspace-folders/notes/'+folder.id,'DELETE',{version:folder.version})).status,409);
  assert.equal((await req('/workspace-folders/notes/'+folder.id,'DELETE',{version:rename.body.version})).status,200);
  const kept=(await req('/records/notes/'+note.id)).body;assert.equal(kept.content,'Preservar conteúdo');assert.ok(!kept.folder);
  assert.equal((await req('/workspace-folders/notes','POST',{name:'Sem escrita'},'viewer')).status,403);
 });
 await t.test('tipos de demanda persistem, validam, versionam e protegem vínculos no PostgreSQL',async()=>{
  const type=await create('taskTypes',{title:'Editorial QA',color:'#4b9fe1'});
  assert.equal((await req('/records/taskTypes/'+type.id)).body.color,'#4b9fe1');
  const view=await req('/views','POST',{resource:'tasks',name:'Filtro editorial',config:{workTypeId:type.id,sort:'due',kind:'Demanda',boardId:board.id}});assert.equal(view.status,201,JSON.stringify(view.body));assert.equal((await req('/views?resource=tasks')).body.find(v=>v.id===view.body.id).config.workTypeId,type.id);assert.equal(view.body.config.sort,'due');
  assert.equal((await req('/records/taskTypes','POST',{title:' editorial qa ',color:'#4b9fe1'})).status,409);
  assert.equal((await req('/records/taskTypes','POST',{title:'Cor inválida',color:'red'})).status,422);
  assert.equal((await req('/records/taskTypes','POST',{title:'Leitura',color:'#4b9fe1'},'viewer')).status,403);
  let linked=await create('tasks',{title:'Trabalho classificado',status:'Aberta',kind:'Demanda',boardId:board.id,column:board.columns[0],workTypeId:type.id});
  assert.equal((await req('/records/tasks/'+linked.id)).body.workTypeId,type.id);
  const renamed=await req('/records/taskTypes/'+type.id,'PUT',edit('taskTypes',type,{title:'Editorial revisado'}));assert.equal(renamed.status,200);
  assert.equal((await req('/records/taskTypes/'+type.id,'PUT',edit('taskTypes',type,{title:'Edição antiga'}))).status,409);
  assert.equal((await req('/records/taskTypes/'+type.id,'DELETE',{version:renamed.body.version})).status,409);
  assert.equal((await req('/records/tasks','POST',{title:'Tipo ausente',status:'Aberta',boardId:board.id,column:board.columns[0],workTypeId:randomUUID()})).status,404);
  linked=(await req('/records/tasks/'+linked.id,'PUT',edit('tasks',linked,{workTypeId:''}))).body;
  assert.equal(linked.workTypeId,'');
  assert.equal((await req('/records/taskTypes/'+type.id,'DELETE',{version:renamed.body.version})).status,200);
 });
 await t.test('aparência de projeto persiste sem descartar a capa anterior',async()=>{
  const project=await create('projects',{title:'Projeto visual QA',status:'Planejado',clientId:client.id,color:'#2563eb',icon:'Quadro',coverGradient:'gradiente-14'});
  const loaded=(await req('/records/projects/'+project.id)).body;assert.equal(loaded.color,'#2563eb');assert.equal(loaded.icon,'Quadro');assert.equal(loaded.coverGradient,'gradiente-14');
  const updated=await req('/records/projects/'+project.id,'PUT',edit('projects',loaded,{color:'#0f766e',icon:'Câmera'}));assert.equal(updated.status,200);assert.equal((await req('/records/projects/'+project.id)).body.icon,'Câmera');
 });
 await t.test('pessoas do portal têm permissões, privacidade e revogação independentes',async()=>{
  const c=await create('clients',{title:'Painel de várias pessoas',status:'Ativo'}),cfg={email:'principal-multi@example.test',slug:'painel-multi',enabled:true,areas:['mensagens','anotações']};
  const setup=await req('/clients/'+c.id+'/portal','PUT',cfg);assert.equal(setup.status,200);
  await req('/portal/invite/'+setup.body.url.split('/').at(-1),'POST',{password:'Principal-Multi-12345'},'rootPortal');
  const privateNote=await req('/portal/notes','POST',{title:'Nota privada principal',kind:'Nota'},'rootPortal');assert.equal(privateNote.status,200);
  const input={name:'Revisor QA',email:'pessoa-multi@example.test',enabled:true,areas:['mensagens','anotações']};
  assert.equal((await req('/clients/'+c.id+'/portal/people','POST',input,'member')).status,403);
  assert.equal((await req('/clients/'+c.id+'/portal/people','POST',{...input,areas:['faturas']})).status,422);
  const added=await req('/clients/'+c.id+'/portal/people','POST',input);assert.equal(added.status,201,JSON.stringify(added.body));
  assert.equal((await req('/clients/'+c.id+'/portal/people','POST',input)).status,409);
  const invitation=added.body.url.split('/').at(-1);assert.equal((await req('/portal/invite/'+invitation,'POST',{password:'Pessoa-Multi-12345'},'extraPortal')).status,200);
  assert.equal((await req('/portal/invite/'+invitation,'POST',{password:'Pessoa-Multi-12345'},'extraPortal')).status,404);
  const projected=(await req('/portal/data','GET',undefined,'extraPortal')).body;assert.equal(projected.personName,'Revisor QA');assert.ok(!projected.notes.some(n=>n.id===privateNote.body.id));
  assert.equal((await req('/portal/notes/'+privateNote.body.id,'DELETE',undefined,'extraPortal')).status,404);
  assert.equal((await req('/portal/messages','POST',{body:'Mensagem da pessoa adicional'},'extraPortal')).status,201);
  assert.equal((await req('/portal/data','GET',undefined,'rootPortal')).body.messages.at(-1).mine,false);
  const list=(await req('/clients/'+c.id+'/portal/people')).body.people;assert.equal(list.length,2);assert.ok(!JSON.stringify(list).includes('password_hash'));
  const person=list.find(p=>p.id===added.body.id);const changed={...input,enabled:false,version:person.version};
  assert.equal((await req('/clients/'+c.id+'/portal/people/'+person.id,'PATCH',changed)).status,200);
  assert.equal((await req('/clients/'+c.id+'/portal/people/'+person.id,'PATCH',changed)).status,409);
  assert.equal((await req('/portal/data','GET',undefined,'extraPortal')).status,401);
  assert.equal((await req('/portal/data','GET',undefined,'rootPortal')).status,200);
  const other=await create('clients',{title:'Outro painel isolado',status:'Ativo'});
  assert.equal((await req('/clients/'+other.id+'/portal/people','POST',input)).status,409);
  await req('/clients/'+c.id+'/portal','PUT',{...cfg,enabled:false});
  assert.equal((await req('/portal/login','POST',{email:cfg.email,password:'Principal-Multi-12345'},'rootPortal')).status,401);
 });
 await t.test('jornada padrao confere fatos do cliente e modelo preserva os passos sem conclusao',async()=>{
  const c=await create('clients',{title:'QA jornada vinculada',status:'Ativo'});
  let j=await create('onboardings',{title:'Jornada completa',clientId:c.id,status:'Em andamento',sectors:['Configuração no sistema','Atendimento','Financeiro','Estratégia','Criação','Social Media']});
  assert.equal(j.checkItems.length,30);
  const fact=(await req('/onboarding/'+j.id+'/facts')).body;assert.equal(fact.portal,false);assert.equal(fact.contract,false);
  const forged=await req('/records/onboardings/'+j.id,'PUT',edit('onboardings',j,{checkItems:j.checkItems.map(x=>({...x,done:true}))}));assert.equal(forged.status,200);j=forged.body;
  assert.equal(j.checkItems.find(x=>x.source==='contract').done,false);assert.equal(j.checkItems.find(x=>!x.source).done,true);
  const model=await create('onboardingTemplates',{title:'Modelo com passos reais',sectors:j.sectors,checkItems:j.checkItems});
  const c2=await create('clients',{title:'QA segunda jornada vinculada',status:'Ativo'});
  const next=await create('onboardings',{title:'Jornada a partir do modelo',clientId:c2.id,status:'Em andamento',templateId:model.id});
  assert.equal(next.checkItems.length,30);assert.ok(next.checkItems.every(x=>!x.done));assert.ok(next.checkItems.every(x=>!j.checkItems.some(old=>old.id===x.id)));
  assert.equal((await req('/records/onboardings/'+next.id,'PUT',edit('onboardings',next,{checkItems:next.checkItems.map(x=>({...x,source:'invalid'}))}))).status,422);
 });
 await t.test('modelo de onboarding gera etapas independentes e preserva alterações versionadas',async()=>{
  const c=await create('clients',{title:'Cliente onboarding especializado',status:'Ativo'});
  const model=await create('onboardingTemplates',{title:'Entrada padronizada',sectors:['Briefing','Configuração']});
  let j=await create('onboardings',{title:'Implantação por modelo',clientId:c.id,status:'Em andamento',templateId:model.id});assert.deepEqual(j.checkItems.map(x=>x.title),model.sectors);
  const change=edit('onboardings',j,{checkItems:j.checkItems.map((x,i)=>({...x,done:i===0,dueDate:'2026-12-15'}))});
  const updated=await req('/records/onboardings/'+j.id,'PUT',change);assert.equal(updated.status,200);assert.equal(updated.body.checkItems[0].done,true);
  assert.equal((await req('/records/onboardings/'+j.id,'PUT',change)).status,409);
  await req('/records/onboardingTemplates/'+model.id,'PUT',edit('onboardingTemplates',model,{sectors:['Outra etapa']}));
  assert.equal((await req('/records/onboardings/'+j.id)).body.checkItems[0].title,'Briefing');
  assert.equal((await req('/records/onboardingTemplates','POST',{title:'Inválido',sectors:[]})).status,422);
  assert.equal((await req('/records/onboardingTemplates','POST',{title:'Sem permissão',sectors:['Briefing']},'viewer')).status,403);
 });
 await t.test('contrato com PDF próprio valida vínculo e limita download ao cliente autorizado',async()=>{
  const c=await create('clients',{title:'Cliente PDF próprio',status:'Ativo'});let contract=await create('contracts',{title:'Contrato PDF QA',clientId:c.id,status:'Rascunho',sourceMode:'PDF'});
  const fileBody=new FormData();fileBody.append('file',new Blob(['%PDF-1.4\nDocumento fictício QA'],{type:'application/pdf'}),'contrato-qa.pdf');
  const uploaded=await fetch(base+'/records/contracts/'+contract.id+'/attachments',{method:'POST',headers:{Cookie:jar.admin},body:fileBody});assert.equal(uploaded.status,201);const attachment=await uploaded.json();
  const bound=await req('/records/contracts/'+contract.id,'PUT',edit('contracts',contract,{sourcePdfId:attachment.id}));assert.equal(bound.status,200);contract=bound.body;
  const foreign=await create('contracts',{title:'Outro contrato',clientId:c.id,status:'Rascunho'});assert.equal((await req('/records/contracts/'+foreign.id,'PUT',edit('contracts',foreign,{sourceMode:'PDF',sourcePdfId:attachment.id}))).status,422);
  const cfg={email:'pdf-cliente@example.test',slug:'cliente-pdf',enabled:true,areas:['serviços']};const setup=await req('/clients/'+c.id+'/portal','PUT',cfg);await req('/portal/invite/'+setup.body.url.split('/').at(-1),'POST',{password:'Cliente-PDF-12345'},'pdfPortal');
  assert.equal((await req('/portal/data','GET',undefined,'pdfPortal')).body.contracts.length,0);
  assert.equal((await fetch(base+'/portal/contracts/'+contract.id+'/pdf',{headers:{Cookie:jar.pdfPortal}})).status,404);
  contract=(await req('/records/contracts/'+contract.id,'PUT',edit('contracts',contract,{status:'Aguardando assinatura'}))).body;
  const data=(await req('/portal/data','GET',undefined,'pdfPortal')).body;assert.equal(data.contracts[0].pdfId,attachment.id);
  const response=await fetch(base+'/portal/contracts/'+contract.id+'/pdf',{headers:{Cookie:jar.pdfPortal}});assert.equal(response.status,200);assert.match(await response.text(),/^%PDF-/);
  const signed=await req('/records/contracts/'+contract.id,'PUT',edit('contracts',contract,{status:'Assinado externamente',signedBy:'Revisor fictício',signedDate:'2026-11-14',signedUrl:base+'/attachments/'+attachment.id}));assert.equal(signed.status,200);contract=signed.body;
  assert.equal((await req('/portal/data','GET',undefined,'pdfPortal')).body.contracts[0].pdfId,attachment.id);
  const signedResponse=await fetch(base+'/portal/contracts/'+contract.id+'/pdf',{headers:{Cookie:jar.pdfPortal}});assert.equal(signedResponse.status,200);assert.match(signedResponse.headers.get('content-disposition'),/attachment/i);
  assert.equal((await fetch(base+'/portal/contracts/'+contract.id+'/pdf')).status,401);
  const otherClient=await create('clients',{title:'Outro cliente PDF',status:'Ativo'});const otherSetup=await req('/clients/'+otherClient.id+'/portal','PUT',{email:'outro-pdf@example.test',slug:'outro-pdf',enabled:true,areas:['serviços']});await req('/portal/invite/'+otherSetup.body.url.split('/').at(-1),'POST',{password:'Outro-Cliente-PDF-12345'},'otherPdfPortal');
  assert.equal((await fetch(base+'/portal/contracts/'+contract.id+'/pdf',{headers:{Cookie:jar.otherPdfPortal}})).status,404);
  assert.equal((await fetch(base+'/portal/contracts/'+randomUUID()+'/pdf',{headers:{Cookie:jar.pdfPortal}})).status,404);
 });
 await t.test('link público permite revisar a última decisão com concorrência e histórico preservados',async()=>{
  const row=await create('tasks',{title:'Revisão pública QA',status:'Aberta',boardId:board.id,column:'A fazer',kind:'Demanda',description:'Conteúdo público fictício'});
  const round=await req('/tasks/'+row.id+'/approval','POST');assert.equal(round.status,201);const url=round.body.url;
  assert.equal((await req(url,'POST',{name:'Revisor público',decision:'Alterações',reason:'Ajustar abertura'},'anon')).status,200);
  const shown=await req(url,'GET',undefined,'anon');assert.ok(shown.body.decisionId);assert.equal(shown.body.decidedBy,'Revisor público');assert.equal(shown.body.snapshot.responseDestinations,undefined);
  const oldId=shown.body.decisionId;
  assert.equal((await req(url,'POST',{name:'Revisor público',previousDecisionId:oldId,decision:'Aprovado'},'anon')).status,200);
  assert.equal((await req(url,'POST',{name:'Revisor público',previousDecisionId:oldId,decision:'Reprovado',reason:'Tentativa antiga'},'anon')).status,409);
  const next=await req(url,'GET',undefined,'anon');assert.equal(next.body.pastDecisions.length,1);assert.equal(next.body.pastDecisions[0].decision,'Alterações');assert.equal(next.body.pastDecisions[0].user_id,undefined);
  assert.equal((await req('/tasks/'+row.id+'/approval','POST')).status,201);
  assert.equal((await req(url,'POST',{name:'Revisor público',previousDecisionId:next.body.decisionId,decision:'Alterações',reason:'Rodada antiga'},'anon')).status,409);
 });
 await t.test('pedido público de alteração de proposta exige motivo, persiste estado e não cria contrato',async()=>{
  const p=await create('proposals',{title:'QA alteração comercial',status:'Enviada',clientId:client.id,items:[{title:'Serviço fictício',quantity:1,price:120}],notes:'INTERNO NÃO PUBLICAR'});
  const link=await req('/records/proposals/'+p.id+'/share','POST');assert.equal(link.status,200);
  const before=Number((await pool.query('SELECT count(*) FROM m_contracts')).rows[0].count);
  assert.equal((await req(link.body.url+'/decision','POST',{version:p.version,name:'Revisor QA',decision:'Pediu alterações'},'anon')).status,422);
  assert.equal((await req(link.body.url+'/decision','POST',{version:p.version,name:'Revisor QA',decision:'Pediu alterações',reason:'Detalhar o escopo'},'anon')).status,200);
  const shown=await req(link.body.url,'GET',undefined,'anon');assert.equal(shown.body.status,'Pediu alterações');assert.equal(shown.body.notes,undefined);assert.equal(JSON.stringify(shown.body).includes('INTERNO NÃO PUBLICAR'),false);
  assert.equal(Number((await pool.query('SELECT count(*) FROM m_contracts')).rows[0].count),before);
 });
 await t.test('perfil persiste assinatura visual e preferência financeira individual, recusando valores inválidos',async()=>{
  const me=(await req('/auth/me')).body;const body={name:me.name,email:me.email,signatureStyle:'Clássica',financeEmails:false};
  assert.equal((await req('/auth/profile','PATCH',body)).status,200);const shown=(await req('/auth/me')).body;assert.equal(shown.signatureStyle,'Clássica');assert.equal(shown.financeEmails,false);
  assert.equal((await req('/auth/profile','PATCH',{...body,signatureStyle:'inválida'})).status,422);
 });
 await t.test('catálogo público filtra serviços, oculta valores no servidor e revoga endereços',async()=>{
  const shown=await create('services',{title:'Catálogo — público',status:'Ativo',public:true,amount:190,color:'#2563eb',icon:'Maleta',notes:'CATÁLOGO INTERNO'});
  const hidden=await create('services',{title:'Catálogo — privado',status:'Ativo',public:false,amount:390});
  const inactive=await create('services',{title:'Catálogo — inativo',status:'Inativo',public:true,amount:290});
  assert.equal((await req('/services/catalog/share','POST',{},'viewer')).status,403);
  const share=await req('/services/catalog/share','POST');assert.equal(share.status,200);
  let out=await req(share.body.url,'GET',undefined,'anon');assert.equal(out.status,200);assert.ok(out.body.services.some(s=>s.id===shown.id));assert.ok(!out.body.services.some(s=>[hidden.id,inactive.id].includes(s.id)));assert.ok(!JSON.stringify(out.body).includes('CATÁLOGO INTERNO'));
  const cfg=(await req('/services/catalog/settings')).body;const body={...cfg,title:'Serviços de teste',showPrices:false};const updated=await req('/services/catalog/settings','PUT',body);assert.equal(updated.status,200);
  assert.equal((await req('/services/catalog/settings','PUT',body)).status,409);
  out=await req(share.body.url,'GET',undefined,'anon');assert.equal(out.body.title,'Serviços de teste');assert.ok(out.body.services.every(s=>s.amount===undefined));
  assert.equal((await req('/services/catalog/settings','PUT',{...updated.body,enabled:false})).status,200);assert.equal((await req(share.body.url,'GET',undefined,'anon')).status,410);
  const current=(await req('/services/catalog/settings')).body;await req('/services/catalog/settings','PUT',{...current,enabled:true});
  const reused=await req('/services/catalog/share','POST');assert.equal(reused.body.url,share.body.url);const second=await req('/services/catalog/share','POST',{rotate:true});assert.equal((await req(share.body.url,'GET',undefined,'anon')).status,404);assert.equal((await req(second.body.url,'GET',undefined,'anon')).status,200);
  await req('/services/catalog/share','DELETE');assert.equal((await req(second.body.url,'GET',undefined,'anon')).status,404);
 });
 await t.test('auditoria registra ações sem credenciais',async()=>{const r=await req('/audit');assert.ok(r.body.some(x=>x.action==='approval_decision'));assert.ok(!JSON.stringify(r.body).includes('Teste-Local-12345'));});
 await t.test('compartilhar preserva link ate renovacao explicita e copiar aprovacao preserva acesso',async()=>{
  const f=await create('forms',{title:'QA link estavel',status:'Ativo',questions:[{id:'nome',title:'Nome',type:'text',required:true,options:[]}]});
  const a=await req('/records/forms/'+f.id+'/share','POST'),b=await req('/records/forms/'+f.id+'/share','POST');assert.equal(a.body.url,b.body.url);
  const next=await req('/records/forms/'+f.id+'/share','POST',{rotate:true});assert.notEqual(next.body.url,a.body.url);assert.equal((await req(a.body.url,'GET',undefined,'anon')).status,404);
  const t=await create('tasks',{title:'QA copia de aprovacao',status:'Aberta',kind:'Demanda',boardId:board.id,column:board.columns[0]});const sent=await req('/tasks/'+t.id+'/approval','POST');const copy=await req('/approvals/'+sent.body.id+'/link/copy','POST');assert.equal(copy.body.url,sent.body.url);
 });
 await t.test('reenvio registra o ajuste e o link antigo indica a rodada atual',async()=>{
  const c=await create('clients',{title:'QA reenvio',status:'Ativo'});
  const t=await create('tasks',{title:'QA reenvio com nota',description:'<p>Primeira versão</p>',status:'Aberta',kind:'Demanda',clientId:c.id,boardId:board.id,column:board.columns[0]});
  const first=await req('/tasks/'+t.id+'/approval','POST',{changeNote:'ignorada na primeira rodada'});assert.equal(first.status,201,JSON.stringify(first.body));
  assert.equal((await req('/tasks/'+t.id+'/approval','POST',{extra:true})).status,422);
  assert.equal((await req(first.body.url,'POST',{name:'Cliente QA',decision:'Alterações',reason:'Trocar a foto'},'anon')).status,200);
  const before=await req(first.body.url,'GET',undefined,'anon');assert.equal(before.body.latestPath,null);assert.equal(before.body.taskId,undefined);
  const second=await req('/tasks/'+t.id+'/approval','POST',{changeNote:'Foto trocada'});assert.equal(second.status,201);
  const list=(await req('/bootstrap')).body.approvals.filter(a=>a.taskId===t.id);
  assert.equal(list.find(a=>a.round===1).snapshot.changeNote,undefined);assert.equal(list.find(a=>a.round===2).snapshot.changeNote,'Foto trocada');
  const old=await req(first.body.url,'GET',undefined,'anon');assert.equal(old.body.canRevise,false);assert.equal(old.body.latestPath,second.body.url);
  assert.equal((await req(second.body.url,'GET',undefined,'anon')).body.latestPath,null);
  assert.equal((await req('/approvals/'+second.body.id+'/link','POST',{revoke:true})).status,200);
  assert.equal((await req(first.body.url,'GET',undefined,'anon')).body.latestPath,null);
  assert.equal(list.find(a=>a.round===1).decidedByTeam,false);
  const team=await create('tasks',{title:'QA aprovada pela agencia',description:'<p>Texto</p>',status:'Aberta',kind:'Demanda',clientId:c.id,boardId:board.id,column:board.columns[0]});
  const round=await req('/tasks/'+team.id+'/approval','POST');assert.equal((await req('/approvals/'+round.body.id+'/decision','POST',{name:'Equipe QA',decision:'Aprovado',reason:''})).status,200);
  assert.equal((await req('/bootstrap')).body.approvals.find(a=>a.id===round.body.id).decidedByTeam,true);
 });
 await t.test('configuracoes versionadas, legendas herdadas, exportacao e cargos sao reais',async()=>{
  const c=await create('clients',{title:'QA configuracao',status:'Ativo'}),path='/workspace-settings/captionDefaults';const initial=await req(path);const value=[{id:randomUUID(),clientId:'',content:'Legenda da agencia'},{id:randomUUID(),clientId:c.id,content:'Legenda do cliente'}];
  const saved=await req(path,'PUT',{version:initial.body.version,value});assert.equal(saved.status,200);assert.equal((await req(path,'PUT',{version:initial.body.version,value})).status,409);assert.equal((await req(path,'PUT',{version:saved.body.version,value},'member')).status,403);
  const task=await create('tasks',{title:'QA legenda inicial',clientId:c.id,status:'Aberta',kind:'Demanda',boardId:board.id,column:board.columns[0]});assert.equal(task.caption,'Legenda do cliente');
  const structure=await req('/workspace-settings/teamStructure');const team={departments:[{id:randomUUID(),name:'Criacao QA',color:'#6958cf',description:'Time de criação',emoji:'🎨'}],jobs:[{id:randomUUID(),name:'Designer QA',color:'#2879b8'}]};assert.equal((await req('/workspace-settings/teamStructure','PUT',{version:structure.body.version,value:team})).status,200);
  assert.equal((await req('/users/'+member.id+'/employment','PATCH',{department:'Criacao QA',jobTitle:'Designer QA'})).status,200);assert.equal((await req('/users/'+member.id+'/employment','PATCH',{department:'Nao existe',jobTitle:''})).status,422);
  const listed=(await req('/bootstrap')).body.users.find(u=>u.id===member.id);assert.equal(listed.department,'Criacao QA');assert.equal(listed.jobTitle,'Designer QA');
  const savedDept=(await req('/workspace-settings/teamStructure')).body.value.departments[0];assert.equal(savedDept.description,'Time de criação');assert.equal(savedDept.emoji,'🎨');
  const exported=await req('/settings/export?clientId='+c.id);assert.equal(exported.status,200);assert.equal(exported.body.records.clients.length,1);assert.equal(exported.body.records.clients[0].id,c.id);assert.ok(!JSON.stringify(exported.body).includes('password_hash'));assert.equal((await req('/settings/export','GET',undefined,'member')).status,403);
 });
 await t.test('autenticador exige codigo, recusa replay e usa recuperacao uma unica vez',async()=>{
  const created=await req('/users','POST',{name:'QA Autenticador',email:'mfa@example.test',password:'Autenticador-QA-12345',role:'member'});assert.equal(created.status,201);
  await req('/auth/login','POST',{email:'mfa@example.test',password:'Autenticador-QA-12345'},'mfa');
  const setup=await req('/auth/two-factor/setup','POST',{password:'Autenticador-QA-12345'},'mfa');assert.equal(setup.status,200);
  assert.equal((await req('/auth/two-factor/confirm','POST',{code:'000000'},'mfa')).status,422);
  const counter=Math.floor(Date.now()/30000),confirmed=await req('/auth/two-factor/confirm','POST',{code:totp(setup.body.secret,counter)},'mfa');assert.equal(confirmed.status,200);assert.equal(confirmed.body.backupCodes.length,10);
  const missing=await req('/auth/login','POST',{email:'mfa@example.test',password:'Autenticador-QA-12345'},'mfaMissing');assert.equal(missing.status,401);assert.equal(missing.body.needsCode,true);
  const wrongPassword=await req('/auth/login','POST',{email:'mfa@example.test',password:'senha-errada'},'mfaMissing');assert.equal(wrongPassword.status,401);assert.equal(wrongPassword.body.needsCode,undefined);
  const wrongCode=await req('/auth/login','POST',{email:'mfa@example.test',password:'Autenticador-QA-12345',otp:'000000'},'mfaMissing');assert.equal(wrongCode.status,401);assert.equal(wrongCode.body.needsCode,undefined);
  const input={email:'mfa@example.test',password:'Autenticador-QA-12345',otp:totp(setup.body.secret,counter+1)};assert.equal((await req('/auth/login','POST',input,'mfaOtp')).status,200);assert.equal((await req('/auth/login','POST',input,'mfaReplay')).status,401);
  const backup={...input,otp:confirmed.body.backupCodes[0]};assert.equal((await req('/auth/login','POST',backup,'mfaRecovery')).status,200);assert.equal((await req('/auth/login','POST',backup,'mfaReuse')).status,401);
  assert.equal((await req('/auth/two-factor','DELETE',{password:'Autenticador-QA-12345',code:confirmed.body.backupCodes[1]},'mfa')).status,200);assert.equal((await req('/auth/login','POST',{email:'mfa@example.test',password:'Autenticador-QA-12345'},'mfaNoCode')).status,200);
 });
 await t.test('roteiro compartilha cenas sem notas internas e preserva revisoes por versao',async()=>{
  const script=await create('scripts',{title:'QA roteiro estruturado',kind:'Vídeo',scriptFormat:'Reels',status:'Rascunho',objective:'Apresentar o produto',showNotes:false,displayFields:{},scenes:[{id:randomUUID(),title:'Abertura',seconds:5,visual:'Cenario de QA',speech:'Fala publica',notes:'NOTA-INTERNA-NAO-PUBLICA'}]});
  const share=await req('/records/scripts/'+script.id+'/share','POST');assert.equal(share.status,200);const visible=await req(share.body.url,'GET',undefined,'anon');assert.equal(visible.status,200);assert.ok(!JSON.stringify(visible.body).includes('NOTA-INTERNA-NAO-PUBLICA'));
  const input={version:script.version,name:'Revisor ficticio',decision:'Alterações',reason:'Detalhar a cena'};const review=await req(share.body.url+'/review','POST',input,'anon');assert.equal(review.status,200);assert.equal((await req(share.body.url+'/review','POST',input,'anon')).status,409);
  const revised=await req(share.body.url+'/review','POST',{...input,decision:'Aprovado',reason:'',previousDecisionId:review.body.id},'anon');assert.equal(revised.status,200);const history=await req('/records/scripts/'+script.id+'/reviews');assert.equal(history.body.length,2);
  assert.equal((await req(share.body.url,'GET',undefined,'anon')).body.review.decision,'Aprovado');
  assert.equal((await req('/records/scripts/'+script.id,'PUT',edit('scripts',script,{title:'Roteiro atualizado'}))).status,200);assert.equal((await req(share.body.url+'/review','POST',{...input,previousDecisionId:revised.body.id},'anon')).status,409);
 });
 await t.test('aceite apresenta formulario individual de entrada e convite preserva dados da equipe',async()=>{
  const c=await create('clients',{title:'QA entrada apos proposta',status:'Ativo'}),form=await create('forms',{title:'Modelo de entrada QA',status:'Ativo',questions:[{id:'briefing',title:'Descreva o objetivo',type:'textarea',required:true,options:[]}]});
  const options=await req('/workspace-settings/agencyAutomation');assert.equal((await req('/workspace-settings/agencyAutomation','PUT',{version:options.body.version,value:{approvalReminder:false,invoiceReminder:false,entryFormId:form.id,signatureEmailCode:false}})).status,200);
  const p=await create('proposals',{title:'Oferta com entrada QA',clientId:c.id,status:'Enviada',items:[{title:'Conteudo QA',quantity:1,price:10}]}),share=await req('/records/proposals/'+p.id+'/share','POST');const accepted=await req(share.body.url+'/decision','POST',{version:p.version,name:'Cliente ficticio',decision:'Aceita'},'anon');assert.equal(accepted.status,200);assert.ok(accepted.body.entryFormUrl);
  const intake=await req(accepted.body.entryFormUrl,'GET',undefined,'anon');assert.equal(intake.status,200);assert.equal(intake.body.questions[0].id,'briefing');assert.equal((await req(share.body.url,'GET',undefined,'anon')).body.entryFormUrl,accepted.body.entryFormUrl);
  const proposal=await req('/records/proposals/'+p.id);assert.notEqual(proposal.body.intakeFormId,form.id);assert.equal((await req('/records/forms/'+proposal.body.intakeFormId)).body.clientId,c.id);
  const invited=await req('/users/invites','POST',{name:'QA Pessoa com setor',email:'perfil-equipe@example.test',role:'member',department:'Criacao QA',jobTitle:'Designer QA',hiredAt:'2026-11-16',birthday:'1995-02-18'});assert.equal(invited.status,201);assert.equal(invited.body.user.hiredAt,'2026-11-16');assert.equal(invited.body.user.jobTitle,'Designer QA');assert.equal(invited.body.user.active,false);
 });
 await t.test('modelos de quadro são independentes, versionados e geram etapas e cards atomicamente',async()=>{
  const state=await req('/workspace-settings/boardTemplates'),id=randomUUID();
  const model={id,title:'Modelo QA',description:'Fluxo reutilizavel',isDefault:true,columns:[{id:randomUUID(),name:'Planejar',color:'#479bd9',cards:['Briefing QA']},{id:randomUUID(),name:'Entregar',color:'#2b9457',cards:[]}]};
  const saved=await req('/workspace-settings/boardTemplates','PUT',{version:state.body.version,value:[model]});assert.equal(saved.status,200,JSON.stringify(saved.body));
  assert.equal((await req('/workspace-settings/boardTemplates','PUT',{version:state.body.version,value:[]})).status,409);
  assert.equal((await req('/workspace-settings/boardTemplates','PUT',{version:saved.body.version,value:[{...model,columns:[model.columns[0],{...model.columns[1],name:'planejar'}]}]})).status,422);
  assert.equal((await req('/board-templates/'+id+'/instantiate','POST',{title:'Negado',clientId:'',version:saved.body.version},'viewer')).status,403);
  const created=await req('/board-templates/'+id+'/instantiate','POST',{title:'Quadro QA por modelo',clientId:client.id,version:saved.body.version});assert.equal(created.status,201,JSON.stringify(created.body));assert.deepEqual(created.body.columns,['Planejar','Entregar']);
  const tasks=(await req('/bootstrap')).body.records.tasks.filter(x=>x.boardId===created.body.id);assert.equal(tasks.length,1);assert.equal(tasks[0].title,'Briefing QA');assert.equal(tasks[0].clientId,client.id);
  assert.equal((await req('/workspace-settings/boardTemplates','PUT',{version:saved.body.version,value:[]})).status,200);
  assert.equal((await req('/records/boards/'+created.body.id)).body.columns[0],'Planejar');
 });
 await t.test('recompensas pontuam uma vez, controlam saldo e estoque e devolvem no cancelamento',async()=>{
  const before=await req('/rewards'),uid=(await req('/auth/me')).body.id,ruleId=randomUUID(),prizeId=randomUUID();
  const value={enabled:true,currency:'Pontos QA',rules:[{id:ruleId,title:'Concluir QA',enabled:true,event:'completed',points:10,dailyCap:15,clientId:'',boardId:'',priority:''}],prizes:[{id:prizeId,title:'Premio QA',description:'Teste',image:'',cost:10,stock:1,unlimited:false,enabled:true,eligible:[uid]}]};
  assert.equal((await req('/rewards/config','PUT',{version:before.body.version,value},'viewer')).status,403);
  const saved=await req('/rewards/config','PUT',{version:before.body.version,value});assert.equal(saved.status,200,JSON.stringify(saved.body));
  let work=await create('tasks',{title:'Pontuacao QA',boardId:board.id,column:board.columns[0],ownerId:uid,status:'Aberta',kind:'Demanda'});
  work=(await req('/records/tasks/'+work.id,'PUT',edit('tasks',work,{status:'Concluída'}))).body;
  assert.equal((await req('/rewards')).body.balances.find(b=>b.user_id===uid).balance,10);
  work=(await req('/records/tasks/'+work.id,'PUT',edit('tasks',work,{status:'Aberta'}))).body;
  await req('/records/tasks/'+work.id,'PUT',edit('tasks',work,{status:'Concluída'}));
  assert.equal((await req('/rewards')).body.balances.find(b=>b.user_id===uid).balance,10);
  const another=await create('tasks',{title:'Limite diario QA',boardId:board.id,column:board.columns[0],ownerId:uid,status:'Concluída',kind:'Demanda'});assert.ok(another.id);assert.equal((await req('/rewards')).body.balances.find(b=>b.user_id===uid).balance,15);
  const requestId=randomUUID(),one=await req('/rewards/redeem','POST',{prizeId,requestId});assert.equal(one.status,201,JSON.stringify(one.body));assert.equal((await req('/rewards/redeem','POST',{prizeId,requestId})).body.id,one.body.id);
  assert.equal((await req('/rewards/redeem','POST',{prizeId,requestId:randomUUID()})).status,409);
  const cancelled=await req('/rewards/redemptions/'+one.body.id,'PATCH',{version:1,status:'Cancelado'});assert.equal(cancelled.status,200);
  assert.equal((await req('/rewards/redemptions/'+one.body.id,'PATCH',{version:1,status:'Cancelado'})).status,409);
  const state=await req('/rewards');assert.equal(state.body.balances.find(b=>b.user_id===uid).balance,15);assert.equal(state.body.ledger.filter(l=>l.source_key==='refund:'+one.body.id).length,1);
  const hidden=await req('/rewards','GET',undefined,'viewer');assert.equal(hidden.body.ledger.length,0);assert.equal(hidden.body.prizes,undefined);assert.equal(hidden.body.value.prizes.length,0);
 });
 await t.test('planejamento estruturado valida mês e remove dados privados do link público',async()=>{
  const planning=newPlanning('2026-12');planning.sections[0].content='META PRIVADA QA';planning.sections[0].visible=false;planning.ideas=[{id:randomUUID(),title:'Story visivel',date:'2026-12-10',format:'Story',storyType:'Dica',status:'Ideia',pillar:'',funnel:'',objective:'',cta:'',caption:'',content:'Conteudo publico',ownerId:member.id,visible:true,color:'#479bd9',image:''},{id:randomUUID(),title:'STORY PRIVADO QA',date:'2026-12-11',format:'Story',storyType:'Dica',status:'Ideia',pillar:'',funnel:'',objective:'',cta:'',caption:'',content:'Privado',ownerId:member.id,visible:false,color:'#479bd9',image:''}];
  const plan=await create('editorialPlans',{title:'Plano mensal estruturado',clientId:client.id,planType:'Planejamento mensal',status:'Planejado',planning});
  const link=await req('/records/editorialPlans/'+plan.id+'/share','POST');assert.equal(link.status,200);const pub=await req(link.body.url,'GET',undefined,'anon');assert.equal(pub.status,200);assert.equal(pub.body.planning.sections.length,14);assert.equal(pub.body.planning.ideas.length,1);assert.equal(pub.body.planning.ideas[0].ownerId,undefined);assert.ok(!JSON.stringify(pub.body).includes('PRIVAD'));
  const malformed=structuredClone(planning);malformed.ideas[0].date='2027-01-01';assert.equal((await req('/records/editorialPlans','POST',{title:'Invalido',planType:'Planejamento mensal',status:'Planejado',planning:malformed})).status,422);
  const bad=structuredClone(planning);bad.ideas[0].image='https://tracker.example/image';assert.equal((await req('/records/editorialPlans','POST',{title:'Invalido',planType:'Planejamento mensal',status:'Planejado',planning:bad})).status,422);
 });
 await t.test('manual do contrato é snapshot independente da configuração posterior',async()=>{
  const manual=await req('/workspace-settings/clientManual');assert.equal((await req('/workspace-settings/clientManual','PUT',{version:manual.body.version,value:{title:'Guia QA',content:'Orientacao inicial QA'}})).status,200);
  const c=await create('contracts',{title:'Contrato com manual QA',clientId:client.id,status:'Rascunho',includeManual:true});assert.equal(c.manualContent,'Orientacao inicial QA');
  const next=await req('/workspace-settings/clientManual');await req('/workspace-settings/clientManual','PUT',{version:next.body.version,value:{title:'Guia alterado',content:'Nova orientacao'}});
  assert.equal((await req('/records/contracts/'+c.id)).body.manualContent,'Orientacao inicial QA');
 });
 await t.test('consulta pública de contrato respeita estado, projeção e revogação',async()=>{
  let c=await create('contracts',{title:'Contrato publico QA',clientId:client.id,status:'Rascunho',contractText:'Documento para consulta',notes:'NOTA SECRETA QA',includeManual:false});
  assert.equal((await req('/records/contracts/'+c.id+'/share','POST')).status,422);
  const updated=await req('/records/contracts/'+c.id,'PUT',edit('contracts',c,{status:'Aguardando assinatura'}));assert.equal(updated.status,200);c=updated.body;
  const link=await req('/records/contracts/'+c.id+'/share','POST',{version:c.version});assert.equal(link.status,200);const pub=await req(link.body.url,'GET',undefined,'anon');assert.equal(pub.status,200);assert.equal(pub.body.contractText,'Documento para consulta');assert.equal(pub.body.notes,undefined);assert.ok(!JSON.stringify(pub.body).includes('SECRETA'));
  assert.equal((await req(link.body.url+'/document','GET',undefined,'anon')).status,404);
  assert.equal((await req('/records/contracts/'+c.id+'/share','DELETE')).status,200);assert.equal((await req(link.body.url,'GET',undefined,'anon')).status,404);
 });
 await t.test('catálogo de etiquetas é versionado e não modifica outros registros silenciosamente',async()=>{
  const denied=await req('/labels/tasks','POST',{name:'Etiqueta QA',color:'#3fb56f'},'viewer');assert.equal(denied.status,403);
  const label=await req('/labels/tasks','POST',{name:'Etiqueta QA',color:'#3fb56f'});assert.equal(label.status,201,JSON.stringify(label.body));
  assert.equal((await req('/labels/tasks','POST',{name:'etiqueta qa',color:'#3fb56f'})).status,409);
  const t=await create('tasks',{title:'Etiquetas QA',boardId:board.id,column:board.columns[0],status:'Aberta',tags:[{name:label.body.name,color:label.body.color}]});
  const changed=await req('/labels/tasks/'+label.body.id,'PUT',{version:label.body.version,name:'Etiqueta revisada QA',color:'#4b9fe1'});assert.equal(changed.status,200);assert.equal((await req('/labels/tasks/'+label.body.id,'PUT',{version:label.body.version,name:'Conflito',color:'#3fb56f'})).status,409);
  assert.equal((await req('/records/tasks/'+t.id)).body.tags[0].name,'Etiqueta QA');assert.ok((await req('/labels/tasks')).body.some(x=>x.name==='Etiqueta revisada QA'));
 });
 await t.test('checklists e primeira aprovação pontuam sem repetição e horas são reconciliadas',async()=>{
  const uid=(await req('/auth/me')).body.id,state=await req('/rewards');const make=(event,points)=>({id:randomUUID(),title:'Evento QA '+event,enabled:true,event,points,dailyCap:100,clientId:'',boardId:'',priority:''});
  const checkRule=make('checklist',1),approvalRule=make('firstApproval',15);await req('/rewards/config','PUT',{version:state.body.version,value:{...state.body.value,rules:[checkRule,approvalRule]}});
  let list=await create('checklists',{title:'Checklist premio QA',status:'Em andamento',scope:'Pessoal',initialItems:['Item QA']});list=(await req('/records/checklists/'+list.id,'PUT',edit('checklists',list,{checkItems:list.checkItems.map(x=>({...x,done:true}))}))).body;
  list=(await req('/records/checklists/'+list.id,'PUT',edit('checklists',list,{checkItems:list.checkItems.map(x=>({...x,done:false}))}))).body;await req('/records/checklists/'+list.id,'PUT',edit('checklists',list,{checkItems:list.checkItems.map(x=>({...x,done:true}))}));
  assert.equal((await req('/rewards')).body.ledger.filter(l=>l.rule_id===checkRule.id).length,1);
  const work=await create('tasks',{title:'Aprovacao premiada QA',boardId:board.id,column:board.columns[0],status:'Aberta',ownerId:uid,kind:'Demanda'}),a=await req('/tasks/'+work.id+'/approval','POST');assert.equal(a.status,201);
  assert.equal((await req(a.body.url,'POST',{name:'Revisor ficticio',decision:'Aprovado'},'anon')).status,200);assert.equal((await req('/rewards')).body.ledger.filter(l=>l.rule_id===approvalRule.id).length,1);
  const person=await req('/users','POST',{name:'Horas QA',email:'horas-premio@example.test',password:'Teste-Local-12345',role:'member'});assert.equal(person.status,201);const userId=person.body.id,hourRule=make('hours',2),current=await req('/rewards');await req('/rewards/config','PUT',{version:current.body.version,value:{...current.body.value,rules:[hourRule]}});
  const entry=(await pool.query("INSERT INTO time_entries(id,user_id,task_id,started_at,ended_at,seconds) VALUES($1,$2,$3,now()-interval '2 hours',now(),7200) RETURNING id",[randomUUID(),userId,work.id])).rows[0];
  await transaction(db=>reconcileRewardTime(db));const earned=Number((await pool.query('SELECT COALESCE(sum(points),0) n FROM reward_ledger WHERE user_id=$1',[userId])).rows[0].n);assert.ok(earned>=0&&earned<=4);
  await pool.query('UPDATE time_entries SET ended_at=started_at,seconds=0 WHERE id=$1',[entry.id]);await transaction(db=>reconcileRewardTime(db));assert.equal(Number((await pool.query('SELECT COALESCE(sum(points),0) n FROM reward_ledger WHERE user_id=$1',[userId])).rows[0].n),0);
 });
 await t.test('assinatura por link congela documento, registra as partes e recusa adulteração e edição posterior',async()=>{
  const uid=(await req('/auth/me')).body.id,agency=(await req('/auth/me')).body;
  let c=await create('contracts',{title:'Contrato assinatura QA',clientId:client.id,status:'Rascunho',contractText:'Conteudo imutavel QA',includeManual:false});
  const created=await req('/contracts/'+c.id+'/signing','POST',{version:c.version,clientName:'Signatario ficticio QA',clientEmail:'assinatura@example.test',agencyUserId:uid});assert.equal(created.status,201,JSON.stringify(created.body));
  const url=created.body.url,view=await req(url,'GET',undefined,'anon');assert.equal(view.status,200);assert.equal(view.body.document.contractText,'Conteudo imutavel QA');
  c=(await req('/records/contracts/'+c.id)).body;assert.equal((await req('/records/contracts/'+c.id,'PUT',edit('contracts',c,{title:'Adulterado'}))).status,409);
  const input={name:'Signatario ficticio QA',email:'assinatura@example.test',document:'QA-00001',consent:true,documentHash:view.body.documentHash,requestId:randomUUID()};
  assert.equal((await req(url,'POST',{...input,documentHash:'0'.repeat(64)},'anon')).status,409);
  const clientSigned=await req(url,'POST',input,'anon');assert.equal(clientSigned.status,200,JSON.stringify(clientSigned.body));assert.equal(clientSigned.body.signatures.length,1);assert.equal((await req(url,'POST',input,'anon')).body.signatures.length,1);
  assert.equal((await req('/contracts/'+c.id+'/signing/agency','POST',{...input,email:agency.email,requestId:randomUUID()},'viewer')).status,403);
  const both=await req('/contracts/'+c.id+'/signing/agency','POST',{...input,name:agency.name,email:agency.email,document:'QA-AGENCIA',requestId:randomUUID()});assert.equal(both.status,200,JSON.stringify(both.body));assert.equal(both.body.status,'Concluído');assert.equal(both.body.signatures.length,2);
  c=(await req('/records/contracts/'+c.id)).body;assert.equal(c.status,'Assinado no sistema');assert.equal((await req('/records/contracts/'+c.id,'PUT',edit('contracts',c,{contractText:'Mudanca posterior'}))).status,409);
  assert.equal((await req('/contracts/'+c.id+'/signing','DELETE')).status,409);
  const other=await create('contracts',{title:'Cancelar assinatura QA',clientId:client.id,status:'Rascunho',contractText:'Documento QA',includeManual:false}),request=await req('/contracts/'+other.id+'/signing','POST',{version:other.version,clientName:'Pessoa QA',clientEmail:'outra@example.test',agencyUserId:uid});assert.equal(request.status,201);
  assert.equal((await req('/contracts/'+other.id+'/signing','DELETE')).status,200);assert.equal((await req(request.body.url,'GET',undefined,'anon')).status,404);
 });
 await t.test('revisão por seção é independente, respeita visibilidade e mantém conflito e versão',async()=>{
  const planning=newPlanning('2026-11');planning.sections.find(s=>s.key==='investment').visible=false;
  const plan=await create('editorialPlans',{title:'Revisao por secao QA',clientId:client.id,planType:'Planejamento mensal',status:'Planejado',planning}),link=await req('/records/editorialPlans/'+plan.id+'/share','POST');
  const base={version:plan.version,name:'Cliente QA',decision:'Aprovado',sectionKey:'goals'};assert.equal((await req(link.body.url+'/review','POST',base,'anon')).status,200);
  const view=await req(link.body.url,'GET',undefined,'anon');assert.equal(view.body.review,null);assert.equal(view.body.sectionReviews.goals.decision,'Aprovado');
  assert.equal((await req(link.body.url+'/review','POST',base,'anon')).status,409);
  assert.equal((await req(link.body.url+'/review','POST',{...base,sectionKey:'investment'},'anon')).status,422);
  const changed=await req(link.body.url+'/review','POST',{...base,previousDecisionId:view.body.sectionReviews.goals.id,decision:'Alterações',reason:'Ajuste da meta QA'},'anon');assert.equal(changed.status,200);
  assert.equal((await req(link.body.url+'/review','POST',{...base,sectionKey:'pillars'},'anon')).status,200);
  const history=await req('/records/editorialPlans/'+plan.id+'/reviews');assert.equal(history.body.filter(r=>r.sectionKey==='goals').length,2);
 });
 await t.test('cliente gerencia pessoas somente no próprio painel e sem ampliar suas permissões',async()=>{
  const c=await create('clients',{title:'QA delegacao do portal',status:'Ativo'}),cfg={email:'gestor-delegacao@example.test',slug:'delegacao-qa',enabled:true,areas:['acessos','mensagens','anotações']};
  const setup=await req('/clients/'+c.id+'/portal','PUT',cfg);assert.equal(setup.status,200);assert.equal((await req('/portal/invite/'+setup.body.url.split('/').at(-1),'POST',{password:'Delegacao-Root-12345'},'delegator')).status,200);
  assert.equal((await req('/portal/people','GET',undefined,'anon')).status,401);let view=await req('/portal/people','GET',undefined,'delegator');assert.equal(view.status,200);assert.deepEqual(view.body.people,[]);
  const input={name:'Revisor delegado',jobTitle:'Marketing',email:'delegado@example.test',enabled:true,areas:['mensagens']};
  assert.equal((await req('/portal/people','POST',{...input,areas:['faturas']},'delegator')).status,403);
  const created=await req('/portal/people','POST',input,'delegator');assert.equal(created.status,201,JSON.stringify(created.body));const invitation=created.body.url.split('/').at(-1);
  assert.equal((await req('/portal/invite/'+invitation,'POST',{password:'Delegacao-Revisor-12345'},'delegate')).status,200);assert.equal((await req('/portal/people','GET',undefined,'delegate')).status,403);
  view=await req('/portal/people','GET',undefined,'delegator');let person=view.body.people.find(p=>p.id===created.body.id);assert.equal(person.jobTitle,'Marketing');assert.ok(!JSON.stringify(view.body).includes('password_hash'));assert.ok(!JSON.stringify(view.body).includes('token_hash'));
  const changed={...input,version:person.version,enabled:false};assert.equal((await req('/portal/people/'+person.id,'PATCH',changed,'delegator')).status,200);assert.equal((await req('/portal/people/'+person.id,'PATCH',changed,'delegator')).status,409);assert.equal((await req('/portal/data','GET',undefined,'delegate')).status,401);
  assert.equal((await req('/portal/people/'+person.id+'/invite','POST',{version:person.version+1},'delegator')).status,409);
  assert.equal((await req('/portal/people/'+person.id,'PATCH',{...changed,enabled:true,version:person.version+1},'delegator')).status,200);
  const fresh=await req('/portal/people/'+person.id+'/invite','POST',{version:person.version+2},'delegator');assert.equal(fresh.status,200);assert.equal((await req('/portal/invite/'+invitation,'POST',{password:'Delegacao-Revisor-12345'},'delegate')).status,404);
  const root=(await req('/clients/'+c.id+'/portal/people')).body.people.find(p=>p.isPrimary);assert.equal((await req('/portal/people/'+root.id,'PATCH',{...input,version:root.version},'delegator')).status,404);
  const other=await create('clients',{title:'Outro cliente delegacao',status:'Ativo'});await req('/clients/'+other.id+'/portal','PUT',{...cfg,email:'outra-raiz@example.test',slug:'outra-raiz'});const otherPerson=await req('/clients/'+other.id+'/portal/people','POST',{...input,email:'outro-delegado@example.test'});assert.equal(otherPerson.status,201);assert.equal((await req('/portal/people/'+otherPerson.body.id,'PATCH',{...input,version:1},'delegator')).status,404);
  const direct=await req('/clients/'+c.id+'/portal/access-link','POST',{});await req('/portal/direct/'+direct.body.url.split('/').at(-1),'POST',{},'delegatedDirect');assert.equal((await req('/portal/people','GET',undefined,'delegatedDirect')).status,403);
  const manager=await req('/portal/people','POST',{...input,email:'manager-delegado@example.test',areas:['acessos','mensagens']},'delegator');assert.equal(manager.status,201);await req('/portal/invite/'+manager.body.url.split('/').at(-1),'POST',{password:'Delegacao-Manager-12345'},'delegatedManager');assert.equal((await req('/portal/people/'+manager.body.id,'PATCH',{...input,areas:['acessos','mensagens'],email:'manager-delegado@example.test',version:1},'delegatedManager')).status,403);
  const privileged=await req('/clients/'+c.id+'/portal/people','POST',{...input,email:'privilegiado@example.test',areas:['acessos','anotações']});assert.equal(privileged.status,201);assert.equal((await req('/portal/people/'+privileged.body.id,'PATCH',{...input,version:1},'delegatedManager')).status,403);
  const adminList=(await req('/clients/'+c.id+'/portal/people')).body.people;assert.equal(adminList.find(p=>p.id===person.id).jobTitle,'Marketing');
  assert.equal((await req('/portal/people/'+privileged.body.id,'DELETE',{version:1},'delegatedManager')).status,403);
  assert.equal((await req('/portal/people/'+root.id,'DELETE',{version:root.version},'delegator')).status,404);
  assert.equal((await req('/portal/people/'+person.id,'DELETE',{version:person.version+2},'delegator')).status,200);
  assert.equal((await req('/portal/invite/'+fresh.body.url.split('/').at(-1),'POST',{password:'Delegacao-Revisor-12345'},'delegate')).status,404);
  assert.ok(!(await req('/portal/people','GET',undefined,'delegator')).body.people.some(p=>p.id===person.id));
  assert.equal((await req('/portal/people/'+person.id,'PATCH',{...input,version:person.version+3},'delegator')).status,404);
  assert.equal((await req('/portal/people','POST',input,'delegator')).status,201);
 });
 await t.test('lote composto cria demandas, anexa arquivos e aceita repetição sem duplicar',async()=>{
  const c=await create('clients',{title:'QA composição de lote',status:'Ativo'});
  const target=await create('boards',{title:'Quadro do lote composto',clientId:c.id,columns:['A fazer','Aprovação','Feito']});
  const batch={
   requestId:randomUUID(),clientId:c.id,name:'Rodada de campanha QA',
   items:[
    {title:'QA Briefing para revisar',description:'<p>Revisar o conceito.</p>',
     links:['https://example.test/pauta',{url:'https://example.test/arquivo',name:'Roteiro <V2> & referências'}],fileCount:1},
    {title:'QA Pauta para revisar',description:'<p>Revisar as datas.</p>'}
   ]
  };
  const send=async(input,who='admin',attach=true)=>{
   const body=new FormData();
   body.append('batch',JSON.stringify(input));
   if(attach)body.append('files',new Blob(['Arquivo fictício'],{type:'text/plain'}),'briefing-qa.txt');
   const response=await fetch(base+'/demand-approval-batches',{method:'POST',body,headers:{Cookie:jar[who]}});
   return {status:response.status,body:await response.json()};
  };
  assert.equal((await send(batch,'viewer')).status,403);
  assert.equal((await send(batch,'admin',false)).status,422);
  const invalid={...batch,items:[batch.items[0],{title:'  '}]};
  assert.equal((await send(invalid)).status,422);
  assert.equal((await pool.query('SELECT id FROM m_tasks WHERE client_id=$1',[c.id])).rowCount,0);
  const attempts=await Promise.all([send(batch),send(batch)]);
  assert.deepEqual(attempts.map(result=>result.status).sort(),[200,201],JSON.stringify(attempts.map(result=>result.status)));
  const initial=attempts.find(result=>result.status===201).body;
  const repeated=attempts.find(result=>result.status===200).body;
  assert.equal(initial.name,batch.name);
  assert.equal(initial.results.length,2);
  assert.deepEqual(repeated.results.map(item=>item.id).sort(),initial.results.map(item=>item.id).sort());
  assert.equal((await send({...batch,name:'Um segundo nome'})).status,409);
  const briefing=initial.results.find(item=>item.title===batch.items[0].title);
  const opened=await req(briefing.url,'GET',undefined,'anon');
  assert.equal(opened.status,200);
  assert.match(opened.body.snapshot.description,/https:\/\/example\.test\/pauta/);
  assert.match(opened.body.snapshot.description,/Roteiro &lt;V2&gt; &amp; referências/);
  assert.equal(opened.body.snapshot.files[0].name,'briefing-qa.txt');
  const saved=(await req('/records/tasks/'+briefing.taskId)).body;
  assert.equal(saved.boardId,target.id);
  assert.equal(saved.column,'Aprovação');
  const history=(await req('/bootstrap')).body.approvals.filter(item=>item.batchId===batch.requestId);
  assert.equal(history.length,2);
  assert.ok(history.every(item=>item.batchName===batch.name&&item.status==='Pendente'));
  assert.equal((await pool.query('SELECT id FROM m_tasks WHERE client_id=$1',[c.id])).rowCount,2);
  const single={mode:'single',requestId:randomUUID(),clientId:c.id,boardId:target.id,
   items:[{title:'QA envio individual',description:'<p>Aprovação individual.</p>',fileCount:0}]};
  assert.equal((await send({...single,items:batch.items},'admin',false)).status,422);
  const direct=await Promise.all([send(single,'admin',false),send(single,'admin',false)]);
  assert.deepEqual(direct.map(result=>result.status).sort(),[200,201]);
  const [round]=direct[0].body.results;
  assert.equal(direct[1].body.results[0].id,round.id);
  const listed=(await req('/bootstrap')).body.approvals.find(item=>item.id===round.id);
  assert.equal(listed.batchId,null);
  assert.equal(listed.status,'Pendente');
  assert.equal((await req(round.url,'GET',undefined,'anon')).body.snapshot.title,single.items[0].title);
 });
 await t.test('anexos da demanda: miniatura do card, nome, mover, remover e histórico da aprovação',async()=>{
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jv1sAAAAASUVORK5CYII=','base64');
  const a=await create('tasks',{title:'Anexos QA origem',status:'Aberta',boardId:board.id,column:'A fazer',clientId:client.id,kind:'Demanda'});
  const b=await create('tasks',{title:'Anexos QA destino',status:'Aberta',boardId:board.id,column:'A fazer',kind:'Demanda'});
  const send=async(task,name,type,data,role)=>{const body=new FormData();body.append('file',new Blob([data],{type}),name);const r=await fetch(base+'/records/tasks/'+task.id+'/attachments'+(role?'?role='+role:''),{method:'POST',headers:{Cookie:jar.admin},body});assert.equal(r.status,201);return (await r.json()).id;};
  const card=async id=>(await req('/bootstrap')).body.records.tasks.find(t=>t.id===id);
  const team=await send(a,'referencia.png','image/png',png),brief=await send(a,'briefing.txt','text/plain','briefing'),art=await send(a,'arte.png','image/png',png,'final');
  let row=await card(a.id);assert.equal(row.previewId,art,'Arte pronta tem prioridade na miniatura');assert.equal(row.attachmentCount,3);
  assert.equal((await req('/records/tasks/'+a.id+'/detail')).body.attachments.find(x=>x.id===brief).mime,'text/plain');
  const renamed=await req('/attachments/'+art,'PATCH',{name:'Arte do feed'});assert.equal(renamed.status,200);assert.equal(renamed.body.name,'Arte do feed');
  assert.equal((await req('/attachments/'+art,'PATCH',{name:''})).status,422);
  assert.equal((await req('/attachments/'+art,'DELETE',undefined,'viewer')).status,403);
  assert.equal((await req('/attachments/'+art,'DELETE')).status,200);
  row=await card(a.id);assert.equal(row.previewId,team,'sem arte, a primeira imagem da equipe vira miniatura');assert.equal(row.attachmentCount,2);
  assert.equal((await fetch(base+'/attachments/'+art,{headers:{Cookie:jar.admin}})).status,404);
  assert.equal((await req('/attachments/'+team,'PATCH',{recordId:b.id})).status,200);
  assert.equal((await card(a.id)).previewId,'');assert.equal((await card(b.id)).previewId,team);
  assert.equal((await req('/attachments/'+team,'PATCH',{recordId:randomUUID()})).status,404);
  // Capa e mídias escolhidas do post deixam de apontar para o arquivo removido.
  const post=await create('tasks',{title:'Post mídias QA',status:'Aberta',boardId:board.id,column:'A fazer',clientId:client.id,kind:'Post'});
  const m1=await send(post,'m1.png','image/png',png,'final'),m2=await send(post,'m2.png','image/png',png,'final');
  const fresh=(await req('/records/tasks/'+post.id)).body;const chosen=await req('/records/tasks/'+post.id,'PUT',edit('tasks',fresh,{mediaIds:[m1,m2],coverId:m1}));assert.equal(chosen.status,200,JSON.stringify(chosen.body));
  assert.equal((await req('/attachments/'+m1,'DELETE')).status,200);
  const after=(await req('/records/tasks/'+post.id)).body;assert.deepEqual(after.mediaIds,[m2]);assert.ok(!after.coverId);assert.ok(after.version>chosen.body.version);
  // Arquivo enviado numa rodada de aprovação fica no histórico do cliente.
  const round=await req('/tasks/'+post.id+'/approval','POST');assert.equal(round.status,201,JSON.stringify(round.body));
  assert.equal((await req('/attachments/'+m2,'DELETE')).status,409);assert.equal((await req('/attachments/'+m2,'PATCH',{recordId:b.id})).status,409);
  assert.equal((await req('/attachments/'+m2,'PATCH',{name:'Mídia v1'})).status,200,'dar nome continua permitido');
  // Excluir a demanda leva os anexos junto (o espaço é liberado).
  const gone=await create('tasks',{title:'Demanda excluída QA',status:'Aberta',boardId:board.id,column:'A fazer',kind:'Demanda'});const goneFile=await send(gone,'some.png','image/png',png);
  const before=(await req('/storage/usage')).body.bySource.tasks.files;
   assert.equal((await req('/records/tasks/'+gone.id,'DELETE',{version:gone.version,confirmed:true})).status,200);
  assert.equal((await fetch(base+'/attachments/'+goneFile,{headers:{Cookie:jar.admin}})).status,404);assert.equal((await req('/storage/usage')).body.bySource.tasks.files,before-1);
  // Anexos de outros registros (logo, PDF, áudio) têm fluxo próprio.
  const other=await create('clients',{title:'Cliente anexos QA',status:'Ativo'});const form=new FormData();form.append('file',new Blob([png],{type:'image/png'}),'logo.png');
  const logo=await (await fetch(base+'/records/clients/'+other.id+'/attachments',{method:'POST',headers:{Cookie:jar.admin},body:form})).json();
  assert.equal((await req('/attachments/'+logo.id,'DELETE')).status,422);
 });
 await t.test('Drive mostra prévia só de mídia e Armazenamento detalha o espaço para administradores',async()=>{
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jv1sAAAAASUVORK5CYII=','base64');
  const up=async(name,type,data)=>{const body=new FormData();body.append('file',new Blob([data],{type}),name);const r=await fetch(base+'/drive/files',{method:'POST',headers:{Cookie:jar.admin},body});assert.equal(r.status,201);return (await r.json()).id;};
  const image=await up('drive-qa.png','image/png',png),text=await up('drive-qa.txt','text/plain','texto');
  const preview=await fetch(base+'/drive/files/'+image+'/download?preview=1',{headers:{Cookie:jar.admin}});assert.equal(preview.status,200);assert.match(preview.headers.get('content-type'),/image\/png/);
  assert.equal((await fetch(base+'/drive/files/'+text+'/download?preview=1',{headers:{Cookie:jar.admin}})).status,422);
  assert.equal((await fetch(base+'/drive/files/'+text+'/download',{headers:{Cookie:jar.admin}})).status,200);
  const usage=await req('/storage/usage');assert.equal(usage.status,200);
  assert.ok(usage.body.byType.image.files>=1&&usage.body.bySource.drive.bytes>0&&usage.body.bySource.tasks.files>0);
  assert.equal(usage.body.total,usage.body.byType.image.bytes+usage.body.byType.video.bytes+usage.body.byType.other.bytes);
  assert.ok(usage.body.largest.length<=10&&usage.body.largest.every((f,i,l)=>!i||l[i-1].size>=f.size));
  assert.equal((await req('/storage/usage','GET',undefined,'viewer')).status,403);
  assert.equal((await req('/storage/usage','GET',undefined,'anon')).status,401);
 });
 await t.test('mapa mental e funil: modelos no servidor, campos novos validados e desenho enviado preservado',async()=>{
  const map=await create('mindMaps',{title:'Mapa QA modelos',template:'Planejamento de campanha'});
  assert.equal(map.nodes.length,20);const root=map.nodes.find(n=>!n.parentId);assert.equal(root.text,'Mapa QA modelos');assert.equal(map.nodes.filter(n=>n.parentId===root.id).length,6);
  const funnel=await create('funnels',{title:'Funil QA modelos',template:'Webinar de vendas'});assert.equal(funnel.nodes.length,8);assert.equal(funnel.edges.length,7);assert.ok(funnel.nodes.every(n=>n.kind));
  const own=[{id:randomUUID(),text:'Central',parentId:null},{id:randomUUID(),text:'Galho',order:0}];own[1].parentId=own[0].id;
  const kept=await create('mindMaps',{title:'Mapa QA enviado',template:'Briefing de cliente',nodes:own,edges:[]});assert.deepEqual(kept.nodes.map(n=>n.text),['Central','Galho'],'desenho enviado não é trocado pelo modelo');
  const styled=map.nodes.map(n=>n.id===root.id?{...n,shape:'cloud',color:'#8b5cf6',textColor:'#ffffff',size:'l',bold:true,italic:true,icon:'goal',link:'https://example.com/briefing',note:'Nota fictícia',collapsed:false}:n);
  const saved=await req('/records/mindMaps/'+map.id,'PUT',edit('mindMaps',map,{nodes:styled,edges:[{from:map.nodes[1].id,to:map.nodes[2].id,kind:'link'}]}));assert.equal(saved.status,200,JSON.stringify(saved.body));
  const r=saved.body.nodes.find(n=>n.id===root.id);assert.equal(r.shape,'cloud');assert.equal(r.icon,'goal');assert.equal(saved.body.edges[0].kind,'link');
  const bad=async patch=>(await req('/records/mindMaps/'+map.id,'PUT',edit('mindMaps',saved.body,{nodes:saved.body.nodes.map(n=>n.id===root.id?{...n,...patch}:n)}))).status;
  assert.equal(await bad({link:'javascript:alert(1)'}),422);assert.equal(await bad({shape:'estrela'}),422);assert.equal(await bad({icon:'<svg>'}),422);assert.equal(await bad({color:'roxo'}),422);assert.equal(await bad({lineColor:'vermelho'}),422);assert.equal(await bad({borderColor:'#18181b',lineColor:'#ef4444'}),200,'borda e linha do tópico são aceitas');
  const step=funnel.nodes[2];const updated=await req('/records/funnels/'+funnel.id,'PUT',edit('funnels',funnel,{nodes:funnel.nodes.map(n=>n.id===step.id?{...n,text:'Inscrição',button:'QUERO ME INSCREVER',note:'Anotação fictícia',color:'#c026d3'}:n)}));
  assert.equal(updated.status,200,JSON.stringify(updated.body));assert.equal(updated.body.nodes.find(n=>n.id===step.id).button,'QUERO ME INSCREVER');
  const legacy=await create('funnels',{title:'Funil QA nome antigo',template:'Jornada completa'});assert.equal(legacy.nodes.length,12);
 });
  await t.test('preflight de cliente resume demandas, posts e bloqueios e a confirmação detecta mudanças',async()=>{
   const c=await create('clients',{title:'Cliente cascade QA',status:'Ativo'});
   const first=await create('tasks',{title:'Demanda cascade QA 1',status:'Aberta',boardId:board.id,column:board.columns[0],clientId:c.id});
   const post=await create('socialPosts',{title:'Post cascade QA',status:'Rascunho',clientId:c.id,network:'Instagram'});
   const form=new FormData();form.append('file',new Blob([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jv1sAAAAASUVORK5CYII=','base64')],{type:'image/png'}),'cascade.png');
   const upload=await fetch(base+'/records/tasks/'+first.id+'/attachments',{method:'POST',headers:{Cookie:jar.admin},body:form});assert.equal(upload.status,201);const attachment=await upload.json();
   const preview=await req('/records/clients/'+c.id+'/delete-impact');assert.equal(preview.status,200,JSON.stringify(preview.body));
   assert.equal(preview.body.client.title,c.title);assert.equal(preview.body.willDelete.demands,1);assert.equal(preview.body.willDelete.posts,1);assert.equal(preview.body.willDelete.attachments,1);assert.deepEqual(preview.body.blockers,[]);
   await create('tasks',{title:'Demanda cascade QA 2',status:'Aberta',boardId:board.id,column:board.columns[0],clientId:c.id});
   const stale=await req('/records/clients/'+c.id,'DELETE',{version:c.version,confirmed:true,impactHash:preview.body.impactHash});assert.equal(stale.status,409);
   assert.equal((await pool.query('SELECT id FROM m_clients WHERE id=$1',[c.id])).rowCount,1);
   const current=await req('/records/clients/'+c.id+'/delete-impact');assert.equal(current.status,200);assert.equal(current.body.willDelete.demands,2);
   const removed=await req('/records/clients/'+c.id,'DELETE',{version:c.version,confirmed:true,impactHash:current.body.impactHash});assert.equal(removed.status,200,JSON.stringify(removed.body));
   assert.equal((await pool.query('SELECT id FROM m_clients WHERE id=$1',[c.id])).rowCount,0);
   assert.equal((await pool.query('SELECT id FROM m_tasks WHERE client_id=$1',[c.id])).rowCount,0);
   assert.equal((await pool.query('SELECT id FROM m_social_posts WHERE id=$1',[post.id])).rowCount,0);
   assert.equal((await pool.query("SELECT id FROM attachments WHERE resource='tasks' AND record_id=$1",[first.id])).rowCount,0);
   assert.equal((await fetch(base+'/attachments/'+attachment.id,{headers:{Cookie:jar.admin}})).status,404);

   const blocked=await create('clients',{title:'Cliente bloqueado cascade QA',status:'Ativo'});
   const linkedBoard=await create('boards',{title:'Quadro bloqueador QA',clientId:blocked.id,columns:['A fazer','Feito']});
   const impact=await req('/records/clients/'+blocked.id+'/delete-impact');assert.equal(impact.status,200);
   assert.ok(impact.body.blockers.some(item=>item.resource==='boards'&&item.count===1));
   const refused=await req('/records/clients/'+blocked.id,'DELETE',{version:blocked.version,confirmed:true,impactHash:impact.body.impactHash});
   assert.equal(refused.status,409);assert.equal((await pool.query('SELECT id FROM m_boards WHERE id=$1',[linkedBoard.id])).rowCount,1);
  });
  await t.test('exclusão de usuário revoga acesso e dados pessoais, preservando autoria anonimizada',async()=>{
   const password='Exclusao-Local-12345',email='pessoa-anonimizar@example.test';
   const created=await req('/users','POST',{name:'Pessoa para anonimização QA',email,password,role:'member'});assert.equal(created.status,201,JSON.stringify(created.body));
   const id=created.body.id;
   assert.equal((await req('/users/'+id,'DELETE',{})).status,422,'exclusão direta exige confirmação explícita');
   assert.equal((await req('/auth/login','POST',{email,password},'deletePerson')).status,200);
   const profile=await req('/auth/profile','PATCH',{name:'Pessoa para anonimização QA',email,phone:'11999990000',jobTitle:'Designer QA',document:'12345678901',department:'Criação QA',avatarDataUrl:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jv1sAAAAASUVORK5CYII=',signatureStyle:'Elegante',signatureDataUrl:'',financeEmails:true},'deletePerson');
   assert.equal(profile.status,200,JSON.stringify(profile.body));
   await pool.query('UPDATE users SET profile=profile||$2::jsonb WHERE id=$1',[id,{birthday:'1990-01-02'}]);
   const work=await create('tasks',{title:'Trabalho preservado após anonimização QA',status:'Aberta',boardId:board.id,column:board.columns[0],clientId:client.id,ownerId:id});
   await pool.query('UPDATE m_tasks SET created_by=$2 WHERE id=$1',[work.id,id]);
   await pool.query("INSERT INTO comments(id,resource,record_id,user_id,body) VALUES($1,'tasks',$2,$3,'Comentário histórico QA')",[randomUUID(),work.id,id]);
   const entryId=randomUUID();await pool.query("INSERT INTO time_entries(id,user_id,task_id,started_at,ended_at,seconds) VALUES($1,$2,$3,now()-interval '1 hour',now(),3600)",[entryId,id,work.id]);
   await pool.query('INSERT INTO timers(user_id,task_id,started_at) VALUES($1,$2,now()-interval \'30 minutes\')',[id,work.id]);
   await pool.query('INSERT INTO user_navigation(user_id,preferences) VALUES($1,$2)',[id,{order:['inicio']}]);
   await pool.query('INSERT INTO client_board_preferences(user_id,preferences) VALUES($1,$2)',[id,{pins:[client.id],order:[client.id]}]);
   await pool.query('INSERT INTO notification_preferences(user_id,preferences) VALUES($1,$2)',[id,{task:false}]);
   await pool.query("INSERT INTO notifications(id,user_id,title,href) VALUES($1,$2,'Aviso pessoal QA','/app')",[randomUUID(),id]);
   await pool.query("INSERT INTO saved_views(id,user_id,resource,name,config) VALUES($1,$2,'tasks','Minha visualização QA','{}')",[randomUUID(),id]);
   await pool.query("INSERT INTO workspace_folders(id,user_id,resource,name) VALUES($1,$2,'notes','Pasta pessoal QA')",[randomUUID(),id]);
   await pool.query("INSERT INTO agenda_availability(user_id,enabled,public_token,windows) VALUES($1,true,$2,'[]')",[id,randomUUID()]);
   await pool.query("INSERT INTO google_connections(user_id,service,google_sub,email,refresh_cipher) VALUES($1,'drive','sub-delete-qa',$2,'cipher')",[id,email]);
   await pool.query("INSERT INTO google_oauth_attempts(state_hash,user_id,service,verifier,expires_at) VALUES($1,$2,'drive','verifier',now()+interval '10 minutes')",[randomUUID(),id]);
   await pool.query("INSERT INTO user_two_factor(user_id,enabled,secret_cipher) VALUES($1,true,'cipher')",[id]);
   await pool.query("INSERT INTO staff_password_resets(token_hash,user_id,password_fingerprint,expires_at) VALUES($1,$2,'fingerprint',now()+interval '1 hour')",[randomUUID(),id]);
   await pool.query("INSERT INTO user_invites(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '1 hour')",[randomUUID(),id]);
   await pool.query("INSERT INTO agency_google_drive(id,google_sub,email,refresh_cipher,connected_by) VALUES(true,'agency-sub-delete-qa',$1,'agency-cipher',$2) ON CONFLICT(id) DO UPDATE SET google_sub=excluded.google_sub,email=excluded.email,refresh_cipher=excluded.refresh_cipher,connected_by=excluded.connected_by",[email,id]);
   const removed=await req('/users/'+id,'DELETE',{confirmed:true});assert.equal(removed.status,200,JSON.stringify(removed.body));
   const anonymized=(await pool.query('SELECT id,name,email,role,active,permissions,client_scope,password_hash,profile FROM users WHERE id=$1',[id])).rows[0];
   assert.ok(anonymized);assert.equal(anonymized.name,'Usuário excluído');assert.match(anonymized.email,/^deleted-[0-9a-f-]+@example\.invalid$/);assert.equal(anonymized.role,'viewer');assert.equal(anonymized.active,false);assert.deepEqual(anonymized.profile.deleted,true);assert.equal(anonymized.profile.phone,undefined);assert.equal(anonymized.profile.document,undefined);assert.equal(anonymized.profile.avatarDataUrl,undefined);
   for(const table of ['sessions','user_invites','staff_password_resets','user_two_factor','google_connections','google_oauth_attempts','user_navigation','client_board_preferences','notification_preferences','notifications','saved_views','workspace_folders','agenda_availability'])
    assert.equal((await pool.query(`SELECT 1 FROM ${table} WHERE user_id=$1 LIMIT 1`,[id])).rowCount,0,table+' deve ser removida');
   assert.equal((await pool.query('SELECT 1 FROM agency_google_drive WHERE connected_by=$1',[id])).rowCount,0);
   assert.equal((await pool.query('SELECT id FROM m_tasks WHERE id=$1 AND created_by=$2',[work.id,id])).rowCount,1);
   const history=(await req('/records/tasks/'+work.id+'/detail')).body;assert.equal(history.comments[0].author,'Usuário excluído');
   const time=(await pool.query('SELECT count(*)::int AS n FROM time_entries WHERE user_id=$1 AND task_id=$2',[id,work.id])).rows[0].n;assert.equal(time,2,'apontamentos existentes e cronômetro em andamento são preservados');
   assert.equal((await pool.query('SELECT 1 FROM timers WHERE user_id=$1',[id])).rowCount,0);
   assert.equal((await req('/auth/me','GET',undefined,'deletePerson')).status,401);
   assert.equal(verifyPassword(password,anonymized.password_hash),false,'senha antiga não autentica após anonimização');
   const tombstone=(await req('/bootstrap')).body.users.find(item=>item.id===id);assert.equal(tombstone?.name,'Usuário excluído');assert.equal(tombstone?.deleted,true);
  });
  await t.test('desativação revoga sessão existente',async()=>{assert.equal((await req('/users/'+member.id,'PATCH',{active:false})).status,200);assert.equal((await req('/bootstrap','GET',undefined,'member')).status,401);});
 await t.test('logout invalida o cookie no servidor',async()=>{const before=jar.viewer;await req('/auth/logout','POST',undefined,'viewer');jar.viewer=before;assert.equal((await req('/auth/me','GET',undefined,'viewer')).status,401);});
});


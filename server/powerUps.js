import {randomUUID} from 'node:crypto';
import {lookup} from 'node:dns/promises';
import {isIP} from 'node:net';
import https from 'node:https';
import {unpack} from './db.js';
import {editable} from './validation.js';
import {sendNotification} from './notifications.js';
import {emitToUsers} from './realtime.js';
import {ruleApplies,eventRules,applyPowerUps,timedTriggers} from '../shared/powerUps.js';
import {agendaDay,addDays} from '../shared/agenda.js';

const today=()=>agendaDay(new Date().toISOString());
const privateIp=ip=>/^(10\.|127\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1$|f[cd][0-9a-f]{2}:|fe80:|::ffff:(10|127|192\.168|169\.254)\.)/i.test(ip);

// Webhook só para HTTPS público: recusa IP privado/local, segue sem redirecionar e desiste em 5 s. Envia só dados do cartão.
async function callWebhook(url,task){
  try{
    const target=new URL(url);if(target.protocol!=='https:'||isIP(target.hostname.replace(/^\[|\]$/g,'')))return;
    const addresses=await lookup(target.hostname,{all:true,verbatim:true});
    if(!addresses.length||addresses.some(address=>privateIp(address.address)))return;
    const pinned=addresses[0];
    await new Promise((resolve,reject)=>{
      const request=https.request({hostname:target.hostname,port:target.port||443,path:target.pathname+target.search,method:'POST',
        servername:target.hostname,headers:{'content-type':'application/json'},
        lookup:(_hostname,options,callback)=>options?.all
          ?callback(null,addresses.map(({address,family})=>({address,family})))
          :callback(null,pinned.address,pinned.family)},response=>{
        response.resume();
        response.on('end',resolve);
        response.on('error',reject);
      });
      request.setTimeout(5000,()=>request.destroy(new Error('tempo limite excedido')));
      request.on('error',reject);
      request.end(JSON.stringify({event:'power-up',task:{id:task.id,title:task.title,status:task.status,column:task.column,boardId:task.boardId,dueDate:task.dueDate||null}}));
    });
  }catch(error){console.error('Webhook de power-up falhou:',error.message);}
}

// Efeitos que precisam do banco. Rodam na mesma transação da gravação, exceto o webhook, que sai depois.
export async function executeEffects(db,user,task,effects,saveRecord){
  for(const effect of effects){
    if(effect.kind==='comment')await db.query('INSERT INTO comments(id,resource,record_id,user_id,body) VALUES($1,$2,$3,$4,$5)',[randomUUID(),'tasks',task.id,user.id,effect.text]);
    else if(effect.kind==='notify')for(const to of effect.to||[task.ownerId,...(task.assignees||[])].filter(Boolean))await sendNotification(db,to,`Power-up: ${task.title}`,`/app/demandas?item=${task.id}`);
    else if(effect.kind==='sortDue'){
      const rows=(await db.query("SELECT id,data->>'dueDate' AS due FROM m_tasks WHERE data->>'boardId'=$1 AND data->>'column'=$2 AND status<>'Arquivada'",[task.boardId,task.column])).rows;
      rows.sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999'));
      for(const [i,row] of rows.entries())await db.query("UPDATE m_tasks SET data=jsonb_set(data,'{boardRank}',$2::jsonb),updated_at=now() WHERE id=$1",[row.id,JSON.stringify(i-rows.length)]);
    }
    else if(effect.kind==='followUp')await saveRecord(db,user,'tasks',{title:('Acompanhamento: '+task.title).slice(0,500),status:'Aberta',kind:'Demanda',boardId:task.boardId,column:effect.column,clientId:task.clientId||'',ownerId:task.ownerId||'',priority:task.priority||'Normal'});
    else if(effect.kind==='timerStart'){if(!(await db.query('SELECT 1 FROM timers WHERE user_id=$1',[user.id])).rowCount)await db.query('INSERT INTO timers(user_id,task_id) VALUES($1,$2)',[user.id,task.id]);}
    else if(effect.kind==='timerStop'){
      const current=(await db.query('SELECT * FROM timers WHERE user_id=$1 FOR UPDATE',[user.id])).rows[0];
      if(current){await db.query(`INSERT INTO time_entries(id,user_id,task_id,started_at,ended_at,seconds) VALUES($1,$2,$3,$4,now(),GREATEST(0,EXTRACT(EPOCH FROM now()-$4::timestamptz)::integer))`,[randomUUID(),user.id,current.task_id,current.started_at]);await db.query('DELETE FROM timers WHERE user_id=$1',[user.id]);}
    }
    else if(effect.kind==='checklist'){
      const list={id:randomUUID(),title:effect.title,items:effect.items.map(title=>({id:randomUUID(),title,done:false}))};
      await db.query("UPDATE m_tasks SET data=jsonb_set(data,'{checklists}',COALESCE(data->'checklists','[]'::jsonb)||$2::jsonb),version=version+1,updated_at=now() WHERE id=$1",[task.id,JSON.stringify([list])]);
    }
    else if(effect.kind==='chat'){
      const conversation=(await db.query('SELECT data FROM m_conversations WHERE id=$1',[effect.conversationId])).rows[0];
      if(conversation){await db.query('INSERT INTO messages(id,conversation_id,user_id,body) VALUES($1,$2,$3,$4)',[randomUUID(),effect.conversationId,user.id,effect.text]);emitToUsers(conversation.data?.members||[],'conversation:message',{conversationId:effect.conversationId});}
    }
    else if(effect.kind==='event'){
      const day=task.dueDate&&task.dueDate>=today()?task.dueDate:addDays(today(),1);
      await saveRecord(db,user,'events',{title:task.title.slice(0,500),startAt:`${day}T09:00:00-03:00`,endAt:`${day}T09:30:00-03:00`,scope:'Equipe',status:'Agendada',recurrence:'Nenhuma',clientId:task.clientId||'',ownerId:task.ownerId||user.id,assignees:(task.assignees||[]).filter(id=>id!==(task.ownerId||user.id))});
    }
    else if(effect.kind==='webhook')setImmediate(()=>void callWebhook(effect.url,task));
  }
}

// Aplica regras disparadas fora da gravação (comentário, decisão, publicação, verificação diária).
export async function runRules(db,user,taskId,rules,saveRecord){
  if(!rules.length)return;
  const row=(await db.query('SELECT * FROM m_tasks WHERE id=$1 FOR UPDATE',[taskId])).rows[0];if(!row)return;
  const task=unpack(row),patch=editable('tasks',task);
  const effects=applyPowerUps(rules,patch,today());
  const saved=await saveRecord(db,user,'tasks',patch,task.id,task.version);
  await executeEffects(db,user,{...saved,id:task.id},effects,saveRecord);
}
export async function powerUpEvent(db,user,taskId,trigger,value,saveRecord,column){
  const row=(await db.query('SELECT * FROM m_tasks WHERE id=$1',[taskId])).rows[0];if(!row)return;
  const task=unpack(row);if(!task.boardId)return;
  const board=(await db.query('SELECT data FROM m_boards WHERE id=$1',[task.boardId])).rows[0];
  const rules=eventRules(board?.data,{...task,column:column||task.column},trigger,value||'');
  await runRules(db,user,taskId,rules,saveRecord);
}

// Verificação diária: cada regra roda uma vez por cartão e por situação (guardado em powerUpRuns).
export async function runTimedPowerUps(db,user,saveRecord){
  const boards=(await db.query("SELECT id,data FROM m_boards WHERE jsonb_array_length(COALESCE(data->'powerUps','[]'::jsonb))>0")).rows;
  const day=today();let count=0;
  for(const board of boards){
    const rules=board.data.powerUps.filter(r=>r.enabled!==false&&timedTriggers.includes(r.trigger));if(!rules.length)continue;
    const tasks=(await db.query("SELECT * FROM m_tasks WHERE data->>'boardId'=$1 AND status<>'Arquivada'",[board.id])).rows;
    for(const raw of tasks){
      const task=unpack(raw),runs=task.powerUpRuns||{};const n=r=>Math.max(0,Number(r.triggerValue)||0);
      const due=rules.filter(r=>ruleApplies(r,task)).map(r=>{
        if(r.trigger!=='published'&&task.status==='Concluída')return null;
        if(r.trigger==='published'){const at=task.scheduledAt?Date.parse(task.scheduledAt):NaN;return task.kind==='Post'&&task.publishMode&&task.publishMode!=='Não programado'&&at<=Date.now()&&!runs[r.id+':'+task.scheduledAt]?{rule:r,key:r.id+':'+task.scheduledAt}:null;}
        const key=r.trigger==='stale'?`${r.id}:${raw.updated_at.toISOString().slice(0,19)}`:`${r.id}:${task.dueDate||''}`;
        const hit=r.trigger==='stale'?Date.now()-raw.updated_at.getTime()>=n(r)*86400000:r.trigger==='dueSoon'?task.dueDate===addDays(day,n(r)):task.dueDate&&task.dueDate===addDays(day,-n(r));
        return hit&&!runs[key]?{rule:r,key}:null;}).filter(Boolean);
      if(!due.length)continue;
      await runRules(db,user,raw.id,due.map(d=>d.rule),saveRecord);
      const marks=Object.fromEntries(due.map(d=>[d.key,day]));
      await db.query("UPDATE m_tasks SET data=jsonb_set(data,'{powerUpRuns}',COALESCE(data->'powerUpRuns','{}'::jsonb)||$2::jsonb) WHERE id=$1",[raw.id,JSON.stringify(marks)]);
      count+=due.length;
    }
  }
  return count;
}

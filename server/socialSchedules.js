import {randomUUID} from 'node:crypto';
import {Schedules,SchedulesApiError} from '@vercel/schedules';
import {pool,transaction} from './db.js';

const topic='social-publish';
let schedulesClient=Schedules;
export function setSchedulesClientForTests(client){schedulesClient=client;}
const ident=id=>String(id).replaceAll('-','');
const names=(row)=>({namespace:`c${ident(row.client_id)}a${ident(row.account_id)}`.slice(0,256),name:`social-${ident(row.target_id)}`});
function localAt(value){
 const date=new Date(value);
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(date);
 const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));
 return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}
export async function queueSocialSchedule(db,targetId,operation){
 const row=(await db.query(`SELECT t.id target_id,t.account_id,p.client_id,t.scheduled_at FROM social_targets t JOIN m_social_posts p ON p.id=t.post_id WHERE t.id=$1`,[targetId])).rows[0];
 if(!row)return;
 const {name,namespace}=names(row);
 await db.query("UPDATE social_targets SET schedule_name=$2,schedule_namespace=$3,schedule_sync_state=$4,updated_at=now() WHERE id=$1",[targetId,name,namespace,operation==='delete'?'delete_pending':'pending']);
 await db.query(`INSERT INTO social_schedule_outbox(id,target_id,schedule_name,schedule_namespace,operation,scheduled_at)
  VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(target_id) DO UPDATE SET id=excluded.id,schedule_name=excluded.schedule_name,schedule_namespace=excluded.schedule_namespace,operation=excluded.operation,scheduled_at=excluded.scheduled_at,created_at=now(),updated_at=now(),last_error=''`,[randomUUID(),targetId,name,namespace,operation,row.scheduled_at]);
}
export async function syncSocialSchedules({limit=100}={}){
 const ops=(await pool.query('SELECT * FROM social_schedule_outbox ORDER BY created_at LIMIT $1',[limit])).rows;
 let synced=0,errors=0;
 for(const op of ops){
  try{
   if(op.operation==='delete'){
    try{await schedulesClient.delete({name:op.schedule_name,namespace:op.schedule_namespace});}catch(e){if(!(e instanceof SchedulesApiError&&e.code==='not_found'))throw e;}
   }else{
    const target=(await pool.query(`SELECT t.id,t.status,t.scheduled_at,t.account_id,p.client_id FROM social_targets t JOIN m_social_posts p ON p.id=t.post_id WHERE t.id=$1`,[op.target_id])).rows[0];
    if(!target||target.status!=='Agendado'||!target.scheduled_at||new Date(target.scheduled_at).getTime()<=Date.now()){
     try{await schedulesClient.delete({name:op.schedule_name,namespace:op.schedule_namespace});}catch(e){if(!(e instanceof SchedulesApiError&&e.code==='not_found'))throw e;}
    }else{
     const payload={targetId:target.id,scheduledAt:new Date(target.scheduled_at).toISOString()};
     const spec={name:op.schedule_name,namespace:op.schedule_namespace,target:{topic},expression:{type:'single',at:localAt(target.scheduled_at)},timezone:'America/Sao_Paulo',jitter:1,payload};
     try{const made=await schedulesClient.create(spec);await pool.query("UPDATE social_targets SET schedule_id=$2,schedule_sync_state='active',schedule_error='',updated_at=now() WHERE id=$1",[target.id,made.scheduleId]);}
     catch(e){
      if(!(e instanceof SchedulesApiError&&e.code==='schedule_already_exists'))throw e;
      const current=await schedulesClient.get({name:op.schedule_name,namespace:op.schedule_namespace});
      let updated;
      try{updated=await schedulesClient.update({...spec,namespace:op.schedule_namespace});}
      catch(updateError){
       if(!(updateError instanceof SchedulesApiError&&updateError.code==='schedule_single_at_passed'))throw updateError;
       await schedulesClient.delete({name:op.schedule_name,namespace:op.schedule_namespace});
       updated=await schedulesClient.create(spec);
      }
      await pool.query("UPDATE social_targets SET schedule_id=$2,schedule_sync_state='active',schedule_error='',updated_at=now() WHERE id=$1",[target.id,updated.scheduleId||current.scheduleId]);
     }
    }
   }
   if(op.operation==='delete')await pool.query("UPDATE social_targets SET schedule_id=NULL,schedule_sync_state='none',schedule_error='',updated_at=now() WHERE id=$1",[op.target_id]);
   else await pool.query("UPDATE social_targets SET schedule_sync_state='none',schedule_error='',updated_at=now() WHERE id=$1 AND status='Agendado' AND scheduled_at<=now()",[op.target_id]);
   await pool.query('DELETE FROM social_schedule_outbox WHERE id=$1',[op.id]);synced++;
  }catch(error){
   await pool.query("UPDATE social_schedule_outbox SET attempts=attempts+1,last_error=$2,updated_at=now() WHERE id=$1",[op.id,String(error?.message||error).slice(0,300)]).catch(()=>{});
   if(op.target_id)await pool.query("UPDATE social_targets SET schedule_sync_state='error',schedule_error=$2,updated_at=now() WHERE id=$1",[op.target_id,String(error?.message||error).slice(0,300)]).catch(()=>{});
   errors++;console.error('Falha ao sincronizar schedule social:',error?.message||error);
  }
 }
 return {synced,errors};
}
export async function enqueueSocialScheduleSync(targetId,operation){
 await transaction(db=>queueSocialSchedule(db,targetId,operation));
 return syncSocialSchedules({limit:1});
}
export async function recoverOverdueSocialTargets(){
 const targets=(await pool.query("SELECT id,scheduled_at FROM social_targets WHERE status='Agendado' AND scheduled_at<=now() ORDER BY scheduled_at LIMIT 100")).rows;
 let count=0;
 const {processScheduledTarget}=await import('./socialPublishing.js');
 for(const t of targets){try{const row=await processScheduledTarget(t.id,new Date(t.scheduled_at).toISOString());if(row)count++;}catch(e){console.error('Recuperação de publicação social:',e.message);}}
 return {recovered:count};
}

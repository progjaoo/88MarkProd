import {z} from 'zod';
import {randomUUID} from 'node:crypto';
import {pool,transaction} from './db.js';
import {fail} from './security.js';
import {validAvatar} from './accountSettings.js';
const rule=z.object({id:z.uuid(),title:z.string().trim().min(1).max(120),enabled:z.boolean(),event:z.enum(['completed','onTime','highPriority','checklist','hours','dailyHours','noOverdue','firstApproval']),points:z.number().int().min(1).max(10000),dailyCap:z.number().int().min(0).max(100000),clientId:z.union([z.uuid(),z.literal('')]),boardId:z.union([z.uuid(),z.literal('')]),priority:z.enum(['','Baixa','Normal','Alta','Urgente']),minimumHours:z.number().min(0.25).max(24).optional()}).strict();
const prize=z.object({id:z.uuid(),title:z.string().trim().min(1).max(150),description:z.string().max(3000),image:z.string().max(340000).refine(validAvatar),cost:z.number().int().min(1).max(1000000),stock:z.number().int().min(0).max(100000),unlimited:z.boolean(),enabled:z.boolean(),eligible:z.array(z.uuid()).max(500)}).strict();
const schema=z.object({enabled:z.boolean(),currency:z.string().trim().min(1).max(40),rules:z.array(rule).max(100),prizes:z.array(prize).max(100)}).strict();
const empty={enabled:false,currency:'Pontos',rules:[],prizes:[]};
async function config(db){return (await db.query("SELECT value,version FROM settings WHERE key='rewards'")).rows[0]||{value:empty,version:0};}
async function trace(db,user,action,id,detail={}){await db.query('INSERT INTO audit_log(user_id,action,resource,record_id,detail) VALUES($1,$2,$3,$4,$5)',[user.id,action,'rewards',id,detail]);}
async function lock(db){await db.query('SELECT pg_advisory_xact_lock(884511)');}
export async function awardTask(db,actor,task,old){
 if(task.status!=='Concluída'||old?.status==='Concluída')return;
 await lock(db);const {value}=await config(db);if(!value.enabled)return;
 const userId=task.owner_id||actor.id;
 if(!(await db.query('SELECT id FROM users WHERE id=$1 AND active=true',[userId])).rowCount)return;
 const date=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 for(const rule of value.rules){if(!['completed','onTime','highPriority'].includes(rule.event)||!rule.enabled||rule.clientId&&rule.clientId!==task.client_id||rule.boardId&&rule.boardId!==task.data.boardId||rule.priority&&rule.priority!==task.data.priority)continue;
  if(rule.event==='onTime'&&(!task.data.dueDate||task.data.dueDate<date))continue;
  if(rule.event==='highPriority'&&!['Alta','Urgente'].includes(task.data.priority))continue;
  const used=Number((await db.query("SELECT COALESCE(sum(points),0) n FROM reward_ledger WHERE user_id=$1 AND rule_id=$2 AND points>0 AND (created_at AT TIME ZONE 'America/Sao_Paulo')::date=(now() AT TIME ZONE 'America/Sao_Paulo')::date",[userId,rule.id])).rows[0].n);
  const points=rule.dailyCap?Math.min(rule.points,Math.max(0,rule.dailyCap-used)):rule.points;if(!points)continue;
  await db.query('INSERT INTO reward_ledger(id,user_id,points,reason,rule_id,source_key) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(source_key) DO NOTHING',[randomUUID(),userId,points,rule.title,rule.id,'task:'+task.id+':'+rule.id]);
 }
}
async function credit(db,userId,rule,source,reason){
 const used=Number((await db.query("SELECT COALESCE(sum(points),0) n FROM reward_ledger WHERE user_id=$1 AND rule_id=$2 AND points>0 AND (created_at AT TIME ZONE 'America/Sao_Paulo')::date=(now() AT TIME ZONE 'America/Sao_Paulo')::date",[userId,rule.id])).rows[0].n);
 const points=rule.dailyCap?Math.min(rule.points,Math.max(0,rule.dailyCap-used)):rule.points;if(!points)return;
 await db.query('INSERT INTO reward_ledger(id,user_id,points,reason,rule_id,source_key) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(source_key) DO NOTHING',[randomUUID(),userId,points,reason,rule.id,source+':'+rule.id]);
}
async function creditClosedDay(db,userId,rule,day,reason){
 const prefix=`day:${day}:${userId}:`;
 const used=Number((await db.query('SELECT COALESCE(sum(points),0) n FROM reward_ledger WHERE user_id=$1 AND rule_id=$2 AND source_key LIKE $3',[userId,rule.id,prefix+'%'])).rows[0].n);
 const points=rule.dailyCap?Math.min(rule.points,Math.max(0,rule.dailyCap-used)):rule.points;if(!points)return;
 await db.query('INSERT INTO reward_ledger(id,user_id,points,reason,rule_id,source_key) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(source_key) DO NOTHING',[randomUUID(),userId,points,reason,rule.id,prefix+rule.id]);
}
export async function awardChecks(db,actor,resource,row,old){
 if(!old)return;
 const before=resource==='tasks'?(old.data.checklists||[]).flatMap(l=>l.items):old.data.checkItems||[],after=resource==='tasks'?(row.data.checklists||[]).flatMap(l=>l.items):row.data.checkItems||[];
 const changed=after.filter(i=>i.done&&before.some(o=>o.id===i.id&&!o.done));if(!changed.length)return;
 await lock(db);const {value}=await config(db);if(!value.enabled)return;const userId=actor.id;
 for(const r of value.rules.filter(r=>r.enabled&&r.event==='checklist')){if(r.clientId&&r.clientId!==row.client_id||r.boardId&&r.boardId!==row.data.boardId||r.priority&&r.priority!==row.data.priority)continue;for(const i of changed)await credit(db,userId,r,'check:'+resource+':'+row.id+':'+i.id,r.title);}
}
export async function awardFirstApproval(db,task,approval,decision){
 if(decision!=='Aprovado'||approval.round!==1||approval.status!=='Pendente')return;
 await lock(db);const {value}=await config(db);if(!value.enabled)return;
 if((await db.query('SELECT id FROM approval_decision_history WHERE approval_id=$1 LIMIT 1',[approval.id])).rowCount)return;
 for(const r of value.rules.filter(r=>r.enabled&&r.event==='firstApproval')){if(r.clientId&&r.clientId!==task.clientId||r.boardId&&r.boardId!==task.boardId||r.priority&&r.priority!==task.priority)continue;await credit(db,task.ownerId||approval.created_by,r,'approval:'+task.id,r.title);}
}
export async function reconcileRewardTime(db){
 await lock(db);const {value}=await config(db);if(!value.enabled)return;const rules=value.rules.filter(r=>r.enabled&&['hours','dailyHours'].includes(r.event));if(!rules.length)return;
 const date=(await db.query("SELECT to_char(now() AT TIME ZONE 'America/Sao_Paulo','YYYY-MM-DD') AS reward_day")).rows[0].reward_day;
 const users=(await db.query("SELECT id FROM users WHERE active AND role<>'viewer'")).rows;
 for(const user of users)for(const r of rules){
 const seconds=Number((await db.query("SELECT COALESCE(sum(GREATEST(0,EXTRACT(EPOCH FROM LEAST(t.ended_at,now(),($2::date+1)::timestamp AT TIME ZONE 'America/Sao_Paulo')-GREATEST(t.started_at,$2::date::timestamp AT TIME ZONE 'America/Sao_Paulo')))),0) seconds FROM time_entries t JOIN m_tasks k ON k.id=t.task_id WHERE t.user_id=$1 AND t.ended_at>($2::date::timestamp AT TIME ZONE 'America/Sao_Paulo') AND t.started_at<(($2::date+1)::timestamp AT TIME ZONE 'America/Sao_Paulo') AND ($3='' OR k.client_id::text=$3) AND ($4='' OR k.data->>'boardId'=$4) AND ($5='' OR k.data->>'priority'=$5)",[user.id,date,r.clientId,r.boardId,r.priority])).rows[0].seconds);
 const raw=r.event==='hours'?Math.floor(seconds/3600)*r.points:seconds>=(r.minimumHours||6)*3600?r.points:0,desired=r.dailyCap?Math.min(raw,r.dailyCap):raw,prefix='time:'+date+':'+r.id+':';
 const current=Number((await db.query('SELECT COALESCE(sum(points),0) n FROM reward_ledger WHERE user_id=$1 AND rule_id=$2 AND source_key LIKE $3',[user.id,r.id,prefix+'%'])).rows[0].n),delta=desired-current;
 if(delta)await db.query('INSERT INTO reward_ledger(id,user_id,points,reason,rule_id,source_key) VALUES($1,$2,$3,$4,$5,$6)',[randomUUID(),user.id,delta,r.title+(delta<0?' — correção de horas':''),r.id,prefix+randomUUID()]);
 }
}
export async function closeRewardDay(){return transaction(async db=>{
 const {value}=await config(db);if(!value.enabled)return;const rules=value.rules.filter(r=>r.enabled&&r.event==='noOverdue');if(!rules.length)return;
 await reconcileRewardTime(db);const now=(await db.query("SELECT to_char((now() AT TIME ZONE 'America/Sao_Paulo')::date-1,'YYYY-MM-DD') AS reward_day")).rows[0];
 for(const r of rules){const users=(await db.query("SELECT id FROM users WHERE active AND role<>'viewer'")).rows;for(const u of users){const tasks=(await db.query("SELECT * FROM m_tasks WHERE owner_id=$1 AND ($2='' OR client_id::text=$2) AND ($3='' OR data->>'boardId'=$3) AND ($4='' OR data->>'priority'=$4)",[u.id,r.clientId,r.boardId,r.priority])).rows;const activity=tasks.some(t=>t.data.completedAt&&new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(t.data.completedAt))===now.reward_day||t.status==='Aberta'&&t.data.dueDate===now.reward_day);if(activity&&!tasks.some(t=>t.status==='Aberta'&&t.data.dueDate&&t.data.dueDate<now.reward_day))await creditClosedDay(db,u.id,r,now.reward_day,r.title);}}
});}
export function installRewards(app){
 app.get('/api/rewards',async(req,res)=>{const admin=req.user.role==='admin',state=await config(pool),ledger=(await pool.query('SELECT * FROM reward_ledger '+(admin?'':'WHERE user_id=$1')+' ORDER BY created_at DESC LIMIT 1000',admin?[]:[req.user.id])).rows,redemptions=(await pool.query('SELECT * FROM reward_redemptions '+(admin?'':'WHERE user_id=$1')+' ORDER BY created_at DESC LIMIT 1000',admin?[]:[req.user.id])).rows;
  const balances=(await pool.query('SELECT user_id,sum(points)::integer balance FROM reward_ledger '+(admin?'':'WHERE user_id=$1')+' GROUP BY user_id',admin?[]:[req.user.id])).rows;
  const reserved=(await pool.query("SELECT prize_id,count(*)::integer used FROM reward_redemptions WHERE status<>'Cancelado' GROUP BY prize_id")).rows;
  const teamMonthlyEarned=admin?Number((await pool.query(`SELECT COALESCE(sum(points),0) AS total FROM reward_ledger
   WHERE points>0 AND rule_id IS NOT NULL
   AND created_at>=date_trunc('month',now() AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'America/Sao_Paulo'`)).rows[0].total):undefined;
  res.json({...state,value:admin?state.value:{...state.value,rules:[],prizes:state.value.prizes.filter(p=>p.enabled&&(!p.eligible.length||p.eligible.includes(req.user.id))).map(({eligible,...p})=>p)},ledger,redemptions,balances,reserved,teamMonthlyEarned});
 });
 app.put('/api/rewards/config',async(req,res)=>{if(req.user.role!=='admin')fail(403,'Acesso administrativo necessário.');const input=z.object({version:z.number().int().min(0),value:schema}).strict().parse(req.body);
  for(const list of [input.value.rules,input.value.prizes])if(new Set(list.map(x=>x.id)).size!==list.length)fail(422,'Identificadores repetidos.');
  const result=await transaction(async db=>{await lock(db);const old=await config(db);if(old.version!==input.version)fail(409,'As recompensas mudaram. Atualize antes de salvar.');for(const r of input.value.rules){for(const [id,table] of [[r.clientId,'m_clients'],[r.boardId,'m_boards']])if(id&&!(await db.query('SELECT id FROM '+table+' WHERE id=$1',[id])).rowCount)fail(422,'Cliente ou quadro indisponível.');}
   for(const p of input.value.prizes){if(p.eligible.length&&(await db.query('SELECT id FROM users WHERE id=ANY($1::uuid[])',[p.eligible])).rowCount!==p.eligible.length)fail(422,'Pessoa indisponível.');const used=Number((await db.query("SELECT count(*) n FROM reward_redemptions WHERE prize_id=$1 AND status<>'Cancelado'",[p.id])).rows[0].n);if(!p.unlimited&&p.stock<used)fail(422,'O estoque não pode ficar abaixo dos resgates já reservados.');}
   await trace(db,req.user,'rewards_config',null,{enabled:input.value.enabled});
   return (await db.query("INSERT INTO settings(key,value) VALUES('rewards',$1) ON CONFLICT(key) DO UPDATE SET value=$1,version=settings.version+1 RETURNING value,version",[JSON.stringify(input.value)])).rows[0];});res.json(result);
 });
 app.post('/api/rewards/redeem',async(req,res)=>{const input=z.object({prizeId:z.uuid(),requestId:z.uuid()}).strict().parse(req.body);const result=await transaction(async db=>{await lock(db);const previous=(await db.query('SELECT * FROM reward_redemptions WHERE request_id=$1',[input.requestId])).rows[0];if(previous){if(previous.user_id!==req.user.id||previous.prize_id!==input.prizeId)fail(409,'Identificador em uso.');return previous;}
  const {value}=await config(db),p=value.prizes.find(p=>p.id===input.prizeId);if(!value.enabled||!p?.enabled||p.eligible.length&&!p.eligible.includes(req.user.id))fail(403,'Esta recompensa não está disponível para você.');
  const used=Number((await db.query("SELECT count(*) n FROM reward_redemptions WHERE prize_id=$1 AND status<>'Cancelado'",[p.id])).rows[0].n);if(!p.unlimited&&used>=p.stock)fail(409,'Não há estoque disponível.');const balance=Number((await db.query('SELECT COALESCE(sum(points),0) n FROM reward_ledger WHERE user_id=$1',[req.user.id])).rows[0].n);if(balance<p.cost)fail(422,'Saldo insuficiente.');const id=randomUUID();const row=(await db.query("INSERT INTO reward_redemptions(id,user_id,prize_id,request_id,title,cost,status) VALUES($1,$2,$3,$4,$5,$6,'Pendente') RETURNING *",[id,req.user.id,p.id,input.requestId,p.title,p.cost])).rows[0];await db.query('INSERT INTO reward_ledger(id,user_id,points,reason,source_key) VALUES($1,$2,$3,$4,$5)',[randomUUID(),req.user.id,-p.cost,'Resgate: '+p.title,'redeem:'+id]);await trace(db,req.user,'reward_requested',id,{cost:p.cost});return row;});res.status(201).json(result);
 });
 app.patch('/api/rewards/redemptions/:id',async(req,res)=>{if(req.user.role!=='admin')fail(403,'Acesso administrativo necessário.');const id=z.uuid().parse(req.params.id),input=z.object({version:z.number().int().min(1),status:z.enum(['Aprovado','Entregue','Cancelado'])}).strict().parse(req.body);const result=await transaction(async db=>{await lock(db);const row=(await db.query('SELECT * FROM reward_redemptions WHERE id=$1 FOR UPDATE',[id])).rows[0];if(!row)fail(404,'Resgate indisponível.');if(row.version!==input.version)fail(409,'O resgate mudou. Atualize antes de continuar.');if(!({Pendente:['Aprovado','Cancelado'],Aprovado:['Entregue','Cancelado']}[row.status]||[]).includes(input.status))fail(422,'Transição de resgate inválida.');if(input.status==='Cancelado')await db.query('INSERT INTO reward_ledger(id,user_id,points,reason,source_key) VALUES($1,$2,$3,$4,$5) ON CONFLICT(source_key) DO NOTHING',[randomUUID(),row.user_id,row.cost,'Devolução: '+row.title,'refund:'+id]);await trace(db,req.user,'reward_status',id,{status:input.status});return (await db.query('UPDATE reward_redemptions SET status=$2,version=version+1 WHERE id=$1 RETURNING *',[id,input.status])).rows[0];});res.json(result);
 });
}

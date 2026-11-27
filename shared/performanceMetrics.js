const localDay=value=>{
 if(!value)return '';
 const parsed=new Date(String(value).length===10?value+'T12:00:00-03:00':value);
 return Number.isNaN(parsed.getTime())?'':new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(parsed);
};
export const isPerformanceDate=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&!Number.isNaN(Date.parse(value+'T12:00:00Z'))&&new Date(value+'T12:00:00Z').toISOString().slice(0,10)===value;
export function shiftPerformanceDay(value,days){const d=new Date(value+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);}
export function performancePeriod(anchor,mode='semana'){
 if(!isPerformanceDate(anchor))throw new Error('Data de referência inválida.');
 const d=new Date(anchor+'T12:00:00Z');let from=anchor,to=anchor;
 if(mode==='semana'){from=shiftPerformanceDay(anchor,-d.getUTCDay());to=shiftPerformanceDay(from,6);}
 if(mode==='mes'){from=anchor.slice(0,7)+'-01';to=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0,12)).toISOString().slice(0,10);}
 const days=[];for(let key=from;key<=to;key=shiftPerformanceDay(key,1))days.push(key);
 return {from,to,days};
}
const within=(value,from,to)=>{const d=localDay(value);return !!d&&d>=from&&d<=to;};
export const belongsToPerson=(task,userId)=>task.ownerId===userId||(task.assignees||[]).includes(userId);
/** @param {{tasks:any[],timeEntries:any[],socialPosts:any[],userId:string,from:string,to:string,today:string}} input */
export function personalPerformance({tasks,timeEntries,socialPosts,userId,from,to,today}){
 const owned=tasks.filter(t=>belongsToPerson(t,userId)),finished=owned.filter(t=>t.status==='Concluída'&&t.completedAt);
 const completed=finished.filter(t=>within(t.completedAt,from,to));
 const dated=completed.filter(t=>t.dueDate),onTime=dated.filter(t=>localDay(t.completedAt)<=t.dueDate);
 const entries=timeEntries.filter(t=>t.user_id===userId&&within(t.started_at,from,to));
 const published=socialPosts.filter(p=>p.createdBy===userId&&p.status==='Publicado'&&within(p.publishedDate,from,to));
 const completionDays=new Set(finished.map(t=>localDay(t.completedAt)));
 let last=to<today?to:today;if(!completionDays.has(last))last=shiftPerformanceDay(last,-1);
 let streak=0;for(let date=last;completionDays.has(date);date=shiftPerformanceDay(date,-1))streak++;
 const open=owned.filter(t=>t.status==='Aberta'),overdue=open.filter(t=>t.dueDate&&t.dueDate<today);
 return {completed,open,overdue,streak,onTime:onTime.length,dated:dated.length,onTimeRate:dated.length?Math.round(onTime.length/dated.length*100):null,seconds:entries.reduce((sum,t)=>sum+(Number(t.seconds)||0),0),publications:published.length};
}
export function approvalPerformance(approvals=[]){
 const decided=approvals.filter(a=>a.status!=='Pendente'),approved=decided.filter(a=>a.status==='Aprovado');
 const durations=decided.filter(a=>a.decidedAt&&Date.parse(a.decidedAt)>=Date.parse(a.createdAt)).map(a=>(Date.parse(a.decidedAt)-Date.parse(a.createdAt))/1000);
 return {sent:approvals.length,approved:approved.length,pending:approvals.filter(a=>a.status==='Pendente').length,changes:decided.filter(a=>a.status==='Alterações').length,rejected:decided.filter(a=>a.status==='Reprovado').length,rate:decided.length?Math.round(approved.length/decided.length*100):null,averageSeconds:durations.length?durations.reduce((a,b)=>a+b,0)/durations.length:null};
}
export const socialMetricKeys=['reach','impressions','likes','comments','saves','shares','linkClicks'];
export const hasSocialMetrics=post=>socialMetricKeys.some(key=>typeof post[key]==='number'&&Number.isFinite(post[key]));
export const socialInteractions=post=>['likes','comments','saves','shares'].reduce((sum,key)=>sum+(Number(post[key])||0),0);

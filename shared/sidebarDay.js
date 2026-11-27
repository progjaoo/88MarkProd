/** @param {{tasks?: any[], approvals?: any[], entries?: any[], timer?: any, userId:string, day:string, now?:number}} input */
export function sidebarDay({tasks=[],approvals=[],entries=[],timer=null,userId,day,now=Date.now()}){
 const owns=t=>t.ownerId===userId||t.assignees?.includes(userId);
 const due=tasks.filter(t=>owns(t)&&t.dueDate===day&&t.status!=='Arquivada');
 const complete=due.filter(t=>t.status==='Concluída').length;
 const latest=approvals.filter(a=>!approvals.some(b=>b.taskId===a.taskId&&b.round>a.round));
 const pending=latest.filter(a=>a.status==='Pendente').length;
 const start=Date.parse(day+'T00:00:00-03:00'),end=start+86400000;
 let seconds=entries.filter(t=>t.user_id===userId).reduce((sum,t)=>sum+Math.max(0,Math.min(Number(t.seconds)||0,(Math.min(Date.parse(t.ended_at),end)-Math.max(Date.parse(t.started_at),start))/1000)),0);
 if(timer?.startedAt)seconds+=Math.max(0,(Math.min(now,end)-Math.max(Date.parse(timer.startedAt),start))/1000);
 const minutes=Math.floor(seconds/60),time=minutes<60?minutes+'min':Math.floor(minutes/60)+'h'+(minutes%60?String(minutes%60).padStart(2,'0'):'');
 return {due:due.length-complete,completion:due.length?complete/due.length:0,pending,approvalProgress:latest.length?(latest.length-pending)/latest.length:0,seconds,time};
}

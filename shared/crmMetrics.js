const day=value=>value?new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(value.length===10?value+'T12:00:00-03:00':value)):'';
export const isOpenLead=lead=>!['Fechado','Perdido'].includes(lead.status);
export function crmTodayGroup(lead,today){
 if(!isOpenLead(lead))return '';
 if(!lead.nextStep||!lead.dueDate)return 'sem-passo';
 if(lead.dueDate<today)return 'atrasadas';
 if(lead.dueDate===today)return 'hoje';
 const next=new Date(today+'T12:00:00-03:00');next.setUTCDate(next.getUTCDate()+7);
 return lead.dueDate<=day(next.toISOString())?'proximas':'';
}
export function crmPeriodStats(leads,events,from,to){
 const inRange=value=>{const date=day(value);return !!date&&date>=from&&date<=to;};
 const closed=leads.filter(l=>l.status==='Fechado'&&inRange(l.stageEnteredAt||l.updatedAt));
 const lost=leads.filter(l=>l.status==='Perdido'&&inRange(l.stageEnteredAt||l.updatedAt));
 const contacts=events.filter(e=>e.action==='crm_contact'&&inRange(e.detail.date||e.createdAt));
 const sum=rows=>rows.reduce((total,row)=>total+Math.round((Number(row.amount)||0)*100),0)/100;
 return {created:leads.filter(l=>inRange(l.createdAt)).length,contacts:contacts.length,responses:contacts.filter(e=>['Respondeu','Pediu retorno','Reunião marcada'].includes(e.detail.result)).length,meetings:contacts.filter(e=>e.detail.result==='Reunião marcada').length,closed:closed.length,lost:lost.length,closedAmount:sum(closed),lostAmount:sum(lost),pipelineAmount:sum(leads.filter(isOpenLead)),closeRate:closed.length+lost.length?closed.length/(closed.length+lost.length)*100:0};
}

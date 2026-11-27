import {addDays,agendaDay} from './agenda.js';

// Reporting projections preserve cents and count settlement documents once.
export const cents=value=>Math.round(Number(value||0)*100);
export const financeTotal=(rows,type)=>rows.filter(row=>!type||row.type===type).reduce((n,row)=>n+cents(row.amount),0)/100;
export function reportingRows(records,basis='Caixa'){
 const tx=(records.transactions||[]).filter(row=>row.status!=='Cancelado'&&!row.transferId);
 if(basis==='Caixa')return tx.filter(row=>row.status==='Pago'&&row.paidDate&&!row.cardInvoiceId).map(row=>({...row,reportDate:row.paidDate}));
 return [...tx.filter(row=>!row.cardInvoicePaymentId&&!row.payrollPaymentId&&!row.cardInvoiceId).map(row=>({...row,reportDate:row.competenceDate||row.dueDate})),
 ...(records.cardInvoices||[]).filter(row=>row.status!=='Cancelada').map(row=>({...row,type:'Despesa',reportDate:row.month,sourceResource:'cardInvoices'})),
 ...(records.payroll||[]).filter(row=>row.status!=='Cancelado').map(row=>({...row,type:'Despesa',reportDate:row.competenceDate,sourceResource:'payroll'}))];
}
export function dreValues(rows,categories=[]){
 const buckets={gross:0,deductions:0,costs:0,operating:0,financial:0};
 for(const row of rows){const category=categories.find(c=>c.id===row.categoryId),group=category?.dreGroup;
  const n=cents(row.amount),sign=row.type==='Receita'?1:-1;
  if(group==='Resultado financeiro')buckets.financial+=sign*n;
  else if(row.type==='Receita')buckets.gross+=n;
  else if(group==='Deduções'||(!group&&(category?.expenseKind||row.expenseKind)==='Impostos'))buckets.deductions+=n;
  else if(group==='Custos dos serviços')buckets.costs+=n;
  else buckets.operating+=n;
 }
 const netRevenue=buckets.gross-buckets.deductions,grossProfit=netRevenue-buckets.costs,operatingResult=grossProfit-buckets.operating,netResult=operatingResult+buckets.financial;
 return Object.fromEntries(Object.entries({...buckets,netRevenue,grossProfit,operatingResult,netResult}).map(([key,n])=>[key,n/100]));
}

export function recurringRevenue(records){
 const active=(records.clients||[]).filter(c=>c.status==='Ativo');
 return active.map(client=>{const fee=Number(client.monthlyFee||0);if(fee>0)return {client,amount:fee,source:'Cadastro'};
  const amount=(records.contracts||[]).filter(c=>c.clientId===client.id&&['Assinado externamente','Assinado no sistema'].includes(c.status)&&['Mensal','Trimestral','Semestral','Anual'].includes(c.cadence)).reduce((n,c)=>n+cents(c.amount)/({Mensal:1,Trimestral:3,Semestral:6,Anual:12}[c.cadence]),0);
  return {client,amount:Math.round(amount)/100,source:'Contratos'};
 });
}
export function weightedPipeline(leads,stages=['Novo Lead','Contato Feito','Orçamento','Proposta','Negociação']){
 return stages.map((stage,index)=>{const rows=leads.filter(l=>l.status===stage),probability=(index+1)/(stages.length+1);return {stage,count:rows.length,probability,amount:Math.round(rows.reduce((n,l)=>n+cents(l.amount),0)*probability)/100};});
}

const cadenceMonths={Mensal:1,Trimestral:3,Semestral:6,Anual:12};
const signed=new Set(['Assinado externamente','Assinado no sistema']);
const monthKey=day=>String(day||'').slice(0,7);
const monthIndex=month=>Number(month.slice(0,4))*12+Number(month.slice(5))-1;
function shiftMonth(month,offset){
 const date=new Date(month+'-01T12:00Z');
 date.setUTCMonth(date.getUTCMonth()+offset);
 return date.toISOString().slice(0,7);
}
const recordedDate=row=>row.seriesId&&row.dueDate||row.competenceDate||row.dueDate||row.paidDate;
const recordDay=value=>value?agendaDay(value instanceof Date?value.toISOString():value):'';

export function financeForecast(records,asOf,series=[]){
 const first=monthKey(asOf),last=shiftMonth(first,6);
 const transactions=records.transactions||[];
 const startingCash=(records.accounts||[]).reduce((sum,account)=>sum+cents(account.openingBalance),0)+
  reportingRows(records).filter(row=>row.paidDate<=asOf).reduce((sum,row)=>sum+cents(row.amount)*(row.type==='Receita'?1:-1),0);
 const confirmed=new Map();
 const addFlow=(row,day)=>{
  if(!day)return;
  const month=monthKey(day);
  if(month>last)return;
  const key=month<first?first:month;
  const flow=confirmed.get(key)||{incoming:0,outgoing:0};
  flow[row.type==='Receita'?'incoming':'outgoing']+=cents(row.amount);
  confirmed.set(key,flow);
 };
 for(const row of reportingRows(records,'Competência')){
  if(row.status==='Pendente')addFlow(row,row.dueDate||row.reportDate);
 }
 for(const row of reportingRows(records)){
  if(row.paidDate>asOf)addFlow(row,row.paidDate);
 }
 for(const row of series)addFlow(row,row.month);
 const billed=new Map();
 for(const row of transactions){
  if(row.type!=='Receita'||!row.clientId||row.transferId||!['Pago','Pendente'].includes(row.status))continue;
  const key=row.clientId+':'+monthKey(recordedDate(row));
  billed.set(key,(billed.get(key)||0)+cents(row.amount));
 }
 for(const row of series){
  if(row.type!=='Receita'||!row.clientId)continue;
  const key=row.clientId+':'+row.month;
  billed.set(key,(billed.get(key)||0)+cents(row.amount));
 }
 const recurringContracts=new Map();
 for(const contract of records.contracts||[]){
  const interval=cadenceMonths[contract.cadence];
  const anchor=monthKey(contract.startDate||contract.signedDate||recordDay(contract.createdAt));
  if(!contract.clientId||!interval||!anchor||!signed.has(contract.status))continue;
  const list=recurringContracts.get(contract.clientId)||[];
  list.push({amount:cents(contract.amount),interval,anchor:monthIndex(anchor)});
  recurringContracts.set(contract.clientId,list);
 }
 const clients=(records.clients||[]).filter(row=>row.status==='Ativo');
 const prospects=(records.leads||[]).filter(lead=>lead.expectedClose>=asOf&&monthKey(lead.expectedClose)<=last);
 let cash=startingCash,accruedRecurring=0,accruedCrm=0;
 const points=Array.from({length:7},(_,offset)=>{
  const month=shiftMonth(first,offset),index=monthIndex(month);
  const {incoming,outgoing}=confirmed.get(month)||{incoming:0,outgoing:0};
  const recurring=clients.reduce((total,client)=>{
   if(monthKey(client.since||recordDay(client.createdAt))>month)return total;
   const fee=cents(client.monthlyFee);
   const expected=fee>0?fee:(recurringContracts.get(client.id)||[])
    .filter(({anchor,interval})=>index>=anchor&&(index-anchor)%interval===0)
    .reduce((sum,item)=>sum+item.amount,0);
   return total+Math.max(0,expected-(billed.get(client.id+':'+month)||0));
  },0);
  const crm=weightedPipeline(prospects.filter(lead=>monthKey(lead.expectedClose)===month))
   .reduce((total,stage)=>total+cents(stage.amount),0);
  cash+=incoming-outgoing;
  accruedRecurring+=recurring;
  accruedCrm+=crm;
  return {month,incoming:incoming/100,outgoing:outgoing/100,recurring:recurring/100,crm:crm/100,
   recordedBalance:cash/100,recurringBalance:(cash+accruedRecurring)/100,crmBalance:(cash+accruedRecurring+accruedCrm)/100};
 });
 return {asOf,startingCash:startingCash/100,points};
}

export function clientChurn(clients,transitions,asOf,trackedSince){
 const from=addDays(asOf,-89),observedFrom=trackedSince>from?trackedSince:from;
 if(observedFrom>asOf)return {from:observedFrom,asOf,partial:true,base:0,lost:0,rate:null};
 const changes=new Map();
 for(const transition of transitions){
  const list=changes.get(transition.clientId)||[];
  list.push(transition);
  changes.set(transition.clientId,list);
 }
 const existing=new Map(clients.map(client=>[client.id,client.status]));
 const eligible=status=>status==='Ativo'||status==='Pausado';
 let base=0,lost=0;
 for(const id of new Set([...existing.keys(),...changes.keys()])){
  const list=changes.get(id)||[];
  let status=list.length?list[0].from:existing.get(id);
  for(const item of list)if(item.day<observedFrom)status=item.to;
  if(!eligible(status))continue;
  base++;
  for(const item of list)if(item.day>=observedFrom&&item.day<=asOf)status=item.to;
  if(!eligible(status))lost++;
 }
 return {from:observedFrom,asOf,partial:observedFrom>from,base,lost,rate:base?lost/base*100:null};
}

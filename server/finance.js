import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import {pool,transaction,unpack} from './db.js';
import {authorize,getRecord,listRecords,saveRecord,audit} from './records.js';
import {editable,uuid} from './validation.js';
import {fail,digest,localToday} from './security.js';
import {clientScope,hasCapability} from '../shared/permissions.js';
import {clientChurn} from '../shared/financeReports.js';
import {addDays} from '../shared/agenda.js';
const isoDate=z.iso.date();
function addPeriod(input,index,frequency){const d=new Date(input+'T12:00:00Z');if(frequency==='Mensal'){const day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+index);const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();d.setUTCDate(Math.min(day,last));}else d.setUTCDate(d.getUTCDate()+index*(frequency==='Semanal'?7:1));return d.toISOString().slice(0,10);}
export function installFinance(app){
 app.get('/api/finance/recurring-forecast',async(req,res)=>{
  const user=req.user;
  if(!hasCapability(user,'finance'))fail(403,'A previsão exige acesso ao financeiro.');
  const scope=clientScope(user),today=localToday(),first=today.slice(0,7)+'-01';
  const last=addDays(addPeriod(first,7,'Mensal'),-1);
  const series=(await pool.query(`SELECT s.count,s.frequency,t.client_id,t.data
    FROM financial_series s JOIN m_transactions t ON t.id=s.source_id
    WHERE s.open_ended AND ($1 OR t.client_id IS NULL OR t.client_id=ANY($2::uuid[]))
     AND COALESCE(NULLIF(t.data->>'transferId',''),NULLIF(t.data->>'cardInvoiceId',''),
      NULLIF(t.data->>'cardInvoicePaymentId',''),NULLIF(t.data->>'payrollPaymentId','')) IS NULL`,[scope.all,scope.clientIds])).rows;
  const totals=new Map();
  for(const row of series){
   const {dueDate,type,amount}=row.data;
   if(!dueDate)continue;
   const monthDiff=(Number(first.slice(0,4))-Number(dueDate.slice(0,4)))*12+Number(first.slice(5,7))-Number(dueDate.slice(5,7));
   const dayDiff=(Date.parse(first)-Date.parse(dueDate))/86400000;
   const lowerBound=row.frequency==='Mensal'?monthDiff:Math.floor(dayDiff/(row.frequency==='Semanal'?7:1));
   for(let i=Math.max(Number(row.count),lowerBound),day=addPeriod(dueDate,i,row.frequency);day<=last;day=addPeriod(dueDate,++i,row.frequency)){
    if(day<first)continue;
    const month=day.slice(0,7),key=[month,type,row.client_id].join(':');
    const total=totals.get(key)||{month,type,clientId:row.client_id,cents:0};
    total.cents+=Math.round(Number(amount)*100);
    totals.set(key,total);
   }
  }
  res.json([...totals.values()].map(({cents,...row})=>({...row,amount:cents/100})));
 });
 app.get('/api/finance/client-churn',async(req,res)=>{
  const user=req.user;
  if(!hasCapability(user,'finance')||!hasCapability(user,'crm'))fail(403,'Consulte o financeiro e o CRM para ver este indicador.');
  const asOf=isoDate.parse(req.query.asOf||localToday());
  if(asOf>localToday())fail(422,'A data do indicador deve ser igual ou anterior a hoje.');
  const scope=clientScope(user);
  const [clients,history,migration]=await Promise.all([
   listRecords(user,'clients',{all:true}),
   pool.query(`SELECT record_id AS "clientId",detail->>'from' AS "from",detail->>'to' AS "to",
    (created_at AT TIME ZONE 'America/Sao_Paulo')::date::text AS day FROM audit_log
    WHERE resource='clients' AND action='client_status' AND ($1 OR record_id=ANY($2::uuid[]))
    ORDER BY created_at,id`,[scope.all,scope.clientIds]),
   pool.query("SELECT (applied_at AT TIME ZONE 'America/Sao_Paulo')::date::text AS day FROM schema_migrations WHERE version=34")
  ]);
  res.json(clientChurn(clients,history.rows,asOf,migration.rows[0].day));
 });
 app.post('/api/finance/card-invoices/:id/pay',async(req,res)=>{
  authorize(req.user,'cardInvoices',true);
  const data=z.object({accountId:uuid,paidDate:isoDate}).strict().parse(req.body);
  res.json(await transaction(async db=>{
   const invoice=unpack(await getRecord(db,req.user,'cardInvoices',req.params.id,true));
   if(invoice.status==='Paga'&&invoice.paymentTransactionId)return {ok:true,transactionId:invoice.paymentTransactionId};
   if(invoice.status!=='Pendente')fail(422,'Somente faturas pendentes podem ser pagas.');
   const account=unpack(await getRecord(db,req.user,'accounts',data.accountId));if(account.status!=='Ativa')fail(422,'Escolha uma conta financeira ativa.');
   const payment=await saveRecord(db,req.user,'transactions',{title:`Pagamento da fatura ${invoice.title}`,type:'Despesa',amount:invoice.amount,accountId:data.accountId,status:'Pago',dueDate:invoice.dueDate,paidDate:data.paidDate,competenceDate:invoice.month,notes:invoice.notes||''});
   await db.query('UPDATE m_transactions SET data=data||$2::jsonb WHERE id=$1',[payment.id,JSON.stringify({cardInvoicePaymentId:invoice.id})]);
   const saved=await saveRecord(db,req.user,'cardInvoices',{...editable('cardInvoices',invoice),status:'Paga'},invoice.id,invoice.version);
   await db.query('UPDATE m_card_invoices SET data=data||$2::jsonb,version=version+1,updated_at=now() WHERE id=$1',[invoice.id,JSON.stringify({paymentTransactionId:payment.id})]);
   await audit(db,req.user,'card_invoice_paid','cardInvoices',invoice.id,{transactionId:payment.id,amount:invoice.amount});return {ok:true,transactionId:payment.id,invoice:saved};
  }));
 });
 app.post('/api/finance/payroll/:id/pay',async(req,res)=>{
  authorize(req.user,'payroll',true);
  const data=z.object({accountId:uuid,paidDate:isoDate}).strict().parse(req.body);
  res.json(await transaction(async db=>{
   const payroll=unpack(await getRecord(db,req.user,'payroll',req.params.id,true));
   if(payroll.status==='Pago'&&payroll.paymentTransactionId)return {ok:true,transactionId:payroll.paymentTransactionId};
   if(payroll.status!=='Pendente')fail(422,'Somente pagamentos pendentes podem ser registrados.');
   const account=unpack(await getRecord(db,req.user,'accounts',data.accountId));if(account.status!=='Ativa')fail(422,'Escolha uma conta financeira ativa.');
   const payment=await saveRecord(db,req.user,'transactions',{title:`Folha: ${payroll.title}`,type:'Despesa',amount:payroll.amount,accountId:data.accountId,status:'Pago',dueDate:payroll.dueDate,paidDate:data.paidDate,competenceDate:payroll.competenceDate,supplier:payroll.employee||'',notes:payroll.notes||''});
   await db.query('UPDATE m_transactions SET data=data||$2::jsonb WHERE id=$1',[payment.id,JSON.stringify({payrollPaymentId:payroll.id})]);
   const saved=await saveRecord(db,req.user,'payroll',{...editable('payroll',payroll),status:'Pago'},payroll.id,payroll.version);
   await db.query('UPDATE m_payroll SET data=data||$2::jsonb,version=version+1,updated_at=now() WHERE id=$1',[payroll.id,JSON.stringify({paymentTransactionId:payment.id})]);
   await audit(db,req.user,'payroll_paid','payroll',payroll.id,{transactionId:payment.id,amount:payroll.amount});return {ok:true,transactionId:payment.id,payroll:saved};
  }));
 });
 app.post('/api/finance/series',async(req,res)=>{
  authorize(req.user,'transactions',true);
  const data=z.object({transactionId:uuid,version:z.number().int().positive(),count:z.number().int().min(2).max(120),frequency:z.enum(['Mensal','Semanal','Diária']),mode:z.enum(['Parcelar total','Repetir valor']),openEnded:z.boolean().default(false),operationId:z.string().min(10).max(100)}).strict().parse(req.body);
  if(data.openEnded&&data.mode!=='Repetir valor')fail(422,'Recorrência sem data final exige repetir o valor.');
  res.json(await transaction(async db=>{
   const old=(await db.query('SELECT id FROM financial_series WHERE operation_id=$1',[data.operationId])).rows[0];if(old)return {id:old.id};
   const row=unpack(await getRecord(db,req.user,'transactions',data.transactionId,true));
   if(row.version!==data.version)fail(409,'O lançamento mudou. Recarregue antes de criar a série.');
   if(row.seriesId||row.status!=='Pendente')fail(422,'Use um lançamento pendente que ainda não pertence a uma série.');
   const count=data.openEnded?12:data.count;
   const id=randomUUID(),cents=Math.round(row.amount*100),base=data.mode==='Parcelar total'?Math.floor(cents/count):cents,remainder=data.mode==='Parcelar total'?cents%count:0;
   if(base<1)fail(422,'O valor é insuficiente para a quantidade de parcelas.');
   await db.query('INSERT INTO financial_series(id,source_id,operation_id,count,frequency,mode,open_ended,last_due_date) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',[id,row.id,data.operationId,count,data.frequency,data.mode,data.openEnded,addPeriod(row.dueDate,count-1,data.frequency)]);
   for(let i=0;i<count;i++){
    const patch={...editable('transactions',row),title:data.openEnded?`${row.title} (recorrência ${i+1})`:`${row.title} (${i+1}/${count})`,amount:(base+(i<remainder?1:0))/100,dueDate:addPeriod(row.dueDate,i,data.frequency)};
    const item=await saveRecord(db,req.user,'transactions',patch,i===0?row.id:undefined,i===0?row.version:undefined);
    await db.query('UPDATE m_transactions SET data=data||$2::jsonb WHERE id=$1',[item.id,JSON.stringify({seriesId:id,installment:i+1,seriesOpenEnded:data.openEnded})]);
   }
   await audit(db,req.user,'financial_series','transactions',row.id,{seriesId:id,count,openEnded:data.openEnded,mode:data.mode});return {id,count,openEnded:data.openEnded};
  }));
 });
 app.post('/api/finance/series/:id/stop',async(req,res)=>{
  authorize(req.user,'transactions',true);
  const id=uuid.parse(req.params.id);
  res.json(await transaction(async db=>{
   await db.query('SELECT pg_advisory_xact_lock(884423)');
   const series=(await db.query('SELECT * FROM financial_series WHERE id=$1 FOR UPDATE',[id])).rows[0];
   if(!series)fail(404,'Série financeira não encontrada.');
   if(!series.open_ended)return {ok:true,stopped:false};
   await db.query('UPDATE financial_series SET open_ended=false WHERE id=$1',[id]);
   await db.query("UPDATE m_transactions SET data=data||'{\"seriesOpenEnded\":false}'::jsonb,version=version+1,updated_at=now() WHERE data->>'seriesId'=$1",[id]);
   await audit(db,req.user,'financial_series_stopped','transactions',series.source_id,{seriesId:id});
   return {ok:true,stopped:true};
  }));
 });
 app.post('/api/finance/transfer',async(req,res)=>{
  authorize(req.user,'transactions',true);
  const data=z.object({from:uuid,to:uuid,amount:z.number().positive().max(100000000),date:isoDate,description:z.string().trim().min(1).max(500),operationId:z.string().min(10).max(100)}).strict().parse(req.body);
  if(data.from===data.to)fail(422,'Escolha contas diferentes.');
  res.json(await transaction(async db=>{
   await db.query('SELECT pg_advisory_xact_lock(884422)');
   const exists=(await db.query("SELECT id FROM m_transactions WHERE data->>'transferId'=$1 LIMIT 1",[data.operationId])).rows[0];if(exists)return {ok:true};
   for(const [accountId,type] of [[data.from,'Despesa'],[data.to,'Receita']]){
    const row=await saveRecord(db,req.user,'transactions',{title:data.description,type,amount:Math.round(data.amount*100)/100,accountId,status:'Pago',paidDate:data.date,dueDate:data.date});
    await db.query('UPDATE m_transactions SET data=data||$2::jsonb WHERE id=$1',[row.id,JSON.stringify({transferId:data.operationId})]);
   }await audit(db,req.user,'transfer','transactions',null,{amount:data.amount,from:data.from,to:data.to});return {ok:true};
  }));
 });
 app.get('/api/finance/bank-imports',async(req,res)=>{authorize(req.user,'transactions');res.json((await pool.query('SELECT * FROM bank_imports ORDER BY date DESC LIMIT 1000')).rows);});
 app.post('/api/finance/bank-imports',async(req,res)=>{
  authorize(req.user,'transactions',true);
  const data=z.object({accountId:uuid,rows:z.array(z.object({reference:z.string().max(200),date:isoDate,title:z.string().min(1).max(500),amount:z.number().finite().refine(x=>x!==0)}).strict()).min(1).max(1000)}).strict().parse(req.body);
  res.json(await transaction(async db=>{await getRecord(db,req.user,'accounts',data.accountId);let imported=0;
   for(const row of data.rows){const fingerprint=digest([data.accountId,row.reference,row.date,row.title,row.amount.toFixed(2)].join('|'));const r=await db.query('INSERT INTO bank_imports(id,account_id,fingerprint,title,date,amount) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING RETURNING id',[randomUUID(),data.accountId,fingerprint,row.title,row.date,row.amount.toFixed(2)]);imported+=r.rowCount;}
   await audit(db,req.user,'bank_import','transactions',null,{imported});return {imported};
  }));
 });
 app.post('/api/finance/bank-imports/:id/reconcile',async(req,res)=>{
  authorize(req.user,'transactions',true);const data=z.object({transactionId:uuid.optional(),ignore:z.boolean().optional(),undo:z.boolean().optional(),create:z.boolean().optional()}).strict().parse(req.body);
  res.json(await transaction(async db=>{
   const row=(await db.query('SELECT * FROM bank_imports WHERE id=$1 FOR UPDATE',[uuid.parse(req.params.id)])).rows[0];if(!row)fail(404,'Linha não encontrada.');
   if(data.undo){await db.query('UPDATE bank_imports SET transaction_id=NULL,ignored=false WHERE id=$1',[row.id]);return {ok:true};}
   if(row.transaction_id||row.ignored)fail(409,'Esta linha já foi tratada. Desfaça antes de conciliar novamente.');
   if(data.ignore){await db.query('UPDATE bank_imports SET ignored=true WHERE id=$1',[row.id]);return {ok:true};}
   let tx;
   if(data.create)tx=await saveRecord(db,req.user,'transactions',{title:row.title,accountId:row.account_id,type:Number(row.amount)>0?'Receita':'Despesa',amount:Math.abs(Number(row.amount)),status:'Pago',dueDate:row.date.toISOString().slice(0,10),paidDate:row.date.toISOString().slice(0,10)});
   else{
    if(!data.transactionId)fail(422,'Selecione um lançamento.');tx=unpack(await getRecord(db,req.user,'transactions',data.transactionId,true));
    if(tx.accountId!==row.account_id||Math.round(tx.amount*100)!==Math.round(Math.abs(Number(row.amount))*100)||(tx.type==='Receita')!==(Number(row.amount)>0))fail(422,'Conta, valor e tipo precisam corresponder ao extrato.');
    if(tx.status==='Cancelado')fail(422,'Lançamento cancelado não pode ser conciliado.');
    if((await db.query('SELECT id FROM bank_imports WHERE transaction_id=$1',[tx.id])).rowCount)fail(409,'Este lançamento já está conciliado.');
    if(tx.status!=='Pago')tx=await saveRecord(db,req.user,'transactions',{...editable('transactions',tx),status:'Pago',paidDate:row.date.toISOString().slice(0,10)},tx.id,tx.version);
   }
   await db.query('UPDATE bank_imports SET transaction_id=$2 WHERE id=$1',[row.id,tx.id]);await audit(db,req.user,'reconcile','transactions',tx.id,{bankLineId:row.id});return {ok:true};
  }));
 });
}

export async function generateOpenEndedSeries(user){
 if(!user||user.role!=='admin')return 0;
 return transaction(async db=>{
  await db.query('SELECT pg_advisory_xact_lock(884423)');
  const horizon=(await db.query('SELECT (current_date+60)::date AS date')).rows[0].date;
  const series=(await db.query(`SELECT * FROM financial_series WHERE open_ended AND last_due_date<=current_date+60
    ORDER BY last_due_date LIMIT 100 FOR UPDATE SKIP LOCKED`)).rows;
  let generated=0;
  for(const entry of series){
   const source=unpack(await getRecord(db,user,'transactions',entry.source_id,true));
   let count=Number(entry.count),lastDue=typeof entry.last_due_date==='string'?entry.last_due_date:entry.last_due_date.toISOString().slice(0,10);
   let next=addPeriod(source.dueDate,count,entry.frequency);
   while(next<=horizon){
    const patch={...editable('transactions',source),title:`${source.title.replace(/ \(recorrência \d+\)$/,'')} (recorrência ${count+1})`,status:'Pendente',paidDate:'',dueDate:next};
    const item=await saveRecord(db,user,'transactions',patch);
    await db.query('UPDATE m_transactions SET data=data||$2::jsonb WHERE id=$1',[item.id,JSON.stringify({seriesId:entry.id,installment:count+1,seriesOpenEnded:true})]);
    count++;lastDue=next;generated++;next=addPeriod(source.dueDate,count,entry.frequency);
   }
   if(count!==Number(entry.count)){
    await db.query('UPDATE financial_series SET count=$2,last_due_date=$3 WHERE id=$1',[entry.id,count,lastDue]);
    await audit(db,user,'financial_series_extended','transactions',source.id,{seriesId:entry.id,generated:count-Number(entry.count)});
   }
  }
  return generated;
 });
}

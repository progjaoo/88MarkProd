import {test} from 'node:test';
import assert from 'node:assert/strict';
import {reportingRows,dreValues,financeTotal,recurringRevenue,weightedPipeline,financeForecast,clientChurn} from '../shared/financeReports.js';
test('caixa e competência usam datas diferentes e não duplicam fatura, folha ou transferência',()=>{
 const records={transactions:[{id:'income',type:'Receita',amount:100.01,status:'Pago',dueDate:'2026-10-31',competenceDate:'2026-10-01',paidDate:'2026-11-02'},
 {id:'pending',type:'Receita',amount:50,status:'Pendente',dueDate:'2026-11-03'},
 {id:'cancelled',type:'Despesa',amount:900,status:'Cancelado',dueDate:'2026-11-03'},
 {id:'transfer',type:'Despesa',amount:900,status:'Pago',paidDate:'2026-11-02',transferId:'pair'},
 {id:'item',type:'Despesa',amount:20,status:'Pago',cardInvoiceId:'invoice',paidDate:'2026-11-02'},
 {id:'settlement',type:'Despesa',amount:20,status:'Pago',paidDate:'2026-11-02',cardInvoicePaymentId:'invoice'},
 {id:'payrollpayment',type:'Despesa',amount:30,status:'Pago',paidDate:'2026-11-02',payrollPaymentId:'payroll'}],
 cardInvoices:[{id:'invoice',amount:20,month:'2026-10-01',status:'Paga'}],payroll:[{id:'payroll',amount:30,competenceDate:'2026-10-01',status:'Pago'}]};
 const cash=reportingRows(records);assert.equal(financeTotal(cash,'Receita'),100.01);assert.equal(financeTotal(cash,'Despesa'),50);assert.equal(cash.find(r=>r.id==='income').reportDate,'2026-11-02');
 const accrual=reportingRows(records,'Competência');assert.equal(financeTotal(accrual,'Receita'),150.01);assert.equal(financeTotal(accrual,'Despesa'),50);assert.equal(accrual.find(r=>r.id==='income').reportDate,'2026-10-01');assert.equal(accrual.filter(r=>r.id==='invoice').length,1);
});
test('DRE distingue deduções, custos, despesas e resultado financeiro sem perder centavos',()=>{
 const categories=[{id:'tax',dreGroup:'Deduções'},{id:'cost',dreGroup:'Custos dos serviços'},{id:'interest',dreGroup:'Resultado financeiro'}];
 const rows=[{type:'Receita',amount:1000.10},{type:'Receita',amount:0.20},{type:'Despesa',amount:100.10,categoryId:'tax'},{type:'Despesa',amount:300,categoryId:'cost'},{type:'Despesa',amount:200},{type:'Receita',amount:10.01,categoryId:'interest'},{type:'Despesa',amount:5.01,categoryId:'interest'}];
 assert.deepEqual(dreValues(rows,categories),{gross:1000.3,deductions:100.1,costs:300,operating:200,financial:5,netRevenue:900.2,grossProfit:600.2,operatingResult:400.2,netResult:405.2});
 assert.equal(dreValues([{type:'Despesa',amount:1.01,expenseKind:'Impostos'}]).deductions,1.01);
});

test('MRR prioriza mensalidade e normaliza contrato recorrente; pipeline não soma ganhos e perdidos',()=>{
 const records={clients:[{id:'a',status:'Ativo',monthlyFee:100},{id:'b',status:'Ativo',monthlyFee:0},{id:'c',status:'Inativo',monthlyFee:999}],contracts:[{clientId:'a',status:'Assinado no sistema',amount:100,cadence:'Mensal'},{clientId:'b',status:'Assinado externamente',amount:1200,cadence:'Anual'},{clientId:'b',status:'Rascunho',amount:999,cadence:'Mensal'}]};
 assert.equal(financeTotal(recurringRevenue(records)),200);
 const pipeline=weightedPipeline([{status:'Novo Lead',amount:600},{status:'Negociação',amount:600},{status:'Fechado',amount:999},{status:'Perdido',amount:999}]);assert.equal(financeTotal(pipeline),600);assert.equal(pipeline[0].amount,100);assert.equal(pipeline[4].amount,500);
});
test('previsão acumula lançamentos, deduz cobrança de mensalidade e separa CRM',()=>{
 const forecast=financeForecast({
  accounts:[{openingBalance:100}],
  clients:[{id:'monthly',status:'Ativo',monthlyFee:300},{id:'quarterly',status:'Ativo'},{id:'inactive',status:'Inativo',monthlyFee:900}],
  contracts:[{clientId:'quarterly',status:'Assinado no sistema',cadence:'Trimestral',startDate:'2026-11-01',amount:500}],
  transactions:[
   {clientId:'monthly',type:'Receita',status:'Pago',paidDate:'2026-11-04',dueDate:'2026-11-04',amount:100.01},
   {type:'Receita',status:'Pendente',dueDate:'2026-10-05',amount:20},
   {type:'Despesa',status:'Pendente',dueDate:'2026-11-25',amount:4.5},
   {type:'Despesa',status:'Pago',paidDate:'2026-11-06',amount:32,payrollPaymentId:'paid-payroll'},
   {type:'Despesa',status:'Pago',paidDate:'2026-11-28',amount:10,cardInvoicePaymentId:'closed-card'},
   {type:'Despesa',status:'Pendente',dueDate:'2026-11-30',amount:18,cardInvoiceId:'open-card'}
  ],
  payroll:[{id:'paid-payroll',status:'Pago',amount:32,competenceDate:'2026-11-01'},{status:'Pendente',amount:25,dueDate:'2026-12-05'}],
  cardInvoices:[{id:'closed-card',status:'Paga',amount:10,dueDate:'2026-11-28'},{id:'open-card',status:'Pendente',amount:36,dueDate:'2026-11-30'}],
  leads:[{status:'Negociação',amount:600,expectedClose:'2026-12-05'},{status:'Perdido',amount:600,expectedClose:'2026-12-05'}]
 },'2026-11-20');
 assert.equal(forecast.startingCash,168.01);
 assert.deepEqual(forecast.points[0],{month:'2026-11',incoming:20,outgoing:50.5,recurring:699.99,crm:0,recordedBalance:137.51,recurringBalance:837.5,crmBalance:837.5});
 assert.deepEqual(forecast.points[1],{month:'2026-12',incoming:0,outgoing:25,recurring:300,crm:500,recordedBalance:112.51,recurringBalance:1112.5,crmBalance:1612.5});
 assert.equal(forecast.points[3].recurring,800);
});

test('churn usa a carteira inicial, recuperações e a cobertura de histórico',()=>{
 const clients=[{id:'steady',status:'Ativo'},{id:'return',status:'Ativo'},{id:'new',status:'Inativo'}];
 const transitions=[
  {clientId:'return',day:'2026-11-02',from:'Pausado',to:'Inativo'},
  {clientId:'removed',day:'2026-11-05',from:'Ativo',to:'Excluído'},
  {clientId:'new',day:'2026-11-08',from:'',to:'Ativo'},
  {clientId:'return',day:'2026-11-13',from:'Inativo',to:'Ativo'},
  {clientId:'new',day:'2026-11-15',from:'Ativo',to:'Inativo'}
 ];
 assert.deepEqual(clientChurn(clients,transitions,'2026-11-20','2026-10-01'),{
  from:'2026-10-01',asOf:'2026-11-20',partial:true,base:3,lost:1,rate:(1/3)*100
 });
 assert.equal(clientChurn(clients,transitions,'2026-09-30','2026-10-01').rate,null);
});

test('uma série cobre a mensalidade pelo vencimento e as parcelas futuras entram só como previsão',()=>{
 const forecast=financeForecast({
  clients:[{id:'c',status:'Ativo',monthlyFee:300}],
  transactions:[{clientId:'c',seriesId:'s',type:'Receita',status:'Pendente',amount:300,dueDate:'2026-12-05',competenceDate:'2026-11-01'}]
 },'2026-11-20',[
  {clientId:'c',type:'Receita',amount:300,month:'2027-01'},
  {type:'Despesa',amount:180,month:'2027-01'}
 ]);
 assert.equal(forecast.points[0].recurring,300);
 assert.equal(forecast.points[1].recurring,0);
 assert.equal(forecast.points[2].recurring,0);
 assert.equal(forecast.points[2].recordedBalance,420);
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {crmTodayGroup,crmPeriodStats} from '../shared/crmMetrics.js';
test('CRM separa atrasos, hoje, próximos dias e ausência de passo, excluindo encerrados',()=>{
 const base={status:'Novo Lead',nextStep:'Telefonar'};
 assert.equal(crmTodayGroup({...base,dueDate:'2026-11-10'},'2026-11-11'),'atrasadas');
 assert.equal(crmTodayGroup({...base,dueDate:'2026-11-11'},'2026-11-11'),'hoje');
 assert.equal(crmTodayGroup({...base,dueDate:'2026-11-18'},'2026-11-11'),'proximas');
 assert.equal(crmTodayGroup({...base,dueDate:'2026-11-19'},'2026-11-11'),'');
 assert.equal(crmTodayGroup({...base,dueDate:''},'2026-11-11'),'sem-passo');
 assert.equal(crmTodayGroup({...base,status:'Fechado',dueDate:'2026-11-10'},'2026-11-11'),'');
});
test('CRM soma mensalidades em centavos, ignora setup e considera a etapa atual',()=>{
 const leads=[{status:'Fechado',stageEnteredAt:'2026-11-11T15:00:00Z',createdAt:'2026-11-01T12:00:00Z',amount:.1,setupFee:50},{status:'Fechado',stageEnteredAt:'2026-11-11T15:00:00Z',amount:.2},{status:'Negociação',amount:20},{status:'Perdido',stageEnteredAt:'2026-10-31T23:00:00Z',amount:10}];
 const result=crmPeriodStats(leads,[],'2026-11-01','2026-11-11');
 assert.equal(result.closed,2);assert.equal(result.closedAmount,.3);assert.equal(result.pipelineAmount,20);assert.equal(result.lost,0);
});
test('CRM usa a data efetiva do contato e dias de São Paulo',()=>{
 const leads=[{status:'Novo Lead',createdAt:'2026-11-01T02:00:00Z'}];
 const events=[{action:'crm_contact',detail:{date:'2026-11-10',result:'Reunião marcada'},createdAt:'2026-11-11T12:00:00Z'},{action:'crm_contact',detail:{date:'2026-10-31',result:'Respondeu'},createdAt:'2026-11-11T12:00:00Z'}];
 const result=crmPeriodStats(leads,events,'2026-11-01','2026-11-11');assert.equal(result.created,0);assert.equal(result.contacts,1);assert.equal(result.responses,1);assert.equal(result.meetings,1);
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {monthDays,addDays,agendaDay,occurrence,commemorativeDates,datesForDays,occursSpecialDate,agendaScopeFromSearch} from '../shared/agenda.js';
import {agendaRange,combineAgendaSources,externalEvent,externalTask} from '../server/googleAgendaRead.js';

test('agenda externa conserva dia inteiro, prazo de tarefas e links HTTPS do Google',()=>{
 const event=externalEvent({id:'all-day',summary:'  Reunião  ',start:{date:'2026-11-18'},end:{date:'2026-11-20'},htmlLink:'https://calendar.google.com/calendar/event?eid=qa'});
 assert.equal(event.title,'Reunião');
 assert.equal(event.allDay,true);
 assert.equal(event.end,'2026-11-20');
 assert.equal(externalEvent({id:'cancelled',status:'cancelled'}),null);
 const task=externalTask({id:'one',due:'2026-11-18T00:00:00.000Z',status:'completed',webViewLink:'javascript:alert(1)'},'list');
 assert.equal(task.start,'2026-11-18');
 assert.equal(task.id,'list:one');
 assert.equal(task.done,true);
 assert.equal(task.url,'');
 assert.equal(externalTask({id:'two'},'list'),null);
 assert.throws(()=>agendaRange({from:'2026-11-18',to:'2027-12-18'}),/45 dias/);
});
test('tarefa agendada usa o horário Google apenas quando o bloco aponta para a mesma tarefa',()=>{
 const task=externalTask({id:'fromGoogle',title:'Mesmo título',due:'2026-11-18T00:00:00.000Z',status:'completed',webViewLink:'https://tasks.google.com/task/fixture?sa=6'},'list');
 const event={id:'event',summary:'Mesmo título',start:{dateTime:'2026-11-18T15:30:00-03:00'},end:{dateTime:'2026-11-18T16:30:00-03:00'}};
 const block={...event,id:'scheduled',eventType:'focusTime',description:'Editar: https://tasks.google.com/task/fixture'};
 const joined=combineAgendaSources([event,block],[task]);
 assert.equal(joined.length,2);
 assert.equal(joined[0].kind,'event');
 assert.equal(joined[1].kind,'task');
 assert.equal(joined[1].start,event.start.dateTime);
 assert.equal(joined[1].done,true);
 assert.equal(combineAgendaSources([event],[task]).length,2);
});
test('grade mensal completa semanas sem deslocar domingo ou ano bissexto',()=>{assert.equal(monthDays('2026-11-10').length,35);assert.equal(monthDays('2026-11-10')[0],'2026-11-01');assert.equal(monthDays('2026-11-10').at(-1),'2026-12-05');assert.ok(monthDays('2024-02-01').includes('2024-02-29'));assert.equal(addDays('2026-12-31',1),'2027-01-01');});
test('datas usam Brasília mesmo quando UTC já mudou de dia',()=>assert.equal(agendaDay('2026-11-11T01:00:00Z'),'2026-11-10'));
test('evento atravessa meia-noite e término à meia-noite não ocupa o dia seguinte',()=>{const event={startAt:'2026-11-10T23:00:00-03:00',endAt:'2026-11-11T01:00:00-03:00',status:'Agendada'};assert.ok(occurrence(event,'2026-11-10'));assert.ok(occurrence(event,'2026-11-11'));assert.equal(occurrence(event,'2026-11-12'),null);assert.equal(occurrence({...event,endAt:'2026-11-11T00:00:00-03:00'},'2026-11-11'),null);});
test('recorrência semanal respeita início, intervalo e término',()=>{const event={startAt:'2026-11-10T09:00:00-03:00',endAt:'2026-11-10T09:30:00-03:00',recurrence:'Semanal',repeatUntil:'2026-11-24'};assert.equal(occurrence(event,'2026-11-09'),null);assert.equal(occurrence(event,'2026-11-11'),null);assert.ok(occurrence(event,'2026-11-17'));assert.ok(occurrence(event,'2026-11-24'));assert.equal(occurrence(event,'2026-12-01'),null);});
test('recorrência mensal não converte dia 31 em outro mês',()=>{const event={startAt:'2026-01-31T09:00:00-03:00',endAt:'2026-01-31T09:30:00-03:00',recurrence:'Mensal',repeatUntil:'2026-04-30'};assert.equal(occurrence(event,'2026-02-28'),null);assert.equal(occurrence(event,'2026-03-03'),null);assert.ok(occurrence(event,'2026-03-31'));assert.equal(occurrence({...event,status:'Cancelada'},'2026-03-31'),null);});
test('datas móveis de novembro são calculadas por ano',()=>{const dates=commemorativeDates(2026);assert.equal(dates.find(x=>x.title==='Black Friday').date,'2026-11-27');assert.equal(dates.find(x=>x.title==='Cyber Monday').date,'2026-11-30');});
test('datas da agência respeitam começo, fim e dias inexistentes sem deslocar a ocorrência', () => {
 const monthly = {date: '2026-01-31', repeat: 'Mensal', repeatUntil: '2026-03-31'};
 assert.equal(occursSpecialDate(monthly, '2025-12-31'), false);
 assert.equal(occursSpecialDate(monthly, '2026-02-28'), false);
 assert.equal(occursSpecialDate(monthly, '2026-03-31'), true);
 assert.equal(occursSpecialDate(monthly, '2026-05-31'), false);
 const leap = {date: '2024-02-29', repeat: 'Anual'};
 assert.equal(occursSpecialDate(leap, '2025-02-28'), false);
 assert.equal(occursSpecialDate(leap, '2028-02-29'), true);
 assert.equal(occursSpecialDate({date:'2026-12-25',repeat:'Semanal'}, '2027-01-01'), true);
 assert.equal(occursSpecialDate({date:'2026-12-25',repeat:'Nenhuma'}, '2027-12-25'), false);
});
test('calendário editorial une fontes sem tratar uma data da agência como pública', () => {
 const range = ['2026-12-25', '2027-01-01'];
 const local = {id:'agency', date:'2026-12-25', title:'Aniversário do estúdio', repeat:'Semanal'};
 const dates = datesForDays(range, [local]);
 assert.deepEqual(dates.filter(d => d.category === 'Da agência').map(d => d.date), range);
 assert.equal(dates.find(d => d.title === 'Natal').record, undefined);
 assert.equal(dates.find(d => d.title === 'Ano Novo').date, '2027-01-01');
 assert.equal(commemorativeDates(2027).find(d => d.title === 'Páscoa').date, '2027-03-28');
});

test('agenda abre por padrao no escopo da agencia',()=>{
 assert.equal(agendaScopeFromSearch(new URLSearchParams('')), 'agencia');
 assert.equal(agendaScopeFromSearch(new URLSearchParams('escopo=agencia')), 'agencia');
 assert.equal(agendaScopeFromSearch(new URLSearchParams('escopo=pessoal')), 'pessoal');
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sidebarDay} from '../shared/sidebarDay.js';
test('Seu dia limita demandas a hoje, inclui co-responsáveis e usa a última rodada',()=>{
 const day=sidebarDay({userId:'me',day:'2026-11-10',tasks:[{ownerId:'me',dueDate:'2026-11-10',status:'Aberta'},{assignees:['me'],dueDate:'2026-11-10',status:'Concluída'},{ownerId:'me',dueDate:'2026-11-11',status:'Aberta'},{ownerId:'me',dueDate:'2026-11-10',status:'Arquivada'}],approvals:[{taskId:'a',round:1,status:'Pendente'},{taskId:'a',round:2,status:'Aprovado'},{taskId:'b',round:1,status:'Pendente'}]});
 assert.equal(day.due,1);assert.equal(day.completion,.5);assert.equal(day.pending,1);assert.equal(day.approvalProgress,.5);
});
test('horas contam somente o usuário e o trecho de hoje, inclusive cronômetro ativo',()=>{
 const day=sidebarDay({userId:'me',day:'2026-11-10',now:Date.parse('2026-11-10T02:00:00-03:00'),entries:[{user_id:'me',started_at:'2026-11-09T23:00:00-03:00',ended_at:'2026-11-10T01:00:00-03:00',seconds:7200},{user_id:'other',started_at:'2026-11-10T00:00:00-03:00',ended_at:'2026-11-10T01:00:00-03:00',seconds:3600}],timer:{startedAt:'2026-11-10T01:30:00-03:00'}});
 assert.equal(day.seconds,5400);assert.equal(day.time,'1h30');
});

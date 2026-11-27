import {test} from 'node:test';
import assert from 'node:assert/strict';
import {performancePeriod,shiftPerformanceDay,isPerformanceDate,personalPerformance,approvalPerformance,hasSocialMetrics,socialInteractions} from '../shared/performanceMetrics.js';
test('desempenho usa períodos civis completos, domingo na semana e mês bissexto',()=>{
 assert.deepEqual(performancePeriod('2026-11-12','semana'),{from:'2026-11-08',to:'2026-11-14',days:['2026-11-08','2026-11-09','2026-11-10','2026-11-11','2026-11-12','2026-11-13','2026-11-14']});
 assert.equal(performancePeriod('2028-02-12','mes').to,'2028-02-29');assert.equal(shiftPerformanceDay('2026-12-31',1),'2027-01-01');assert.equal(isPerformanceDate('2026-02-30'),false);
});
test('entregas pessoais usam conclusão, não última edição; responsável e participante não duplicam',()=>{
 const tasks=[{id:'both',ownerId:'u',assignees:['u'],status:'Concluída',completedAt:'2026-11-12T17:00:00Z',updatedAt:'2026-12-01T12:00:00Z',dueDate:'2026-11-12'},{id:'old',ownerId:'u',status:'Concluída',completedAt:'2026-10-01T12:00:00Z',updatedAt:'2026-11-12T17:00:00Z'},{id:'legacy',ownerId:'u',status:'Concluída',updatedAt:'2026-11-12T17:00:00Z'},{id:'other',ownerId:'x',status:'Concluída',completedAt:'2026-11-12T17:00:00Z'}];
 const stats=personalPerformance({tasks,timeEntries:[],socialPosts:[],userId:'u',from:'2026-11-12',to:'2026-11-12',today:'2026-11-12'});assert.deepEqual(stats.completed.map(t=>t.id),['both']);assert.equal(stats.onTimeRate,100);
});
test('percentual no prazo exclui entregas sem prazo e considera dia de São Paulo',()=>{
 const tasks=[{ownerId:'u',status:'Concluída',completedAt:'2026-11-13T02:00:00Z',dueDate:'2026-11-12'},{ownerId:'u',status:'Concluída',completedAt:'2026-11-12T16:00:00Z'}];
 const stats=personalPerformance({tasks,timeEntries:[],socialPosts:[],userId:'u',from:'2026-11-12',to:'2026-11-12',today:'2026-11-12'});assert.equal(stats.completed.length,2);assert.equal(stats.dated,1);assert.equal(stats.onTimeRate,100);
});
test('sequência, horas e publicações usam pessoa e datas reais',()=>{
 const tasks=['10','11'].map(d=>({ownerId:'u',status:'Concluída',completedAt:'2026-11-'+d+'T16:00:00Z'}));
 const timeEntries=[{user_id:'u',seconds:100,started_at:'2026-11-12T16:00:00Z'},{user_id:'x',seconds:300,started_at:'2026-11-12T16:00:00Z'}],socialPosts=[{createdBy:'u',status:'Publicado',publishedDate:'2026-11-12'},{createdBy:'u',status:'Rascunho',publishedDate:'2026-11-12'}];
 const stats=personalPerformance({tasks,timeEntries,socialPosts,userId:'u',from:'2026-11-08',to:'2026-11-14',today:'2026-11-12'});assert.equal(stats.streak,2);assert.equal(stats.seconds,100);assert.equal(stats.publications,1);assert.equal(stats.onTimeRate,null);
});
test('aprovação ignora pendentes no denominador e durações inválidas',()=>{
 const stats=approvalPerformance([{status:'Aprovado',createdAt:'2026-11-12T12:00:00Z',decidedAt:'2026-11-12T13:00:00Z'},{status:'Alterações',createdAt:'2026-11-12T12:00:00Z',decidedAt:'2026-11-12T11:00:00Z'},{status:'Pendente',createdAt:'2026-11-12T12:00:00Z'}]);
 assert.equal(stats.sent,3);assert.equal(stats.rate,50);assert.equal(stats.averageSeconds,3600);assert.equal(approvalPerformance([]).rate,null);
});
test('indicador zero registrado é válido; campo ausente não vira pontuação fictícia',()=>{
 assert.equal(hasSocialMetrics({reach:0}),true);assert.equal(hasSocialMetrics({}),false);assert.equal(socialInteractions({likes:3,comments:2,saves:1,shares:4,reach:500}),10);
});

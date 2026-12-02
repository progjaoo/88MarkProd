import {test} from 'node:test';
import assert from 'node:assert/strict';
import {selectDemands,demandVisual,searchDemands,matchesColumnFilter} from '../shared/demandView.js';
const rows=[{id:'a',title:'Zeta',boardId:'b',kind:'Post',status:'Aberta',priority:'Alta',ownerId:'other',assignees:['me'],clientId:'c',dueDate:''},{id:'b',title:'Alfa',boardId:'b',kind:'Demanda',status:'Aberta',priority:'Normal',ownerId:'me',dueDate:'2026-11-14'},{id:'c',title:'Arquivo',boardId:'b',kind:'Post',status:'Arquivada',ownerId:'me'},{id:'d',title:'Outro quadro',boardId:'other',status:'Aberta'}];
test('filtros de demanda combinam quadro, tipo, prioridade e corresponsável sem incluir arquivo',()=>{assert.deepEqual(selectDemands(rows,{board:'b',kind:'Post',priority:'Alta',owner:'me'}).map(r=>r.id),['a']);assert.equal(selectDemands(rows,{board:'b',kind:'Post',priority:'Normal'}).length,0);assert.equal(selectDemands(rows,{board:'b',view:'Arquivadas'}).length,1);});
test('ordenar por prazo deixa os sem data no fim e não altera a ordem original',()=>{assert.deepEqual(selectDemands(rows,{board:'b',sort:'due'}).map(r=>r.id),['b','a']);assert.equal(rows[0].id,'a');assert.deepEqual(selectDemands(rows,{board:'b',sort:'title'}).map(r=>r.id),['b','a']);});
test('preferências visuais recusam valores fora das variantes documentadas',()=>{assert.deepEqual(demandVisual({width:900,gap:-1,intensity:100,image:'banner'}),{width:310,gap:18,intensity:14,image:'thumb'});assert.deepEqual(demandVisual({width:360,gap:28,intensity:0,image:'cover'}),{width:360,gap:28,intensity:0,image:'cover'});});
test('tipo personalizado é independente de Post ou Demanda e combina com outros filtros',()=>{const typed=rows.map(r=>({...r,workTypeId:r.id==='a'?'editorial':'outro'}));assert.deepEqual(selectDemands(typed,{board:'b',workTypeId:'editorial',owner:'me'}).map(r=>r.id),['a']);assert.equal(selectDemands(typed,{board:'b',workTypeId:'editorial',kind:'Demanda'}).length,0);assert.equal(selectDemands(typed,{board:'b',workTypeId:'ausente'}).length,0);});
import {matchesDemandDate,demandDateRange} from '../shared/demandView.js';
test('períodos do filtro de data usam semana de segunda a domingo e viram o mês',()=>{
 const today='2026-11-30';// segunda-feira
 assert.deepEqual(demandDateRange('week',today),{from:'2026-11-30',to:'2026-12-06'});
 assert.deepEqual(demandDateRange('nextWeek',today),{from:'2026-12-07',to:'2026-12-13'});
 assert.deepEqual(demandDateRange('month',today),{from:'2026-11-01',to:'2026-11-30'});
 assert.deepEqual(demandDateRange('nextMonth',today),{from:'2026-12-01',to:'2026-12-31'});
 assert.deepEqual(demandDateRange('tomorrow','2026-12-31'),{from:'2027-01-01',to:'2027-01-01'});
 assert.deepEqual(demandDateRange('week','2026-12-06'),{from:'2026-11-30',to:'2026-12-06'},'domingo fecha a semana');
 assert.deepEqual(demandDateRange('custom',today,'2026-12-10','2026-12-01'),{from:'2026-12-01',to:'2026-12-10'});
});
test('filtro de data escolhe o campo, trata atrasadas, sem data e postagem com horário',()=>{
 const today='2026-11-30';
 const tasks=[{id:'a',boardId:'b',title:'A',status:'Aberta',dueDate:'2026-11-29'},{id:'b',boardId:'b',title:'B',status:'Concluída',dueDate:'2026-11-28'},{id:'c',boardId:'b',title:'C',status:'Aberta',dueDate:''},{id:'d',boardId:'b',title:'D',status:'Aberta',dueDate:'2026-11-30',scheduledAt:'2026-12-01T01:30:00.000Z',createdAt:'2026-11-30T13:00:00.000Z'}];
 const ids=date=>selectDemands(tasks,{board:'b',date:{today,...date}}).map(t=>t.id);
 assert.deepEqual(ids({period:'overdue'}),['a'],'concluída não conta como atrasada');
 assert.deepEqual(ids({period:'none'}),['c']);
 assert.deepEqual(ids({period:'today'}),['d']);
 assert.deepEqual(ids({period:'today',field:'post'}),['d'],'01:30 UTC ainda é 30/11 em São Paulo');
 assert.deepEqual(ids({period:'today',field:'created'}),['d']);
 assert.deepEqual(ids({period:'custom',from:'2026-11-29'}),['a','d'],'período só com início');
 assert.deepEqual(ids({period:''}),['a','b','c','d']);
 assert.ok(matchesDemandDate({dueDate:''},{period:'',today}));
});
test('busca do quadro acha em todos os quadros, ignora acento e arquivadas e põe o quadro aberto primeiro',()=>{
 const tasks=[{id:'1',title:'Campanha de Natal',boardId:'b2',status:'Aberta'},{id:'2',title:'Reels natal',boardId:'b1',status:'Aberta'},{id:'3',title:'Natal antigo',boardId:'b1',status:'Arquivada'},{id:'4',title:'Outro',boardId:'b1',status:'Aberta'}];
 assert.deepEqual(searchDemands(tasks,'NATÁL',{board:'b1'}).map(t=>t.id),['2','1']);
 assert.deepEqual(searchDemands(tasks,'   '),[]);
 assert.equal(searchDemands(tasks,'a',{limit:1}).length,1);
});
test('filtro da coluna combina cliente e responsável, inclusive corresponsáveis',()=>{
 const t={clientId:'c1',ownerId:'u1',assignees:['u2']};
 assert.equal(matchesColumnFilter(t,{}),true);
 assert.equal(matchesColumnFilter(t,{client:'c1',owner:'u2'}),true);
 assert.equal(matchesColumnFilter(t,{client:'c2'}),false);
 assert.equal(matchesColumnFilter(t,{owner:'u3'}),false);
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validate} from '../server/validation.js';
const clientId='03ec18df-e1a8-4dbd-8d6c-a2200b563ca2';
const project={title:'Projeto fictício',clientId,status:'Planejado',startDate:'2026-11-12',dueDate:'2026-11-20',coverGradient:'gradiente-14',amount:250};
test('projeto mantém capa e novos estados no contrato validado',()=>{
 for(const status of ['Planejado','Em andamento','Revisão','Concluído','Cancelado','Pausado'])assert.equal(validate('projects',{...project,status}).status,status);
 assert.equal(validate('projects',project).coverGradient,'gradiente-14');
});
test('prazo anterior ao início do projeto é recusado pelo servidor',()=>{
 assert.throws(()=>validate('projects',{...project,dueDate:'2026-11-11'}),error=>error.status===422);
 assert.equal(validate('projects',{...project,dueDate:'2026-11-12'}).dueDate,'2026-11-12');
});
test('projeto recusa capa fora da paleta permitida e valor negativo',()=>{
 assert.throws(()=>validate('projects',{...project,coverGradient:'url(https://example.test/image)'}));
 assert.throws(()=>validate('projects',{...project,amount:-1}));
});
test('projeto aceita cor e ícone mantendo os dados de capa anteriores',()=>{const row=validate('projects',{...project,color:'#2563eb',icon:'Quadro'});assert.equal(row.color,'#2563eb');assert.equal(row.icon,'Quadro');assert.equal(row.coverGradient,'gradiente-14');assert.throws(()=>validate('projects',{...project,color:'red'}),e=>e.status===422);assert.throws(()=>validate('projects',{...project,icon:'Ícone inexistente'}));});
test('squad aceita ícones novos e anteriores sem descartar vínculos',()=>{
 for(const icon of ['Escudo','Foguete','Troféu','Bússola','Megafone','Câmera','Paleta']){
  const result=validate('squads',{title:'Equipe fictícia',status:'Ativo',icon,color:'#24B8A6',clientIds:[clientId],members:[]});
  assert.equal(result.icon,icon);assert.deepEqual(result.clientIds,[clientId]);
 }
});
test('squad recusa cor inválida e identificador de foto inválido',()=>{
 assert.throws(()=>validate('squads',{title:'Equipe fictícia',status:'Ativo',color:'red'}),error=>error.status===422);
 assert.throws(()=>validate('squads',{title:'Equipe fictícia',status:'Ativo',avatarId:'arquivo-inexistente'}));
});

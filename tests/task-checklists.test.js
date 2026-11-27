import {test} from 'node:test';
import assert from 'node:assert/strict';
import {copyTaskChecklist,reorderChecklistItems} from '../shared/taskChecklists.js';
test('importar checklist cria IDs próprios e não altera título, estado ou itens da fonte',()=>{
 const source={id:'list-a',title:'Revisão',items:[{id:'a',title:'Briefing',done:true},{id:'b',title:'Arte',done:false}]};let n=0;
 const copy=copyTaskChecklist(source,true,()=>String(++n));
 assert.deepEqual(copy,{id:'1',title:'Revisão',items:[{id:'2',title:'Briefing',done:false},{id:'3',title:'Arte',done:false}]});
 assert.equal(source.items[0].done,true);assert.equal(source.id,'list-a');
 assert.equal(copyTaskChecklist(source,false,()=>String(++n)).items[0].done,true);
});
test('reordenação por IDs preserva marcações e ignora alvos ausentes',()=>{
 const items=[{id:'a',done:true},{id:'b',done:false},{id:'c',done:false}];
 const reordered=reorderChecklistItems(items,'a','c');assert.deepEqual(reordered.map(i=>i.id),['b','c','a']);assert.equal(reordered[2].done,true);
 assert.deepEqual(items.map(i=>i.id),['a','b','c']);assert.equal(reorderChecklistItems(items,'missing','a'),items);
});

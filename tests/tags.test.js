import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normaliseTags,defaultTagColor} from '../shared/tags.js';
import {unpack} from '../server/db.js';
test('etiquetas antigas abrem sem perder nomes ou cores válidas',()=>{
 assert.deepEqual(normaliseTags('Social, Roteiro, '),[{name:'Social',color:defaultTagColor},{name:'Roteiro',color:defaultTagColor}]);
 assert.deepEqual(normaliseTags(['Social',{name:'Vídeo',color:'#123aBC'},null,{name:'  '}]),[{name:'Social',color:defaultTagColor},{name:'Vídeo',color:'#123aBC'}]);
 assert.deepEqual(normaliseTags({}),[]);
 const data={tags:'Social, Roteiro',description:'Preservada'};
 const row=unpack({id:'original',data});assert.equal(row.tags.length,2);assert.equal(row.description,'Preservada');assert.equal(data.tags,'Social, Roteiro');
});

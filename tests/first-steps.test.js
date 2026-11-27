import {test} from 'node:test';
import assert from 'node:assert/strict';
import {firstSteps} from '../shared/firstSteps.js';

test('primeiros passos não confunde planejamento ou clique com conexão/publicação real',()=>{
 const result=firstSteps({agency:{email:'agencia@example.test'},clients:[{id:'client'}],boards:[{id:'board'}]});
 assert.deepEqual(result,{agency:false,client:true,portal:false,board:true,social:false,post:false});
});
test('identidade da agência exige logo e contato; etapas usam fatos persistidos independentes',()=>{
 assert.equal(firstSteps({agency:{logoDataUrl:'data:image/png;base64,AA=='}}).agency,false);
 const result=firstSteps({agency:{logoDataUrl:'data:image/png;base64,AA==',phone:'1111'},portalEnabled:true,socialConnected:true,postScheduled:true});
 assert.equal(result.agency,true);assert.equal(result.client,false);assert.equal(result.portal,true);assert.equal(result.social,true);assert.equal(result.post,true);
 assert.equal(firstSteps({socialConnected:false,postScheduled:false}).social,false);
});

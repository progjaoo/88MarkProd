import test from 'node:test';
import assert from 'node:assert/strict';
import {currentApprovalRounds,approvalPreviewFile,approvalClientDescription,approvalLinkThumbnail} from '../shared/approvalPresentation.js';
test('current approval keeps latest round independent of decision and preserves history',()=>{const old={id:'1',taskId:'a',round:1,status:'Aprovado'},fresh={id:'2',taskId:'a',round:2,status:'Pendente'},other={id:'3',taskId:'b',round:1,status:'Alterações'};const history=[old,other,fresh];assert.deepEqual(currentApprovalRounds(history),[other,fresh]);assert.deepEqual(history,[old,other,fresh]);});
test('preview skips documents and handles no media',()=>{assert.equal(approvalPreviewFile([{id:'1',name:'brief.pdf'},{id:'2',name:'foto.PNG'}]).id,'2');assert.equal(approvalPreviewFile([]),undefined);assert.equal(approvalPreviewFile([{name:'brief.pdf'}]),undefined);});

test('client approval shows caption only for posts and keeps demand content',()=>{
 assert.equal(approvalClientDescription({kind:'Post',description:'briefing interno',caption:'legenda'}), '');
 assert.equal(approvalClientDescription({kind:'Demanda',description:'conteudo da demanda'}), 'conteudo da demanda');
 assert.equal(approvalClientDescription({description:'Sem tipo'}), 'Sem tipo');
});

test('approval link thumbnail uses only https thumbnail_url',()=>{
 assert.equal(approvalLinkThumbnail([{thumbnail_url:'javascript:alert(1)'},{thumbnail_url:'https://www.canva.com/design/a/b/screen'}]),'https://www.canva.com/design/a/b/screen');
 assert.equal(approvalLinkThumbnail([{url:'https://canva.link/x'}]),'');
});

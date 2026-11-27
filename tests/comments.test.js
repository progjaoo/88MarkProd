import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {addComment} from '../server/comments.js';

function fixture(){
 const actor={id:randomUUID(),role:'admin',name:'Autora'};
 const owner={id:randomUUID(),role:'member',permissions:['production'],active:true};
 const denied={id:randomUUID(),role:'member',permissions:[],active:true};
 const scoped={id:randomUUID(),role:'member',permissions:['production'],client_scope:{all:false,clientIds:[]},active:true};
 const record={id:randomUUID(),title:'Peça interna',owner_id:owner.id,created_by:actor.id,client_id:randomUUID(),data:{assignees:[owner.id,denied.id,scoped.id,actor.id]}};
 const calls=[];
 const db={async query(sql,args){calls.push({sql,args});if(sql.startsWith('SELECT * FROM m_tasks'))return {rows:[record]};if(sql.startsWith('SELECT * FROM users'))return {rows:[owner,denied,scoped]};return {rows:[]};}};
 return {actor,owner,record,calls,db};
}
test('comentário registra histórico e avisa apenas participantes autorizados, uma vez',async()=>{
 const f=fixture();await addComment(f.db,f.actor,'tasks',f.record.id,{body:'  Revisar texto  '});
 const comment=f.calls.find(c=>c.sql.startsWith('INSERT INTO comments'));
 assert.equal(comment.args[4],'Revisar texto');
 const audit=f.calls.find(c=>c.sql.startsWith('INSERT INTO audit_log'));
 assert.equal(audit.args[1],'comment');assert.equal(audit.args[4].commentId,comment.args[0]);
 const alerts=f.calls.filter(c=>c.sql.startsWith('INSERT INTO notifications'));
 assert.equal(alerts.length,1);assert.equal(alerts[0].args[1],f.owner.id);
 assert.equal(alerts[0].args[3],`/app/demandas?item=${f.record.id}`);
 assert.ok(!alerts[0].args[2].includes('Revisar texto'));
});
test('comentário vazio e usuário somente leitura não fazem gravações',async()=>{
 const f=fixture();await assert.rejects(addComment(f.db,f.actor,'tasks',f.record.id,{body:' '}));
 assert.equal(f.calls.length,0);
 await assert.rejects(addComment(f.db,{...f.actor,role:'viewer',permissions:['production']},'tasks',f.record.id,{body:'Teste'}),{status:403});
 assert.equal(f.calls.length,0);
});

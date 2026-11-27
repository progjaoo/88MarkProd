import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sendPortalInvitation} from '../server/portalMail.js';
test('Resend exige configuração e somente confirma convites aceitos pelo provedor',async()=>{
 const originalFetch=globalThis.fetch,oldKey=process.env.RESEND_API_KEY,oldFrom=process.env.MAIL_FROM;
 try{
  delete process.env.RESEND_API_KEY;delete process.env.MAIL_FROM;
  await assert.rejects(()=>sendPortalInvitation({to:'client@example.test',title:'Teste',url:'https://portal.example.test/convite/teste'}),e=>e.status===503);
  process.env.RESEND_API_KEY='test-not-a-real-key';process.env.MAIL_FROM='Equipe <portal@resend.example.test>';
  globalThis.fetch=async(url,options)=>{assert.equal(url,'https://api.resend.com/emails');const body=JSON.parse(options.body);assert.deepEqual(body.to,['client@example.test']);assert.ok(body.text.includes('https://portal.example.test/convite/teste'));return new Response(JSON.stringify({id:'accepted-test-id'}),{status:200});};
  assert.equal((await sendPortalInvitation({to:'client@example.test',title:'Teste',url:'https://portal.example.test/convite/teste'})).accepted,true);
  globalThis.fetch=async()=>new Response('{}',{status:403});await assert.rejects(()=>sendPortalInvitation({to:'client@example.test',title:'Teste',url:'https://portal.example.test'}),e=>e.status===502);
 }finally{globalThis.fetch=originalFetch;if(oldKey===undefined)delete process.env.RESEND_API_KEY;else process.env.RESEND_API_KEY=oldKey;if(oldFrom===undefined)delete process.env.MAIL_FROM;else process.env.MAIL_FROM=oldFrom;}
});

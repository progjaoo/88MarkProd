import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {pool,migrate} from '../server/db.js';
import {hashPassword,verifyPassword,digest} from '../server/security.js';
import {requestReset,resetPassword,recoveryMessage,sendResetEmail,recoveryOrigin} from '../server/passwordRecovery.js';
import {buildApp} from '../server/index.js';

if(!process.env.DATABASE_URL||!new URL(process.env.DATABASE_URL).pathname.endsWith('_test'))throw new Error('Recuperação exige banco isolado _test.');
after(()=>pool.end());
test('recuperação de senha da equipe: uso único, expiração e sessões',async t=>{
 await migrate();
 const previous=Object.fromEntries(['RESEND_API_KEY','MAIL_FROM','PUBLIC_ORIGIN'].map(k=>[k,process.env[k]]));
 const id=randomUUID(),inactive=randomUUID(),email=id+'@example.test';
 process.env.RESEND_API_KEY='mock-key-never-send';process.env.MAIL_FROM='Equipe <test@example.test>';process.env.PUBLIC_ORIGIN='https://app.example.test';
 const old='SenhaAnterior-Teste-123',next='SenhaNova-Teste-456';let link='',sent=0;
 const send=async request=>{sent++;link=request.url;};
 const raw=()=>new URLSearchParams(new URL(link).hash.slice(1)).get('token');
 const age=()=>pool.query("UPDATE staff_password_resets SET created_at=now()-interval '2 minutes' WHERE user_id=$1",[id]);
 try{
  await pool.query("INSERT INTO users(id,name,email,password_hash,role,active) VALUES($1,'Teste recuperação',$2,$3,'member',true),($4,'Inativo',$5,$3,'viewer',false)",[id,email,hashPassword(old),inactive,inactive+'@example.test']);
  await t.test('existente, ausente e inativo recebem mensagem genérica',async()=>{
   assert.deepEqual(await requestReset('missing-'+email,send),{message:recoveryMessage});
   assert.deepEqual(await requestReset(inactive+'@example.test',send),{message:recoveryMessage});
   assert.equal(sent,0);assert.deepEqual(await requestReset(email,send),{message:recoveryMessage});assert.equal(sent,1);
  });
  await t.test('link usa domínio configurado e banco guarda somente hash',async()=>{
   assert.equal(new URL(link).origin,'https://app.example.test');assert.equal(new URL(link).pathname,'/reset-password');assert.equal(new URL(link).search,'');
   const row=(await pool.query('SELECT * FROM staff_password_resets WHERE user_id=$1',[id])).rows[0];assert.equal(row.token_hash,digest(raw()));assert.notEqual(row.token_hash,raw());
   assert.ok(new Date(row.expires_at)-new Date(row.created_at)<=31*60000);
  });
  await t.test('solicitação repetida no mesmo minuto não envia de novo',async()=>{await requestReset(email,send);assert.equal(sent,1);});
  await t.test('troca revoga sessões e token não pode ser usado duas vezes',async()=>{
   const token=raw();await pool.query("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '1 day')",[digest(randomUUID()),id]);
   assert.deepEqual(await resetPassword(token,next),{ok:true});
   assert.equal((await pool.query('SELECT 1 FROM sessions WHERE user_id=$1',[id])).rowCount,0);
   const user=(await pool.query('SELECT password_hash FROM users WHERE id=$1',[id])).rows[0];assert.equal(verifyPassword(next,user.password_hash),true);assert.equal(verifyPassword(old,user.password_hash),false);
   await assert.rejects(()=>resetPassword(token,old),e=>e.status===422);
  });
  await t.test('expirado e inexistente são rejeitados',async()=>{
   await age();await requestReset(email,send);await pool.query("UPDATE staff_password_resets SET expires_at=now()-interval '1 minute' WHERE token_hash=$1",[digest(raw())]);
   await assert.rejects(()=>resetPassword(raw(),next),e=>e.status===422);await assert.rejects(()=>resetPassword('invalid',next),e=>e.status===422);
  });
  await t.test('novo pedido invalida link anterior e troca externa invalida fingerprint',async()=>{
   await age();await requestReset(email,send);const previousToken=raw();await age();await requestReset(email,send);
   await assert.rejects(()=>resetPassword(previousToken,next),e=>e.status===422);
   await pool.query('UPDATE users SET password_hash=$2 WHERE id=$1',[id,hashPassword(old)]);await assert.rejects(()=>resetPassword(raw(),next),e=>e.status===422);
  });
  await t.test('falha de envio mantém resposta genérica e inutiliza o token',async()=>{
   await age();assert.deepEqual(await requestReset(email,async request=>{link=request.url;throw new Error('mock delivery failure');}),{message:recoveryMessage});
   await assert.rejects(()=>resetPassword(raw(),next),e=>e.status===422);
  });
  await t.test('duas trocas concorrentes só aceitam uma',async()=>{
   await age();await requestReset(email,send);const results=await Promise.allSettled([resetPassword(raw(),next),resetPassword(raw(),old)]);assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
  });
  await t.test('sem configuração e origem insegura não geram envio',async()=>{
   delete process.env.RESEND_API_KEY;await assert.rejects(()=>requestReset(email,send),e=>e.status===503);process.env.RESEND_API_KEY='mock-key-never-send';
   process.env.PUBLIC_ORIGIN='http://app.example.test';assert.throws(()=>recoveryOrigin());process.env.PUBLIC_ORIGIN='https://app.example.test';
  });
  await t.test('transporte Resend confirma somente aceitação do provedor',async()=>{
   const original=globalThis.fetch;
   try{globalThis.fetch=async(url,options)=>{assert.equal(url,'https://api.resend.com/emails');const body=JSON.parse(options.body);assert.deepEqual(body.to,[email]);assert.ok(body.text.includes('/reset-password#token='));return new Response(JSON.stringify({id:'mock-accepted'}));};await sendResetEmail({email,url:link});
    globalThis.fetch=async()=>new Response('{}',{status:403});await assert.rejects(()=>sendResetEmail({email,url:link}));
   }finally{globalThis.fetch=original;}
  });
  await t.test('API informa indisponibilidade global sem remetente e valida redefinição',async()=>{
   const from=process.env.MAIL_FROM;delete process.env.MAIL_FROM;
   const app=await buildApp(),server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
   const origin='http://127.0.0.1:'+server.address().port;
   const post=(path,data)=>fetch(origin+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
   try{
    const known=await post('/api/auth/forgot-password',{email}),unknown=await post('/api/auth/forgot-password',{email:'unknown-'+email});
    assert.equal(known.status,503);assert.equal(unknown.status,503);assert.deepEqual(await known.json(),await unknown.json());
    const short=await post('/api/auth/reset-password',{token:'A'.repeat(43),password:'short'});assert.equal(short.status,422);
    const invalid=await post('/api/auth/reset-password',{token:'A'.repeat(43),password:next});assert.equal(invalid.status,422);
   }finally{process.env.MAIL_FROM=from;await new Promise(resolve=>server.close(resolve));}
  });
 }finally{
  await pool.query('DELETE FROM audit_log WHERE user_id=ANY($1::uuid[])',[[id,inactive]]);await pool.query('DELETE FROM users WHERE id=ANY($1::uuid[])',[[id,inactive]]);
  for(const [key,value] of Object.entries(previous)){if(value===undefined)delete process.env[key];else process.env[key]=value;}
 }
});

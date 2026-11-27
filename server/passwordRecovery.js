import {z} from 'zod';
import {setTimeout as delay} from 'node:timers/promises';
import {pool,transaction} from './db.js';
import {token,digest,hashPassword,fail} from './security.js';
import {audit} from './records.js';

export const recoveryMessage='Se houver uma conta ativa com esse e-mail, você receberá as instruções para redefinir sua senha.';
export const recoveryReady=()=>Boolean(process.env.RESEND_API_KEY&&process.env.MAIL_FROM);
export function recoveryOrigin(){
  const origin=new URL(process.env.PUBLIC_ORIGIN||'');
  if(origin.username||origin.password||origin.pathname!=='/'||origin.search||origin.hash||
    (origin.protocol!=='https:'&&!(origin.protocol==='http:'&&['localhost','127.0.0.1'].includes(origin.hostname))))
    throw new Error('PUBLIC_ORIGIN inválida para recuperação.');
  return origin.origin;
}
export async function sendResetEmail({email,url}){
  if(!recoveryReady())fail(503,'Recuperação por e-mail indisponível. Contate o administrador.');
  const response=await fetch('https://api.resend.com/emails',{
    method:'POST',headers:{Authorization:'Bearer '+process.env.RESEND_API_KEY,'Content-Type':'application/json'},
    body:JSON.stringify({from:process.env.MAIL_FROM,to:[email],subject:'Redefina sua senha — 88MarkPro',
      text:`Recebemos um pedido para redefinir a senha da sua conta no 88MarkPro.\n\nAbra o link abaixo, válido por 30 minutos e uma única utilização:\n\n${url}\n\nSe você não fez esse pedido, ignore este e-mail. Sua senha não foi alterada.\n\nEquipe 88MarkPro`}),
    signal:AbortSignal.timeout(8000)
  });
  if(!response.ok)throw new Error('reset-mail-rejected');
  const result=await response.json();if(!result.id)throw new Error('reset-mail-unconfirmed');
}
export async function requestReset(email,send=sendResetEmail){
  const origin=recoveryOrigin();
  if(!recoveryReady())fail(503,'Recuperação por e-mail indisponível. Contate o administrador.');
  const request=await transaction(async db=>{
    const user=(await db.query('SELECT id,email,password_hash FROM users WHERE email=$1 AND active FOR UPDATE',[email])).rows[0];
    if(!user)return null;
    await db.query("DELETE FROM staff_password_resets WHERE user_id=$1 AND expires_at<now()-interval '7 days'",[user.id]);
    const recent=(await db.query("SELECT 1 FROM staff_password_resets WHERE user_id=$1 AND created_at>now()-interval '1 minute' LIMIT 1",[user.id])).rowCount;
    if(recent)return null;
    const raw=token(),hash=digest(raw);
    await db.query('UPDATE staff_password_resets SET used_at=COALESCE(used_at,now()) WHERE user_id=$1',[user.id]);
    await db.query("INSERT INTO staff_password_resets(token_hash,user_id,password_fingerprint,expires_at) VALUES($1,$2,$3,now()+interval '30 minutes')",[hash,user.id,digest(user.password_hash)]);
    return {hash,email:user.email,url:origin+'/reset-password#token='+raw};
  });
  if(request){
    try{await send(request);}
    catch{
      // Do not log the provider payload, recipient or token; same public response on delivery failure.
      await pool.query('UPDATE staff_password_resets SET used_at=now() WHERE token_hash=$1',[request.hash]);
      console.error('Não foi possível confirmar o envio de recuperação de senha.');
    }
  }
  return {message:recoveryMessage};
}
export async function resetPassword(raw,password){
  return transaction(async db=>{
    // Always lock the user before reset rows (same order as issuing a replacement token).
    const user=(await db.query('SELECT u.* FROM users u JOIN staff_password_resets r ON r.user_id=u.id WHERE r.token_hash=$1 AND u.active FOR UPDATE OF u',[digest(raw)])).rows[0];
    if(!user)fail(422,'Link inválido ou expirado. Solicite um novo.');
    const reset=(await db.query('SELECT * FROM staff_password_resets WHERE token_hash=$1 AND used_at IS NULL AND expires_at>now() FOR UPDATE',[digest(raw)])).rows[0];
    if(!reset||reset.password_fingerprint!==digest(user.password_hash))fail(422,'Link inválido ou expirado. Solicite um novo.');
    await db.query('UPDATE users SET password_hash=$2 WHERE id=$1',[user.id,hashPassword(password)]);
    await db.query('UPDATE staff_password_resets SET used_at=COALESCE(used_at,now()) WHERE user_id=$1',[user.id]);
    await db.query('DELETE FROM sessions WHERE user_id=$1',[user.id]);
    await audit(db,user,'password_reset','users',user.id);
    return {ok:true};
  });
}
export function installPasswordRecovery(app,{authLimit}){
  const email=z.object({email:z.email().max(320).transform(v=>v.trim().toLowerCase())}).strict();
  const reset=z.object({token:z.string().regex(/^[A-Za-z0-9_-]{43}$/),password:z.string().min(12,'Use pelo menos 12 caracteres.').max(200)}).strict();
  app.post('/api/auth/forgot-password',authLimit,async(req,res)=>{
    const input=email.parse(req.body),start=Date.now();
    if(!recoveryReady())return res.status(503).json({error:'Recuperação por e-mail indisponível. Contate o administrador.'});
    let result;
    try{result=await requestReset(input.email);}
    finally{await delay(Math.max(0,1200-(Date.now()-start)));}
    res.status(202).json(result);
  });
  app.post('/api/auth/reset-password',authLimit,async(req,res)=>{
    const input=reset.parse(req.body);res.json(await resetPassword(input.token,input.password));
  });
}

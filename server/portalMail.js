import {fail} from './security.js';
export const portalMailReady=()=>Boolean(process.env.RESEND_API_KEY&&process.env.MAIL_FROM);
export async function sendPortalInvitation({to,title,url}){
 if(!portalMailReady())fail(503,'Configure RESEND_API_KEY e MAIL_FROM para enviar convites pelo Resend.');
 let response;try{response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+process.env.RESEND_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({from:process.env.MAIL_FROM,to:[to],subject:`Seu acesso ao portal — ${title}`,text:`Olá!\n\nSeu acesso ao portal de ${title} está disponível. Abra o endereço abaixo para definir sua senha:\n\n${url}\n\nO convite vale por sete dias e pode ser usado uma vez.\n\nEquipe 88MarkPro`}),signal:AbortSignal.timeout(15000)});}catch{fail(502,'Não foi possível conectar ao Resend. Tente novamente.');}
 if(!response.ok)fail(502,'O Resend não aceitou o convite. Confira a chave e o domínio remetente.');
 const result=await response.json();if(!result.id)fail(502,'O Resend não confirmou o envio.');return {accepted:true,id:result.id};
}

import {signatureStyles} from '../shared/signatureStyles.js';
import {z} from 'zod';
import {pool,transaction} from './db.js';
import {audit} from './records.js';
import {cookie,digest,fail,verifyPassword} from './security.js';

export function validAvatar(value){
 if(value==='')return true;
 const match=/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);if(!match)return false;
 const bytes=Buffer.from(match[2],'base64');if(bytes.length>250000)return false;
 return match[1]==='png'?bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):match[1]==='jpeg'?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP';
}
export const accountProfileSchema=z.object({
 name:z.string().trim().min(2).max(200),email:z.email().transform(v=>v.toLowerCase()),phone:z.string().max(100).default(''),jobTitle:z.string().max(100).default(''),currentPassword:z.string().max(1000).optional(),newPassword:z.union([z.string().min(12).max(200),z.literal('')]).optional(),
 signatureStyle:z.enum([...signatureStyles,'Simples','Personalizada']).optional(),signatureDataUrl:z.string().max(340000).refine(validAvatar,'Selecione uma imagem de assinatura válida de até 250 KB.').optional(),financeEmails:z.boolean().optional(),document:z.string().max(20).optional(),department:z.string().trim().max(100).optional(),avatarDataUrl:z.string().max(340000).refine(validAvatar,'Escolha uma imagem PNG, JPEG ou WebP válida de até 250 KB.').optional()
}).strict();
export async function ownSessions(user,rawCookie){
 const rows=(await pool.query('SELECT created_at AS "createdAt",expires_at AS "expiresAt",token_hash=$2 AS current FROM sessions WHERE user_id=$1 AND expires_at>now() ORDER BY created_at DESC',[user.id,digest(rawCookie)])).rows;
 return {sessions:rows,total:rows.length};
}
export async function revokeOtherSessions(user,rawCookie,input){
 const {currentPassword}=z.object({currentPassword:z.string().min(1).max(1000)}).strict().parse(input);
 return transaction(async db=>{const current=(await db.query('SELECT id,password_hash FROM users WHERE id=$1 FOR UPDATE',[user.id])).rows[0];if(!current||!verifyPassword(currentPassword,current.password_hash))fail(403,'Senha atual incorreta.');const removed=await db.query('DELETE FROM sessions WHERE user_id=$1 AND token_hash<>$2',[user.id,digest(rawCookie)]);await audit(db,user,'sessions_revoked','users',user.id,{count:removed.rowCount});return {revoked:removed.rowCount};});
}
export async function ownAccessHistory(user,query={}){
 const page=z.coerce.number().int().min(1).max(10000).parse(query.page||1),limit=20;
 const where="user_id=$1 AND resource='users' AND record_id=$1 AND action IN ('login','accept_invite','password_changed','sessions_revoked')";
 const [items,count]=await Promise.all([pool.query(`SELECT id,action,created_at AS "createdAt" FROM audit_log WHERE ${where} ORDER BY created_at DESC,id DESC LIMIT $2 OFFSET $3`,[user.id,limit,(page-1)*limit]),pool.query(`SELECT count(*) FROM audit_log WHERE ${where}`,[user.id])]);
 const total=Number(count.rows[0].count);return {items:items.rows,page,pageSize:limit,total,pages:Math.max(1,Math.ceil(total/limit))};
}
export function installAccountSettings(app){
 app.get('/api/auth/sessions',async(req,res)=>res.json(await ownSessions(req.user,cookie(req))));
 app.post('/api/auth/sessions/revoke-others',async(req,res)=>res.json(await revokeOtherSessions(req.user,cookie(req),req.body)));
 app.get('/api/auth/access-history',async(req,res)=>res.json(await ownAccessHistory(req.user,req.query)));
}

import {createCipheriv,createDecipheriv,randomBytes,randomUUID} from 'node:crypto';
import {z} from 'zod';
import {pool,transaction} from './db.js';
import {audit} from './records.js';
import {fail} from './security.js';
import {uuid} from './validation.js';
import {clientScope,hasCapability} from '../shared/permissions.js';

const aad=Buffer.from('marketing88pro:client-vault:v1');
const secretInput=z.object({clientId:uuid,title:z.string().trim().min(1).max(200),username:z.string().max(500).default(''),password:z.string().max(10000),url:z.string().max(2000).default(''),notes:z.string().max(20000).default(''),portalVisible:z.boolean().default(false)}).strict();
function key(){
 const encoded=process.env.VAULT_MASTER_KEY;
 if(!encoded)fail(503,'O cofre não está configurado. Defina VAULT_MASTER_KEY no ambiente da aplicação.');
 const value=Buffer.from(encoded,'base64url');
 if(value.length!==32)fail(503,'A chave VAULT_MASTER_KEY precisa representar 32 bytes em base64url.');
 return value;
}
function seal(payload){
 const nonce=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key(),nonce);cipher.setAAD(aad);
 const ciphertext=Buffer.concat([cipher.update(JSON.stringify(payload),'utf8'),cipher.final()]);
 return {nonce,authTag:cipher.getAuthTag(),ciphertext};
}
function open(row){
 const decipher=createDecipheriv('aes-256-gcm',key(),row.nonce);decipher.setAAD(aad);decipher.setAuthTag(row.auth_tag);
 return JSON.parse(Buffer.concat([decipher.update(row.payload_ciphertext),decipher.final()]).toString('utf8'));
}
const summary=row=>({id:row.id,title:row.title,version:row.version,portalVisible:row.portal_visible,createdAt:row.created_at,updatedAt:row.updated_at});
function requireVault(user){if(!hasCapability(user,'passwords'))fail(403,'Seu perfil não tem permissão para acessar o cofre de senhas.');}
async function clientVisible(db,user,id){
 const scope=clientScope(user);if(!scope.all&&!scope.clientIds.includes(id))fail(404,'Registro não encontrado.');
 const row=(await db.query('SELECT id FROM m_clients WHERE id=$1',[id])).rows[0];if(!row)fail(404,'Cliente não encontrado.');
}
export function installVault(app){
 app.get('/api/vault',async(req,res)=>{
  requireVault(req.user);const clientId=uuid.parse(req.query.clientId);await clientVisible(pool,req.user,clientId);
  const rows=(await pool.query('SELECT id,title,version,portal_visible,created_at,updated_at FROM client_vault_entries WHERE client_id=$1 ORDER BY title',[clientId])).rows;res.json(rows.map(summary));
 });
 app.get('/api/vault/:id',async(req,res)=>{
  requireVault(req.user);const row=(await pool.query('SELECT * FROM client_vault_entries WHERE id=$1',[uuid.parse(req.params.id)])).rows[0];
  if(!row)fail(404,'Registro não encontrado.');await clientVisible(pool,req.user,row.client_id);res.json({id:row.id,title:row.title,...open(row),portalVisible:row.portal_visible,clientId:row.client_id,version:row.version,createdAt:row.created_at,updatedAt:row.updated_at});
 });
 app.post('/api/vault',async(req,res)=>{
  requireVault(req.user);const data=secretInput.parse(req.body);if(data.portalVisible&&!hasCapability(req.user,'clientData'))fail(403,'A permissão Dados dos clientes é necessária para compartilhar acessos no portal.');const sealed=seal({username:data.username,password:data.password,url:data.url,notes:data.notes});
  const row=await transaction(async db=>{await clientVisible(db,req.user,data.clientId);const result=(await db.query('INSERT INTO client_vault_entries(id,client_id,title,payload_ciphertext,nonce,auth_tag,created_by,portal_visible) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id,title,version,portal_visible,created_at,updated_at',[randomUUID(),data.clientId,data.title,sealed.ciphertext,sealed.nonce,sealed.authTag,req.user.id,data.portalVisible])).rows[0];await audit(db,req.user,'vault_create','clients',data.clientId,{entryId:result.id,title:data.title,portalVisible:data.portalVisible});return result;});res.status(201).json(summary(row));
 });
 app.put('/api/vault/:id',async(req,res)=>{
  requireVault(req.user);const input=z.object({...secretInput.shape,version:z.number().int().positive()}).strict().parse(req.body),sealed=seal({username:input.username,password:input.password,url:input.url,notes:input.notes});
  const out=await transaction(async db=>{const old=(await db.query('SELECT * FROM client_vault_entries WHERE id=$1 FOR UPDATE',[uuid.parse(req.params.id)])).rows[0];if(!old)fail(404,'Registro não encontrado.');await clientVisible(db,req.user,old.client_id);if(old.version!==input.version)fail(409,'O segredo mudou. Reabra antes de salvar.');if(input.clientId!==old.client_id)fail(422,'O cliente deste segredo não pode ser alterado.');if(old.portal_visible!==input.portalVisible&&!hasCapability(req.user,'clientData'))fail(403,'A permissão Dados dos clientes é necessária para alterar o compartilhamento no portal.');const row=(await db.query('UPDATE client_vault_entries SET title=$2,payload_ciphertext=$3,nonce=$4,auth_tag=$5,portal_visible=$6,version=version+1,updated_at=now() WHERE id=$1 RETURNING id,title,version,portal_visible,created_at,updated_at',[old.id,input.title,sealed.ciphertext,sealed.nonce,sealed.authTag,input.portalVisible])).rows[0];await audit(db,req.user,'vault_update','clients',old.client_id,{entryId:old.id,title:input.title,portalVisible:input.portalVisible});return row;});res.json(summary(out));
 });
 app.delete('/api/vault/:id',async(req,res)=>{
  requireVault(req.user);await transaction(async db=>{const row=(await db.query('SELECT * FROM client_vault_entries WHERE id=$1 FOR UPDATE',[uuid.parse(req.params.id)])).rows[0];if(!row)fail(404,'Registro não encontrado.');await clientVisible(db,req.user,row.client_id);await db.query('DELETE FROM client_vault_entries WHERE id=$1',[row.id]);await audit(db,req.user,'vault_delete','clients',row.client_id,{entryId:row.id,title:row.title});});res.json({ok:true});
 });
}
export async function portalVaultEntries(clientId){
 const rows=(await pool.query('SELECT * FROM client_vault_entries WHERE client_id=$1 AND portal_visible ORDER BY title',[clientId])).rows;
 return rows.map(row=>{const value=open(row);return {id:row.id,title:row.title,username:value.username,password:value.password,url:value.url};});
}

import {createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
let pendingKey;
async function masterKey(){
 if(!pendingKey)pendingKey=(async()=>{
  const configured=process.env.LINK_MASTER_KEY||process.env.VAULT_MASTER_KEY;
  if(configured){const key=Buffer.from(configured,'base64url');if(key.length!==32)throw Error('A chave de proteção deve representar 32 bytes.');return key;}
  const folder=resolve(process.env.UPLOAD_DIR||'uploads');await mkdir(folder,{recursive:true});const path=resolve(folder,'.link-master-key');
  try{await writeFile(path,randomBytes(32),{flag:'wx',mode:0o600});}catch(error){if(error.code!=='EEXIST')throw error;}
  const key=await readFile(path);if(key.length!==32)throw Error('A chave de proteção persistida é inválida.');return key;
 })().catch(error=>{pendingKey=undefined;throw error;});
 return pendingKey;
}
export async function sealSecret(value,context){const nonce=randomBytes(12),cipher=createCipheriv('aes-256-gcm',await masterKey(),nonce);cipher.setAAD(Buffer.from(context));const payload=Buffer.concat([cipher.update(value,'utf8'),cipher.final()]);return [nonce,cipher.getAuthTag(),payload].map(b=>b.toString('base64url')).join('.');}
export async function openSecret(value,context){const [nonce,tag,payload]=value.split('.').map(v=>Buffer.from(v,'base64url'));const decipher=createDecipheriv('aes-256-gcm',await masterKey(),nonce);decipher.setAAD(Buffer.from(context));decipher.setAuthTag(tag);return Buffer.concat([decipher.update(payload),decipher.final()]).toString('utf8');}

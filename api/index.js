// Vercel Node Function: Vite assets are served by the CDN, /api stays same-origin.
import {createServer} from 'node:http';
import {attachRealtime} from '../server/realtime.js';
let pending;
export async function handleVercelRequest(req,res){
  try{
    if(!pending)pending=(async()=>{
      for(const name of ['DATABASE_URL','PUBLIC_ORIGIN','VAULT_MASTER_KEY','LINK_MASTER_KEY'])
        if(!process.env[name])throw new Error('Variável obrigatória ausente: '+name);
      for(const name of ['VAULT_MASTER_KEY','LINK_MASTER_KEY'])
        if(Buffer.from(process.env[name],'base64url').length!==32)throw new Error('Chave inválida: '+name);
      process.env.UPLOAD_DIR='/tmp/88markpro-uploads';
      try{
        const {ensureAttachmentLinkSchema}=await import('../server/db.js');
        await ensureAttachmentLinkSchema();
      }catch(error){console.error('Falha ao verificar schema de anexos:',error.message);}
      const {buildApp}=await import('../server/index.js');
      return buildApp({runMigrations:false});
    })().catch(error=>{pending=undefined;throw error;});
    const app=await pending;
    return app(req,res);
  }catch(error){
    console.error('Falha ao iniciar API:',error.message);
    res.writeHead(503,{'Cache-Control':'no-store','Content-Type':'application/json; charset=utf-8'});
    return res.end(JSON.stringify({error:'API indisponível. Confira ambiente e migrações.'}));
  }
}
const server=createServer(handleVercelRequest);
attachRealtime(server);
export default server;

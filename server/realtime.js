import {Server} from 'socket.io';
import {pool} from './db.js';
import {digest} from './security.js';

// Tempo real com Socket.IO: notificações (inclusive menções), mudanças nos registros e mensagens do chat.
// O socket usa o mesmo cookie de sessão da equipe; cada pessoa entra na sala "user:<id>" e na sala "agency".
let io=null;
const sessionToken=header=>{const match=(header||'').match(/(?:^|;\s*)m88_session=([^;]+)/);return match?match[1]:'';};
export function attachRealtime(httpServer){
 io=new Server(httpServer,{path:'/api/socket.io',serveClient:false,cors:{origin:false}});
 io.use(async(socket,next)=>{
  try{
   const raw=sessionToken(socket.handshake.headers.cookie);if(!raw)return next(new Error('unauthorized'));
   const user=(await pool.query('SELECT u.id FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>now() AND u.active',[digest(raw)])).rows[0];
   if(!user)return next(new Error('unauthorized'));
   socket.data.userId=user.id;next();
  }catch(error){next(error);}
 });
 io.on('connection',socket=>{socket.join('user:'+socket.data.userId);socket.join('agency');});
 return io;
}
// Emite depois do commit da transação em andamento; os clientes só recarregam dados pela API autenticada.
const later=fn=>{if(io)setTimeout(fn,150).unref?.();};
export const emitToUser=(userId,event,payload)=>later(()=>io.to('user:'+userId).emit(event,payload));
export const emitToUsers=(ids,event,payload)=>later(()=>{for(const id of new Set(ids))io.to('user:'+id).emit(event,payload);});
export const emitToAgency=(event,payload)=>later(()=>io.to('agency').emit(event,payload));

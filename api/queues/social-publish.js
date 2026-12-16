import {handleCallback} from '@vercel/queue';
import {processScheduledTarget} from '../../server/socialPublishing.js';

export const POST=handleCallback(async(message)=>{
 const targetId=message?.payload?.targetId,scheduledAt=message?.payload?.scheduledAt;
 if(typeof targetId!=='string'||typeof scheduledAt!=='string'||!Number.isFinite(Date.parse(scheduledAt)))throw new Error('Mensagem de publicação agendada inválida.');
 await processScheduledTarget(targetId,new Date(scheduledAt).toISOString());
});

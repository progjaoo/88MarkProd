import {timingSafeEqual} from 'node:crypto';

export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  const expected=process.env.CRON_SECRET?Buffer.from('Bearer '+process.env.CRON_SECRET):null;
  const actual=Buffer.from(req.headers.authorization||'');
  if(!expected||actual.length!==expected.length||!timingSafeEqual(actual,expected))
    return res.status(401).json({error:'Não autorizado.'});
  if(req.method!=='GET')return res.status(405).json({error:'Método não permitido.'});
  try{
    const {runScheduledJobs}=await import('../server/scheduledJobs.js');
    const result=await runScheduledJobs();
    return res.status(result.errors?.length?500:200).json(result);
  }catch(error){
    console.error('Falha no agendamento:',error.message);
    return res.status(500).json({error:'Falha ao executar tarefas.'});
  }
}

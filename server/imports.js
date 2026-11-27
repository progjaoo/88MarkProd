import {z} from 'zod';
import {transaction,tables} from './db.js';
import {authorize,saveRecord,audit} from './records.js';
import {fail} from './security.js';
import {digest} from './security.js';
export function installImports(app){
 app.post('/api/migration/craft',async(req,res)=>{
  if(req.user.role!=='admin')fail(403,'A migração exige um administrador.');
  const client=z.object({id:z.string(),nome:z.string(),empresa:z.string(),status:z.string(),contato:z.string()});
  const task=z.object({id:z.string(),titulo:z.string(),cliente:z.string(),coluna:z.string(),prazo:z.string().optional()});
  const proposal=z.object({id:z.string(),titulo:z.string(),cliente:z.string(),valor:z.number().nonnegative(),status:z.string()});
  const data=z.object({clients:z.array(client).max(1000),tasks:z.array(task).max(1000),propostas:z.array(proposal).max(1000)}).strict().parse(req.body);
  res.json(await transaction(async db=>{await db.query('SELECT pg_advisory_xact_lock(884434)');const fingerprint=digest(JSON.stringify(data));
   const existing=(await db.query('SELECT counts FROM migration_runs WHERE fingerprint=$1',[fingerprint])).rows[0];if(existing)return {...existing.counts,alreadyImported:true};
   const counts={clients:0,tasks:0,proposals:0};const clients=new Map();
   for(const c of data.clients){const title=(c.empresa||c.nome).trim();let row=(await db.query('SELECT id FROM m_clients WHERE lower(title)=lower($1) LIMIT 1',[title])).rows[0];
    if(!row){row=await saveRecord(db,req.user,'clients',{title,contact:c.nome,status:['Ativo','Pausado','Inativo','Arquivado'].includes(c.status)?c.status:'Ativo',...(c.contato.includes('@')?{email:c.contato}:{phone:c.contato})});counts.clients++;}clients.set(c.empresa,row.id);
   }
   const board=(await db.query('SELECT id,data FROM m_boards ORDER BY created_at LIMIT 1')).rows[0];if(!board&&data.tasks.length)fail(422,'Crie um quadro antes de migrar demandas.');
   for(const t of data.tasks){const column=t.coluna==='Concluído'?'Feito':t.coluna;await saveRecord(db,req.user,'tasks',{title:t.titulo,status:t.coluna==='Concluído'?'Concluída':'Aberta',kind:'Demanda',boardId:board.id,column:board.data.columns.includes(column)?column:board.data.columns[0],clientId:clients.get(t.cliente)||'',...(t.prazo?{dueDate:t.prazo}:{})});counts.tasks++;}
   for(const p of data.propostas){await saveRecord(db,req.user,'proposals',{title:p.titulo,status:['Rascunho','Enviada','Aceita','Recusada'].includes(p.status)?p.status:'Rascunho',clientId:clients.get(p.cliente)||'',items:[{title:p.titulo,quantity:1,price:p.valor}]});counts.proposals++;}
   await db.query('INSERT INTO migration_runs(fingerprint,counts,created_by) VALUES($1,$2,$3)',[fingerprint,counts,req.user.id]);await audit(db,req.user,'legacy_migration','migration',null,counts);return counts;
  }));
 });
 app.post('/api/import/:resource',async(req,res)=>{
  const resource=req.params.resource;if(!['clients','leads'].includes(resource))fail(404,'Importação não disponível.');authorize(req.user,resource,true);
  const data=z.object({rows:z.array(z.record(z.string(),z.unknown())).min(1).max(1000),duplicates:z.enum(['skip','error'])}).strict().parse(req.body);
  res.json(await transaction(async db=>{await db.query('SELECT pg_advisory_xact_lock(884433)');let imported=0,skipped=0;
   for(const [i,input] of data.rows.entries()){
    const title=typeof input.title==='string'?input.title.trim():'';if(!title)fail(422,`Nome ausente na linha ${i+2}.`);
    const email=String(input.email||'').trim().toLowerCase(),document=String(input.document||'').replace(/\D/g,'');
    const existing=await db.query(`SELECT id FROM ${tables[resource]} WHERE lower(title)=lower($1) OR ($2<>'' AND lower(data->>'email')=$2) OR ($3<>'' AND regexp_replace(data->>'document','[^0-9]','','g')=$3) LIMIT 1`,[title,email,document]);
    if(existing.rowCount){if(data.duplicates==='error')fail(409,`Cadastro duplicado na linha ${i+2}. Nada foi importado.`);skipped++;continue;}
    await saveRecord(db,req.user,resource,{...input,title,email});imported++;
   }await audit(db,req.user,'csv_import',resource,null,{imported,skipped});return {imported,skipped};
  }));
 });
}

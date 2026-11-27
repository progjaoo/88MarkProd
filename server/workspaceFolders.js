import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import {pool,transaction,tables} from './db.js';
import {authorize,visible,audit} from './records.js';
import {uuid} from './validation.js';
import {fail} from './security.js';
const resources=z.enum(['notes','checklists']);
const name=z.string().trim().min(1).max(100);
const view=row=>({id:row.id,name:row.name,version:row.version});
export function installWorkspaceFolders(app){
 app.get('/api/workspace-folders/:resource',async(req,res)=>{const resource=resources.parse(req.params.resource);authorize(req.user,resource);res.json((await pool.query('SELECT * FROM workspace_folders WHERE user_id=$1 AND resource=$2 ORDER BY lower(name)',[req.user.id,resource])).rows.map(view));});
 app.post('/api/workspace-folders/:resource',async(req,res)=>{
  const resource=resources.parse(req.params.resource),input=z.object({name}).strict().parse(req.body);authorize(req.user,resource,true);
  const row=await transaction(async db=>{await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['workspace-folders:'+req.user.id+':'+resource]);const existing=await db.query('SELECT id FROM workspace_folders WHERE user_id=$1 AND resource=$2 AND lower(name)=lower($3)',[req.user.id,resource,input.name]);if(existing.rowCount)fail(409,'Já existe uma pasta com esse nome.');const out=(await db.query('INSERT INTO workspace_folders(id,user_id,resource,name) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING *',[randomUUID(),req.user.id,resource,input.name])).rows[0];if(!out)fail(409,'Já existe uma pasta com esse nome.');await audit(db,req.user,'folder_create',resource,out.id,{name:out.name});return out;});res.status(201).json(view(row));
 });
 const change=async(req,res,remove)=>{
  const resource=resources.parse(req.params.resource),id=uuid.parse(req.params.id),input=(remove?z.object({version:z.number().int().positive()}):z.object({version:z.number().int().positive(),name})).strict().parse(req.body);authorize(req.user,resource,true);
  const out=await transaction(async db=>{
   await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['workspace-folders:'+req.user.id+':'+resource]);
   const folder=(await db.query('SELECT * FROM workspace_folders WHERE id=$1 AND user_id=$2 AND resource=$3 FOR UPDATE',[id,req.user.id,resource])).rows[0];if(!folder)fail(404,'Pasta não encontrada.');if(folder.version!==input.version)fail(409,'A pasta mudou. Atualize antes de continuar.');
   if(!remove&&(await db.query('SELECT id FROM workspace_folders WHERE user_id=$1 AND resource=$2 AND lower(name)=lower($3) AND id<>$4',[req.user.id,resource,input.name,id])).rowCount)fail(409,'Já existe uma pasta com esse nome.');
   const rows=(await db.query(`SELECT * FROM ${tables[resource]} WHERE created_by=$1 AND data->>'folder'=$2 ORDER BY id FOR UPDATE`,[req.user.id,folder.name])).rows.filter(row=>visible(req.user,row,resource));
   for(const row of rows){await db.query(`UPDATE ${tables[resource]} SET data=${remove?"data-'folder'":"jsonb_set(data,'{folder}',to_jsonb($2::text))"},version=version+1,updated_at=now() WHERE id=$1`,remove?[row.id]:[row.id,input.name]);await audit(db,req.user,remove?'folder_unassign':'folder_rename',resource,row.id,{from:folder.name,to:remove?'':input.name});}
   if(remove){await db.query('DELETE FROM workspace_folders WHERE id=$1',[id]);await audit(db,req.user,'folder_delete',resource,id,{name:folder.name,preserved:rows.length});return {ok:true,updated:rows.length};}
   const saved=(await db.query('UPDATE workspace_folders SET name=$2,version=version+1 WHERE id=$1 RETURNING *',[id,input.name])).rows[0];return {...view(saved),updated:rows.length};
  });res.json(out);
 };
 app.patch('/api/workspace-folders/:resource/:id',(req,res)=>change(req,res,false));
 app.delete('/api/workspace-folders/:resource/:id',(req,res)=>change(req,res,true));
}

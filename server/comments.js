import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import {moduleMap} from '../shared/catalog.js';
import {authorize,getRecord,audit,notify,visible} from './records.js';

// Called inside the request transaction: comment, history and alerts commit together.
export async function addComment(db,user,resource,id,input){
 authorize(user,resource,true);
 const body=z.string().trim().min(1).max(20000).parse(input.body);
 const record=await getRecord(db,user,resource,id,true);
 const commentId=randomUUID();
 await db.query('INSERT INTO comments(id,resource,record_id,user_id,body) VALUES($1,$2,$3,$4,$5)',[commentId,resource,id,user.id,body]);
 await audit(db,user,'comment',resource,id,{commentId});
 const recipients=[...new Set([record.owner_id,record.created_by,...(record.data?.assignees||[])])].filter(value=>value&&value!==user.id);
 if(recipients.length){
  const users=(await db.query('SELECT * FROM users WHERE active AND id=ANY($1::uuid[])',[recipients])).rows;
  for(const recipient of users){
   try{authorize(recipient,resource);}catch{continue;}
   if(!visible(recipient,record,resource))continue;
   await notify(db,recipient.id,`${user.name} comentou em ${record.title}`,`/app/${moduleMap[resource].path}?item=${id}`);
  }
 }
 return {ok:true};
}

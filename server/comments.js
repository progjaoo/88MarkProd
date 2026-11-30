import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import {moduleMap} from '../shared/catalog.js';
import {authorize,getRecord,audit,notify,visible,saveRecord} from './records.js';
import {powerUpEvent} from './powerUps.js';

// Called inside the request transaction: comment, history and alerts commit together.
export async function addComment(db,user,resource,id,input){
 authorize(user,resource,true);
 const body=z.string().trim().min(1).max(20000).parse(input.body);
 const record=await getRecord(db,user,resource,id,true);
 const commentId=randomUUID();
 await db.query('INSERT INTO comments(id,resource,record_id,user_id,body) VALUES($1,$2,$3,$4,$5)',[commentId,resource,id,user.id,body]);
 if(resource==='tasks')await powerUpEvent(db,user,id,'comment','',saveRecord);
 await audit(db,user,'comment',resource,id,{commentId});
 const mentioned=await notifyMentions(db,user,resource,record,input.mentions,'no comentário de');
 const recipients=[...new Set([record.owner_id,record.created_by,...(record.data?.assignees||[])])].filter(value=>value&&value!==user.id&&!mentioned.includes(value));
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

// Menções (@pessoa) em comentários e na descrição: só pessoas ativas da agência que podem ver o registro.
export async function notifyMentions(db,user,resource,record,input,where){
 const ids=z.array(z.uuid()).max(20).optional().parse(input)||[];
 const unique=[...new Set(ids)].filter(id=>id!==user.id);if(!unique.length)return [];
 const users=(await db.query('SELECT * FROM users WHERE active AND id=ANY($1::uuid[])',[unique])).rows,notified=[];
 for(const person of users){
  try{authorize(person,resource);}catch{continue;}
  if(!visible(person,record,resource))continue;
  await notify(db,person.id,`${user.name} mencionou você ${where} ${record.title}`,`/app/${moduleMap[resource].path}?item=${record.id}`);notified.push(person.id);
 }
 if(notified.length)await audit(db,user,'mention',resource,record.id,{mentioned:notified});
 return notified;
}
export async function addMentions(db,user,resource,id,input){
 authorize(user,resource,true);
 const record=await getRecord(db,user,resource,id,true);
 const where=z.enum(['na descrição de','no comentário de']).default('na descrição de').parse(input.where);
 return {notified:await notifyMentions(db,user,resource,record,input.mentions,where)};
}

import {emitToUser} from './realtime.js';
import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import {pool} from './db.js';
import {fail} from './security.js';
import {notificationKeys,notificationEvent} from '../shared/notificationPreferences.js';
export async function sendNotification(db,userId,title,href,options={}){
 if(!userId)return;
 emitToUser(userId,'notification',{title,href});
 const key=options.eventKey||notificationEvent(title,href);
 await db.query(`INSERT INTO notifications(id,user_id,title,href,event_key,category,body)
 SELECT $1,$2,$3,$4,$5,$6,$7 WHERE NOT EXISTS(SELECT 1 FROM notification_preferences WHERE user_id=$2 AND preferences->>$5='false')`,[randomUUID(),userId,title,href,key,options.category||(['portal.request','portal.message','meeting.booked'].includes(key)?'general':'personal'),options.body||'']);
}
const actionSchema=z.object({ids:z.array(z.uuid()).max(100).optional(),all:z.boolean().optional(),read:z.boolean().optional()}).strict();
export function installNotifications(app){
 app.get('/api/notifications/preferences',async(req,res)=>res.json((await pool.query('SELECT preferences FROM notification_preferences WHERE user_id=$1',[req.user.id])).rows[0]?.preferences||{}));
 app.put('/api/notifications/preferences',async(req,res)=>{
  const input=z.partialRecord(z.enum(notificationKeys),z.boolean()).parse(req.body);
  const row=(await pool.query(`INSERT INTO notification_preferences(user_id,preferences) VALUES($1,$2) ON CONFLICT(user_id) DO UPDATE SET preferences=notification_preferences.preferences||excluded.preferences RETURNING preferences`,[req.user.id,input])).rows[0];res.json(row.preferences);
 });
 app.post('/api/notifications/read',async(req,res)=>{
  const input=actionSchema.parse(req.body||{});if(input.all===false&&!input.ids?.length)fail(422,'Selecione as notificações.');
  await pool.query('UPDATE notifications SET read_at=CASE WHEN $3 THEN now() ELSE NULL END WHERE user_id=$1 AND ($2::uuid[] IS NULL OR id=ANY($2))',[req.user.id,input.ids||null,input.read!==false]);res.json({ok:true});
 });
 app.delete('/api/notifications',async(req,res)=>{
  const input=actionSchema.parse(req.body||{});if(!input.all&&!input.ids?.length)fail(422,'Selecione as notificações.');
  await pool.query('DELETE FROM notifications WHERE user_id=$1 AND ($2::uuid[] IS NULL OR id=ANY($2))',[req.user.id,input.all?null:input.ids]);res.json({ok:true});
 });
}

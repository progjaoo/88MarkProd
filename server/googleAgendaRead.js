import {createHash} from 'node:crypto';
import {z} from 'zod';
import {fail} from './security.js';

const calendarApi='https://www.googleapis.com/calendar/v3';
const tasksApi='https://tasks.googleapis.com/tasks/v1';
export const taskReadScope='https://www.googleapis.com/auth/tasks.readonly';
export const googleEventId=(subject,id)=>createHash('sha256').update(subject+':'+id).digest('hex');
const googleLink=value=>{
 const url=typeof value==='string'?URL.parse(value):null;
 return url?.protocol==='https:'&&['calendar.google.com','www.google.com','tasks.google.com'].includes(url.hostname)?url.href:'';
};
const day=z.iso.date();
const dateTime=z.iso.datetime({offset:true});
const rangeSchema=z.object({from:day,to:day,calendar:z.string().min(1).max(500).optional()});

export function agendaRange(query){
 const range=rangeSchema.parse(query);
 const distance=Date.parse(range.to)-Date.parse(range.from);
 if(distance<=0||distance>45*86400000)fail(422,'Escolha um período de até 45 dias para a agenda Google.');
 return range;
}

async function googlePages(path,query,token,signal){
 const url=new URL(path);
 for(const [key,value] of Object.entries(query))url.searchParams.set(key,value);
 const items=[];
 for(let page=0;page<25;page++){
  const response=await fetch(url,{headers:{Authorization:'Bearer '+token},signal});
  if(!response.ok)fail(502,'O Google não confirmou a leitura da agenda. Tente atualizar.');
  const data=await response.json();
  items.push(...(data.items||[]));
  if(!data.nextPageToken)return items;
  url.searchParams.set('pageToken',data.nextPageToken);
 }
 fail(502,'Há muitos itens no período selecionado. Escolha uma vista mais curta.');
}

export function externalEvent(event){
 if(event.status==='cancelled'||typeof event.id!=='string')return null;
 const allDay=!!event.start?.date;
 const start=allDay?event.start.date:event.start?.dateTime;
 const end=allDay?event.end?.date:event.end?.dateTime;
 const schema=allDay?day:dateTime;
 if(!schema.safeParse(start).success||!schema.safeParse(end).success||Date.parse(end)<=Date.parse(start))return null;
 return {id:event.id,title:event.summary?.trim()||'Compromisso sem título',start,end,allDay,done:false,kind:'event',url:googleLink(event.htmlLink)};
}

export function externalTask(task,listId){
 const due=task.due?.slice(0,10);
 if(task.deleted||typeof task.id!=='string'||!day.safeParse(due).success)return null;
 return {id:`${listId}:${task.id}`,title:task.title?.trim()||'Tarefa sem título',start:due,end:due,allDay:true,done:task.status==='completed',kind:'task',url:googleLink(task.webViewLink)};
}

function taskPath(link){
 const url=URL.parse(link||'');
 return url?.origin==='https://tasks.google.com'&&/^\/task\/[\w-]+$/.test(url.pathname)?url.pathname:'';
}

export function combineAgendaSources(rawEvents,tasks){
 const tasksByLink=new Map(tasks.filter(item=>taskPath(item.url)).map(item=>[taskPath(item.url),item]));
 const scheduled=new Set();
 const events=rawEvents.flatMap(raw=>{
  const event=externalEvent(raw);
  if(!event)return [];
  const taskLink=raw.eventType==='focusTime'&&typeof raw.description==='string'
   ?raw.description.match(/https:\/\/tasks\.google\.com\/task\/[\w-]+/)?.[0]:'';
  const task=taskLink?tasksByLink.get(taskPath(taskLink)):undefined;
  if(!task)return [event];
  scheduled.add(task.id);
  return [{...event,title:task.title,kind:'task',done:task.done,url:task.url}];
 });
 return [...events,...tasks.filter(task=>!scheduled.has(task.id))];
}

export async function readGoogleAgenda({token,tasksEnabled,range,localExports}){
 const {from,to,calendar}=range;
 const signal=AbortSignal.timeout(15000);
 const list=await googlePages(calendarApi+'/users/me/calendarList',{
  minAccessRole:'owner',maxResults:'250',fields:'nextPageToken,items(id,summary,summaryOverride,primary)'
 },token,signal);
 const calendars=list.map(item=>({id:item.id,title:item.summaryOverride||item.summary||'Calendário Google',primary:!!item.primary}));
 const selected=calendars.find(item=>item.id===calendar)||calendars.find(item=>item.primary)||calendars[0];
 const raw=selected?await googlePages(calendarApi+'/calendars/'+encodeURIComponent(selected.id)+'/events',{
  timeMin:from+'T00:00:00-03:00',timeMax:to+'T00:00:00-03:00',singleEvents:'true',showDeleted:'false',
  maxResults:'250',fields:'nextPageToken,items(id,status,summary,start,end,htmlLink,eventType,description)'
 },token,signal):[];
 const events=raw.filter(item=>!selected?.primary||!localExports.has(item.id));
 const tasks=[];
 let tasksError=false;
 if(tasksEnabled){
  try{
   const taskSignal=AbortSignal.timeout(12000);
   const lists=await googlePages(tasksApi+'/users/@me/lists',{maxResults:'100',fields:'nextPageToken,items(id)'},token,taskSignal);
   // Google Tasks stores the calendar date in UTC and discards the time component.
   const dueMax=new Date(Date.parse(to)-1).toISOString();
   for(const list of lists){
    const items=await googlePages(tasksApi+'/lists/'+encodeURIComponent(list.id)+'/tasks',{
     dueMin:from+'T00:00:00Z',dueMax,showCompleted:'true',showHidden:'true',maxResults:'100',
     fields:'nextPageToken,items(id,title,due,status,deleted,webViewLink)'
    },token,taskSignal);
    tasks.push(...items.map(task=>externalTask(task,list.id)).filter(item=>item&&item.start>=from&&item.start<to));
   }
  }catch{tasksError=true;}
 }
 return {calendars,calendar:selected?.id||'',items:combineAgendaSources(events,tasksError?[]:tasks),tasksEnabled,tasksError};
}

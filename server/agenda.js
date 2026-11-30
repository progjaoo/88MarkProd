import {randomUUID,randomBytes} from 'node:crypto';
import {z} from 'zod';
import {pool,transaction,unpack} from './db.js';
import {authorize,audit,notify,removeRecord} from './records.js';
import {digest,fail} from './security.js';
import {hasCapability} from '../shared/permissions.js';
import {addDays,agendaDay,datesForDays,monthDays,occurrence,specialDateOccurrenceKey} from '../shared/agenda.js';
const time=z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const settingsSchema=z.object({enabled:z.boolean(),version:z.number().int().min(0),windows:z.array(z.object({day:z.number().int().min(0).max(6),start:time,end:time}).strict()).max(42)}).strict();
const daySchema=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(s=>!Number.isNaN(Date.parse(s+'T12:00Z'))&&new Date(s+'T12:00Z').toISOString().slice(0,10)===s,'Dia inválido.');
const minutes=s=>Number(s.slice(0,2))*60+Number(s.slice(3));
const timeOf=n=>`${String(Math.floor(n/60)).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`;
const external=row=>({enabled:row?.enabled||false,version:row?.version||0,windows:row?.windows||[],url:row?.enabled?`/agendar/${row.public_token}`:''});
async function availability(db,token,lock=false){const row=(await db.query(`SELECT a.*,u.name,u.active,u.role,u.permissions FROM agenda_availability a JOIN users u ON u.id=a.user_id WHERE public_token=$1 ${lock?'FOR UPDATE OF a':''}`,[token])).rows[0];if(!row?.enabled||!row.active||!hasCapability(row,'production')||row.role==='viewer')fail(404,'Agenda indisponível.');return row;}
async function slots(db,row,day){
 const current=agendaDay(new Date().toISOString());
 if(day<current||day>addDays(current,90))return [];
 const weekday=new Date(day+'T12:00Z').getUTCDay();
 const events=(await db.query("SELECT data,status FROM m_events WHERE status<>'Cancelada' AND NOT (data ? 'specialDateKey') AND (owner_id=$1 OR (owner_id IS NULL AND created_by=$1))",[row.user_id])).rows.map(x=>({...x.data,status:x.status}));
 const busy=events.map(event=>occurrence(event,day)).filter(Boolean);
 return row.windows.filter(w=>w.day===weekday).flatMap(w=>{
  const out=[];
  for(let n=minutes(w.start);n+30<=minutes(w.end);n+=30){
   const start=`${day}T${timeOf(n)}:00-03:00`,end=`${day}T${timeOf(n+30)}:00-03:00`;
   if(Date.parse(start)>Date.now()&&!busy.some(b=>Date.parse(start)<Date.parse(b.endAt)&&Date.parse(end)>Date.parse(b.startAt)))out.push({startAt:start,endAt:end,label:timeOf(n)});
  }
  return out;
 });
}

const managementToken=z.string().regex(/^[a-f0-9]{64}$/);
const bookingInput=z.object({
 name:z.string().trim().min(2).max(150),email:z.email().max(250),phone:z.string().trim().max(50).optional(),
 subject:z.string().trim().max(200).optional(),notes:z.string().max(2000).default(''),
 startAt:z.iso.datetime({offset:true}),requestId:z.uuid(),managementKey:managementToken.optional()
}).strict();
const editBooking=z.discriminatedUnion('action',[
 z.object({action:z.literal('cancel'),version:z.number().int().positive()}).strict(),
 z.object({action:z.literal('reschedule'),version:z.number().int().positive(),startAt:z.iso.datetime({offset:true})}).strict()
]);
const currentDay=()=>agendaDay(new Date().toISOString());
const bookingUrl=key=>'/agendar/reserva/'+key;
const timeOpen=event=>event.status==='Agendada'&&Date.parse(event.data.startAt)>Date.now()&&
 event.owner_id===event.created_by&&(!event.data.recurrence||event.data.recurrence==='Nenhuma');
const hostAvailable=row=>row?.enabled&&row.active&&row.role!=='viewer'&&hasCapability(row,'production');
const noStore=res=>res.set({'Cache-Control':'no-store','Referrer-Policy':'no-referrer'});

async function bookingMeta(db,name,day){
 const agency=(await db.query("SELECT value FROM settings WHERE key='agency'")).rows[0]?.value||{};
 return {name,agency:agency.name||'',logoDataUrl:agency.logoDataUrl||'',day,timezone:'America/Sao_Paulo',duration:30};
}
async function findBooking(db,hash,lock=false){
 const event=(await db.query(`SELECT e.*,u.name FROM agenda_booking_access access
  JOIN m_events e ON e.id=access.event_id JOIN users u ON u.id=e.created_by
  WHERE access.token_hash=$1 AND e.data->>'source'='booking' ${lock?'FOR UPDATE OF e':''}`,[hash])).rows[0];
 if(!event)fail(404,'Este link de reserva está indisponível.');
 return event;
}
async function bookingAvailability(db,id,lock=false){
 return (await db.query(`SELECT a.*,u.active,u.role,u.permissions FROM agenda_availability a
  JOIN users u ON u.id=a.user_id WHERE a.user_id=$1 ${lock?'FOR UPDATE OF a':''}`,[id])).rows[0];
}
function bookingView(event,available){
 const canCancel=timeOpen(event);
 return {status:event.status,version:event.version,startAt:event.data.startAt,endAt:event.data.endAt,
  canCancel,canReschedule:canCancel&&Boolean(hostAvailable(available))};
}

export function installAgendaPublic(app,publicLimit){
 app.get('/api/public/agenda/:token',publicLimit,async(req,res)=>{
  const row=await availability(pool,req.params.token);
  const day=daySchema.parse(req.query.day||currentDay());
  // Dias da semana (0=domingo) com algum intervalo: o calendário público desabilita os demais.
  const openWeekdays=[...new Set((row.windows||[]).map(w=>w.day))].sort();
  res.json({...await bookingMeta(pool,row.name,day),slots:await slots(pool,row,day),openWeekdays});
 });
 app.post('/api/public/agenda/:token',publicLimit,async(req,res)=>{
  const input=bookingInput.parse(req.body);
  const hash=input.managementKey?digest(input.managementKey):null;
  const out=await transaction(async db=>{
   const row=await availability(db,req.params.token,true);
   const existing=(await db.query(`SELECT access.token_hash FROM m_events e LEFT JOIN agenda_booking_access access ON access.event_id=e.id
    WHERE e.created_by=$1 AND e.data->>'bookingRequestId'=$2`,[row.user_id,input.requestId])).rows[0];
   if(existing){
    if(!hash)return {ok:true};
    if(existing.token_hash!==hash)fail(409,'Este pedido já foi registrado. Consulte sua confirmação ou escolha outro horário.');
    return {ok:true,manageUrl:bookingUrl(input.managementKey)};
   }
   const choice=(await slots(db,row,agendaDay(input.startAt))).find(slot=>Date.parse(slot.startAt)===Date.parse(input.startAt));
   if(!choice)fail(409,'Esse horário não está mais disponível. Escolha outro.');
   const id=randomUUID();
   const details={
    description:`Contato: ${input.email}\nTelefone: ${input.phone||'Não informado'}\nAssunto: ${input.subject||'Reunião'}\n${input.notes}`,
    startAt:choice.startAt,endAt:choice.endAt,scope:'Pessoal',recurrence:'Nenhuma',bookingRequestId:input.requestId,source:'booking'
   };
   await db.query("INSERT INTO m_events(id,title,status,data,owner_id,created_by) VALUES($1,$2,'Agendada',$3,$4,$4)",[id,`Reunião com ${input.name}`,details,row.user_id]);
   if(hash)await db.query('INSERT INTO agenda_booking_access(event_id,token_hash) VALUES($1,$2)',[id,hash]);
   await audit(db,{id:row.user_id},'public_booking','events',id,{source:'public_agenda'});
   await notify(db,row.user_id,'Reunião marcada pelo link','/app/agenda?item='+id,{eventKey:'meeting.booked',body:input.name+' · '+choice.label});
   return {ok:true,...(hash?{manageUrl:bookingUrl(input.managementKey)}:{})};
  });
  noStore(res).status(201).json(out);
 });

 app.get('/api/public/agenda-reservations/:key',publicLimit,async(req,res)=>{
  noStore(res);
  const day=daySchema.parse(req.query.day||currentDay());
  const event=await findBooking(pool,digest(managementToken.parse(req.params.key)));
  const host=await bookingAvailability(pool,event.created_by);
  const reservation=bookingView(event,host);
  res.json({...await bookingMeta(pool,event.name,day),reservation,slots:reservation.canReschedule?await slots(pool,host,day):[],
   openWeekdays:reservation.canReschedule?[...new Set((host?.windows||[]).map(w=>w.day))].sort():undefined,
   bookingUrl:hostAvailable(host)?'/agendar/'+host.public_token:null});
 });
 app.post('/api/public/agenda-reservations/:key',publicLimit,async(req,res)=>{
  noStore(res);
  const input=editBooking.parse(req.body),hash=digest(managementToken.parse(req.params.key));
  const updated=await transaction(async db=>{
   const initial=await findBooking(db,hash);
   const host=await bookingAvailability(db,initial.created_by,true);
   const current=await findBooking(db,hash,true);
   if(input.action==='cancel'&&current.status==='Cancelada')return bookingView(current,host);
   if(input.action==='reschedule'&&current.status==='Agendada'&&Date.parse(current.data.startAt)===Date.parse(input.startAt))return bookingView(current,host);
   if(current.version!==input.version)fail(409,'A reserva mudou. Confira o horário atual antes de continuar.');
   if(!timeOpen(current))fail(409,'Esta reserva já não pode ser alterada.');
   let next=current.data,path='/app/agenda?item='+current.id;
   if(input.action==='reschedule'){
    if(!hostAvailable(host))fail(409,'A agenda não oferece novos horários neste momento.');
    const choice=(await slots(db,host,agendaDay(input.startAt))).find(slot=>Date.parse(slot.startAt)===Date.parse(input.startAt));
    if(!choice)fail(409,'O novo horário já foi ocupado. Seu horário atual está mantido.');
    next={...next,startAt:choice.startAt,endAt:choice.endAt};
   }
   const cancel=input.action==='cancel';
   const event=(await db.query(`UPDATE m_events SET data=$2,status=$3,version=version+1,updated_at=now()
    WHERE id=$1 RETURNING *`,[current.id,next,cancel?'Cancelada':'Agendada'])).rows[0];
   await audit(db,{id:current.created_by},cancel?'public_booking_cancelled':'public_booking_rescheduled','events',current.id,
    {previousStart:current.data.startAt,startAt:next.startAt});
   await notify(db,current.created_by,cancel?'Reunião cancelada pelo visitante':'Reunião remarcada pelo visitante',path,
    {category:'general',eventKey:cancel?'meeting.cancelled':'meeting.rescheduled',body:next.startAt.slice(0,10)+' · '+next.startAt.slice(11,16)});
   return bookingView(event,host);
  });
  res.json(updated);
 });
}
export function installAgenda(app){
 app.put('/api/agenda/special-dates',async(req,res)=>{
  authorize(req.user,'events',true);
  const {month,keys,added}=z.object({
   month:z.string().regex(/^[1-9]\d{3}-(0[1-9]|1[0-2])$/),keys:z.array(z.string().min(1).max(300)).min(1).max(100).optional(),added:z.boolean()
  }).strict().refine(input=>input.added||input.keys?.length,'Selecione as datas a retirar.').parse(req.body);
  const userId=req.user.id;
  const changed=await transaction(async db=>{
   await db.query('SELECT pg_advisory_xact_lock(hashtext($1))',['special-dates:'+userId]);
   const own=hasCapability(req.user,'holidays')?(await db.query('SELECT * FROM m_special_dates')).rows.map(unpack):[];
   const available=new Map(datesForDays(monthDays(month+'-01').filter(day=>day.startsWith(month)),own)
    .map(item=>[specialDateOccurrenceKey(item),item]));
   const unique=keys?[...new Set(keys)]:[...available.keys()];
   if(unique.some(key=>!available.has(key)))fail(422,'Uma das datas não está mais disponível. Atualize a agenda.');
   const existing=new Map((await db.query(`SELECT id,version,data->>'specialDateKey' AS key FROM m_events
    WHERE created_by=$1 AND data->>'specialDateKey'=ANY($2::text[]) FOR UPDATE`,[userId,unique])).rows.map(row=>[row.key,row]));
   let count=0;
   for(const key of unique){
    const current=existing.get(key);
    if(added&&!current){
     const item=available.get(key),id=randomUUID();
     const data={specialDateKey:key,scope:'Pessoal',recurrence:'Nenhuma',description:item.notes||'',
      startAt:item.date+'T00:00:00-03:00',endAt:addDays(item.date,1)+'T00:00:00-03:00'};
     await db.query("INSERT INTO m_events(id,title,status,data,owner_id,created_by) VALUES($1,$2,'Agendada',$3,$4,$4)",[id,item.title,data,userId]);
     await audit(db,req.user,'add_special_date','events',id,{day:item.date});
     count++;
    }else if(!added&&current){
     await removeRecord(db,req.user,'events',current.id,current.version);
     count++;
    }
   }
   return count;
  });
  res.json({changed});
 });
 app.get('/api/agenda/availability',async(req,res)=>{authorize(req.user,'events');res.json(external((await pool.query('SELECT * FROM agenda_availability WHERE user_id=$1',[req.user.id])).rows[0]));});
 app.put('/api/agenda/availability',async(req,res)=>{authorize(req.user,'events',true);const input=settingsSchema.parse(req.body);const windows=input.windows.sort((a,b)=>a.day-b.day||a.start.localeCompare(b.start));for(let i=0;i<windows.length;i++){const w=windows[i];if(w.start>=w.end)fail(422,'O fim de cada horário deve ser posterior ao início.');if(i&&windows[i-1].day===w.day&&windows[i-1].end>w.start)fail(422,'Há horários sobrepostos no mesmo dia.');}if(input.enabled&&!windows.length)fail(422,'Defina ao menos um horário disponível.');const row=await transaction(async db=>{await db.query('SELECT pg_advisory_xact_lock(hashtext($1))',[`agenda:${req.user.id}`]);const old=(await db.query('SELECT * FROM agenda_availability WHERE user_id=$1 FOR UPDATE',[req.user.id])).rows[0];if((old?.version||0)!==input.version)fail(409,'Disponibilidade alterada. Feche e abra a configuração novamente.');const next=(await db.query('INSERT INTO agenda_availability(user_id,enabled,public_token,windows) VALUES($1,$2,$3,$4) ON CONFLICT(user_id) DO UPDATE SET enabled=excluded.enabled,windows=excluded.windows,version=agenda_availability.version+1,updated_at=now() RETURNING *',[req.user.id,input.enabled,old?.public_token||randomBytes(24).toString('base64url'),JSON.stringify(windows)])).rows[0];await audit(db,req.user,'availability_updated','events',null,{enabled:input.enabled});return next;});res.json(external(row));});
}

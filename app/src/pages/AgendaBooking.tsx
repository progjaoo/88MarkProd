import {useEffect,useState,type FormEvent} from 'react';
import {Link,useLocation,useNavigate,useParams} from 'react-router-dom';
import {CalendarCheck,CalendarClock,Check,ChevronLeft,ChevronRight,Clock,Copy,Globe,Video,X} from 'lucide-react';
import {ApiError,api,json,today} from '../lib/api';
import {addDays,agendaDay,agendaTime} from '../../../shared/agenda.js';
import ConfirmAction from '../components/ConfirmAction';
import '../agenda.css';
import '../agendaBooking.css';

type Slot={startAt:string;label:string};
type Reservation={status:string;version:number;startAt:string;endAt:string;canCancel:boolean;canReschedule:boolean};
type PublicSchedule={name:string;agency:string;logoDataUrl:string;duration:number;day:string;slots:Slot[];openWeekdays?:number[];reservation?:Reservation;bookingUrl?:string|null};
const dateText=(day:string,options:Intl.DateTimeFormatOptions)=>new Intl.DateTimeFormat('pt-BR',{timeZone:'UTC',...options}).format(new Date(day+'T12:00Z'));
const startInput=()=>({requestId:crypto.randomUUID(),managementKey:Array.from(crypto.getRandomValues(new Uint8Array(32)),value=>value.toString(16).padStart(2,'0')).join('')});
const fields=[
 {key:'name',label:'Seu nome',autoComplete:'name',required:true,maxLength:150,minLength:2},
 {key:'email',label:'Seu e-mail',autoComplete:'email',type:'email',required:true,maxLength:250},
 {key:'phone',label:'Telefone',autoComplete:'tel',type:'tel',maxLength:50},
 {key:'subject',label:'Assunto da reunião',maxLength:200}
] as const;
const groups=[{title:'Manhã',from:0,to:12},{title:'Tarde',from:12,to:18},{title:'Noite',from:18,to:24}];

export default function AgendaBooking(){
 const {token,managementKey}=useParams(),navigate=useNavigate(),location=useLocation();
 const [currentDay]=useState(today),[day,setDay]=useState(today),[page,setPage]=useState(0);
 const [state,setState]=useState<PublicSchedule|null>(null),[slot,setSlot]=useState(''),[identity,setIdentity]=useState(startInput);
 const [guest,setGuest]=useState({name:'',email:'',phone:'',subject:'',notes:''});
 const [error,setError]=useState(''),[notice,setNotice]=useState(location.state?.bookingNotice||'');
 const [copied,setCopied]=useState(false);
 const [busy,setBusy]=useState(false),[settledUrl,setSettledUrl]=useState(''),[choosing,setChoosing]=useState(false),[cancel,setCancel]=useState(false);
 const manage=!!managementKey,reservation=state?.reservation;
 const endpoint=manage?'/public/agenda-reservations/'+managementKey:'/public/agenda/'+token;
 const urlForDay=endpoint+'?day='+day;
 const loading=settledUrl!==urlForDay;
 useEffect(()=>{
  let active=true;
  api<PublicSchedule>(urlForDay).then(value=>{if(active)setState(value);})
   .catch(failure=>{if(active){setState(null);setError(failure.message);}})
   .finally(()=>{if(active)setSettledUrl(urlForDay);});
  return()=>{active=false;};
 },[urlForDay]);

 const validSlots=state?.day===day&&!loading?state.slots:[];
 const weekStart=addDays(currentDay,-((new Date(currentDay+'T12:00Z').getUTCDay()+6)%7));
 const firstDay=addDays(weekStart,page*21),lastDay=addDays(firstDay,20),limit=addDays(currentDay,90);
 const visibleDays=Array.from({length:21},(_,i)=>addDays(firstDay,i));
 const monthLabel=[
  dateText(firstDay<currentDay?currentDay:firstDay,{month:'long',year:'numeric'}),
  dateText(lastDay>limit?limit:lastDay,{month:'long',year:'numeric'})
 ].filter((label,index,all)=>index===0||label!==all[0]).join(' – ');
 const setStart=(next:string)=>{setSlot(next);setError('');setIdentity(startInput());};
 const edit=async(action:'reschedule'|'cancel')=>{
  const fresh=await api<Reservation>(endpoint,json('POST',action==='reschedule'?
   {action,version:reservation?.version,startAt:slot}:{action,version:reservation?.version}));
  setState(previous=>previous?{...previous,reservation:fresh}:previous);
  setChoosing(false);setSlot('');setCancel(false);setError('');
  setNotice(action==='reschedule'?'Horário remarcado':'Reserva cancelada');
 };
 async function submit(event:FormEvent){
  event.preventDefault();
  if(busy||!slot)return;
  setBusy(true);setError('');
  try{
   if(manage){await edit('reschedule');return;}
   const result=await api<{manageUrl:string}>(endpoint,json('POST',{...guest,...identity,startAt:slot}));
   navigate(result.manageUrl,{replace:true,state:{bookingNotice:'Horário confirmado'}});
  }catch(failure){
   setError((failure as Error).message);
   if(failure instanceof ApiError&&failure.status===409){
    const snapshot=await api<PublicSchedule>(urlForDay).catch(()=>null);
    if(snapshot)setState(snapshot);
    else setState(previous=>previous?{...previous,slots:previous.slots.filter(value=>value.startAt!==slot)}:previous);
    setSlot('');
   }
  }finally{setBusy(false);}
 }
 const showCalendar=(!manage||choosing&&reservation?.canReschedule)&&!!state;
 const closedDay=(value:string)=>Array.isArray(state?.openWeekdays)&&!state!.openWeekdays.includes(new Date(value+'T12:00Z').getUTCDay());
 return <main className="ag-public-page"><section className="ag-public-shell">
  <aside className="ag-public-host">
   <span className="ag-public-brand">88MarkPro</span>
   <div className="ag-public-avatar">{state?.logoDataUrl?<img src={state.logoDataUrl} alt="" width={80} height={80} loading="eager"/>:(state?.name||'A').slice(0,1)}</div>
   <p>{manage?'Sua reunião com':'Agende uma conversa com'}</p><h1>{state?.name||'Agenda de reuniões'}</h1>
   {state?.agency&&<p>{state.agency}</p>}
   <ul><li><Video size={17}/>Reunião online</li><li><Globe size={17}/>Horário de Brasília</li><li><CalendarCheck size={17}/>{state?.duration||30} minutos</li></ul>
  </aside>
  <div className="ag-public-content">
   {manage&&reservation&&!showCalendar&&<section className="ag-public-confirmation">
    <span aria-hidden="true">{reservation.status==='Cancelada'?<X size={30}/>:<Check size={30}/>}</span>
    <h2 role="status">{reservation.status==='Cancelada'?'Reserva cancelada':reservation.status==='Concluída'?'Reunião concluída':notice||'Sua reserva está confirmada'}</h2>
    <strong>{dateText(agendaDay(reservation.startAt),{dateStyle:'long'})} às {agendaTime(reservation.startAt)}</strong>
    <p>Horário de Brasília · {state?.duration||30} minutos</p>
    {reservation.canCancel&&<>
     <div className="ag-booking-actions">
      {reservation.canReschedule&&<button type="button" className="ag-button ag-primary" onClick={()=>{setError('');setNotice('');setChoosing(true);}}><CalendarClock size={16}/>Remarcar horário</button>}
      <button type="button" className="ag-button danger" onClick={()=>setCancel(true)}>Cancelar reserva</button>
     </div>
     {!reservation.canReschedule&&<p>A agenda está fechada para novos horários.</p>}
     <button type="button" className="ag-button" onClick={async()=>{
      try{await navigator.clipboard.writeText(window.location.href);setCopied(true);setError('');}
      catch{setError('Copie o endereço desta página na barra do navegador.');}
     }}><Copy size={15}/>Copiar link da reserva</button>
     <p role="status">{copied?'Link da reserva copiado.':'Guarde este link privado para consultar ou alterar seu horário.'}</p>
    </>}
    {state?.bookingUrl&&<Link className="ag-button" to={state.bookingUrl}>Consultar outros horários</Link>}
   </section>}
   {!state&&loading&&<p className="ag-public-empty" role="status">Consultando a agenda…</p>}
   {showCalendar&&<>
    {manage&&reservation&&<div className="ag-booking-change">
     <div><h2>Remarcar horário</h2><p>Reserva atual em {dateText(agendaDay(reservation.startAt),{dateStyle:'long'})}, às {agendaTime(reservation.startAt)}.</p></div>
     <button type="button" className="ag-button" disabled={busy} onClick={()=>{setChoosing(false);setSlot('');setError('');}}>Voltar à reserva</button>
    </div>}
    <header className="ag-public-step-head"><h2><span>1</span>Escolha o dia</h2>
     <div className="ag-public-month-nav">
      <button type="button" className="ag-icon" aria-label="Período anterior" disabled={!page||busy} onClick={()=>setPage(value=>value-1)}><ChevronLeft size={15}/></button>
      <strong>{monthLabel}</strong>
      <button type="button" className="ag-icon" aria-label="Próximo período" disabled={lastDay>=limit||busy} onClick={()=>setPage(value=>value+1)}><ChevronRight size={15}/></button>
     </div>
    </header>
    <div className="ag-public-calendar" aria-label="Calendário de agendamento">
     <div className="ag-public-weekdays">{['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'].map(label=><span key={label}>{label}</span>)}</div>
     <div className="ag-public-days">{visibleDays.map(value=>value<currentDay||value>limit?<span key={value} aria-hidden="true"/>:
      <button type="button" key={value} disabled={busy||closedDay(value)}
       aria-label={dateText(value,{weekday:'long',day:'numeric',month:'long'})+(closedDay(value)?', sem horários':'')} aria-pressed={day===value}
       onClick={()=>{setStart('');setDay(value);}}><strong>{Number(value.slice(8))}</strong>{value===currentDay&&<small>Hoje</small>}</button>)}</div>
    </div>
    <section className="ag-public-times" aria-busy={loading}>
     <header className="ag-public-step-head"><h2><span>2</span>Escolha o horário</h2><p>{dateText(day,{weekday:'long',day:'numeric',month:'long'})}</p></header>
     {loading?<p className="ag-public-empty" role="status">Consultando horários disponíveis…</p>:!validSlots.length?
      <div className="ag-public-empty"><CalendarCheck size={24}/><p>Nenhum horário livre nesta data.</p></div>:
      groups.map(group=>{
       const options=validSlots.filter(option=>{const hour=Number(option.label.slice(0,2));return hour>=group.from&&hour<group.to;});
       return options.length>0&&<div className="ag-public-period" key={group.title}><h3>{group.title}</h3><div>
        {options.map(option=><button type="button" className="ag-button" key={option.startAt} disabled={busy}
         aria-pressed={slot===option.startAt} onClick={()=>setStart(option.startAt)}><Clock size={13}/>{option.label}</button>)}
       </div></div>;
      })}
    </section>
    {slot&&<div className="ag-public-details">
     <header className="ag-public-step-head"><h2><span>3</span>{manage?'Confirme a mudança':'Seus dados'}</h2><p>{agendaTime(slot)} · Brasília</p></header>
     <form onSubmit={submit}><fieldset disabled={busy} className="plain-fieldset">
      {manage?<p className="ag-booking-change-note">O horário atual fica reservado até a troca ser confirmada.</p>:<>
       <div className="ag-public-fields">{fields.map(({key,label,...attributes})=><label key={key}>{label}
        <input {...attributes} value={guest[key]} onChange={event=>setGuest({...guest,[key]:event.target.value})}/></label>)}</div>
       <details><summary>Adicionar observações</summary><label>Observações<textarea rows={3} maxLength={2000}
        value={guest.notes} onChange={event=>setGuest({...guest,notes:event.target.value})}/></label></details>
      </>}
      <button className="ag-button ag-primary" disabled={busy}>{busy?'Confirmando…':(manage?'Remarcar para ':'Confirmar às ')+agendaTime(slot)}</button>
     </fieldset></form>
     {!manage&&<p className="ag-public-privacy">Seus dados serão usados pela agência para organizar esta reunião.</p>}
    </div>}
   </>}
   {error&&<p className="error" role="alert">{error}</p>}
  </div>
 </section>
 {cancel&&<ConfirmAction title="Cancelar reserva?" message={<>O horário de {reservation&&dateText(agendaDay(reservation.startAt),{dateStyle:'long'})}, às {reservation&&agendaTime(reservation.startAt)}, será liberado na agenda.</>}
  confirmLabel="Cancelar reserva" cancelLabel="Manter reserva" onClose={()=>setCancel(false)} onConfirm={async()=>{
   try{await edit('cancel');}
   catch(failure){if(failure instanceof ApiError&&failure.status===409){
    const snapshot=await api<PublicSchedule>(urlForDay).catch(()=>null);
    if(snapshot)setState(snapshot);
   }throw failure;}
  }}/>}
 </main>;
}

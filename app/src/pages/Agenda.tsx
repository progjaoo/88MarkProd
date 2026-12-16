import {useLayoutEffect,useRef,useState} from 'react';
import {Link,useLocation,useNavigate,useSearchParams} from 'react-router-dom';
import {CalendarDays,CalendarCheck,ChevronLeft,ChevronRight,Plus,Clock,User,Building2,List,Check,Trash2,Download,CalendarHeart,ListFilter} from 'lucide-react';
import {useData,byKey,editable,type Item} from '../lib/data';
import {RecordModal} from './ModulePage';
import {useAuth} from '../lib/session';
import {api,json,today,localDateTime,downloadCsv} from '../lib/api';
import {agendaDay,agendaTime,addDays,monthDays,occurrence,datesForDays,agendaScopeFromSearch} from '../../../shared/agenda.js';
import {normalizeCreationDefaults,resolveCreationPeople} from '../../../shared/creationDefaults.js';
import Modal from '../components/Modal';
import DatePicker from '../components/DatePicker';
import TimePicker from '../components/TimePicker';
import ConfirmAction from '../components/ConfirmAction';
import AgendaSpecialDates from '../components/AgendaSpecialDates';
import {ActionMenu,SelectMenu,MultiSelectMenu} from '../components/ReferenceUI';
import {ActivityIconPicker} from '../components/activityIcons';
import Availability from '../components/AgendaAvailability';
import {GoogleAgendaDialog} from '../components/GoogleConnections';
import {GoogleAgendaControls,GoogleAgendaNotices} from '../components/GoogleAgendaSource';
import {useGoogleAgenda,type GoogleAgendaItem} from '../lib/useGoogleAgenda';
import '../agenda.css';
import AgendaTimeGrid,{type GridEntry} from '../components/AgendaTimeGrid';
type EntryFields={key:string;day:string;time:string;endTime?:string;title:string;kind:string;done:boolean;owner:string;client?:string};
type Entry=EntryFields&{resource:'events'|'tasks'|'socialPosts'|'leads';item:Item};
type GoogleEntry=EntryFields&{resource:'google';external:GoogleAgendaItem};

const dateLabel=(day:string,options:Intl.DateTimeFormatOptions={day:'numeric',month:'long'})=>new Date(day+'T12:00:00Z').toLocaleDateString('pt-BR',{timeZone:'UTC',...options});
const week=(day:string)=>{const first=addDays(day,-new Date(day+'T12:00Z').getUTCDay());return Array.from({length:7},(_,i)=>addDays(first,i));};
const cap=(s:string)=>s.charAt(0).toUpperCase()+s.slice(1);
const modes=['Mês','Semana','Dia','Lista'];
export default function Agenda(){
 const data=useData(),navigate=useNavigate(),routeLocation=useLocation(),{user}=useAuth();const [params,setParams]=useSearchParams();const returnState={from:routeLocation.pathname+routeLocation.search};const date=/^\d{4}-\d{2}-\d{2}$/.test(params.get('data')||'')&&!Number.isNaN(Date.parse(params.get('data')+'T12:00Z'))?params.get('data')!:today();const mode=modes.includes(params.get('vista')||'')?params.get('vista')!:'Mês';const scope=agendaScopeFromSearch(params);const agency=scope==='agencia';const person=params.get('pessoa')||'';
 const [editing,setEditing]=useState<Partial<Item>|null>(null),[availability,setAvailability]=useState(false),[holidaysOpen,setHolidaysOpen]=useState(false),[filters,setFilters]=useState(false),[query,setQuery]=useState(''),[client,setClient]=useState(''),[error,setError]=useState('');const canEdit=data.canEditResource('events');
 const update=(values:Record<string,string>)=>setParams(previous=>{const next=new URLSearchParams(previous);Object.entries(values).forEach(([key,value])=>value?next.set(key,value):next.delete(key));return next;},{replace:true});
 const [holidayCursor,setHolidayCursor]=useState<{anchor:string;month:string}|null>(null);
 const [holidayBusy,setHolidayBusy]=useState(false),[confirmHolidayMonth,setConfirmHolidayMonth]=useState('');
 const holidaySummary=useRef<HTMLButtonElement>(null);
 const dayHeading=useRef<HTMLHeadingElement>(null);
 const focusDay=useRef('');
 useLayoutEffect(()=>{
  if(mode!=='Dia'||focusDay.current!==date)return;
  focusDay.current='';
  dayHeading.current?.focus({preventScroll:true});
  dayHeading.current?.scrollIntoView({block:'center'});
 },[date,mode]);
 const [socialItem,setSocialItem]=useState<Item|null>(null);
 const activeEditing=editing||data.records.events.find(item=>item.id===params.get('item'))||null;
 const days=mode==='Dia'||mode==='Semana'?week(date):monthDays(date);const periodDays=mode==='Dia'?[date]:mode==='Mês'||mode==='Lista'?days.filter((d:string)=>d.slice(0,7)===date.slice(0,7)):days;
 const [googleCalendar,setGoogleCalendar]=useState('');
 const google=useGoogleAgenda(!agency&&data.canResource('events'),days[0],addDays(days.at(-1)!,1),googleCalendar);
 const matchesPerson=(item:Item)=>{const ids=[item.ownerId,...(item.assignees||[])].filter(Boolean);return agency?(!person||person==='none'&&!ids.length||ids.includes(person)):ids.includes(user!.id)||!ids.length&&item.createdBy===user!.id;};
 const entries:Entry[]=[];
 for(const day of days){
  for(const item of data.records.events||[]){const hit=occurrence(item,day);if(hit)entries.push({key:`events:${item.id}:${day}`,day,time:item.specialDateKey?'':day===agendaDay(hit.startAt)?agendaTime(hit.startAt):'00:00',endTime:item.specialDateKey?undefined:agendaTime(hit.endAt),title:item.title,kind:item.specialDateKey?'Data comemorativa':'Atividade',done:item.status==='Concluída',owner:item.ownerId||item.createdBy,client:item.clientId,resource:'events',item});}
  for(const item of data.records.tasks||[]){if(item.status==='Arquivada')continue;for(const [field,kind] of [['dueDate','Demanda'],['scheduledAt','Publicação']]){if(item[field]&&(item[field].length===10?item[field]:agendaDay(item[field]))===day)entries.push({key:`tasks:${item.id}:${field}:${day}`,day,time:item[field].length>10?agendaTime(item[field]):'',title:item.title,kind,done:item.status==='Concluída',owner:item.ownerId||'',client:item.clientId,resource:'tasks',item});}}
  for(const item of data.records.socialPosts||[]){const at=item.scheduledAt||item.publishedDate;if(at&&item.status!=='Cancelado'&&(at.length===10?at:agendaDay(at))===day)entries.push({key:`social:${item.id}:${day}`,day,time:at.length>10?agendaTime(at):'',title:item.title,kind:'Publicação',done:item.status==='Publicado',owner:item.ownerId||'',client:item.clientId,resource:'socialPosts',item});}
  for(const item of data.records.leads||[]){if(item.dueDate===day&&!['Perdido','Arquivado'].includes(item.status))entries.push({key:`leads:${item.id}:${day}`,day,time:'',title:item.title,kind:'Negócio',done:item.status==='Fechado',owner:item.ownerId||'',client:item.clientId,resource:'leads',item});}
 }
 const localVisible=entries.filter(e=>(!agency||!e.item.specialDateKey)&&matchesPerson(e.resource==='events'?{...e.item,ownerId:e.owner}:e.item)&&(!client||e.client===client));
 const external:GoogleEntry[]=[];
 if(!agency&&!client&&google.result?.connected){
  for(const item of google.result.items){
   for(const day of days){
    const hit=item.allDay?null:occurrence({startAt:item.start,endAt:item.end,status:'Agendada'},day);
    const visibleOnDay=item.allDay?(item.kind==='task'?day===item.start:day>=item.start&&day<item.end):!!hit;
    if(visibleOnDay)external.push({
     key:`google:${item.kind}:${item.id}:${day}`,day,time:hit&&agendaDay(hit.startAt)===day?agendaTime(hit.startAt):'',
     endTime:hit&&agendaDay(hit.endAt)===day?agendaTime(hit.endAt):undefined,title:item.title,
     kind:item.kind==='task'?'Google Tasks':'Google Agenda',done:item.done,owner:user!.id,resource:'google',external:item
    });
   }
  }
 }
 const visible:(Entry|GoogleEntry)[]=[...localVisible,...external].filter(e=>!query||e.title.toLocaleLowerCase().includes(query.toLocaleLowerCase()))
  .sort((a,b)=>a.day.localeCompare(b.day)||a.time.localeCompare(b.time)||a.title.localeCompare(b.title));
 const inPeriod=visible.filter(e=>periodDays.includes(e.day));
 const localInPeriod=inPeriod.filter((entry):entry is Entry=>entry.resource!=='google');
 const done=localInPeriod.filter(e=>e.done).length,overdue=localInPeriod.filter(e=>!e.done&&!e.item.specialDateKey&&e.day<today()).length;
 const holidays=datesForDays([...new Set([...days,...monthDays(date)])],data.records.specialDates);const title=mode==='Dia'?cap(dateLabel(date,{weekday:'long',day:'numeric',month:'long'})):mode==='Semana'?`${Number(days[0].slice(-2))} a ${dateLabel(days[6])}`:cap(dateLabel(date,{month:'long',year:'numeric'}));
 const visibleMonth=date.slice(0,7);
 const holidayMonth=holidayCursor?.anchor===visibleMonth?holidayCursor.month:visibleMonth;
 const monthHolidays=holidayMonth===visibleMonth?holidays.filter(item=>item.date.startsWith(visibleMonth)):
  datesForDays(monthDays(holidayMonth+'-01').filter(day=>day.startsWith(holidayMonth)),data.records.specialDates);
 const dayHolidays=holidays.filter(item=>item.date===date);
 const addedHolidays=new Set<string>(data.records.events.filter(item=>item.specialDateKey&&item.createdBy===user?.id).map(item=>item.specialDateKey));
 const shiftHolidays=(step:number)=>{
  const next=new Date(holidayMonth+'-01T12:00Z');
  next.setUTCMonth(next.getUTCMonth()+step);
  if(next.getUTCFullYear()>=1000&&next.getUTCFullYear()<=9999)setHolidayCursor({anchor:visibleMonth,month:next.toISOString().slice(0,7)});
 };
 const updateHolidays=async(month:string,added:boolean,keys?:string[])=>{
  setHolidayBusy(true);setError('');
  try{
   await api('/agenda/special-dates',json('PUT',{month,added,keys}));
   await data.refresh();
   data.toast(added?'Datas adicionadas à sua agenda.':'Data retirada da sua agenda.');
  }finally{setHolidayBusy(false);}
 };
 const toggleHoliday=(key:string,added:boolean)=>void updateHolidays(holidayMonth,added,[key]).catch(failure=>setError((failure as Error).message));
 const revealHolidays=()=>{
  setHolidaysOpen(true);
  holidaySummary.current?.focus({preventScroll:true});
  holidaySummary.current?.scrollIntoView({block:'center'});
 };
 const shift=(n:number)=>{let target;if(mode==='Mês'||mode==='Lista'){const d=new Date(date+'T12:00Z');d.setUTCMonth(d.getUTCMonth()+n,1);target=d.toISOString().slice(0,10);}else target=addDays(date,n*(mode==='Semana'?7:1));update({data:target});};
 const openDay=(day:string)=>update({data:day,vista:'Dia'});const create=()=>{const configured=normalizeCreationDefaults(data.creationDefaults).ownerIds,activeIds=data.users.filter((u:any)=>u.active).map((u:any)=>u.id),people=resolveCreationPeople(configured,user!.id,activeIds);setEditing({startAt:date+'T09:00:00-03:00',endAt:date+'T09:30:00-03:00',scope:'Pessoal',ownerId:people[0]||'',assignees:people.slice(1),recurrence:'Nenhuma',status:'Agendada'});};
 const openHolidayDay=(day:string)=>{
  if(day===date&&mode==='Dia'){
   dayHeading.current?.focus({preventScroll:true});
   dayHeading.current?.scrollIntoView({block:'center'});
  }else{
   focusDay.current=day;
   openDay(day);
  }
 };
 const complete=async(entry:Entry)=>{try{setError('');await data.save('events',{...editable(byKey.events,entry.item),status:entry.done?'Agendada':'Concluída'},entry.item.id,entry.item.version);}catch(e){setError((e as Error).message);}};
 const renderGoogleEntry=(entry:GoogleEntry,compact:boolean)=>{
  const label=entry.external.kind==='task'?(entry.done?'Google Tasks · Concluída':'Google Tasks'):'Google Agenda';
  return <article key={entry.key} className={`ag-entry ag-kind-google ${compact?'ag-compact':''} ${entry.done?'ag-done':''}`}>
   <div className="ag-entry-body">
    {entry.external.url?<a href={entry.external.url} target="_blank" rel="noreferrer"><strong>{entry.title}</strong></a>:<strong>{entry.title}</strong>}
    <small>{label}</small>
   </div>
   {entry.time?<time>{entry.time}{!compact&&entry.endTime?' – '+entry.endTime:''}</time>:!compact&&entry.external.kind==='event'&&entry.external.allDay?<small>Dia inteiro</small>:null}
  </article>;
 };
 const openGridEntry=(e:GridEntry)=>{const entry=e as Entry|GoogleEntry;if(entry.resource==='google')return;if(entry.resource==='events')setEditing(entry.item);else if(entry.resource==='socialPosts')setSocialItem(entry.item);else navigate('/app/'+byKey[entry.resource].path+'?item='+entry.item.id,{state:returnState});};
 // Arrastar na grade: mantém a duração, grava início/fim no fuso de São Paulo (UTC-3) e mostra o erro sem mudar a tela se falhar.
 const moveGridEntry=async(e:GridEntry,day:string,startMin:number)=>{const it=e.item;const dur=Date.parse(it.endAt)-Date.parse(it.startAt);const start=new Date(`${day}T${String(Math.floor(startMin/60)).padStart(2,'0')}:${String(startMin%60).padStart(2,'0')}:00-03:00`);
  try{await data.save('events',{...editable(byKey.events,it),startAt:start.toISOString(),endAt:new Date(start.getTime()+dur).toISOString()},it.id,it.version);data.toast(`${it.title} movida para ${dateLabel(day)} às ${agendaTime(start.toISOString())}.`);}
  catch(err){data.toast('Não foi possível mover a atividade: '+(err as Error).message);}};
 const renderEntry=(entry:Entry|GoogleEntry,compact=false)=>entry.resource==='google'?renderGoogleEntry(entry,compact):entry.item.specialDateKey?
  <article className={'ag-entry ag-kind-special-date '+(compact?'ag-compact':'')} key={entry.key}>
   <CalendarHeart size={compact?12:16} aria-hidden="true"/>
   <button type="button" className="ag-entry-body" onClick={()=>setEditing(entry.item)}><strong>{entry.title}</strong>{!compact&&<small>Data comemorativa · Dia inteiro</small>}</button>
  </article>:<article className={`ag-entry ag-kind-${entry.resource} ${entry.done?'ag-done':''} ${!entry.done&&entry.day<today()?'ag-overdue':''} ${compact?'ag-compact':''}`} key={entry.key}>{entry.resource==='events'?<><button className="ag-check" disabled={!canEdit} aria-label={`${entry.done?'Reabrir':'Concluir'} ${entry.title}`} onClick={()=>void complete(entry)}>{entry.done&&<Check size={13}/>}</button><button className="ag-entry-body" onClick={()=>setEditing(entry.item)}><strong>{entry.title}</strong>{!compact&&<small>{data.records.clients.find(c=>c.id===entry.client)?.title||'Sem cliente'} · {entry.kind}</small>}</button></>:entry.resource==='socialPosts'?<button type="button" className="ag-entry-body" onClick={()=>setSocialItem(entry.item)}><strong>{entry.title}</strong>{!compact&&<small>{data.records.clients.find(c=>c.id===entry.client)?.title||'Sem cliente'} · {entry.kind}</small>}</button>:<Link className="ag-entry-body" to={'/app/'+byKey[entry.resource].path+'?item='+entry.item.id} state={returnState}><strong>{entry.title}</strong>{!compact&&<small>{data.records.clients.find(c=>c.id===entry.client)?.title||'Sem cliente'} · {entry.kind}</small>}</Link>}{entry.time&&<time>{entry.time}{!compact&&entry.endTime?' – '+entry.endTime:''}</time>}{!compact&&<span className="ag-owner">{data.users.find(u=>u.id===entry.owner)?.name||'Sem responsável'}</span>}</article>;
 if(!data.canResource('events'))return <div className="empty"><h1>Agenda</h1><p>Acesso não liberado para seu perfil.</p></div>;
// Cabeçalho na ordem da referência: título e visualizações; depois escopo, Google Agenda, Disponibilidade e Nova atividade.
 return <div className="ag-page"><header className="ag-header ag-header-ref"><h1><CalendarDays/>Agenda</h1><div className="ag-segments" aria-label="Visualização da agenda">{modes.map((m,i)=><button key={m} aria-pressed={mode===m} onClick={()=>update({vista:m})}>{i===0?<CalendarDays size={14}/>:i===3?<List size={14}/>:<Clock size={14}/>}<span>{m}</span></button>)}</div></header>
 <div className="ag-controls-row"><div className="ag-segments" aria-label="Escopo da agenda"><button aria-pressed={scope==='pessoal'} onClick={()=>update({escopo:'pessoal',pessoa:''})}><User size={14}/>Minha agenda</button><button aria-pressed={agency} onClick={()=>update({escopo:'agencia'})}><Building2 size={14}/>Agência</button></div>{!agency&&<GoogleAgendaControls source={google} onCalendar={setGoogleCalendar} onManage={()=>update({googleAgenda:'1',google:''})}/>}<button className="ag-button" onClick={()=>setAvailability(true)}><CalendarCheck size={16}/>Disponibilidade</button></div>
 <div className="ag-actions-row">{canEdit&&<button className="ag-button ag-primary" onClick={create}><Plus size={17}/>Nova atividade</button>}<ActionMenu label="Mais opções da agenda" items={[
  {label:'Google Agenda',icon:<CalendarDays size={16}/>,onClick:()=>update({googleAgenda:'1',google:''})},
  {label:'Datas comemorativas',icon:<CalendarHeart size={16}/>,onClick:revealHolidays},
  {label:filters?'Ocultar busca':'Buscar na agenda',icon:<ListFilter size={16}/>,onClick:()=>setFilters(!filters)},
  {label:'Exportar agenda (.csv)',icon:<Download size={16}/>,onClick:()=>downloadCsv('agenda.csv',[['Data','Horário','Título','Tipo','Concluído'],...localInPeriod.map(e=>[e.day,e.time,e.title,e.kind,e.done?'Sim':'Não'])])},
  {label:'Exportar calendário (.ics)',icon:<Download size={16}/>,onClick:()=>exportICS(localInPeriod)}
 ]}/></div>
 {!agency&&<GoogleAgendaNotices source={google}/>}
 <div className="ag-toolbar"><div className="ag-navigation"><button className="ag-icon" aria-label="Anterior" onClick={()=>shift(-1)}><ChevronLeft size={18}/></button><button className="ag-icon" aria-label="Próximo" onClick={()=>shift(1)}><ChevronRight size={18}/></button><h2>{title}</h2><button className="ag-button" disabled={date===today()} onClick={()=>update({data:today()})}>Hoje</button></div></div>

 <div className="ag-filters">{agency&&<SelectMenu label="Filtrar por pessoa" value={person} options={[{value:'',label:'Todas as pessoas'},{value:'none',label:'Sem responsável'},...data.users.filter(u=>u.active).map(u=>({value:u.id,label:u.name}))]} onChange={v=>update({pessoa:v})}/>}<SelectMenu label="Filtrar por cliente" value={client} options={[{value:'',label:'Todos os clientes'},...data.records.clients.map(c=>({value:c.id,label:c.title}))]} onChange={setClient}/>{filters&&<input aria-label="Buscar na agenda" placeholder="Buscar na agenda…" value={query} onChange={e=>setQuery(e.target.value)}/>}</div>
 {error&&<p className="error" role="alert">{error}</p>}
 {mode!=='Dia'&&<section className="ag-summary" aria-label="Resumo do período"><div><small>Concluídos</small><strong>{done}/{localInPeriod.length}</strong><progress max={localInPeriod.length||1} value={done} aria-label="Progresso do período"/></div><div><small>Atrasados</small><strong>{overdue}</strong></div>{inPeriod.length>0&&<div className="ag-kind-counts">{['Atividade','Demanda','Publicação','Negócio','Google Agenda','Google Tasks'].filter(kind=>inPeriod.some(e=>e.kind===kind)).map(kind=><span key={kind}>{kind}<b>{inPeriod.filter(e=>e.kind===kind).length}</b></span>)}</div>}</section>}
 {mode==='Mês'&&<section className="ag-calendar" aria-label={title}><div className="ag-weekdays">{['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'].map(d=><span key={d}>{d}</span>)}</div><div className="ag-month-grid">{days.map((day:string)=>{const items=visible.filter(e=>e.day===day),dates=holidays.filter(h=>h.date===day);return <div key={day} className={`ag-cell ${day===today()?'ag-today':''} ${day.slice(0,7)!==date.slice(0,7)?'ag-outside':''} ${new Date(day+'T12:00Z').getUTCDay()%6===0?'ag-weekend':''}`}><button className="ag-cell-open" aria-label={`Abrir o dia ${dateLabel(day)}${items.length?', '+items.length+(items.length===1?' item':' itens'):''}`} onClick={()=>openDay(day)}><span>{Number(day.slice(-2))}</span>{dates.length>0&&<CalendarCheck size={13} className="ag-holiday-icon" aria-label={dates.map(h=>h.title).join(', ')} />}</button><div className="ag-cell-items">{items.slice(0,3).map(e=>renderEntry(e,true))}{items.length>3&&<button className="ag-more" onClick={()=>openDay(day)}>+{items.length-3} itens</button>}</div></div>;})}</div><ul className="ag-legend"><li><i className="ag-red"/>Atrasado</li><li><i className="ag-pink"/>Data comemorativa</li>{visible.length>0&&<><li><i className="ag-purple"/>Atividade</li><li><i className="ag-blue"/>Demanda / publicação</li></>}</ul></section>}
 {mode==='Semana'&&<AgendaTimeGrid days={days} entries={visible.filter(e=>(days).includes(e.day)) as GridEntry[]} canMove={e=>canEdit&&e.resource==='events'&&!e.item?.specialDateKey&&!['Semanal','Mensal'].includes(e.item?.recurrence)&&agendaDay(e.item?.startAt)===e.day} onOpen={openGridEntry} onMove={moveGridEntry}/>}
 {mode==='Lista'&&<section className="ag-list">{periodDays.filter(day=>visible.some(e=>e.day===day)).map(day=><section className="ag-list-day" key={day}><button className="ag-list-date" onClick={()=>openDay(day)}><strong>{Number(day.slice(-2))}</strong>{cap(dateLabel(day,{weekday:'short',month:'short'}))}</button><div>{visible.filter(e=>e.day===day).map(e=>renderEntry(e))}</div></section>)}{!inPeriod.length&&<div className="ag-empty"><CalendarDays size={32}/><h3>Nada marcado neste mês</h3><p>Demandas, publicações, reuniões e negócios com data aparecem aqui.</p></div>}</section>}
 {mode==='Dia'&&<>{dayHolidays.length>0&&<ul className="ag-day-holidays" aria-label="Datas comemorativas do dia">{dayHolidays.map(item=><li key={item.record?.id??item.title}><CalendarHeart size={15} aria-hidden="true"/>{item.title}</li>)}</ul>}<AgendaTimeGrid days={[date]} entries={visible.filter(e=>([date]).includes(e.day)) as GridEntry[]} canMove={e=>canEdit&&e.resource==='events'&&!e.item?.specialDateKey&&!['Semanal','Mensal'].includes(e.item?.recurrence)&&agendaDay(e.item?.startAt)===e.day} onOpen={openGridEntry} onMove={moveGridEntry}/></>}
 {params.get('googleAgenda')==='1'&&<GoogleAgendaDialog result={params.get('google')} onClose={()=>update({googleAgenda:'',google:''})} onChange={google.refresh}/>}
 <AgendaSpecialDates month={holidayMonth} dates={monthHolidays} canManage={data.canCapability('holidays')}
  canAdd={canEdit&&!agency} busy={holidayBusy} added={addedHolidays} onShift={shiftHolidays} onAdd={toggleHoliday}
  onAddMonth={()=>setConfirmHolidayMonth(holidayMonth)}
  open={holidaysOpen} onToggle={()=>setHolidaysOpen(!holidaysOpen)} onDay={openHolidayDay} summaryRef={holidaySummary}/>
 {confirmHolidayMonth&&<ConfirmAction title="Adicionar datas do mês?" message="As datas serão incluídas em Minha agenda como lembretes de dia inteiro." confirmLabel="Adicionar datas" danger={false}
  onClose={()=>setConfirmHolidayMonth('')} onConfirm={async()=>{await updateHolidays(confirmHolidayMonth,true);setConfirmHolidayMonth('');}}/>}
 <p className="ag-timezone">Fuso: America/Sao_Paulo (Brasília)</p>
 {socialItem&&<RecordModal key={socialItem.id} mod={byKey.socialPosts} initial={socialItem} onClose={()=>setSocialItem(null)}/>}
 {activeEditing&&(activeEditing.specialDateKey?<SpecialDateDetails item={activeEditing as Item} onClose={()=>{setEditing(null);update({item:''});}}/>:<ActivityEditor key={activeEditing.id||activeEditing.startAt} initial={activeEditing} onClose={()=>{setEditing(null);update({item:''});}}/>)}{availability&&<Availability onClose={()=>setAvailability(false)}/>}</div>;
}
function ActivityEditor({initial,onClose}:{initial:Partial<Item>;onClose:()=>void}){
 const data=useData(),{user}=useAuth();const [value,setValue]=useState({...initial,title:initial.title||'',description:initial.description||'',clientId:initial.clientId||'',ownerId:initial.ownerId||user!.id,startAt:localDateTime(initial.startAt||''),endAt:localDateTime(initial.endAt||''),status:initial.status||'Agendada',scope:initial.scope||'Pessoal',recurrence:initial.recurrence||'Nenhuma',repeatUntil:initial.repeatUntil||'',location:initial.location||'',icon:initial.icon||'',clientIds:initial.clientIds?.length?initial.clientIds:(initial.clientId?[initial.clientId]:[]),assignees:Array.isArray(initial.assignees)?initial.assignees:[],guests:initial.guests||[]}),[guestDraft,setGuestDraft]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[deleting,setDeleting]=useState(false);const set=(k:string,v:string)=>setValue(x=>({...x,[k]:v}));const canEdit=data.canEditResource('events');
 const [googleConfirm,setGoogleConfirm]=useState(false),[googleUrl,setGoogleUrl]=useState('');
 const syncGoogle=async()=>{
  const result=await api<{url?:string}>('/integrations/google/calendar/events/'+initial.id,json('POST'));
  setGoogleUrl(result.url||'');
  setGoogleConfirm(false);
  data.toast('Atividade enviada ao Google Agenda.');
 };
 const addGuests=(text=guestDraft)=>{const list=text.split(/[\s,;]+/).map(x=>x.trim().toLowerCase()).filter(Boolean);if(!list.length)return;const bad=list.filter(x=>!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x));if(bad.length){setError('E-mail inválido: '+bad.join(', '));return;}setError('');setValue(v=>({...v,guests:[...new Set([...v.guests,...list])].slice(0,50)}));setGuestDraft('');};
 const submit=async(e:React.FormEvent)=>{e.preventDefault();setError('');if(value.endAt<=value.startAt){setError('O fim deve ser posterior ao início.');return;}setBusy(true);try{await data.save('events',{...editable(byKey.events,value),startAt:value.startAt+':00-03:00',endAt:value.endAt+':00-03:00'},initial.id,initial.version);onClose();}catch(e){setError((e as Error).message);}finally{setBusy(false);}};
 return <Modal title={initial.id?<>Editar <span className="title-accent">atividade</span></>:<>Nova <span className="title-accent">atividade</span></>} ariaLabel={initial.id?'Editar atividade':'Nova atividade'} className="ag-activity-modal" onClose={onClose}><form className="ag-activity-form" onSubmit={submit}><div className="ag-activity-scroll"><fieldset disabled={busy||!canEdit} className="plain-fieldset"><label>Título<input data-autofocus required maxLength={500} placeholder="Ex: Reunião de alinhamento, Gravação, Call com fornecedor..." value={value.title} onChange={e=>set('title',e.target.value)}/></label><ActivityIconPicker value={value.icon} onChange={v=>set('icon',v)} disabled={busy||!canEdit}/><label>Descrição<textarea rows={3} value={value.description} onChange={e=>set('description',e.target.value)}/><small className="ag-hint">Opcional</small></label><div className="form-grid ag-when-grid"><label>Dia<DatePicker label="Dia" required value={value.startAt.slice(0,10)} onChange={day=>{if(day)setValue(v=>({...v,startAt:day+'T'+v.startAt.slice(11),endAt:day+'T'+v.endAt.slice(11)}));}}/></label><label>Início<TimePicker label="Início" value={value.startAt.slice(11,16)} onChange={t=>set('startAt',value.startAt.slice(0,10)+'T'+(t||'00:00'))}/></label><label>Fim<TimePicker label="Fim" value={value.endAt.slice(11,16)} onChange={t=>set('endAt',value.endAt.slice(0,10)+'T'+(t||'00:00'))}/></label></div><div className="ag-repeat-card"><span className="field-label">Repetir</span><SelectMenu label="Repetir" value={value.recurrence} options={[{value:'Nenhuma',label:'Não se repete'},{value:'Semanal',label:'Toda semana'},{value:'Mensal',label:'Todo mês'}]} onChange={v=>set('recurrence',v)} disabled={busy||!canEdit}/>{value.recurrence!=='Nenhuma'&&<label>Repetir até<DatePicker label="Repetir até" value={value.repeatUntil} onChange={v=>set('repeatUntil',v)}/></label>}</div><div className="ag-field"><span className="field-label">Clientes</span><MultiSelectMenu label="Escolher cliente" value={value.clientIds} options={data.records.clients.map(c=>({value:c.id,label:c.title}))} onChange={ids=>setValue(v=>({...v,clientIds:ids,clientId:ids[0]||''}))} disabled={busy||!canEdit}/></div>
 <div className="ag-field ag-team"><span className="field-label">Equipe</span><div className="ag-team-box">{value.assignees.map((id:string)=>{const u=data.users.find(x=>x.id===id);return <span key={id}><i aria-hidden="true">{(u?.name||'?').slice(0,1).toUpperCase()}</i>{u?.name||'Pessoa removida'}<button type="button" aria-label={'Remover '+(u?.name||'pessoa')+' da equipe'} disabled={busy||!canEdit} onClick={()=>setValue(v=>({...v,assignees:v.assignees.filter((x:string)=>x!==id)}))}>×</button></span>;})}{data.users.some(u=>u.active&&u.id!==value.ownerId&&!value.assignees.includes(u.id))&&<SelectMenu label="Adicionar pessoa à equipe" placeholder="Adicionar pessoa" value="" disabled={busy||!canEdit} onChange={id=>id&&setValue(v=>({...v,assignees:[...v.assignees,id]}))} options={data.users.filter(u=>u.active&&u.id!==value.ownerId&&!value.assignees.includes(u.id)).map(u=>({value:u.id,label:u.name}))}/>}</div><small className="ag-hint">A reunião entra na Agenda de quem você incluir.</small></div>
 <div className="ag-field ag-guests"><span className="field-label">Convidados por e-mail</span>{value.guests.length>0&&<div className="ag-guest-chips">{value.guests.map((g:string)=><span key={g}>{g}<button type="button" aria-label={'Remover '+g} disabled={busy||!canEdit} onClick={()=>setValue(v=>({...v,guests:v.guests.filter((x:string)=>x!==g)}))}>×</button></span>)}</div>}<input type="email" multiple aria-label="Convidados por e-mail" spellCheck={false} placeholder="nome@empresa.com.br" value={guestDraft} disabled={busy||!canEdit} onChange={e=>setGuestDraft(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'||e.key===','){e.preventDefault();addGuests();}}} onPaste={e=>{const text=e.clipboardData.getData('text');if(/[s,;]/.test(text.trim())){e.preventDefault();addGuests(guestDraft+' '+text);}}} onBlur={()=>addGuests()}/><small className="ag-hint">Digite o e-mail e aperte Enter. Pode colar vários de uma vez.</small><p className="ag-guest-note">Os convidados ficam registrados na atividade e nenhum e-mail sai do 88MarkPro. Quem está na Equipe vê a atividade na própria Agenda e no Meu Dia.</p></div>
 <label>Endereço<input placeholder="Rua, número, bairro, cidade" maxLength={500} value={value.location} onChange={e=>set('location',e.target.value)}/><small className="ag-hint">Para reunião presencial</small></label><details><summary>Responsável, visibilidade e prazo da repetição</summary><div className="form-grid"><label>Responsável<SelectMenu label="Responsável" value={value.ownerId} options={data.users.filter(u=>u.active).map(u=>({value:u.id,label:u.name}))} onChange={v=>set('ownerId',v)}/></label><label>Visibilidade<SelectMenu label="Visibilidade" value={value.scope} options={[{value:'Pessoal',label:'Pessoal'},{value:'Equipe',label:'Equipe'}]} onChange={v=>set('scope',v)}/></label><label>Dia final<DatePicker label="Dia final" required value={value.endAt.slice(0,10)} onChange={day=>set('endAt',(day||'')+'T'+value.endAt.slice(11))}/></label><label>Status<SelectMenu label="Status" value={value.status} options={[{value:'Agendada',label:'Agendada'},{value:'Concluída',label:'Concluída'},{value:'Cancelada',label:'Cancelada'}]} onChange={v=>set('status',v)}/></label></div></details></fieldset></div>{error&&<p role="alert" className="error ag-activity-error">{error}</p>}{googleUrl&&<p><a href={googleUrl} target="_blank" rel="noreferrer">Abrir no Google Agenda</a></p>}<div className="ag-form-actions">{initial.id&&canEdit&&initial.status!=='Cancelada'&&(!initial.recurrence||initial.recurrence==='Nenhuma')&&<button type="button" className="ag-button" disabled={busy||deleting} onClick={()=>setGoogleConfirm(true)}>Enviar ao Google Agenda</button>}{initial.id&&canEdit&&<button type="button" className="ag-icon danger" aria-label="Excluir atividade" onClick={()=>setDeleting(true)}><Trash2 size={18}/></button>}<button type="button" className="ag-button" onClick={onClose}>Cancelar</button>{canEdit&&<button disabled={busy} className="ag-button ag-primary">{busy?'Salvando…':initial.id?'Salvar alterações':'Criar'}</button>}</div></form>{googleConfirm&&<ConfirmAction title="Enviar atividade ao Google Agenda?" message="O calendário principal receberá o título, as datas e o local da última versão salva. O Google não enviará convites." confirmLabel="Enviar ao Google" danger={false} onClose={()=>setGoogleConfirm(false)} onConfirm={syncGoogle}/>} {deleting&&<section className="delete-confirm"><p>Excluir esta atividade{value.recurrence!=='Nenhuma'?' e todas as suas repetições':''}?</p><button className="ag-button" onClick={()=>setDeleting(false)}>Voltar</button><button disabled={busy} className="ag-button danger" onClick={async()=>{setBusy(true);try{await data.remove('events',initial as Item);onClose();}catch(e){setError((e as Error).message);}finally{setBusy(false);}}}>Confirmar exclusão</button></section>}</Modal>;
}
function SpecialDateDetails({item,onClose}:{item:Item;onClose:()=>void}){
 const data=useData();
 const [remove,setRemove]=useState(false);
 return <>
  <Modal title={item.title} onClose={onClose}>
   <p><CalendarHeart size={15}/> {dateLabel(agendaDay(item.startAt))} · Dia inteiro</p>
   {item.description&&<p>{item.description}</p>}
   <footer className="ref-modal-footer">
    <button type="button" className="btn" onClick={onClose}>Fechar</button>
    {data.canEditResource('events')&&<button type="button" className="btn danger" onClick={()=>setRemove(true)}>Retirar da minha agenda</button>}
   </footer>
  </Modal>
  {remove&&<ConfirmAction title="Retirar data da agenda?" message={item.title} confirmLabel="Retirar data" onClose={()=>setRemove(false)}
   onConfirm={async()=>{await data.remove('events',item);onClose();}}/>}
 </>;
}
function exportICS(entries:Entry[]){
 const escape=(s:string)=>s.replaceAll('\\','\\\\').replaceAll('\n','\\n').replaceAll(',','\\,').replaceAll(';','\\;');
 const stamp=(value:string)=>new Date(value).toISOString().replaceAll('-','').replaceAll(':','').replace(/\.\d{3}/,'');
 const seen=new Set<string>();
 const events=entries.flatMap(e=>{
  const hit=e.resource==='events'?occurrence(e.item,e.day):null;
  const key=`${e.resource}:${e.item.id}:${hit?.startAt||e.day}`;if(seen.has(key))return [];seen.add(key);
  const start=hit?.startAt||`${e.day}T${e.time||'09:00'}:00-03:00`;
  const end=hit?.endAt||new Date(Date.parse(start)+1800000).toISOString();
  const dates=e.time?[`DTSTART:${stamp(start)}`,`DTEND:${stamp(end)}`]:[`DTSTART;VALUE=DATE:${e.day.replaceAll('-','')}`,`DTEND;VALUE=DATE:${addDays(e.day,1).replaceAll('-','')}`];
  return ['BEGIN:VEVENT',`UID:${key}@marketing88pro`,`DTSTAMP:${stamp(new Date().toISOString())}`,...dates,`SUMMARY:${escape(e.title)}`,'END:VEVENT'];
 });
 const text=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//88MarkPro//Agenda//PT-BR',...events,'END:VCALENDAR'].join('\r\n');
 const url=URL.createObjectURL(new Blob([text],{type:'text/calendar;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='agenda.ics';a.click();URL.revokeObjectURL(url);
}

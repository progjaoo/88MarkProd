import {useState} from 'react';
import {CalendarClock,ChevronLeft,ChevronRight,FileText,Link2,Paperclip,Pencil} from 'lucide-react';
import type {Item} from '../lib/data';
import {dateLabel,dayOf,today} from '../lib/api';
import {addDays,monthDays} from '../../../shared/agenda.js';
import {ClientAvatar} from './ClientEditor';
import {ActionMenu} from './ReferenceUI';
import {demandStatuses,type DemandApprovalRow,type DemandView} from '../lib/demandApproval';

type RowProps={row:DemandApprovalRow;client?:Item;workType?:string;onOpen:()=>void;onEdit?:()=>void;onCopy?:()=>void};
const dayLabel=new Intl.DateTimeFormat('pt-BR',{day:'numeric',month:'long',timeZone:'UTC'});
const monthLabel=new Intl.DateTimeFormat('pt-BR',{month:'long',year:'numeric',timeZone:'UTC'});
const onCalendar=(row:DemandApprovalRow)=>row.snapshot.dueDate||row.snapshot.startDate||dayOf(row.createdAt);
const dayStamp=(date:string)=>Date.parse(date+'T12:00Z');
const dateAt=(stamp:number)=>new Date(stamp).toISOString().slice(0,10);
const statusOf=(status:string)=>demandStatuses.find(item=>item.value===status);

export function DemandApprovalBadge({status}:{status:string}){
 const state=statusOf(status);
 if(!state)return <span className="demand-approval-badge">{status}</span>;
 const {Icon,tone,label}=state;
 const singular=state.value==='Aprovado'?'Aprovada':state.value==='Reprovado'?'Reprovada':label;
 return <span className="demand-approval-badge" data-tone={tone}><Icon size={14} aria-hidden="true"/>{singular}</span>;
}

function DemandCard({row,client,workType,onOpen,onEdit,onCopy}:RowProps){
 const title=row.snapshot.title,attachments=(row.snapshot.files?.length||0)+(row.snapshot.links?.length||0);
 return <article className="demand-approval-card">
  <header>
   <span className="demand-approval-record-icon"><FileText size={16} aria-hidden="true"/></span>
   <button className="demand-approval-title" type="button" onClick={onOpen}>{title}</button>
   {(onEdit||onCopy)&&<ActionMenu label={'Ações de '+title} items={[
    {label:'Abrir revisão',icon:<FileText size={15}/>,onClick:onOpen},
    ...(onEdit?[{label:'Editar demanda',icon:<Pencil size={15}/>,onClick:onEdit}]:[]),
    ...(onCopy?[{label:'Copiar link de revisão',icon:<Link2 size={15}/>,onClick:onCopy}]:[])
   ]}/>}
  </header>
  <div className="demand-approval-owner">{client&&<span aria-hidden="true"><ClientAvatar client={client}/></span>}
   <span>{client?.title||'Sem cliente'}</span>{workType&&<span className="demand-approval-type">{workType}</span>}
  </div>
  <footer>
   <DemandApprovalBadge status={row.status}/>
   <span><CalendarClock size={13} aria-hidden="true"/>{row.snapshot.dueDate?'Prazo '+dateLabel(row.snapshot.dueDate):'Enviada '+dateLabel(dayOf(row.createdAt))}</span>
   {attachments>0&&<span aria-label={attachments+' anexos'}><Paperclip size={13} aria-hidden="true"/>{attachments}</span>}
  </footer>
 </article>;
}

export default function DemandApprovalViews({view,rows,clients,types,onOpen,onEdit,onCopy,canEdit}:{
 view:DemandView;rows:DemandApprovalRow[];clients:Item[];types:Item[];
 onOpen:(row:DemandApprovalRow)=>void;onEdit:(row:DemandApprovalRow)=>void;onCopy:(row:DemandApprovalRow)=>void;
 canEdit:(row:DemandApprovalRow)=>boolean;
}){
 const clientById=new Map(clients.map(client=>[client.id,client]));
 const typeById=new Map(types.map(type=>[type.id,type.title]));
 const render=(row:DemandApprovalRow)=><DemandCard key={row.id} row={row} client={clientById.get(row.snapshot.clientId||'')}
  workType={typeById.get(row.snapshot.workTypeId||'')} onOpen={()=>onOpen(row)}
  onEdit={canEdit(row)?()=>onEdit(row):undefined} onCopy={canEdit(row)?()=>onCopy(row):undefined}/>;
 if(view==='Quadro')return <div className="demand-approval-board" role="region" tabIndex={0} aria-label="Quadro de demandas para aprovação">
  {demandStatuses.map(({value,label,Icon,tone})=>{
   const lane=rows.filter(row=>row.status===value);
   return <section className="demand-approval-lane" data-tone={tone} key={value} aria-label={label}>
    <header><Icon size={17} aria-hidden="true"/><h2>{label}</h2><span>{lane.length}</span></header>
    <div className="demand-approval-lane-cards">{lane.length?lane.map(render):<p>Nenhuma demanda</p>}</div>
   </section>;
  })}
 </div>;
 if(view==='Calendário')return <DemandCalendar rows={rows} onOpen={onOpen} render={render}/>;
 if(view==='Gantt')return <DemandTimeline rows={rows} onOpen={onOpen}/>;
 return <section className={'demand-approval-collection '+(view==='Lista'?'is-list':'')} aria-label={view==='Aprovados'?'Demandas aprovadas':'Lista de demandas'}>
  {rows.map(render)}
 </section>;
}

function DemandCalendar({rows,onOpen,render}:{
 rows:DemandApprovalRow[];onOpen:(row:DemandApprovalRow)=>void;render:(row:DemandApprovalRow)=>React.ReactNode;
}){
 const [month,setMonth]=useState(()=>today().slice(0,7)),[selected,setSelected]=useState('');
 const anchor=month+'-01';
 const byDay=new Map<string,DemandApprovalRow[]>();
 for(const row of rows){const day=onCalendar(row);byDay.set(day,[...(byDay.get(day)||[]),row]);}
 function shift(step:number){
  const date=new Date(dayStamp(anchor));
  date.setUTCMonth(date.getUTCMonth()+step);
  setMonth(dateAt(date.getTime()).slice(0,7));setSelected('');
 }
 return <section className="demand-approval-calendar" aria-label="Calendário de aprovação">
  <header className="demand-calendar-heading">
   <h2>{monthLabel.format(new Date(dayStamp(anchor)))}</h2>
   <div className="row">
    <button type="button" className="icon-btn" aria-label="Mês anterior" onClick={()=>shift(-1)}><ChevronLeft size={17}/></button>
    <button type="button" className="btn" onClick={()=>{setMonth(today().slice(0,7));setSelected('');}}>Hoje</button>
    <button type="button" className="icon-btn" aria-label="Próximo mês" onClick={()=>shift(1)}><ChevronRight size={17}/></button>
   </div>
  </header>
  <div className="demand-calendar-grid">
   {['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'].map(label=><span className="demand-calendar-weekday" key={label}>{label}</span>)}
   {monthDays(anchor).map((day:string)=>{
    const items=byDay.get(day)||[];
    return <div className={'demand-calendar-day '+(day.startsWith(month)?'':'outside')} key={day} data-today={day===today()||undefined}>
     <button type="button" aria-label={dayLabel.format(new Date(dayStamp(day)))+' · '+items.length+' demandas'} aria-pressed={selected===day}
      onClick={()=>setSelected(selected===day?'':day)}>{Number(day.slice(-2))}{items.length>0&&<small>{items.length}</small>}</button>
     {items.slice(0,2).map(row=><button type="button" className="demand-calendar-preview" key={row.id} onClick={()=>onOpen(row)}>{row.snapshot.title}</button>)}
    </div>;
   })}
  </div>
  {selected&&<section className="demand-calendar-detail">
   <h3>{dayLabel.format(new Date(dayStamp(selected)))}</h3>
   {byDay.get(selected)?.map(render)||<p className="muted small">Nenhuma demanda neste dia.</p>}
  </section>}
 </section>;
}

function DemandTimeline({rows,onOpen}:{rows:DemandApprovalRow[];onOpen:(row:DemandApprovalRow)=>void}){
 const entries=rows.map(row=>{
  const fallback=onCalendar(row);
  const start=dayStamp(row.snapshot.startDate||fallback);
  const end=Math.max(start,dayStamp(row.snapshot.dueDate||fallback));
  return {row,start,end};
 }).sort((a,b)=>a.start-b.start);
 const min=entries[0].start,max=Math.max(...entries.map(item=>item.end),min);
 const total=dayStamp(addDays(dateAt(max),1))-min;
 return <section className="demand-approval-timeline" aria-label="Gantt de aprovação">
  <header><h2>Prazo das demandas</h2><p>{dateLabel(dateAt(min))} a {dateLabel(dateAt(max))}</p></header>
  <ul>{entries.map(({row,start,end})=><li key={row.id}>
   <button type="button" className="demand-approval-title" onClick={()=>onOpen(row)}>{row.snapshot.title}</button>
   <div className="demand-timeline-track" aria-label={dateLabel(dateAt(start))+' a '+dateLabel(dateAt(end))}>
    <span data-tone={statusOf(row.status)?.tone} style={{insetInlineStart:(start-min)/total*100+'%',
     width:(end-start+86400000)/total*100+'%'}}/>
   </div>
   <DemandApprovalBadge status={row.status}/>
  </li>)}</ul>
 </section>;
}

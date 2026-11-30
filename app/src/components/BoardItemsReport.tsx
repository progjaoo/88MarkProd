import {useState} from 'react';
import {ChevronLeft,ChevronRight,Download} from 'lucide-react';
import {dateLabel,dayOf,downloadCsv,today} from '../lib/api';
import {useData,type Item} from '../lib/data';
import Modal from './Modal';
import {SelectMenu} from './ReferenceUI';
import {deliveredTotals} from './DeliveredItems';

export default function BoardItemsReport({client:initialClient,onClose}:{client:string;onClose:()=>void}){
 const data=useData();
 const [client,setClient]=useState(initialClient);
 const [month,setMonth]=useState(today().slice(0,7));
 const monthDate=new Date(month+'-15T12:00:00Z');
 const monthLabel=new Intl.DateTimeFormat('pt-BR',{month:'long',year:'numeric',timeZone:'UTC'}).format(monthDate);
 const move=(direction:number)=>{
  const next=new Date(monthDate);
  next.setUTCMonth(next.getUTCMonth()+direction);
  setMonth(next.toISOString().slice(0,7));
 };
 const records=data.records.tasks.filter(item=>item.clientId&&(!client||client===item.clientId));
 const rows=records.map((item):Item&{referenceDate:string}=>({...item,referenceDate:item.scheduledAt?dayOf(item.scheduledAt):item.dueDate||dayOf(item.createdAt)}))
  .filter(item=>item.referenceDate.startsWith(month)).sort((a,b)=>a.referenceDate.localeCompare(b.referenceDate)||a.title.localeCompare(b.title,'pt-BR'));
 const clientName=(id?:string)=>data.records.clients.find(item=>item.id===id)?.title||'Cliente';
 const typeName=(id:string)=>(data.records.taskTypes||[]).find(t=>t.id===id)?.title||'Tipo removido';
 const totals=[...deliveredTotals(rows)].map(([id,n])=>({id,label:typeName(id),n})).sort((a,b)=>b.n-a.n||a.label.localeCompare(b.label,'pt-BR'));
 const pieces=(item:Item)=>(item.deliveredItems||[]).map((d:any)=>d.quantity+' '+typeName(d.workTypeId)).join(', ');
 return <Modal title="Itens por cliente" wide className="board-form-modal" onClose={onClose}>
  <div className="board-form">
   <div className="board-report-toolbar">
    <div className="board-report-period"><button type="button" className="icon-btn" aria-label="Mês anterior" onClick={()=>move(-1)}><ChevronLeft size={17}/></button>
     <strong>{monthLabel}</strong><button type="button" className="icon-btn" aria-label="Próximo mês" onClick={()=>move(1)}><ChevronRight size={17}/></button></div>
    <SelectMenu label="Cliente" searchable value={client} onChange={setClient} options={[{value:'',label:'Todos os clientes'},...data.records.clients.map(item=>({value:item.id,label:item.title}))]}/>
    <button type="button" className="btn" disabled={!rows.length} onClick={()=>downloadCsv(`itens-por-cliente-${month}.csv`,[
     ['Data','Cliente','Título','Tipo','Situação','Itens entregues'],...rows.map(item=>[dateLabel(item.referenceDate),clientName(item.clientId),item.title,item.kind||'Demanda',item.status,pieces(item)]),...(totals.length?[[],['Total por tipo','','','','',''],...totals.map(t=>['',client?clientName(client):'Todos os clientes',t.label,'','',String(t.n)])]:[])
    ])}><Download size={15}/>Baixar planilha</button>
   </div>
   <div className="board-report-totals" aria-label="Itens entregues no mês">{totals.length?totals.map(t=><span key={t.id}><strong>{t.n}</strong>{t.label}</span>):<small>Nenhum item entregue lançado neste mês.</small>}</div>
   {rows.length?<ul className="board-report-items">{rows.map(item=><li key={item.id}>
    <time dateTime={item.referenceDate}>{dateLabel(item.referenceDate)}</time><div><strong>{item.title}</strong><small>{clientName(item.clientId)}</small></div><span>{item.kind||'Demanda'} · {item.status}{pieces(item)&&<em>{pieces(item)}</em>}</span>
   </li>)}</ul>:<p className="demand-board-empty" role="status">Nenhum item de cliente neste mês.</p>}
  </div>
 </Modal>;
}

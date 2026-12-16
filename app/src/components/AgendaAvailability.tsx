import {useEffect,useState} from 'react';
import {Plus,X,Copy,ExternalLink,Link2,CalendarClock} from 'lucide-react';
import Modal from './Modal';
import TimePicker from './TimePicker';
import {useData} from '../lib/data';
import {api,json} from '../lib/api';
import '../agendaBooking.css';
type Window={day:number;start:string;end:string};
const names=['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'];
export default function AgendaAvailability({onClose}:{onClose:()=>void}){
 const data=useData();const [value,setValue]=useState<{enabled:boolean;version:number;windows:Window[];url:string}>({enabled:false,version:0,windows:[],url:''}),[loaded,setLoaded]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');const canEdit=data.canEditResource('events');
 const load=()=>api('/agenda/availability').then(v=>{setValue(v);setLoaded(true);setError('');}).catch(e=>setError(e.message));
 useEffect(()=>{let active=true;api('/agenda/availability').then(v=>{if(active){setValue(v);setLoaded(true);}}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[]);
 const change=(index:number,key:'start'|'end',next:string)=>setValue(v=>({...v,windows:v.windows.map((w,i)=>i===index?{...w,[key]:next}:w)}));
 const mins=(s:string)=>Number(s.slice(0,2))*60+Number(s.slice(3));
 const total=value.windows.reduce((sum,w)=>sum+Math.max(0,mins(w.end)-mins(w.start)),0);
 const add=(day:number)=>setValue(v=>{const last=v.windows.filter(w=>w.day===day).sort((a,b)=>a.end.localeCompare(b.end)).at(-1);const from=last&&last.end<'23:00'?last.end:'09:00';const to=String(Math.min(23,Number(from.slice(0,2))+1)).padStart(2,'0')+':'+from.slice(3);return {...v,windows:[...v.windows,{day,start:from,end:to}]};});
 const save=async()=>{setBusy(true);setError('');try{const out=await api('/agenda/availability',json('PUT',{enabled:value.enabled,version:value.version,windows:value.windows}));setValue(out);data.toast('Disponibilidade salva.');}catch(e){setError((e as Error).message);}finally{setBusy(false);}};
 return <Modal title="Configurar agenda" className="ag-availability-modal" onClose={onClose}><div className="ag-availability-reference">
 <section className="ag-availability-link-panel"><div className="row between"><div className="ag-availability-heading"><span className="ag-availability-icon"><Link2 size={16}/></span><div><h3>Link de agendamento</h3><p>Compartilhe sua agenda para receber uma reserva.</p></div></div><label className="ag-toggle"><input type="checkbox" role="switch" aria-label="Link de agendamento ativo" checked={value.enabled} disabled={!loaded||busy||!canEdit} onChange={e=>setValue(v=>({...v,enabled:e.target.checked}))}/></label></div>
 {value.url?<div className="ag-availability-link"><input readOnly aria-label="Link de agendamento" value={location.origin+value.url}/><button className="ag-button" aria-label="Copiar link de agendamento" onClick={()=>navigator.clipboard.writeText(location.origin+value.url).then(()=>data.toast('Link copiado.')).catch(()=>setError('Selecione e copie o endereço do link.'))}><Copy size={13}/>Copiar</button><a className="ag-button" href={value.url} target="_blank" rel="noreferrer"><ExternalLink size={13}/>Abrir</a></div>:<p className="ag-availability-link-hint">{loaded?'Ative e salve a disponibilidade para gerar seu link.':'Carregando disponibilidade…'}</p>}</section>
 <header className="ag-availability-week-heading"><div className="ag-availability-heading"><span className="ag-availability-icon"><CalendarClock size={16}/></span><div><h3>Horários da semana</h3><p>{total>0?`${Math.floor(total/60)}h${total%60?` ${total%60}min`:''} livres na semana`:'Defina os dias e períodos disponíveis'}</p></div></div><button className="ag-button" disabled={!loaded||!canEdit||busy} onClick={()=>setValue(v=>({...v,windows:[1,2,3,4,5].map(day=>({day,start:'09:00',end:'18:00'}))}))}>Seg a Sex, 9h às 18h</button></header>
 <fieldset disabled={!loaded||!canEdit||busy} className="plain-fieldset ag-availability-days">{[1,2,3,4,5,6,0].map(day=>{const active=value.windows.some(w=>w.day===day);return <section className={'ag-availability-row '+(!active?'is-unavailable':'')} key={day}><label className="ag-availability-day-label"><input type="checkbox" checked={active} onChange={e=>setValue(v=>({...v,windows:e.target.checked?[...v.windows,{day,start:'09:00',end:'18:00'}]:v.windows.filter(w=>w.day!==day)}))}/>{names[day]}</label><div className="ag-availability-windows">{!active&&<span className="muted">Indisponível</span>}{value.windows.map((w,i)=>w.day===day&&<div className="ag-availability-window" key={i}><AvailabilityTime label={`${names[day]}, início ${i+1}`} value={w.start} onChange={next=>change(i,'start',next)}/><span>até</span><AvailabilityTime label={`${names[day]}, fim ${i+1}`} value={w.end} onChange={next=>change(i,'end',next)}/><button type="button" className="ag-availability-remove" aria-label={`Remover horário de ${names[day]}`} onClick={()=>setValue(v=>({...v,windows:v.windows.filter((_,j)=>i!==j)}))}><X size={14}/></button></div>)}</div>{active&&<button type="button" className="ag-availability-add" aria-label={`Adicionar outro horário em ${names[day]}`} onClick={()=>add(day)}><Plus size={15}/></button>}</section>;})}</fieldset>
 <p className="muted ag-availability-footnote">Reservas de 30 minutos · Brasília. Compromissos ocupados não são oferecidos.</p>{error&&<div className="error" role="alert">{error}{!loaded&&<button className="ag-button" onClick={()=>void load()}>Tentar novamente</button>}</div>}<div className="ag-form-actions"><button className="ag-button" onClick={onClose}>Fechar</button>{canEdit&&<button className="ag-button ag-primary" disabled={!loaded||busy} onClick={()=>void save()}>{busy?'Salvando…':'Salvar disponibilidade'}</button>}</div></div></Modal>;
}


function AvailabilityTime({label,value,onChange}:{label:string;value:string;onChange:(value:string)=>void}){
 return <TimePicker label={label} value={value} onChange={onChange}/>;
}

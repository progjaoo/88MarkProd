import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {ChevronDown} from 'lucide-react';
import {useData} from '../lib/data';
import {useAuth} from '../lib/session';
import {today} from '../lib/api';
import {sidebarDay} from '../../../shared/sidebarDay.js';
export default function SidebarDay(){
 const data=useData(),{user}=useAuth();const [expanded,setExpanded]=useState(true),[tab,setTab]=useState('Demandas'),[now,setNow]=useState(()=>Date.now());
 useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),30000);return()=>clearInterval(timer);},[]);
 const day=sidebarDay({tasks:data.records.tasks,approvals:data.approvals,entries:data.timeEntries,timer:data.timer,userId:user!.id,day:today(),now});
 const value=tab==='Demandas'?day.due:tab==='Aprovações'?day.pending:day.time,label=tab==='Demandas'?'para entregar hoje':tab==='Aprovações'?'esperando o cliente':'trabalhadas hoje',progress=tab==='Demandas'?day.completion:tab==='Aprovações'?day.approvalProgress:Math.min(1,day.seconds/28800);
 return <section className="sidebar-day-ref" aria-label="Seu dia"><header><h2>Seu dia</h2><button aria-label={expanded?'Recolher Seu dia':'Expandir Seu dia'} aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}><ChevronDown size={13}/></button></header>{expanded&&<><div className="sidebar-day-tabs" role="tablist" aria-label="O que mostrar">{['Demandas','Aprovações','Horas'].map(t=><button key={t} role="tab" aria-selected={tab===t} onClick={()=>setTab(t)}>{t}</button>)}</div><Link className="sidebar-day-value" to={tab==='Horas'?'/app/timesheet':tab==='Aprovações'?'/app/aprovacoes':'/app/meu-dia'}><strong>{value}</strong><span>{label}</span></Link><div className="sidebar-day-progress" role="progressbar" aria-label={tab==='Horas'?'Horas registradas, referência de 8 horas':tab==='Demandas'?'Demandas de hoje concluídas':'Aprovações respondidas'} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress*100)}><i style={{width:Math.round(progress*100)+'%'}}/></div></>}</section>;
}

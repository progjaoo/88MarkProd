import {useSearchParams} from 'react-router-dom';
import {Link2,Plus,CalendarDays,Layers,BarChart3,List,Calendar,LayoutGrid,Images} from 'lucide-react';
import {SelectMenu} from './ReferenceUI';
import type {Item} from '../lib/data';
import './SocialParts.css';

// Social no desenho da referência. Contas e conexão com a Meta ficam em SocialAccounts (aba=contas).
export function SocialAccountActions({canEdit}:{canEdit:boolean}){
 const [params,setParams]=useSearchParams();const onAccounts=params.get('aba')==='contas';
 const go=(connect:boolean)=>setParams(p=>{const n=new URLSearchParams(p);if(onAccounts&&!connect)n.delete('aba');else n.set('aba','contas');if(connect)n.set('conectar','1');return n;});
 return <><button type="button" className="btn social-accounts" aria-pressed={onAccounts} onClick={()=>go(false)}><Link2 size={14}/>Contas</button>{canEdit&&<button type="button" className="btn primary" onClick={()=>go(true)}><Plus size={14}/>Adicionar nova conta</button>}</>;
}
export type SocialSection='Agendamentos'|'Agendados'|'Métricas';
export const socialSectionRows=(rows:Item[],section:SocialSection)=>section==='Agendados'?rows.filter(r=>r.status==='Pronto para conexão'):section==='Métricas'?rows.filter(r=>r.status==='Publicado'):rows.filter(r=>r.status!=='Cancelado'&&r.status!=='Publicado');
export function SocialToolbar({section,onSection,network,onNetwork,format,onFormat,view,onView,canEdit,onNew,accounts=false}:{section:SocialSection;onSection:(s:SocialSection)=>void;network:string;onNetwork:(v:string)=>void;format:string;onFormat:(v:string)=>void;view:string;onView:(v:string)=>void;canEdit:boolean;onNew:()=>void;accounts?:boolean}){
 return <div className="social-toolbar">
  <nav className="social-seg" aria-label="Seções do Social">{([['Agendamentos',CalendarDays],['Agendados',Layers],['Métricas',BarChart3]] as const).map(([name,Icon])=><button type="button" key={name} aria-pressed={!accounts&&section===name} onClick={()=>onSection(name)}><Icon size={14}/>{name}</button>)}</nav>
  {!accounts&&<>
  <SelectMenu label="Filtrar por rede social" className="social-filter" value={network} onChange={onNetwork} options={[{value:'',label:'Toda rede'},...['Instagram','Facebook','LinkedIn','YouTube'].map(n=>({value:n,label:n}))]}/>
  <SelectMenu label="Imagens" className="social-filter is-icon" value={format} onChange={onFormat} options={[{value:'',label:'Todos os formatos',icon:<Images size={14}/>},...['Feed','Reels','Story','Automático'].map(n=>({value:n,label:n}))]}/>
  {section!=='Métricas'&&<div className="social-seg is-icons" role="group" aria-label="Visualização">{([['list','Lista',List],['calendar','Calendário',Calendar],['board','Quadro',LayoutGrid]] as const).map(([key,label,Icon])=><button type="button" key={key} aria-label={label} title={label} aria-pressed={view===key} onClick={()=>onView(key)}><Icon size={15}/></button>)}</div>}
  {canEdit&&<button type="button" className="btn primary social-new" onClick={onNew}><Plus size={14}/>Novo</button>}</>}
 </div>;
}
export function SocialMetrics({rows}:{rows:Item[]}){
 const sum=(key:string)=>rows.reduce((total,r)=>total+Number(r[key]||0),0);
 if(!rows.length)return <div className="social-empty"><span aria-hidden="true"><BarChart3 size={18}/></span><p>Nenhuma métrica ainda</p><small>Os resultados aparecem aqui quando uma publicação marcada como Publicado tiver alcance, curtidas ou outros números registrados.</small></div>;
 return <div className="social-metrics"><div className="social-metric-cards">{[['Alcance','reach'],['Impressões','impressions'],['Curtidas','likes'],['Comentários','comments'],['Salvamentos','saves'],['Cliques no link','linkClicks']].map(([label,key])=><div key={key}><small>{label}</small><strong>{sum(key).toLocaleString('pt-BR')}</strong></div>)}</div>
  <div className="table-wrap"><table><thead><tr><th>Publicação</th><th>Data</th><th>Alcance</th><th>Curtidas</th><th>Comentários</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td>{r.title}</td><td>{r.publishedDate?new Date(r.publishedDate+'T12:00:00').toLocaleDateString('pt-BR'):'—'}</td><td>{Number(r.reach||0).toLocaleString('pt-BR')}</td><td>{Number(r.likes||0).toLocaleString('pt-BR')}</td><td>{Number(r.comments||0).toLocaleString('pt-BR')}</td></tr>)}</tbody></table></div></div>;
}
export function SocialEmpty({section}:{section:SocialSection}){
 return <div className="social-empty"><span aria-hidden="true"><CalendarDays size={18}/></span><p>{section==='Agendados'?'Nenhuma publicação pronta para agendar':'Nenhuma publicação agendada'}</p></div>;
}

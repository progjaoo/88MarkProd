import {useState} from 'react';
import {Building2,Check,ChevronDown,ClipboardCheck,Columns3,Layers,Plus,Search,Star} from 'lucide-react';
import {Link} from 'react-router-dom';
import type {Item} from '../lib/data';
import {ClientAvatar} from './ClientEditor';
import {Popover} from './ReferenceUI';
import SearchField from './SearchField';
import {approvalSearchText} from '../lib/demandApproval';

export function DemandApprovalSections({active,querySuffix,onNavigate,counts={}}:{
 active:'posts'|'demands'|'batches';querySuffix:string;onNavigate?:()=>void;
 counts?:Partial<Record<'posts'|'demands'|'batches',number>>;
}){
 const [open,setOpen]=useState(false);
 const sections=[
  {id:'posts',label:'Aprovação de posts',url:'/app/aprovacoes'+querySuffix,Icon:ClipboardCheck},
  {id:'demands',label:'Aprovação de demandas',url:'/app/aprovacoes/demandas'+querySuffix,Icon:Columns3},
  {id:'batches',label:'Lotes enviados',url:'/app/aprovacoes/lotes'+querySuffix,Icon:Layers}
 ];
 const current=sections.find(section=>section.id===active)||sections[0];
 return <nav className="approval-sections demand-approval-sections" aria-label="Seções da aprovação">
  <span className="approval-section-wide">{sections.map(section=><Link key={section.id} aria-current={active===section.id?'page':undefined}
   to={section.url} onClick={onNavigate}><section.Icon size={13} aria-hidden="true"/>{section.label}{!!counts[section.id as 'posts']&&<span className="approval-section-count"
    aria-label={counts[section.id as 'posts']+' aguardando resposta'}>{counts[section.id as 'posts']}</span>}</Link>)}</span>
  <span className="approval-section-narrow">
   <Link aria-current="page" to={current.url}>{current.label}</Link>
   <Popover label="Mais seções" role="menu" className="approval-section-more" panelClassName="approval-section-narrow-menu"
    width={220} open={open} onOpenChange={setOpen}
    trigger={<>Mais <ChevronDown size={14}/></>}>
    {sections.filter(section=>section.id!==active).map(section=><Link key={section.id} role="menuitem" className="ref-menu-item"
     to={section.url} onClick={()=>{setOpen(false);onNavigate?.();}}>{section.label}</Link>)}
   </Popover>
  </span>
 </nav>;
}

export function DemandApprovalClientFilter({clients,value,onChange,storageKey}:{
 clients:Item[];value:string;onChange:(id:string)=>void;storageKey:string;
}){
 const [open,setOpen]=useState(false),[query,setQuery]=useState('');
 const [favorites,setFavorites]=useState<string[]>(()=>{
  try{
   const value=JSON.parse(localStorage.getItem(storageKey)||'[]');
   return Array.isArray(value)?value.filter(item=>typeof item==='string'):[];
  }catch{return [];}
 });
 const selected=clients.find(item=>item.id===value);
 const term=approvalSearchText(query);
 const options=clients.filter(client=>approvalSearchText(client.title).includes(term)).sort((a,b)=>
  Number(favorites.includes(b.id))-Number(favorites.includes(a.id))||a.title.localeCompare(b.title,'pt-BR'));
 function favorite(id:string){
  const next=favorites.includes(id)?favorites.filter(item=>item!==id):[...favorites,id];
  setFavorites(next);
  try{localStorage.setItem(storageKey,JSON.stringify(next));}catch{/* The current session still keeps the choice. */}
 }
 function choose(id:string){onChange(id);setOpen(false);}
 return <Popover label="Filtrar por cliente" open={open} onOpenChange={value=>{setOpen(value);if(value)setQuery('');}} width={330}
  className="demand-approval-client-trigger" panelClassName="demand-approval-client-menu"
  trigger={<>{selected?<span aria-hidden="true"><ClientAvatar client={selected}/></span>:<Building2 size={16} aria-hidden="true"/>}
   <span>{selected?.title||(value?'Cliente selecionado':'Todos os clientes')}</span><ChevronDown size={14} aria-hidden="true"/></>}>
  <SearchField label="Buscar cliente" value={query} onChange={setQuery} autoFocus/>
  <div className="demand-client-options">
   {!term&&<button type="button" className="ref-menu-item demand-client-any" onClick={()=>choose('')}>
    <Building2 size={15}/>Todos os clientes{!value&&<Check size={15}/>}
   </button>}
   {options.map(client=><div className="demand-client-option" key={client.id}>
    <button type="button" className="ref-menu-item" aria-current={value===client.id?'true':undefined} onClick={()=>choose(client.id)}>
     <span aria-hidden="true"><ClientAvatar client={client}/></span><span>{client.title}</span>{value===client.id&&<Check size={15}/>}
    </button>
    <button type="button" className="icon-btn" aria-label={'Favoritar '+client.title} aria-pressed={favorites.includes(client.id)} onClick={()=>favorite(client.id)}><Star size={15}/></button>
   </div>)}
   {term&&!options.length&&<p className="muted small" role="status">Nenhum cliente encontrado.</p>}
  </div>
 </Popover>;
}

export function DemandApprovalEmpty({filtered,onCreate,onClear}:{
 filtered:boolean;onCreate?:()=>void;onClear:()=>void;
}){
 return <section className="demand-approval-empty">
  <span aria-hidden="true"><Search size={22}/></span>
  <h2>{filtered?'Nenhuma demanda para esta seleção':'Nenhuma demanda enviada para aprovação'}</h2>
  {filtered?<button type="button" className="btn" onClick={onClear}>Limpar filtros</button>:
   onCreate&&<button type="button" className="btn primary" onClick={onCreate}><Plus size={15}/>Nova demanda</button>}
 </section>;
}

import {useState} from 'react';
import {BriefcaseBusiness,Building2,ChevronLeft,ChevronRight,Pencil,Plus,Trash2,Users} from 'lucide-react';
import {api,json} from '../lib/api';
import {useData} from '../lib/data';
import Modal from './Modal';
import ConfirmAction from './ConfirmAction';
import {SelectMenu} from './ReferenceUI';
import './TeamStructure.css';

type Kind='departments'|'jobs';
type Entry={id:string;name:string;color:string;description?:string;emoji?:string};
type Structure={departments:Entry[];jobs:Entry[]};
const palette=['#2563eb','#4f46e5','#7c3aed','#c026d3','#be185d','#e11d48','#dc2626','#c2410c','#b45309','#4d7c0f','#15803d','#0f766e','#0e7490','#475569','#27272a'];
const emojis=['🎨','✏️','📸','🎬','📣','📱','💻','📊','🎯','🚀','💡','📝','🤝','💬','💰','⚙️'];
const copy:Record<Kind,{title:string;one:string;intro:string;empty:string;emptyText:string;field:'department'|'jobTitle';Icon:typeof Building2}>={
 departments:{title:'Setores',one:'setor',intro:'Os departamentos da agência. Cada pessoa pode pertencer a um setor.',empty:'Nenhum setor cadastrado',emptyText:'Crie setores como Criação, Atendimento e Mídia para organizar as pessoas.',field:'department',Icon:Building2},
 jobs:{title:'Cargos',one:'cargo',intro:'O que cada pessoa faz na agência.',empty:'Nenhum cargo cadastrado',emptyText:'Crie cargos como Designer, Social Media e Gestor de Tráfego para a equipe.',field:'jobTitle',Icon:BriefcaseBusiness}
};

export default function TeamStructure({value,busy,error,save}:{value:Structure;busy:boolean;error:string;save:(value:Structure)=>Promise<unknown>}){
 const data=useData();
 const [editing,setEditing]=useState<(Entry&{kind:Kind})|null>(null),[remove,setRemove]=useState<(Entry&{kind:Kind})|null>(null);
 const [query,setQuery]=useState(''),[filterDept,setFilterDept]=useState(''),[filterJob,setFilterJob]=useState(''),[actionError,setActionError]=useState('');
 const active=data.users.filter(u=>u.active);
 const count=(kind:Kind,name:string)=>active.filter(u=>(u[copy[kind].field]||'')===name).length;
 const move=(kind:Kind,index:number,delta:number)=>{const list=[...value[kind]];const [item]=list.splice(index,1);list.splice(index+delta,0,item);void save({...value,[kind]:list}).catch(()=>{});};
 const withoutDept=active.filter(u=>!u.department).length,withoutJob=active.filter(u=>!u.jobTitle).length;
 const people=active.filter(u=>u.name.toLowerCase().includes(query.toLowerCase())
  &&(!filterDept||(filterDept==='@none'?!u.department:u.department===filterDept))
  &&(!filterJob||(filterJob==='@none'?!u.jobTitle:u.jobTitle===filterJob)));
 const section=(kind:Kind)=>{const c=copy[kind],list=value[kind];return <section className="team-structure-section" key={kind} aria-labelledby={'team-'+kind}>
  <header><div><h2 id={'team-'+kind}>{c.title}<span className="team-count">{list.length}</span></h2><p>{c.intro}</p></div>
   <button type="button" className="btn primary" disabled={busy} onClick={()=>setEditing({kind,id:'',name:'',color:palette[0],description:'',emoji:''})}><Plus size={14}/>Novo {c.one}</button></header>
  {list.length?<div className="team-card-grid">{list.map((entry,index)=><article className="team-card" key={entry.id} style={{background:entry.color,['--team-color' as string]:entry.color}}>
   <div className="team-card-head"><span className="team-card-icon" aria-hidden="true">{entry.emoji||<c.Icon size={16}/>}</span><span><strong>{entry.name}</strong><small>{entry.description||'Sem descrição'}</small></span></div>
   <footer><span className="team-card-people" aria-label={`Pessoas em ${entry.name}: ${count(kind,entry.name)||'ninguém ainda'}`}><Users size={14}/>{count(kind,entry.name)}</span>
    <span className="team-card-actions">
     <button type="button" aria-label={`Mover ${entry.name} para antes`} disabled={busy||index===0} onClick={()=>move(kind,index,-1)}><ChevronLeft size={14}/></button>
     <button type="button" aria-label={`Mover ${entry.name} para depois`} disabled={busy||index===list.length-1} onClick={()=>move(kind,index,1)}><ChevronRight size={14}/></button>
     <button type="button" aria-label={'Editar '+entry.name} disabled={busy} onClick={()=>setEditing({...entry,kind,description:entry.description||'',emoji:entry.emoji||''})}><Pencil size={14}/></button>
     <button type="button" aria-label={'Excluir '+entry.name} disabled={busy} onClick={()=>setRemove({...entry,kind})}><Trash2 size={14}/></button>
    </span></footer>
  </article>)}</div>
  :<div className="team-empty"><span aria-hidden="true"><c.Icon size={20}/></span><strong>{c.empty}</strong><p>{c.emptyText}</p><button type="button" className="btn primary" disabled={busy} onClick={()=>setEditing({kind,id:'',name:'',color:palette[0],description:'',emoji:''})}><Plus size={14}/>Novo {c.one}</button></div>}
 </section>;};
 const options=(kind:Kind,label:string)=>[{value:'',label:'Sem '+label},...value[kind].map(e=>({value:e.name,label:e.name}))];
 return <>{error&&<p role="alert" className="error">{error}</p>}
  {section('departments')}{section('jobs')}
  <section className="team-structure-section" aria-labelledby="team-people">
   <header><div><h2 id="team-people">Pessoas</h2><p>Escolha o setor e o cargo de cada pessoa ativa da agência.</p></div>
    <div className="team-people-flags">{withoutDept>0&&<button type="button" className="btn primary" aria-pressed={filterDept==='@none'} onClick={()=>setFilterDept(filterDept==='@none'?'':'@none')}>{withoutDept} {withoutDept===1?'pessoa':'pessoas'} sem setor</button>}{withoutJob>0&&<button type="button" className="btn primary" aria-pressed={filterJob==='@none'} onClick={()=>setFilterJob(filterJob==='@none'?'':'@none')}>{withoutJob} {withoutJob===1?'pessoa':'pessoas'} sem cargo</button>}</div></header>
   <div className="team-people-filters"><input type="search" aria-label="Buscar pessoa na estrutura" placeholder="Buscar pessoa" value={query} onChange={e=>setQuery(e.target.value)}/>
    <SelectMenu label="Filtrar por setor" value={filterDept} options={[{value:'',label:'Todos os setores'},{value:'@none',label:'Sem setor'},...value.departments.map(e=>({value:e.name,label:e.name}))]} onChange={setFilterDept}/>
    <SelectMenu label="Filtrar por cargo" value={filterJob} options={[{value:'',label:'Todos os cargos'},{value:'@none',label:'Sem cargo'},...value.jobs.map(e=>({value:e.name,label:e.name}))]} onChange={setFilterJob}/></div>
   {actionError&&<p role="alert" className="error">{actionError}</p>}
   <div className="team-people-list">{people.map(u=><article className="team-person" key={u.id}><span className="team-person-avatar" aria-hidden="true">{u.name.slice(0,1).toUpperCase()}</span><strong>{u.name}</strong>
    {(['departments','jobs'] as Kind[]).map(kind=>{const field=copy[kind].field,label=kind==='jobs'?'cargo':'setor';return <SelectMenu key={kind} label={(kind==='jobs'?'Cargo':'Setor')+' de '+u.name} value={u[field]||''} options={options(kind,label)} onChange={async next=>{setActionError('');try{await api('/users/'+u.id+'/employment',json('PATCH',{department:u.department||'',jobTitle:u.jobTitle||'',[field]:next}));await data.refresh();}catch(e){setActionError((e as Error).message);}}}/>;})}
   </article>)}{!people.length&&<p className="small muted">Nenhuma pessoa nesta seleção.</p>}</div>
  </section>
  {editing&&<Modal title={(editing.id?'Editar ':'Novo ')+copy[editing.kind].one} className="team-entry-modal" onClose={()=>{if(!busy)setEditing(null);}}>
   <form onSubmit={e=>{e.preventDefault();const {kind,...entry}=editing;const next={...entry,name:entry.name.trim(),id:entry.id||crypto.randomUUID()};void save({...value,[kind]:entry.id?value[kind].map(x=>x.id===entry.id?next:x):[...value[kind],next]}).then(()=>setEditing(null)).catch(()=>{});}}>
    <div className="ref-modal-body ref-form-stack">
     <label>Nome do {copy[editing.kind].one}<input required autoFocus maxLength={100} value={editing.name} onChange={e=>setEditing({...editing,name:e.target.value})}/></label>
     <label>Descrição<input maxLength={300} value={editing.description||''} onChange={e=>setEditing({...editing,description:e.target.value})}/></label>
     <fieldset className="team-color-field"><legend>Cor</legend><div className="team-swatches">{palette.map(color=><button type="button" key={color} aria-label={'Usar a cor '+color} aria-pressed={editing.color===color} style={{background:color}} onClick={()=>setEditing({...editing,color})}/>)}<label className="team-custom-color" aria-label="Escolher qualquer cor"><input type="color" value={editing.color} onChange={e=>setEditing({...editing,color:e.target.value})}/></label></div></fieldset>
     <fieldset className="team-emoji-field"><legend>Ícone</legend><div className="team-emojis"><button type="button" aria-pressed={!editing.emoji} onClick={()=>setEditing({...editing,emoji:''})}>Padrão</button>{emojis.map(emoji=><button type="button" key={emoji} aria-label={'Emoji '+emoji} aria-pressed={editing.emoji===emoji} onClick={()=>setEditing({...editing,emoji})}>{emoji}</button>)}</div></fieldset>
     <div className="team-preview" style={{background:editing.color}} aria-hidden="true"><span className="team-card-icon">{editing.emoji||(editing.kind==='jobs'?<BriefcaseBusiness size={16}/>:<Building2 size={16}/>)}</span><span><strong>{editing.name||'Prévia'}</strong><small>{editing.description||'Sem descrição'}</small></span></div>
     {error&&<p role="alert" className="error">{error}</p>}
    </div>
    <div className="ref-modal-footer"><button type="button" className="btn" disabled={busy} onClick={()=>setEditing(null)}>Cancelar</button><button className="btn primary" disabled={busy||!editing.name.trim()}>{busy?'Salvando…':'Salvar'}</button></div>
   </form>
  </Modal>}
  {remove&&<ConfirmAction message={'Excluir '+remove.name+'? As pessoas preservam a identificação anterior até você reatribuir o cadastro.'} onClose={()=>setRemove(null)} onConfirm={async()=>{await save({...value,[remove.kind]:value[remove.kind].filter(x=>x.id!==remove.id)});setRemove(null);}}/>}
 </>;
}

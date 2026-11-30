import {api} from '../lib/api';
import TagPicker from './TagPicker';
import PostingDate from './PostingDate';
import CaptionEditor from './CaptionEditor';
import {useState,useEffect,type ReactNode} from 'react';
import {Building2,BriefcaseBusiness,Users,FileText,MessageSquare,Columns3,CalendarDays,Check,Search,Eye,Inbox,Layers,Tag,Send,Plus} from 'lucide-react';
import Fields from './Fields';
import {Popover} from './ReferenceUI';
import {useData,type Field} from '../lib/data';
import {RichTextEditor} from './RichText';
import type {ChecklistTransferContext} from './TaskChecklistEditor';
import './TaskComposer.css';
import {TaskTypePicker} from './TaskTypes';
import DeliveredItems from './DeliveredItems';
import {ClientAvatar} from './ClientEditor';
import {priorityChoices,priorityLabel,priorityTone} from '../lib/priority';

export function TaskPicker({label,icon,summary,children,property=false,disabled=false,iconOnly=false}:{disabled?:boolean;label:string;icon:ReactNode;summary?:string;children:ReactNode;property?:boolean;iconOnly?:boolean}){
 const [open,setOpen]=useState(false);
 return <Popover disabled={disabled} label={label} open={open&&!disabled} onOpenChange={setOpen} className={"task-chip "+(property?"task-property-trigger":"")+(iconOnly&&!summary?" task-chip-icon":"")} trigger={<>{icon}{property&&<small>{label}</small>}{(!iconOnly||summary)&&<span data-empty={/^(Sem prazo|Sem data|Nenhum|Vazio)$/.test(summary||'')||undefined}>{summary||label}</span>}</>}><div className="task-picker-content">{children}</div></Popover>;
}
export function TaskChoice({label,value,options,onChange,icon,placeholder,property=false,disabled=false,className=''}:{className?:string;property?:boolean;disabled?:boolean;label:string;value:string;options:{value:string;label:string}[];onChange:(value:string)=>void;icon:ReactNode;placeholder?:string}){
 const [open,setOpen]=useState(false),[query,setQuery]=useState('');const filtered=options.filter(o=>o.label.toLocaleLowerCase().includes(query.toLocaleLowerCase()));
 return <Popover label={label} role="listbox" disabled={disabled} open={open&&!disabled} onOpenChange={v=>{if(!disabled){setOpen(v);setQuery('');}}} className={"task-chip "+(property?"task-property-trigger ":"")+className} trigger={<>{icon}{property&&<small>{label}</small>}<span data-empty={!value||undefined}>{value?options.find(o=>o.value===value)?.label||placeholder||label:placeholder||label}</span></>}><label className="ref-select-search"><Search size={14}/><input autoFocus aria-label={'Buscar '+label} value={query} onChange={e=>setQuery(e.target.value)}/></label><div className="ref-options">{filtered.map(o=><button type="button" role="option" aria-selected={o.value===value} key={o.value} onClick={()=>{onChange(o.value);setOpen(false);}}><span>{o.label}</span>{o.value===value&&<Check size={14}/>}</button>)}{!filtered.length&&<p className="small muted">Nenhuma opção encontrada.</p>}</div></Popover>;
}
export function PriorityChoice({value,onChange,disabled=false}:{value:string;onChange:(value:string)=>void;disabled?:boolean}){
 const [open,setOpen]=useState(false);const options=priorityChoices(value);
 return <Popover label="Prioridade" role="listbox" disabled={disabled} open={open&&!disabled} onOpenChange={v=>{if(!disabled)setOpen(v);}} className="task-chip task-property-trigger" panelClassName="priority-menu" width={248}
  trigger={<><Tag size={14}/><small>Prioridade</small><span className={'priority-value tone-'+priorityTone(value)}>{value?<i aria-hidden="true"/>:null}{value?priorityLabel(value):'Vazio'}</span></>}>
  <p className="priority-menu-title" aria-hidden="true">Prioridade</p>
  <div className="priority-menu-options">{options.map(o=><button type="button" role="option" aria-selected={o.value===(value||'')} key={o.value||'none'} className={'tone-'+o.tone} onClick={()=>{onChange(o.value);setOpen(false);}}><i aria-hidden="true"/><span>{o.label}</span>{o.value===(value||'')&&<Check size={14} aria-hidden="true"/>}</button>)}</div>
 </Popover>;
}
// Responsáveis num seletor único (referência): a primeira pessoa marcada fica em ownerId e as demais em assignees,
// então registros antigos com um só responsável continuam iguais. "Ninguém" limpa os dois campos.
export const taskPeople=(v:Record<string,any>)=>[v.ownerId,...(Array.isArray(v.assignees)?v.assignees:[])].filter((id,i,a)=>id&&a.indexOf(id)===i) as string[];
export const initials=(name='')=>name.trim().split(/s+/).slice(0,2).map(w=>w[0]||'').join('').toUpperCase()||'?';
export function PeopleStack({ids,max=3}:{ids:string[];max?:number}){
 const data=useData(),people=ids.map(id=>data.users.find(u=>u.id===id)).filter(Boolean) as any[];if(!people.length)return null;
 return <span className="people-stack" title={people.map(u=>u.name).join(', ')} aria-label={'Responsáveis: '+people.map(u=>u.name).join(', ')}>{people.slice(0,max).map(u=><span className="people-avatar" key={u.id} aria-hidden="true">{initials(u.name)}</span>)}{people.length>max&&<span className="people-avatar people-more" aria-hidden="true">+{people.length-max}</span>}</span>;
}
export function AssigneePicker({value,onChange,disabled=false}:{value:Record<string,any>;onChange:(key:string,value:any)=>void;disabled?:boolean}){
 const data=useData(),[open,setOpen]=useState(false),ids=taskPeople(value);
 const apply=(next:string[])=>{onChange('ownerId',next[0]||'');onChange('assignees',next.slice(1));};
 return <Popover label="Responsáveis" role="listbox" disabled={disabled} open={open&&!disabled} onOpenChange={v=>{if(!disabled)setOpen(v);}} className={'task-chip task-assignee-trigger'+(ids.length?' has-people':' task-chip-icon')} panelClassName="assignee-menu" width={248}
  trigger={ids.length?<><PeopleStack ids={ids}/><span className="people-avatar people-add" aria-hidden="true"><Plus size={12}/></span></>:<Users size={14}/>}>
  <div className="assignee-options" aria-multiselectable="true">
   <button type="button" role="option" aria-selected={!ids.length} className="assignee-none" onClick={()=>{apply([]);setOpen(false);}}><span>Ninguém</span></button>
   {data.users.filter(u=>u.active!==false||ids.includes(u.id)).map(u=>{const on=ids.includes(u.id);return <button type="button" role="option" aria-selected={on} key={u.id} onClick={()=>apply(on?ids.filter(id=>id!==u.id):[...ids,u.id])}><span className="people-avatar" aria-hidden="true">{initials(u.name)}</span><span>{u.name}</span>{on&&<Check size={14} aria-hidden="true"/>}</button>;})}
  </div>
 </Popover>;
}
export default function TaskFields({fields,value,onChange,disabled,checklistTransfer,panelTop,contentExtra}:{fields:Field[];value:Record<string,any>;onChange:(key:string,value:any)=>void;disabled:boolean;checklistTransfer?:ChecklistTransferContext;panelTop?:ReactNode;contentExtra?:ReactNode}){
 const data=useData();const [captions,setCaptions]=useState<any[]>(data.settings.captionDefaults||[]);
 useEffect(()=>{let live=true;api('/workspace-settings/captionDefaults').then(out=>{if(live)setCaptions(out.value);}).catch(()=>{});return()=>{live=false;};},[]);
 useEffect(()=>{if(value.caption===undefined&&!checklistTransfer?.taskId){const preset=captions.find(x=>x.clientId===value.clientId)||captions.find(x=>!x.clientId);if(preset)onChange('caption',preset.content);}},[captions,value.caption,value.clientId,checklistTransfer?.taskId,onChange]);
 const render=(keys:string[])=><Fields resource="tasks" fields={keys.flatMap(key=>fields.filter(f=>f.key===key))} value={value} onChange={onChange} disabled={disabled} checklistTransfer={checklistTransfer}/>;
 const board=data.records.boards.find(b=>b.id===value.boardId);
 const clients=data.records.clients.map(c=>({value:c.id,label:c.title}));const selectedClient=data.records.clients.find(c=>c.id===value.clientId);
 const projects=data.records.projects.filter(p=>!value.clientId||p.clientId===value.clientId).map(p=>({value:p.id,label:p.title}));
 return <div className="task-composer-fields"><input className="task-composer-title" aria-label="Título da demanda" data-autofocus={!value.id||undefined} placeholder="Título da demanda" required value={value.title||''} onChange={e=>onChange('title',e.target.value)} disabled={disabled}/>
 <div className="task-context-bar"><div className="task-kind" role="radiogroup" aria-label="Tipo do card">{['Post','Demanda'].map(kind=><label key={kind} className={value.kind===kind?'selected':''}><input type="radio" name="task-kind" checked={value.kind===kind} value={kind} disabled={disabled} onChange={()=>onChange('kind',kind)}/><FileText size={13}/>{kind}</label>)}</div>
 <TaskChoice disabled={disabled} label="Escolher cliente" placeholder="Cliente" className={value.clientId?"task-chip-client":""} icon={selectedClient?<span className="task-chip-avatar" aria-hidden="true"><ClientAvatar client={selectedClient}/></span>:<Building2 size={14}/>} value={value.clientId||''} options={[{value:'',label:'Sem cliente'},...clients]} onChange={v=>{onChange('clientId',v);const previous=captions.find(x=>x.clientId===value.clientId)||captions.find(x=>!x.clientId),next=captions.find(x=>x.clientId===v)||captions.find(x=>!x.clientId);if(next&&(!value.caption||value.caption===previous?.content))onChange('caption',next.content);else if(previous&&value.caption===previous.content&&!next)onChange('caption','');if(value.projectId&&!data.records.projects.some(p=>p.id===value.projectId&&(!v||p.clientId===v)))onChange('projectId','');}}/>
{(projects.length>0||value.projectId)&& <TaskChoice disabled={disabled} label="Projeto" placeholder="Projeto" icon={<BriefcaseBusiness size={14}/>} value={value.projectId||''} options={[{value:'',label:'Sem projeto'},...projects]} onChange={v=>onChange('projectId',v)}/>}
 <AssigneePicker value={value} onChange={onChange} disabled={disabled}/>
 <TagPicker resource="tasks" value={value.tags} onChange={tags=>onChange('tags',tags)} disabled={disabled}/></div>
 <div className="task-compose-columns"><section className="task-compose-content"><h3><span className="task-section-icon" aria-hidden="true"><FileText size={13}/></span>Descrição</h3><RichTextEditor mentions label="Descrição da demanda" placeholder="Escreva o briefing da demanda. Dica: @ marca alguém do time." value={value.description||''} onChange={v=>onChange('description',v)} disabled={disabled} rows={6}/>{value.kind==='Post'&&<><h3><span className="task-section-icon" aria-hidden="true"><MessageSquare size={13}/></span>Legenda</h3><CaptionEditor value={value.caption||''} onChange={v=>onChange('caption',v)} disabled={disabled} counters onMedia={()=>document.querySelector<HTMLInputElement>('.task-attach-group[data-role=final] input[type=file]')?.click()} onSaveDefault={text=>{void data.save('textBank',{title:'Legenda padrão '+new Date().toLocaleDateString('pt-BR'),content:text}).then(()=>data.toast('Legenda salva como padrão.')).catch(e=>data.toast((e as Error).message));}}/></>}{contentExtra}{checklistTransfer?.taskId&&<section className="task-checklist">{render(['checklists'])}<DeliveredItems value={value.deliveredItems} onChange={next=>onChange('deliveredItems',next)} disabled={disabled}/></section>}</section>
 <aside className="task-compose-properties" aria-label="Propriedades da demanda"><div className="task-core-properties">{panelTop}{!checklistTransfer?.taskId&&!value.boardId&&<TaskChoice disabled={disabled} property label="Quadro" icon={<Columns3 size={14}/>} value={value.boardId||''} options={data.records.boards.map(b=>({value:b.id,label:b.title}))} onChange={v=>{onChange('boardId',v);onChange('column',data.records.boards.find(b=>b.id===v)?.columns?.[0]||'');}}/>}<TaskChoice disabled={disabled} property label="Coluna" icon={<Layers size={14}/>} value={value.column||''} options={(board?.columns||[]).map((c:string)=>({value:c,label:c}))} onChange={v=>onChange('column',v)}/><PriorityChoice disabled={disabled} value={value.priority||''} onChange={v=>onChange('priority',v)}/><TaskTypePicker property value={value.workTypeId||''} onChange={v=>onChange('workTypeId',v)} disabled={disabled}/><TaskPicker disabled={disabled} property label="Datas" icon={<CalendarDays size={14}/>} summary={value.dueDate?`Prazo ${value.dueDate.split('-').reverse().join('/')}`:'Sem prazo'}>{render(['startDate','dueDate'])}</TaskPicker>{value.kind==='Post'&&<TaskPicker disabled={disabled} property label="Postagem" icon={<Send size={14}/>} summary={value.scheduledAt?new Date(value.scheduledAt).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):'Sem data'}><PostingDate value={value.scheduledAt||''} onChange={v=>onChange('scheduledAt',v)} disabled={disabled}/></TaskPicker>}</div>{checklistTransfer?.taskId&&<><section className="task-portal-card" aria-label="Cliente">
 <label className="task-switch-row"><span className="task-switch-icon" aria-hidden="true"><Eye size={14}/></span><span><strong>Visível para o cliente</strong><small>{selectedClient?.title||'O cliente'} vê só um resumo no portal: título, etapa, prazo, responsável e o progresso das checklists. Descrição, comentários e anexos ficam de fora.</small></span><input type="checkbox" role="switch" checked={!!value.portalVisible} disabled={disabled} onChange={e=>onChange('portalVisible',e.target.checked)}/></label>
 <label className="task-switch-row"><span className="task-switch-icon" aria-hidden="true"><Inbox size={14}/></span><span><strong>Aguardando informação do cliente</strong><small>{selectedClient?.title||'O cliente'} vê o pedido em destaque no portal, com o que você perguntou.</small></span><input type="checkbox" role="switch" checked={value.requestInfo!==undefined&&value.requestInfo!==null&&value.requestInfo!==false&&(value.requestInfo!==''||value._askOpen)} disabled={disabled} onChange={e=>{if(e.target.checked)onChange('_askOpen',true);else{onChange('_askOpen',false);onChange('requestInfo','');}}}/></label>
 {(value.requestInfo||value._askOpen)&&<label className="task-ask-field">Pedido de informação ao cliente<textarea rows={3} maxLength={2000} value={value.requestInfo||''} disabled={disabled} onChange={e=>onChange('requestInfo',e.target.value)}/></label>}
</section><details><summary>Itens para aprovação</summary>{render(['format','approvalMode','approvalComponents'])}</details></>}</aside></div></div>;
}


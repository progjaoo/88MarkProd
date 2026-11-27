import {api} from '../lib/api';
import TagPicker from './TagPicker';
import PostingDate from './PostingDate';
import CaptionEditor from './CaptionEditor';
import {useState,useEffect,type ReactNode} from 'react';
import {Building2,BriefcaseBusiness,Users,FileText,MessageSquare,Columns3,Flag,CalendarDays,Clock,Check,Search} from 'lucide-react';
import Fields from './Fields';
import {Popover} from './ReferenceUI';
import {useData,type Field} from '../lib/data';
import {RichTextEditor} from './RichText';
import type {ChecklistTransferContext} from './TaskChecklistEditor';
import './TaskComposer.css';
import {TaskTypePicker} from './TaskTypes';

export function TaskPicker({label,icon,summary,children,property=false,disabled=false}:{disabled?:boolean;label:string;icon:ReactNode;summary?:string;children:ReactNode;property?:boolean}){
 const [open,setOpen]=useState(false);
 return <Popover disabled={disabled} label={label} open={open&&!disabled} onOpenChange={setOpen} className={"task-chip "+(property?"task-property-trigger":"")} trigger={<>{icon}{property&&<small>{label}</small>}<span>{summary||label}</span></>}><div className="task-picker-content">{children}</div></Popover>;
}
export function TaskChoice({label,value,options,onChange,icon,placeholder,property=false,disabled=false}:{property?:boolean;disabled?:boolean;label:string;value:string;options:{value:string;label:string}[];onChange:(value:string)=>void;icon:ReactNode;placeholder?:string}){
 const [open,setOpen]=useState(false),[query,setQuery]=useState('');const filtered=options.filter(o=>o.label.toLocaleLowerCase().includes(query.toLocaleLowerCase()));
 return <Popover label={label} role="listbox" disabled={disabled} open={open&&!disabled} onOpenChange={v=>{if(!disabled){setOpen(v);setQuery('');}}} className={"task-chip "+(property?"task-property-trigger":"")} trigger={<>{icon}{property&&<small>{label}</small>}<span>{value?options.find(o=>o.value===value)?.label||placeholder||label:placeholder||label}</span></>}><label className="ref-select-search"><Search size={14}/><input autoFocus aria-label={'Buscar '+label} value={query} onChange={e=>setQuery(e.target.value)}/></label><div className="ref-options">{filtered.map(o=><button type="button" role="option" aria-selected={o.value===value} key={o.value} onClick={()=>{onChange(o.value);setOpen(false);}}><span>{o.label}</span>{o.value===value&&<Check size={14}/>}</button>)}{!filtered.length&&<p className="small muted">Nenhuma opção encontrada.</p>}</div></Popover>;
}
export default function TaskFields({fields,value,onChange,disabled,checklistTransfer}:{fields:Field[];value:Record<string,any>;onChange:(key:string,value:any)=>void;disabled:boolean;checklistTransfer?:ChecklistTransferContext}){
 const data=useData();const [captions,setCaptions]=useState<any[]>(data.settings.captionDefaults||[]);
 useEffect(()=>{let live=true;api('/workspace-settings/captionDefaults').then(out=>{if(live)setCaptions(out.value);}).catch(()=>{});return()=>{live=false;};},[]);
 useEffect(()=>{if(value.caption===undefined&&!checklistTransfer?.taskId){const preset=captions.find(x=>x.clientId===value.clientId)||captions.find(x=>!x.clientId);if(preset)onChange('caption',preset.content);}},[captions,value.caption,value.clientId,checklistTransfer?.taskId,onChange]);
 const render=(keys:string[])=><Fields resource="tasks" fields={keys.flatMap(key=>fields.filter(f=>f.key===key))} value={value} onChange={onChange} disabled={disabled} checklistTransfer={checklistTransfer}/>;
 const board=data.records.boards.find(b=>b.id===value.boardId);
 const clients=data.records.clients.map(c=>({value:c.id,label:c.title}));
 const projects=data.records.projects.filter(p=>!value.clientId||p.clientId===value.clientId).map(p=>({value:p.id,label:p.title}));
 return <div className="task-composer-fields"><input className="task-composer-title" aria-label="Título da demanda" placeholder={value.kind==='Post'?'Título do post':'Título da demanda'} required value={value.title||''} onChange={e=>onChange('title',e.target.value)} disabled={disabled}/>
 <div className="task-context-bar"><div className="task-kind" role="radiogroup" aria-label="Tipo do card">{['Post','Demanda'].map(kind=><label key={kind} className={value.kind===kind?'selected':''}><input type="radio" name="task-kind" checked={value.kind===kind} value={kind} disabled={disabled} onChange={()=>onChange('kind',kind)}/><FileText size={13}/>{kind}</label>)}</div>
 <TaskChoice disabled={disabled} label="Escolher cliente" placeholder="Cliente" icon={<Building2 size={14}/>} value={value.clientId||''} options={[{value:'',label:'Sem cliente'},...clients]} onChange={v=>{onChange('clientId',v);const previous=captions.find(x=>x.clientId===value.clientId)||captions.find(x=>!x.clientId),next=captions.find(x=>x.clientId===v)||captions.find(x=>!x.clientId);if(next&&(!value.caption||value.caption===previous?.content))onChange('caption',next.content);else if(previous&&value.caption===previous.content&&!next)onChange('caption','');if(value.projectId&&!data.records.projects.some(p=>p.id===value.projectId&&(!v||p.clientId===v)))onChange('projectId','');}}/>
 <TaskChoice disabled={disabled} label="Projeto" placeholder="Projeto" icon={<BriefcaseBusiness size={14}/>} value={value.projectId||''} options={[{value:'',label:'Sem projeto'},...projects]} onChange={v=>onChange('projectId',v)}/>
 <TaskPicker disabled={disabled} label="Responsáveis" icon={<Users size={14}/>} summary={value.ownerId?data.users.find(u=>u.id===value.ownerId)?.name:undefined}>{render(['ownerId','assignees'])}</TaskPicker>
 <TagPicker resource="tasks" value={value.tags} onChange={tags=>onChange('tags',tags)} disabled={disabled}/></div>
 <div className="task-compose-columns"><section className="task-compose-content"><h3><FileText size={15}/>Descrição</h3><RichTextEditor label="Descrição da demanda" value={value.description||''} onChange={v=>onChange('description',v)} disabled={disabled} rows={6}/>{<><h3><MessageSquare size={15}/>Legenda</h3><CaptionEditor value={value.caption||''} onChange={v=>onChange('caption',v)} disabled={disabled}/></>}{checklistTransfer?.taskId&&<section className="task-checklist">{render(['checklists'])}</section>}</section>
 <aside className="task-compose-properties" aria-label="Propriedades da demanda"><div className="task-core-properties"><TaskChoice disabled={disabled} property label="Quadro" icon={<Columns3 size={14}/>} value={value.boardId||''} options={data.records.boards.map(b=>({value:b.id,label:b.title}))} onChange={v=>{onChange('boardId',v);onChange('column',data.records.boards.find(b=>b.id===v)?.columns?.[0]||'');}}/><TaskChoice disabled={disabled} property label="Coluna" icon={<Columns3 size={14}/>} value={value.column||''} options={(board?.columns||[]).map((c:string)=>({value:c,label:c}))} onChange={v=>onChange('column',v)}/><TaskChoice disabled={disabled} property label="Prioridade" icon={<Flag size={14}/>} value={value.priority||'Normal'} options={['Baixa','Normal','Alta','Urgente'].map(v=>({value:v,label:v}))} onChange={v=>onChange('priority',v)}/><TaskTypePicker property value={value.workTypeId||''} onChange={v=>onChange('workTypeId',v)} disabled={disabled}/><TaskPicker disabled={disabled} property label="Datas" icon={<CalendarDays size={14}/>} summary={value.dueDate?`Prazo ${value.dueDate.split('-').reverse().join('/')}`:'Sem prazo'}>{render(['startDate','dueDate'])}</TaskPicker>{<TaskPicker disabled={disabled} property label="Postagem" icon={<Clock size={14}/>} summary={value.scheduledAt?'Postagem definida':'Sem data de postagem'}><PostingDate value={value.scheduledAt||''} onChange={v=>onChange('scheduledAt',v)} disabled={disabled}/></TaskPicker>}</div>{checklistTransfer?.taskId&&<><div className="task-portal-control">{render(['portalVisible','requestInfo'])}</div><details><summary>Itens para aprovação</summary>{render(['format','approvalMode','approvalComponents'])}</details></>}</aside></div></div>;
}


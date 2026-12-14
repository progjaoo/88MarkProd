import {useState,type ReactNode} from 'react';
import {AtSign,Bookmark,Building2,CalendarDays,Camera,Check,ChevronDown,Clock,FileText,Music2,Heart,MessageCircle,MoreHorizontal,PlaySquare,Send,Zap} from 'lucide-react';
import PostingDate from './PostingDate';
import DatePicker from './DatePicker';
import {localDateTime} from '../lib/api';
import CaptionEditor from './CaptionEditor';
import Modal from './Modal';
import Fields from './Fields';
import {Popover,SelectMenu} from './ReferenceUI';
import {TaskChoice,PriorityChoice,AssigneePicker} from './TaskFields';
import {useData,type Field} from '../lib/data';
import {apiUrl} from '../lib/api';
import './ApprovalPostEditor.css';

type Media={id:string;name:string};
export type ScheduleValue={publishMode:string;scheduledAt:string;networks:string[];format:string};
const networks=['Instagram','Facebook','TikTok','YouTube','LinkedIn','Threads'];
const scheduleNetworks=['Instagram','Facebook'];
const networkIcons:Record<string,ReactNode>={Instagram:<Camera size={14}/>,Facebook:<span aria-hidden="true" className="post-network-facebook">f</span>,TikTok:<Music2 size={14}/>,YouTube:<PlaySquare size={14}/>,LinkedIn:<span aria-hidden="true" className="post-network-in">in</span>,Threads:<AtSign size={14}/>};
const modes=[
 {name:'Não programado',description:'O post só vai para o cliente aprovar. Você agenda depois.',icon:<CalendarDays size={16}/>},
 {name:'Programação manual',description:'Redes, horário, formato, capa e collab. Já fica agendado, sem esperar o cliente.',icon:<Clock size={16}/>},
 {name:'Programação automática',description:'As mesmas opções, guardadas até o cliente aprovar tudo. Pediu alteração, não agenda.',icon:<Zap size={16}/>}
];

export function ScheduleDialog({initial,media,title,caption,accountName,onClose,onSave}:{initial:ScheduleValue;media:Media[];title:string;caption:string;accountName:string;onClose:()=>void;onSave:(next:ScheduleValue)=>void}){
 const [draft,setDraft]=useState<ScheduleValue>({...initial,networks:[...(initial.networks||[])]});
 const preview=media[0],previewIsImage=!!preview&&/\.(png|jpe?g|webp|gif|avif)$/i.test(preview.name),previewIsVideo=!!preview&&/\.(mp4|webm|mov|m4v)$/i.test(preview.name);
 const selected=Array.isArray(draft.networks)?draft.networks:[];
 return <Modal title={<>Agendar <span className="approval-post-title-accent">publicação</span></>} ariaLabel="Agendar publicação" wide className="approval-schedule-dialog" onClose={onClose}>
  <div className="approval-schedule-body">
   <article className="approval-schedule-preview">
    <header><span className="approval-schedule-avatar">{accountName.slice(0,1).toLocaleUpperCase()}</span><strong title={accountName}>{accountName||'Conta social'}</strong><MoreHorizontal size={15}/></header>
    <div className="approval-schedule-preview-media">{preview&&previewIsImage?<img src={apiUrl('/attachments/'+preview.id)+'?preview=1'} alt={preview.name} width={200} height={200} loading="lazy"/>:preview&&previewIsVideo?<video src={apiUrl('/attachments/'+preview.id)+'?preview=1'} muted preload="metadata"/>:<FileText size={28}/>}</div>
    <div className="approval-schedule-preview-actions"><span><Heart size={15}/><MessageCircle size={15}/><Send size={15}/></span><Bookmark size={15}/></div>
    <p className="approval-schedule-preview-title">{title||'Título do post'}</p>
    <p className="approval-schedule-preview-caption">{caption||'A legenda e a mídia vêm do post. Para mudar, edite o post.'}</p>
   </article>
   <section className="approval-schedule-controls">
    <div><h3>Redes</h3></div>
    <div className="approval-schedule-networks" role="group" aria-label="Redes da publicação">{scheduleNetworks.map(network=><button type="button" key={network} className={selected.includes(network)?'selected':''} aria-pressed={selected.includes(network)} onClick={()=>setDraft(current=>({...current,networks:selected.includes(network)?selected.filter(item=>item!==network):[...selected,network]}))}>{networkIcons[network]}<span>{network}</span><small>Sem conta</small></button>)}</div>
    <div className="approval-schedule-dates"><PostingDate value={draft.scheduledAt||''} onChange={scheduledAt=>setDraft(current=>({...current,scheduledAt}))} disabled={false} dateLabel="Data" timeLabel="Horário (Brasília)"/></div>
    <p className="small muted approval-schedule-note">A legenda e a mídia vêm do post. Para mudar, edite o post.</p>
   </section>
  </div>
  <footer className="approval-schedule-footer ref-modal-footer"><button type="button" className="btn" onClick={onClose}>Cancelar</button><button type="button" className="btn primary" disabled={!draft.scheduledAt||!selected.length} onClick={()=>onSave({...draft,networks:selected})}>Salvar alterações</button></footer>
 </Modal>;
}

export default function PostApprovalFields({fields,value,onChange,disabled,media=[],compact=false,attachments}:{attachments?:ReactNode;compact?:boolean;fields:Field[];value:Record<string,any>;onChange:(key:string,value:any)=>void;disabled:boolean;media?:Media[]}){
 const data=useData(),[scheduleOpen,setScheduleOpen]=useState(false),[scheduleDialog,setScheduleDialog]=useState<ScheduleValue|null>(null),[captionTemplatesOpen,setCaptionTemplatesOpen]=useState(false);
 const approvalMode=value.approvalMode|| (value.approvalComponents?.length?'Detalhada':'Rápida');
 const board=data.records.boards.find(item=>item.id===value.boardId);
 const selectedClient=data.records.clients.find(item=>item.id===value.clientId);
 const mode=value.publishMode||'Não programado';
 const currentMode=modes.find(item=>item.name===mode)||modes[0];
 const templates=(data.records.textBank||[]).filter(item=>item.content?.trim());
 const destinationLabel=(target:any)=>{
  if(!target)return 'Não mover após a resposta';
  if(typeof target==='string')return `${board?.title||'Quadro atual'} · ${target}`;
  const targetBoard=data.records.boards.find(item=>item.id===target.boardId);
  return targetBoard?`${targetBoard.title} · ${target.column}`:'Destino da agência';
 };
 const routeOptions=(decision:string)=>{
  const global=data.settings.approvalDestinations?.[decision]??(decision==='Aprovado'?'Feito':'A fazer');
  const boardKey=decision==='Aprovado'?'routeApproved':decision==='Alterações'?'routeChanges':'routeRejected';
  const boardTarget=board?.[boardKey];
  const inherited=boardTarget==='@none'?null:boardTarget||global;
  const options=[{value:'',label:`Usar padrão ${boardTarget?'do quadro':'da agência'} · ${destinationLabel(inherited)}`},{value:'@none',label:'Não mover o trabalho'}];
  for(const item of data.records.boards)for(const column of item.columns||[])options.push({value:JSON.stringify({boardId:item.id,column}),label:`${item.title} · ${column}`});
  return options;
 };
 const selectedNetworks=Array.isArray(value.networks)?value.networks:[];
 const openSchedule=(publishMode:string)=>setScheduleDialog({publishMode,scheduledAt:value.scheduledAt||'',networks:selectedNetworks,format:value.format||'Automático'});
 const saveSchedule=(next:ScheduleValue)=>{onChange('publishMode',next.publishMode);onChange('scheduledAt',next.scheduledAt);onChange('networks',next.networks);onChange('format',next.format);setScheduleDialog(null);};
 const saveRoute=(key:string,next:string)=>onChange(key,next);
 const scheduledLocal=localDateTime(value.scheduledAt||'');
 return <div className={"post-approval-fields"+(compact?" is-compact":"")}>
  {compact&&attachments}
  <label>Título<input aria-label="Título do post" required value={value.title||''} placeholder={compact?'Ex: Post de lançamento, Instagram':'Nome da publicação'} onChange={e=>onChange('title',e.target.value)}/></label>
  <div className="post-caption-field"><label>Legenda / descrição</label><CaptionEditor value={value.caption||''} onChange={v=>onChange('caption',v)} disabled={disabled} toolbar={false} rows={3} label="Legenda / descrição"/><Popover label="Legendas padrão" open={captionTemplatesOpen} onOpenChange={setCaptionTemplatesOpen} width={300} className="btn post-caption-template-trigger" trigger={<><FileText size={13}/>Legendas padrão</>}><div className="post-caption-templates">{templates.length?templates.map(item=><button type="button" key={item.id} onClick={()=>{onChange('caption',item.content);setCaptionTemplatesOpen(false);}}><strong>{item.title}</strong><span>{item.content.slice(0,110)}</span></button>):<p>Nenhuma legenda padrão cadastrada no Banco de textos.</p>}</div></Popover><p className="small muted">O cliente vê esse texto junto da imagem.</p></div>
  {compact?<label className="post-client-field is-compact">Cliente<SelectMenu label="Cliente" searchable placeholder="Selecione..." value={value.clientId||''} disabled={disabled} onChange={v=>{onChange('clientId',v);onChange('projectId','');}} options={data.records.clients.map(c=>({value:c.id,label:c.title}))}/></label>:<label className="post-client-field"><span>Cliente</span><TaskChoice label="Escolher cliente" placeholder="Cliente" value={value.clientId||''} disabled={disabled} onChange={v=>{onChange('clientId',v);onChange('projectId','');}} icon={<Building2 size={14}/>} options={[{value:'',label:'Sem cliente'},...data.records.clients.map(c=>({value:c.id,label:c.title}))]}/></label>}
  {compact?<div className="post-priority-date ref-two-fields"><label>Prioridade<SelectMenu label="Prioridade" value={value.priority||'Normal'} disabled={disabled} options={[{value:'Baixa',label:'Baixa'},{value:'Normal',label:'Média'},{value:'Alta',label:'Alta'},...(value.priority==='Urgente'?[{value:'Urgente',label:'Urgente'}]:[])]} onChange={v=>onChange('priority',v)}/><small className="post-field-hint">Define a ordem na fila de aprovação do cliente</small></label><label>Data agendada de publicação<DatePicker label="Data agendada de publicação" value={scheduledLocal.slice(0,10)} disabled={disabled} onChange={day=>onChange('scheduledAt',day?new Date(`${day}T${scheduledLocal.slice(11,16)||'12:00'}:00-03:00`).toISOString():'')}/><small className="post-field-hint">Aparece no calendário e no gantt</small></label></div>:<>  <section className="post-publishing"><h3>Programação da publicação</h3><Popover label="Programação da publicação" role="menu" open={scheduleOpen} onOpenChange={setScheduleOpen} disabled={disabled} width={350} maxWidth={350} align="end" panelClassName="post-schedule-menu" className="post-schedule-trigger" trigger={<><span className="post-schedule-icon">{currentMode.icon}</span><span className="post-schedule-label"><strong>{mode}</strong><small>{mode==='Não programado'?'Clique para configurar':mode==='Programação manual'?'Agendada manualmente':'Agendada após aprovação'}</small></span><ChevronDown size={14}/></>}>{<><h4>Como deseja programar?</h4><p>Escolha uma opção para esta publicação.</p>{modes.map(option=><button type="button" role="menuitem" key={option.name} className={option.name===mode?'selected':''} onClick={()=>{setScheduleOpen(false);if(option.name==='Não programado'){onChange('publishMode',option.name);onChange('scheduledAt','');}else openSchedule(option.name);}}><span className="post-schedule-option-icon">{option.icon}</span><span><strong>{option.name}</strong><small>{option.description}</small></span>{option.name===mode&&<Check size={14}/>}</button>)}</>}</Popover><p>Escolha se a equipe programa o post antes ou depois da aprovação do cliente.</p></section>
  <label className="post-priority-field">Prioridade<PriorityChoice disabled={disabled} value={value.priority||''} onChange={v=>onChange('priority',v)}/><small className="small muted">Define a ordem na fila de trabalho do cliente.</small></label>
</>}
  <section className="post-network-summary"><h3>Onde vai sair</h3><div role="group" aria-label="Redes da publicação">{networks.map(network=><button type="button" key={network} className={`post-network-chip ${selectedNetworks.includes(network)?'selected':''}`} aria-pressed={selectedNetworks.includes(network)} disabled={disabled} onClick={()=>onChange('networks',selectedNetworks.includes(network)?selectedNetworks.filter(item=>item!==network):[...selectedNetworks,network])}>{networkIcons[network]}{network}</button>)}</div><small className="small muted">A seleção organiza o plano. Publicar em redes sociais dependerá da integração externa.</small></section>
  <fieldset className="plain-fieldset post-review-mode"><legend>Forma de aprovação</legend><div className="approval-decisions" role="radiogroup" aria-label="Forma de aprovação"><label className={approvalMode==='Rápida'?'selected':''}><input type="radio" name="approval-mode" checked={approvalMode==='Rápida'} disabled={disabled} onChange={()=>{onChange('approvalMode','Rápida');onChange('approvalComponents',[]);}}/><span>Rápida</span>{!compact&&<small>O cliente avalia o conteúdo completo.</small>}</label><label className={approvalMode==='Detalhada'?'selected':''}><input type="radio" name="approval-mode" checked={approvalMode==='Detalhada'} disabled={disabled} onChange={()=>onChange('approvalMode','Detalhada')}/><span>Detalhada</span>{!compact&&<small>O cliente decide cada item separadamente.</small>}</label></div>{compact&&<small className="post-field-hint">A rápida já vem selecionada. Use a detalhada somente quando precisar revisar cada item.</small>}{approvalMode==='Detalhada'&&<><details className="post-approval-example"><summary>Ver exemplo de aprovação detalhada</summary><p>Cada item de mídia recebe sua própria decisão. Uma solicitação de alteração ou reprovação exige justificativa.</p></details><Fields resource="tasks" fields={fields.filter(f=>f.key==='approvalComponents')} value={value} onChange={onChange} disabled={disabled}/></>}</fieldset>
  <details className="post-destinations"><summary>Ações após a resposta do cliente</summary><p className="small muted">Configure para onde a demanda vai após cada resultado. Ao herdar o padrão, a regra da agência é registrada nesta rodada.</p>{[['Aprovado','approvalDestinationApproved'],['Alteração pedida','approvalDestinationChanges'],['Reprovado','approvalDestinationRejected']].map(([label,key])=><label key={key}>{label}<SelectMenu label={`Destino após ${label.toLocaleLowerCase()}`} value={value[key]||''} disabled={disabled} options={routeOptions(label==='Alteração pedida'?'Alterações':label)} onChange={next=>saveRoute(key,next)}/></label>)}<label className="post-approval-tag-toggle"><input type="checkbox" checked={!!value.markApprovalTags} disabled={disabled} onChange={e=>onChange('markApprovalTags',e.target.checked)}/><span>Marcar etiquetas após aprovação</span></label></details>
  {compact&&<details className="post-advanced-scheduling"><summary>Opções de programação</summary>  <section className="post-publishing"><h3>Programação da publicação</h3><Popover label="Programação da publicação" role="menu" open={scheduleOpen} onOpenChange={setScheduleOpen} disabled={disabled} width={350} maxWidth={350} align="end" panelClassName="post-schedule-menu" className="post-schedule-trigger" trigger={<><span className="post-schedule-icon">{currentMode.icon}</span><span className="post-schedule-label"><strong>{mode}</strong><small>{mode==='Não programado'?'Clique para configurar':mode==='Programação manual'?'Agendada manualmente':'Agendada após aprovação'}</small></span><ChevronDown size={14}/></>}>{<><h4>Como deseja programar?</h4><p>Escolha uma opção para esta publicação.</p>{modes.map(option=><button type="button" role="menuitem" key={option.name} className={option.name===mode?'selected':''} onClick={()=>{setScheduleOpen(false);if(option.name==='Não programado'){onChange('publishMode',option.name);onChange('scheduledAt','');}else openSchedule(option.name);}}><span className="post-schedule-option-icon">{option.icon}</span><span><strong>{option.name}</strong><small>{option.description}</small></span>{option.name===mode&&<Check size={14}/>}</button>)}</>}</Popover><p>Escolha se a equipe programa o post antes ou depois da aprovação do cliente.</p></section>
  <label className="post-priority-field">Prioridade<PriorityChoice disabled={disabled} value={value.priority||''} onChange={v=>onChange('priority',v)}/><small className="small muted">Define a ordem na fila de trabalho do cliente.</small></label>
</details>}
  <details className="post-briefing"><summary>Briefing e organização do trabalho</summary><div className="post-briefing-people"><span>Responsáveis</span><AssigneePicker value={value} onChange={onChange} disabled={disabled}/></div><Fields resource="tasks" fields={fields.filter(f=>['description','boardId','column','projectId','dueDate','portalVisible'].includes(f.key))} value={value} onChange={onChange} disabled={disabled}/></details>
  {scheduleDialog&&<ScheduleDialog initial={scheduleDialog} media={media} title={value.title||''} caption={value.caption||''} accountName={selectedClient?.title||'Conta social'} onClose={()=>setScheduleDialog(null)} onSave={saveSchedule}/>}
 </div>;
}

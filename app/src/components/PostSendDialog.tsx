import {useState} from 'react';
import {AtSign,BadgeCheck,CalendarDays,Camera,Clock,FileText,Link2,Mail,Music2,PlaySquare,Plus,Send,Zap} from 'lucide-react';
import Modal from './Modal';
import {SelectMenu} from './ReferenceUI';
import PostingDate from './PostingDate';
import {useData,editable,byKey,type Item} from '../lib/data';
import {api,json} from '../lib/api';
import './PostSendDialog.css';

// "Enviar post para aprovação" no desenho da referência: o post é completado aqui (cliente, legenda, redes,
// programação e destino após a resposta), salvo e enviado numa nova rodada. Nenhum e-mail é disparado por aqui.
const networks:[string,any][]=[['Instagram',Camera],['Facebook',FileText],['TikTok',Music2],['YouTube',PlaySquare],['LinkedIn',FileText],['Threads',AtSign]];
const modes=[['Não programado','Não programar','Nada agendado','O post só vai para o cliente aprovar. A publicação você agenda depois, quando quiser.',CalendarDays],['Programação manual','Programação manual','Agenda agora','Você escolhe rede, data e horário. A publicação já fica agendada ao enviar, sem esperar o cliente.',Clock],['Programação automática','Programação automática','Agenda depois da aprovação','Você escolhe rede, data e horário. O sistema só agenda quando o cliente aprovar o post inteiro.',Zap]] as const;
export default function PostSendDialog({task,attachments,round,onClose,onSent,onAgencyApprove}:{task:Item;attachments:number;round:number;onClose:()=>void;onSent:(url:string)=>void;onAgencyApprove:()=>void}){
 const data=useData(),[value,setValue]=useState<any>(()=>({...editable(byKey.tasks,task),publishMode:task.publishMode||'Não programado',networks:Array.isArray(task.networks)?task.networks:[]}));
 const [files,setFiles]=useState<File[]>([]),[changeNote,setChangeNote]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const set=(k:string,v:any)=>setValue((x:any)=>({...x,[k]:v}));
 const board=data.records.boards.find(b=>b.id===value.boardId);
 const routes=[{value:'',label:'Usar padrão do quadro'},{value:'@none',label:'Não mover'},...(board?.columns||[]).map((c:string)=>({value:JSON.stringify({boardId:board!.id,column:c}),label:c}))];
 const hasMedia=attachments+files.length>0||/https?:\/\//.test(String(value.description||''));
 const blocked=!value.clientId?'Escolha o cliente antes de enviar.':!hasMedia?'Adicione a arte do post (imagem, vídeo ou link) antes de enviar.':value.publishMode!=='Não programado'&&!value.scheduledAt?'Escolha a data e o horário da programação.':'';
 const persist=async()=>{const row=await data.save('tasks',value,task.id,task.version);for(const f of files){const form=new FormData();form.append('file',f);await api(`/records/tasks/${task.id}/attachments?role=final`,{method:'POST',body:form});}setFiles([]);return row;};
 const send=async()=>{if(busy||blocked)return;setBusy(true);setError('');try{await persist();const out=await api<{url:string}>(`/tasks/${task.id}/approval`,json('POST',round>1&&changeNote.trim()?{changeNote:changeNote.trim()}:{}));await data.refresh();onSent(location.origin+out.url);}catch(e){setError((e as Error).message);}finally{setBusy(false);}};
 return <Modal title={<>Enviar post para <span className="title-accent">aprovação</span></>} ariaLabel="Enviar post para aprovação" className="post-send-modal" onClose={()=>{if(!busy)onClose();}}>
  <div className="ref-modal-body post-send-body">
   <div className="post-send-field"><span className="field-label">Anexos</span><div className="post-media-tiles"><label className="post-media-tile is-upload" aria-label="Adicionar imagem ou vídeo"><Plus size={16}/><span>mídia</span><input type="file" multiple accept="image/*,video/*" disabled={busy} onChange={e=>{const list=Array.from(e.target.files||[]);e.target.value='';if(list.some(f=>f.size>20*1024*1024)){setError('Cada arquivo deve ter até 20 MB.');return;}setFiles(x=>[...x,...list]);}}/></label>{attachments>0&&<span className="post-media-chip"><BadgeCheck size={12}/>{attachments} {attachments===1?'arquivo já anexado':'arquivos já anexados'}</span>}{files.map((f,i)=><span className="post-media-chip" key={i}>{f.name}</span>)}</div></div>
   <label>Cliente<SelectMenu label="Cliente" searchable placeholder="Selecione..." value={value.clientId||''} onChange={v=>{set('clientId',v);set('projectId','');}} options={data.records.clients.map(c=>({value:c.id,label:c.title}))}/></label>
   <div className="post-send-field"><span className="field-label">Como avisar o cliente</span><div className="post-send-notify">
    <button type="button" disabled title="O envio por e-mail depende do provedor de e-mail configurado no servidor"><span className="post-send-icon"><Mail size={15}/></span><span><strong>E-mail</strong><small>Indisponível nesta instalação.</small></span></button>
    <button type="button" className="is-on" aria-pressed="true"><span className="post-send-icon"><Link2 size={15}/></span><span><strong>Só gerar o link</strong><small>Nada é enviado. Você manda pelo WhatsApp.</small></span><i aria-hidden="true"/></button>
   </div></div>
   <label>Projeto<SelectMenu label="Projeto" value={value.projectId||''} onChange={v=>set('projectId',v)} options={[{value:'',label:'Nenhum'},...data.records.projects.filter(p=>!value.clientId||p.clientId===value.clientId).map(p=>({value:p.id,label:p.title}))]}/></label>
   <label>Legenda<textarea rows={4} placeholder="Legenda do post..." value={value.caption||''} onChange={e=>set('caption',e.target.value)}/><small className="post-field-hint">O cliente vê esse texto junto da imagem. Ele também fica como Legenda da demanda.</small></label>
   <div className="post-send-field"><span className="field-label">Onde vai sair</span><div className="post-send-networks">{networks.map(([n,Icon])=><button type="button" key={n} aria-pressed={value.networks.includes(n)} onClick={()=>set('networks',value.networks.includes(n)?value.networks.filter((x:string)=>x!==n):[...value.networks,n])}><Icon size={14}/>{n}</button>)}</div><small className="post-field-hint">O cliente vê essas redes na aprovação. Com programação, as redes dela entram junto.</small></div>
   <div className="post-send-field"><span className="field-label">Programação da publicação</span><div className="post-send-modes">{modes.map(([key,title,chip,text,Icon])=><button type="button" key={key} aria-pressed={value.publishMode===key} onClick={()=>set('publishMode',key)}><span className="post-send-icon"><Icon size={15}/></span><span><strong>{title}<em>{chip}</em></strong><small>{text}</small></span></button>)}</div>{value.publishMode!=='Não programado'&&<PostingDate value={value.scheduledAt||''} onChange={v=>set('scheduledAt',v)} disabled={busy}/>}</div>
   <section className="post-send-after"><p><strong>Depois da resposta do cliente</strong><small>Para qual etapa esta demanda vai. Vem com o padrão do quadro.</small></p>{[['Aprovado','approvalDestinationApproved'],['Alteração pedida','approvalDestinationChanges'],['Reprovado','approvalDestinationRejected']].map(([label,key])=><div key={key}><span>{label}</span><SelectMenu label={'Etapa de destino quando '+label.toLowerCase()} value={typeof value[key]==='object'&&value[key]?JSON.stringify(value[key]):value[key]||''} onChange={v=>set(key,v)} options={routes}/></div>)}
    <p className="post-send-also">Quando o cliente aprovar, também</p><div className="post-send-tag"><span><strong>Marcar com etiquetas</strong><small>Coloca Aprovado e, até a publicação ser agendada, Agendamento pendente.</small></span><button type="button" role="switch" className="ref-switch" aria-label="Marcar com etiquetas" aria-checked={!!value.markApprovalTags} onClick={()=>set('markApprovalTags',!value.markApprovalTags)}><i/></button></div></section>
   {round>1&&<label>O que foi ajustado <span className="muted">(opcional)</span><textarea rows={3} maxLength={2000} value={changeNote} onChange={e=>setChangeNote(e.target.value)}/></label>}
   <p className="post-field-hint">Será criada a rodada {round}. O link fica disponível para você copiar ou mandar pelo WhatsApp; nenhum e-mail é enviado por esta ação.</p>
   {(blocked||error)&&<p className="error" role="alert">{error||blocked}</p>}
  </div>
  <footer className="ref-modal-footer post-send-footer"><button type="button" className="btn post-send-agency" disabled={busy} onClick={onAgencyApprove}><BadgeCheck size={15}/>Aprovar pela agência</button><span className="post-send-spacer"/><button type="button" className="btn" disabled={busy} onClick={onClose}>Cancelar</button><button type="button" className="btn primary" disabled={busy||!!blocked} onClick={()=>void send()}><Send size={15}/>{busy?'Enviando…':'Enviar'}</button></footer>
 </Modal>;
}

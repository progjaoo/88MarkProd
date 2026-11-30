import {useState} from 'react';
import {ArrowUpRight,BadgeCheck,CircleCheck,Copy,ExternalLink,MessageCircle,RefreshCw,Send} from 'lucide-react';
import {useData,type Item} from '../lib/data';
import {useAuth} from '../lib/session';
import {api,json} from '../lib/api';
import Modal from './Modal';
import ConfirmAction from './ConfirmAction';
import {ClientAvatar} from './ClientEditor';
import PostSendDialog from './PostSendDialog';

const plainText=(html:string)=>html.replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').trim();
export const hasApprovalContent=(description:string,attachments:number)=>attachments>0||plainText(description||'').length>0;

/* Envio de uma rodada pelo próprio card: mesmas rotas usadas pela tela de Aprovação. */
export default function DemandApprovalSend({task,dirty,attachments,onChanged}:{
 task:Item;dirty:boolean;attachments:number;onChanged:()=>Promise<void>;
}){
 const data=useData(),{user}=useAuth();
 const [dialog,setDialog]=useState<''|'send'|'agency'|'link'>(''),[changeNote,setChangeNote]=useState(''),[link,setLink]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[copied,setCopied]=useState('');
 const rounds=data.approvals.filter(a=>a.taskId===task.id).sort((a,b)=>Number(b.round)-Number(a.round));
 const pending=rounds.find(a=>a.status==='Pendente'),approved=rounds[0]?.status==='Aprovado';
 const client=data.records.clients.find(c=>c.id===task.clientId);
 const kindLabel=task.kind==='Post'?'o post':'a demanda';
 const isPost=task.kind==='Post',postMedia=attachments>0||/https?:\/\//.test(String(task.description||'')),content=isPost?postMedia:hasApprovalContent(String(task.description||''),attachments);
 const message=link?`Oi, ${client?.title||'tudo bem'}! Separei ${kindLabel} “${task.title}” para você revisar no 88MarkPro. Acesse pelo link: ${link}`:'';
 if(!data.canCapability('approval')||!data.canEditResource('tasks'))return null;
 async function guarded(fn:()=>Promise<void>){
  if(dirty){setError('Salve as alterações antes de enviar para aprovação.');return;}
  setBusy(true);setError('');
  try{await fn();}catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 const send=()=>guarded(async()=>{
  const out=await api<{url:string}>(`/tasks/${task.id}/approval`,json('POST',rounds.length&&changeNote.trim()?{changeNote:changeNote.trim()}:{}));setChangeNote('');
  setLink(location.origin+out.url);await onChanged();setDialog('link');
 });
 const showLink=(round=pending)=>guarded(async()=>{
  if(!round)return;
  const out=await api<{url:string|null}>(`/approvals/${round.id}/link/copy`,json('POST'));
  if(!out.url)throw new Error('O link desta rodada foi revogado. Gere um novo link na tela de Aprovação.');
  setLink(location.origin+out.url);setDialog('link');
 });
 async function approveByAgency(){
  if(dirty)throw new Error('Salve as alterações antes de aprovar.');
  let id=pending?.id;
  if(!id)id=(await api<{id:string}>(`/tasks/${task.id}/approval`,json('POST'))).id;
  await api(`/approvals/${id}/decision`,json('POST',{name:user?.name||'Agência',decision:'Aprovado',reason:''}));
  data.toast('Aprovado pela agência.');setDialog('');await onChanged();
 }
 async function copy(kind:'link'|'message'){
  try{await navigator.clipboard.writeText(kind==='link'?link:message);setCopied(kind);}
  catch{setError('Não foi possível copiar. Selecione o link e copie manualmente.');}
 }
 return <div className="demand-approval-send" aria-label="Aprovação do cliente" role="group">
  {pending?<button type="button" className="btn approval-requested" disabled={busy} onClick={()=>void showLink()}>
   <span className="approval-status-icon" aria-hidden="true"><ExternalLink size={15}/></span><span>Aprovação solicitada<small>Ver aprovação do cliente</small></span><ArrowUpRight className="approval-status-go" size={14} aria-hidden="true"/></button>
   :approved?<><button type="button" className="btn approval-requested is-approved" disabled={busy} onClick={()=>void showLink(rounds[0])}>
   <span className="approval-status-icon" aria-hidden="true"><CircleCheck size={15}/></span><span>{task.kind==='Post'?'Post aprovado':'Demanda aprovada'}<small>Ver aprovação do cliente</small></span><ArrowUpRight className="approval-status-go" size={14} aria-hidden="true"/></button>
   <button type="button" className="btn" disabled={busy} onClick={()=>{setError('');if(dirty){setError('Salve as alterações antes de enviar para aprovação.');return;}setDialog('send');}}><RefreshCw size={15}/>Pedir nova aprovação</button></>
   :<button type="button" className="btn primary" disabled={busy} onClick={()=>{setError('');if(dirty){setError('Salve as alterações antes de enviar para aprovação.');return;}setDialog('send');}}>
   <Send size={15}/>{rounds.length?'Reenviar para aprovação':task.kind==='Post'?'Enviar post para aprovação':'Enviar para aprovação'}</button>}
  {!approved&&<button type="button" className="btn agency-approve" disabled={busy} onClick={()=>{setError('');setDialog('agency');}}><BadgeCheck size={15}/>Aprovar pela agência</button>}
  {error&&!dialog&&<p className="error small" role="alert">{error}</p>}
  {dialog==='send'&&task.kind==='Post'&&<PostSendDialog task={task} attachments={attachments} round={rounds.length+1} onClose={()=>setDialog('')} onAgencyApprove={()=>setDialog('agency')} onSent={url=>{setLink(url);setDialog('link');void onChanged();}}/>}
  {dialog==='send'&&task.kind!=='Post'&&<Modal title="Enviar para aprovação" className="demand-approval-send-modal" onClose={()=>{if(!busy)setDialog('');}}>
   <div className="ref-modal-body">
    {!task.clientId?<p className="error" role="alert">Escolha o cliente da demanda antes de enviar.</p>:
     <p className="demand-approval-send-client"><span aria-hidden="true">{client&&<ClientAvatar client={client}/>}</span><span><small>Cliente</small><strong>{client?.title||'Cliente'}</strong></span></p>}
    {!!task.clientId&&!content&&<p className="error" role="alert">{isPost?'Adicione a arte do post (arquivo ou link) em Arte pronta antes de enviar.':'Escreva o que o cliente precisa aprovar ou anexe um arquivo.'}</p>}
    {rounds.length>0&&<label>O que foi ajustado <span className="muted">(opcional)</span><textarea rows={3} maxLength={2000} value={changeNote} onChange={e=>setChangeNote(e.target.value)}/></label>}
    <p className="muted small">Será criada a rodada {rounds.length+1}. O link fica disponível para você copiar ou mandar pelo WhatsApp; nenhum e-mail é enviado por esta ação.</p>
    {error&&<p className="error" role="alert">{error}</p>}
   </div>
   <div className="ref-modal-footer">
    <button type="button" className="btn" disabled={busy} onClick={()=>setDialog('')}>Cancelar</button>
    <button type="button" className="btn primary" disabled={busy||!content||!task.clientId} onClick={()=>void send()}><Send size={15}/>{busy?'Enviando…':'Enviar'}</button>
   </div>
  </Modal>}
  {dialog==='link'&&<Modal title="Link de aprovação" className="demand-approval-link-modal" onClose={()=>{setDialog('');setCopied('');}}>
   <div className="ref-modal-body">
    <label>Link de aprovação<input readOnly value={link} onFocus={e=>e.target.select()}/></label>
    {copied&&<p className="small" role="status">{copied==='link'?'Link copiado.':'Mensagem copiada.'}</p>}
    {error&&<p className="error" role="alert">{error}</p>}
   </div>
   <div className="ref-modal-footer">
    <button type="button" className="btn" onClick={()=>void copy('link')}><Copy size={15}/>Copiar</button>
    <button type="button" className="btn" onClick={()=>void copy('message')}><Copy size={15}/>Copiar mensagem</button>
    <a className="btn primary" href={'https://wa.me/?text='+encodeURIComponent(message)} target="_blank" rel="noreferrer"><MessageCircle size={15}/>Mandar pelo WhatsApp</a>
    <button type="button" className="btn" onClick={()=>{setDialog('');setCopied('');}}>Fechar</button>
   </div>
  </Modal>}
  {dialog==='agency'&&<ConfirmAction title="Aprovar pela agência?" danger={false} confirmLabel="Aprovar"
   message={<>A agência registra a aprovação de <strong>{task.title}</strong>{pending?' na rodada '+pending.round:' em uma nova rodada'}. A decisão fica no histórico com o seu nome.</>}
   onClose={()=>setDialog('')} onConfirm={approveByAgency}/>}
 </div>;
}

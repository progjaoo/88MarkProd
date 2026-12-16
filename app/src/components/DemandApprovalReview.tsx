import {useState} from 'react';
import {Check,Clock,Copy,ExternalLink,History,Pencil,RotateCw,Send} from 'lucide-react';
import Modal from './Modal';
import ConfirmAction from './ConfirmAction';
import ApprovalMedia from './ApprovalMedia';
import {RichContent} from './RichText';
import {DemandApprovalBadge} from './DemandApprovalViews';
import {ClientAvatar} from './ClientEditor';
import {api,dateLabel,json} from '../lib/api';
import {useData,type Item} from '../lib/data';
import './DemandApprovalReview.css';

type Props={approval:any;client?:Item;canManage:boolean;onEdit?:()=>void;onClose:()=>void};

export default function DemandApprovalReview({approval:initial,client,canManage,onEdit,onClose}:Props){
 const data=useData();
 const approval=data.approvals.find(item=>item.id===initial.id)||initial;
 const [url,setUrl]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [rotate,setRotate]=useState(false);
 const [resend,setResend]=useState(false),[changeNote,setChangeNote]=useState('');
 const latestRound=!data.approvals.some(item=>item.taskId===approval.taskId&&Number(item.round)>Number(approval.round));
 const [copied,setCopied]=useState(false);
 const decided=approval.status!=='Pendente';
 const outcome=approval.status==='Aprovado'?'Aprovada':approval.status==='Alterações'?'Ajuste pedido':approval.status==='Reprovado'?'Reprovada':'Decisão';
 const eventLabel=approval.decidedByTeam?(approval.status==='Aprovado'?'Aprovada pela agência':'Decisão registrada pela agência'):approval.status==='Aprovado'?'Cliente aprovou':approval.status==='Alterações'?'Cliente pediu ajuste':approval.status==='Reprovado'?'Cliente reprovou':'Resposta registrada';
 const clientName=client?.title||'Sem cliente';
 const snapshots=approval.snapshot;
 const past=data.approvals.filter(item=>item.taskId===approval.taskId&&item.id!==approval.id)
  .sort((a,b)=>b.round-a.round);
 const previousDecisions=approval.pastDecisions||[];
 const rows=[
  ...previousDecisions.map((entry:any)=>({id:entry.id,label:'Decisão anterior',date:entry.createdAt,
   person:entry.name,body:[entry.decision,entry.reason].filter(Boolean).join(' · ')})),
  ...past.map(item=>({id:item.id,label:'Rodada '+item.round,date:item.decidedAt||item.createdAt,
   person:item.decidedBy||item.sentBy,body:[item.status,item.reason,item.snapshot?.changeNote&&'Ajuste informado: '+item.snapshot.changeNote].filter(Boolean).join(' · ')}))
 ].sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));

 async function link(){
  const result=await api<{url:string}>('/approvals/'+approval.id+'/link/copy',json('POST'));
  const full=new URL(result.url,window.location.origin).href;
  setUrl(full);
  return full;
 }
 async function copy(){
  if(busy)return;
  setBusy(true);setError('');
  try{
   const target=await link();
   try{await navigator.clipboard.writeText(target);setCopied(true);}
   catch{setError('Copie o endereço no campo abaixo.');}
  }catch(failure){setError((failure as Error).message);}
  finally{setBusy(false);}
 }
 async function viewAsClient(){
  if(busy)return;
  if(url){window.open(url,'_blank','noopener,noreferrer');return;}
  const windowRef=window.open('about:blank','_blank');
  if(windowRef)windowRef.opener=null;
  setBusy(true);setError('');
  try{
   const target=await link();
   if(windowRef)windowRef.location.replace(target);
   else setError('Abra a revisão pelo link abaixo.');
  }catch(failure){windowRef?.close();setError((failure as Error).message);}
  finally{setBusy(false);}
 }
 const close=()=>{if(!busy)onClose();};
 return <>
  <Modal title={snapshots.title} className="demand-approval-review" onClose={close}>
   <div className="demand-review-content">
    <div className="demand-review-meta">
     <DemandApprovalBadge status={approval.status}/>
     <span className="demand-review-client">{client&&<span aria-hidden="true"><ClientAvatar client={client}/></span>}{clientName}</span>
     <span title={dateLabel(approval.createdAt)}>Enviada em {dateLabel(approval.createdAt)}{approval.sentBy?' por '+approval.sentBy:''}</span>
    </div>
    <section className="demand-review-material" aria-label="Conteúdo para aprovação">
     <h3>Conteúdo para aprovação</h3>
     <RichContent value={snapshots.description||'Sem descrição.'}/>
     {(snapshots.files?.length>0||snapshots.links?.length>0)&&<div className="demand-review-attachments"><h3>Anexos</h3>
      <ApprovalMedia files={snapshots.files} links={snapshots.links} url={id=>'/attachments/'+id}/>
     </div>}
    </section>
    {decided&&<section className="demand-review-response" data-tone={approval.status==='Aprovado'?'approved':approval.status==='Alterações'?'adjustment':'rejected'} aria-label="Resposta do cliente">
     <h3>{outcome}</h3>
     <p>{approval.reason||'Decisão registrada sem observações.'}</p>
     {Object.entries(approval.components||{}).map(([name,result]:any)=><p key={name}><strong>{name}</strong> · {result.decision}{result.reason?' · '+result.reason:''}</p>)}
    </section>}
    {canManage&&<div className="demand-review-links" role="group" aria-label="Link da revisão">
     {decided&&approval.status!=='Aprovado'&&latestRound&&<button type="button" className="btn primary" disabled={busy} onClick={()=>setResend(true)}><Send size={14}/>Reenviar para o cliente</button>}
     <button type="button" className="btn" disabled={busy} onClick={()=>void copy()}><Copy size={14}/>{copied?'Link copiado':'Copiar link de aprovação'}</button>
     <button type="button" className="btn" disabled={busy} onClick={()=>setRotate(true)}><RotateCw size={14}/>Gerar novo link</button>
     <button type="button" className="btn" disabled={busy} onClick={()=>void viewAsClient()}><ExternalLink size={14}/>Ver como o cliente</button>
    </div>}
    {error&&<p className="error" role="alert">{error}</p>}
    {url&&<div className="demand-review-link-value"><label>Link de aprovação<input readOnly value={url} onFocus={event=>event.target.select()}/></label>
     <a href={url} target="_blank" rel="noreferrer"><ExternalLink size={13}/>Abrir revisão</a>
    </div>}
    <section className="demand-review-history" aria-label="Histórico da aprovação">
     <h3>Histórico</h3>
     <ol className="demand-review-steps" aria-label="Etapas da aprovação">
      <li data-complete="true"><span><Check size={13}/></span>Enviada</li>
      <li data-complete={decided||undefined} aria-current={!decided?'step':undefined}><span>{decided?<Check size={13}/>:2}</span>{decided?'Analisada':'Cliente analisando'}</li>
      <li aria-current={decided?'step':undefined}><span>{decided?<Check size={13}/>:3}</span>{outcome}</li>
     </ol>
     <ol className="demand-review-events">
      <li className="demand-review-event"><span className="demand-event-icon"><Clock size={15}/></span><div>
       <strong>{decided?eventLabel:'Aguardando resposta do cliente'}</strong>
       {decided&&<><p>{approval.decidedBy||'Aprovador'} · <DemandApprovalBadge status={approval.status}/></p>
        {approval.reason&&<p className="demand-review-reason">{approval.reason}</p>}
        <time dateTime={approval.decidedAt}>{dateLabel(approval.decidedAt)}</time>
       </>}
      </div></li>
      {rows.filter(row=>Date.parse(row.date)>=Date.parse(approval.createdAt)).map(row=><li className="demand-review-event" key={row.id}><span className="demand-event-icon"><History size={15}/></span>
       <div><strong>{row.label}</strong>{row.person&&<span className="demand-event-person">{row.person}</span>}
        {row.body&&<p className="demand-review-reason">{row.body}</p>}<time dateTime={row.date}>{dateLabel(row.date)}</time>
       </div>
      </li>)}
      <li className="demand-review-event"><span className="demand-event-icon"><Send size={15}/></span><div>
       <strong>{approval.round>1?'Ajustada e reenviada ao cliente':'Enviada para aprovação'}</strong><span className="demand-event-person">{approval.sentBy||'Pela agência'}</span>
       {snapshots.changeNote&&<p className="demand-review-reason">{snapshots.changeNote}</p>}
       <time dateTime={approval.createdAt}>{dateLabel(approval.createdAt)} · Rodada {approval.round}</time>
      </div></li>
      {rows.filter(row=>!(Date.parse(row.date)>=Date.parse(approval.createdAt))).map(row=><li className="demand-review-event" key={row.id}><span className="demand-event-icon"><History size={15}/></span>
       <div><strong>{row.label}</strong>{row.person&&<span className="demand-event-person">{row.person}</span>}
        {row.body&&<p className="demand-review-reason">{row.body}</p>}<time dateTime={row.date}>{dateLabel(row.date)}</time>
       </div>
      </li>)}

     </ol>
    </section>
   </div>
   <footer className="ref-modal-footer">
    {onEdit&&<button type="button" className="btn" disabled={busy} onClick={onEdit}><Pencil size={14}/>Editar</button>}
    <button type="button" className="btn" disabled={busy} onClick={close}>Fechar</button>
   </footer>
  </Modal>
  {resend&&<Modal title="Reenviar para o cliente" className="demand-approval-resend" onClose={()=>{if(!busy)setResend(false);}}>
   <div className="ref-modal-body">
    <p className="muted small">A rodada {Number(approval.round)+1} usa o conteúdo atual do card. Se ainda falta ajustar o que o cliente pediu, edite o card antes de reenviar. O link anterior passa a indicar esta nova versão.</p>
    <label>O que foi ajustado <span className="muted">(opcional)</span><textarea autoFocus rows={3} maxLength={2000} value={changeNote} onChange={e=>setChangeNote(e.target.value)}/></label>
    {error&&<p className="error" role="alert">{error}</p>}
   </div>
   <div className="ref-modal-footer">
    <button type="button" className="btn" disabled={busy} onClick={()=>setResend(false)}>Cancelar</button>
    <button type="button" className="btn primary" disabled={busy} onClick={()=>void (async()=>{setBusy(true);setError('');try{
     await api('/tasks/'+approval.taskId+'/approval',json('POST',changeNote.trim()?{changeNote:changeNote.trim()}:{}));
     await data.refresh();setResend(false);data.toast('Nova rodada enviada ao cliente.');onClose();
    }catch(failure){setError((failure as Error).message);}finally{setBusy(false);}})()}><Send size={14}/>{busy?'Enviando…':'Reenviar'}</button>
   </div>
  </Modal>}
  {rotate&&<ConfirmAction title="Gerar novo link?" message="O novo endereço substituirá o link atual desta revisão."
   confirmLabel="Gerar novo link" onClose={()=>setRotate(false)} onConfirm={async()=>{
    const result=await api<{url:string}>('/approvals/'+approval.id+'/link',json('POST'));
    setUrl(new URL(result.url,window.location.origin).href);setCopied(false);setRotate(false);data.toast('Novo link gerado.');
   }}/>}

 </>;
}

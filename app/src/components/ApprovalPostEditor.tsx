import {useEffect,useMemo,useState} from 'react';
import {Check,Cloud,Download,FileImage,History,MessageSquare,Send,Trash2,UploadCloud,Link2,RotateCw} from 'lucide-react';
import Modal from './Modal';
import PostApprovalFields from './PostApprovalFields';
import ApprovalDecision from './ApprovalDecision';
import ApprovalComponents,{type ComponentDecisions} from './ApprovalComponents';
import ConfirmAction from './ConfirmAction';
import {useData,byKey,editable,type Item} from '../lib/data';
import {useAuth} from '../lib/session';
import {api,apiUrl,dateLabel,json} from '../lib/api';
import {approvalLinkThumbnail} from '../../../shared/approvalPresentation.js';
import './ApprovalPostEditor.css';

type Props={task:Item;approval:any;onClose:()=>void};
type Attachment={id:string;name:string;size?:number;created_at?:string;url?:string|null;thumbnail_url?:string|null};
const initialValue=(task:Record<string,any>)=>{const fields=editable(byKey.tasks,task);return {kind:'Post',priority:'Normal',status:'Aberta',...fields,publishMode:fields.publishMode||(fields.scheduledAt?'Programação manual':'Não programado'),approvalMode:fields.approvalMode||(fields.approvalComponents?.length?'Detalhada':'Rápida')};};
const mediaType=(name:string)=>/\.(png|jpe?g|webp|gif|avif)$/i.test(name)?'image':/\.(mp4|webm|mov|m4v)$/i.test(name)?'video':'file';

export default function ApprovalPostEditor({task,approval:initialApproval,onClose}:Props){
 const data=useData(),{user}=useAuth();
 const [saved,setSaved]=useState<Item>(task),[value,setValue]=useState<Record<string,any>>(()=>initialValue(task));
 const [baseline,setBaseline]=useState(()=>JSON.stringify(initialValue(task))),[details,setDetails]=useState<any>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[freshLink,setFreshLink]=useState(''),[removeOpen,setRemoveOpen]=useState(false),[revokeOpen,setRevokeOpen]=useState(false),[comment,setComment]=useState('');
 const [activeApprovalId,setActiveApprovalId]=useState(initialApproval.id),[newRound,setNewRound]=useState<any>(null),[decision,setDecision]=useState('Aprovado'),[reason,setReason]=useState(''),[componentDecisions,setComponentDecisions]=useState<ComponentDecisions>({});
 const canEdit=data.canEditResource('tasks'),dirty=JSON.stringify(value)!==baseline;
 const approval=newRound?.id===activeApprovalId?newRound:data.approvals.find(row=>row.id===activeApprovalId)||initialApproval;
 const attached=(details?.attachments||[]) as Attachment[];
 const selectedMedia=useMemo(()=>Array.isArray(value.mediaIds)?value.mediaIds:attached.map(file=>file.id),[value.mediaIds,attached]);
 const rounds=[...data.approvals.filter(row=>row.taskId===saved.id),...(newRound&&!data.approvals.some(row=>row.id===newRound.id)?[newRound]:[])].sort((a,b)=>a.round-b.round);

 useEffect(()=>{let live=true;api(`/records/tasks/${task.id}/detail`).then(out=>{if(live)setDetails(out);}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;};},[task.id]);
 useEffect(()=>{setDecision('Aprovado');setReason('');setComponentDecisions(Object.fromEntries((approval?.snapshot?.components||[]).map((name:string)=>[name,{decision:'Aprovado',reason:''}])));},[activeApprovalId,approval?.id]);

 const refreshDetails=async()=>setDetails(await api(`/records/tasks/${saved.id}/detail`));
 const persist=async(next=value)=>{
  if(!next.boardId)throw new Error('Selecione um quadro antes de salvar este post.');
  const row=await data.save('tasks',editable(byKey.tasks,next),saved.id,saved.version);
  setSaved(row);setValue(initialValue(row));setBaseline(JSON.stringify(initialValue(row)));
  setDetails(await api(`/records/tasks/${row.id}/detail`));
  return row;
 };
 const run=async(action:()=>Promise<void>)=>{setBusy(true);setError('');try{await action();}catch(e){setError((e as Error).message);}finally{setBusy(false);}};

 const upload=async(files:File[])=>{
  if(!canEdit||!files.length)return;
  const allowed=files.filter(file=>file.type.startsWith('image/')||file.type.startsWith('video/'));
  if(allowed.length!==files.length){setError('Anexe somente imagens ou vídeos.');return;}
  if(files.some(file=>file.size>20*1024*1024)){setError('Cada mídia deve ter até 20 MB.');return;}
  await run(async()=>{
   let current=saved;
   // Fix the active set before adding an attachment so cancelling this editor cannot silently include it later.
   if(!Array.isArray(value.mediaIds)){
    const explicit=attached.map(file=>file.id);
    current=await data.save('tasks',editable(byKey.tasks,{...value,mediaIds:explicit}),saved.id,saved.version);
    setSaved(current);setValue({...value,mediaIds:explicit});setBaseline(JSON.stringify(initialValue({...current,mediaIds:explicit})));
   }
   const added:string[]=[];
   for(const file of files){const body=new FormData();body.append('file',file);const result=await api<{id:string}>(`/records/tasks/${current.id}/attachments`,{method:'POST',body});added.push(result.id);}
   const next=[...new Set([...selectedMedia,...added])];setValue(currentValue=>({...currentValue,mediaIds:next}));
   await refreshDetails();
  });
 };

 const requestNewRound=()=>run(async()=>{
  let current=saved;
  if(dirty)current=await persist(value);
  const result=await api<{id:string;round:number;url:string}>(`/tasks/${current.id}/approval`,json('POST'));
  const currentFiles=attached.filter(file=>selectedMedia.includes(file.id));
  const snapshot={title:current.title,caption:current.caption||'',description:current.description||'',kind:'Post',format:current.format||'Feed',version:current.version,
   components:current.approvalMode==='Detalhada'?(current.approvalComponents?.length?current.approvalComponents:currentFiles.map(file=>file.name)):[],files:currentFiles,mediaIds:currentFiles.map(file=>file.id),
   clientId:current.clientId||'',boardId:current.boardId,column:current.column||'',priority:current.priority||'',scheduledAt:current.scheduledAt||'',publishMode:current.publishMode||'Não programado',networks:current.networks||[],approvalMode:current.approvalMode||'Rápida',markApprovalTags:!!current.markApprovalTags};
  const created={id:result.id,taskId:current.id,round:result.round,status:'Pendente',createdAt:new Date().toISOString(),sentBy:user?.name||'Equipe',snapshot,pastDecisions:[]};
  setNewRound(created);setActiveApprovalId(result.id);setFreshLink(location.origin+result.url);await data.refresh();
  const latest=await api<Item>(`/records/tasks/${current.id}`);setSaved(latest);setValue(initialValue(latest));setBaseline(JSON.stringify(initialValue(latest)));
  setDetails(await api(`/records/tasks/${latest.id}/detail`));
 });

 const registerDecision=()=>run(async()=>{
  const payload={name:user?.name||'Equipe',...((approval.snapshot.components||[]).length?{components:componentDecisions}:{decision,reason})};
  await api(`/approvals/${approval.id}/decision`,json('POST',payload));setNewRound(null);await data.refresh();
 });
 const sendComment=()=>{if(!comment.trim())return;void run(async()=>{await api(`/records/tasks/${saved.id}/comments`,json('POST',{body:comment.trim()}));setComment('');await refreshDetails();await data.refresh();});};
 const copyLink=()=>run(async()=>{const result=await api<{url:string}>(`/approvals/${approval.id}/link/copy`,json('POST'));setFreshLink(location.origin+result.url);});
 const renewLink=()=>run(async()=>{const result=await api<{url:string}>(`/approvals/${approval.id}/link`,json('POST'));setFreshLink(location.origin+result.url);await data.refresh();});
 const revokeLink=async()=>{await api(`/approvals/${approval.id}/link`,json('POST',{revoke:true}));setFreshLink('');await data.refresh();};
 const deleteTask=async()=>{if(dirty)throw new Error('Salve as alterações antes de excluir este post.');await data.remove('tasks',saved);onClose();};
 const activeFiles=attached.filter(file=>selectedMedia.includes(file.id));
 const returnLink=(approval.snapshot.links||[]).find((link:any)=>approvalLinkThumbnail([link]));
 const returnThumb=approval.snapshot.files?.[0]?apiUrl('/attachments/'+approval.snapshot.files[0].id)+'?preview=1':approvalLinkThumbnail(approval.snapshot.links||[]);
 const historyEvents=rounds.flatMap((round:any)=>[
  {key:`${round.id}-sent`,title:`Rodada ${round.round} enviada`,detail:round.sentBy||'Equipe',date:round.createdAt,kind:'sent'},
  ...(round.pastDecisions||[]).map((item:any,index:number)=>({key:`${round.id}-past-${index}`,title:`Resposta anterior · ${item.decision||'Registrada'}`,detail:[item.name,item.reason].filter(Boolean).join(' · '),date:item.createdAt,kind:'decision'})),
  ...(round.decisionId||round.decidedBy? [{key:`${round.id}-decision`,title:`${round.status}`,detail:[round.decidedBy,round.reason].filter(Boolean).join(' · '),date:round.decidedAt,kind:'decision'}]:[])
 ]).sort((a:any,b:any)=>new Date(a.date||0).getTime()-new Date(b.date||0).getTime());

 return <>
  <Modal title={<>Editar <span className="approval-post-title-accent">post</span></>} ariaLabel="Editar post" className="approval-post-editor" onClose={onClose}>
   <form id="approval-post-form" className="ref-modal-body approval-post-body" onSubmit={event=>{event.preventDefault();void run(async()=>{await persist(value);onClose();});}}>
    {error&&<p className="error" role="alert">{error}</p>}
    <button type="button" className="btn approval-request-bar" disabled={busy||approval?.status==='Pendente'||!canEdit||!data.canCapability('approval')} onClick={()=>void requestNewRound()}><RotateCw size={13}/>{busy?'Salvando…':'Pedir nova aprovação'}</button>
    <section className="approval-return-block" aria-label="Retorno do cliente">
     <span className="approval-return-heading">Retorno do cliente</span>
     <div className="approval-return-card">
      {returnThumb?<div className="approval-return-thumbnail">{!approval.snapshot.files?.[0]||mediaType(approval.snapshot.files[0].name)==='image'?<img src={returnThumb} alt="" width={44} height={44} loading="lazy"/>:mediaType(approval.snapshot.files[0].name)==='video'?<video src={returnThumb} muted preload="metadata"/>:<FileImage size={16}/>}</div>:<div className="approval-return-thumbnail"><FileImage size={16}/></div>}
      <div className="approval-return-content"><div className="approval-return-topline"><span>Post</span><strong className={`approval-return-status ${approval.status==='Aprovado'?'approved':approval.status==='Pendente'?'pending':'changes'}`}>{approval.status==='Aprovado'&&<Check size={10}/>} {approval.status}</strong></div>
       <p>{data.records.clients.find(client=>client.id===approval.snapshot.clientId)?.title||'Cliente'} · {dateLabel(approval.decidedAt||approval.createdAt)}</p>
      </div>
      {approval.snapshot.files?.[0]?<a className="approval-return-download" href={apiUrl('/attachments/'+approval.snapshot.files[0].id)} target="_blank" rel="noreferrer" aria-label="Baixar mídia da aprovação"><Download size={14}/></a>:returnLink?<a className="approval-return-download" href={returnLink.url} target="_blank" rel="noreferrer" aria-label="Abrir link da mídia aprovada"><Link2 size={14}/></a>:null}
     </div>
     <p className="approval-return-instruction">Cada mídia é decidida à parte. Para responder, troque a mídia na seção Anexos ou solicite uma nova aprovação. O histórico desta rodada permanece preservado.</p>
     {approval.reason&&<blockquote className="approval-return-reason">{approval.reason}</blockquote>}
    </section>

    <section className="approval-media-editor"><div className="approval-section-heading"><div><h3>Anexos</h3></div></div>
     {!attached.length&&<div className="approval-media-empty"><FileImage size={19}/><span>Nenhuma mídia anexada</span><small>Inclua uma imagem ou vídeo para enviar o post ao cliente.</small></div>}
     <div className="approval-media-grid">{attached.map(file=>{const type=file.url?'image':mediaType(file.name),active=selectedMedia.includes(file.id),src=file.url&&file.thumbnail_url?file.thumbnail_url:apiUrl('/attachments/'+file.id)+'?preview=1';return <article className={`approval-media-card ${active?'active':''}`} key={file.id}>
      <label className="approval-media-select" title={active?'Incluir na publicação':'Mídia fora do envio'}><input type="checkbox" aria-label={`${active?'Incluir':'Não incluir'} ${file.name} na publicação`} checked={active} disabled={!canEdit||busy} onChange={event=>setValue(current=>({...current,mediaIds:event.target.checked?[...new Set([...selectedMedia,file.id])]:selectedMedia.filter(id=>id!==file.id)}))}/><span>{active?'Incluir na publicação':'Mídia fora do envio'}</span></label>
      <div className="approval-media-preview">{type==='image'?<img src={src} alt={file.name} loading="lazy" width={68} height={80}/>:type==='video'?<video src={src} muted controls preload="metadata" aria-label={file.name}/>:<FileImage size={24}/>}<a className="approval-media-download" href={file.url||apiUrl('/attachments/'+file.id)} target="_blank" rel="noreferrer" aria-label={(file.url?'Abrir ':'Baixar ')+file.name}><Download size={12}/></a></div>
     </article>;})}
      <label className="btn approval-upload-button approval-upload-tile"><UploadCloud size={17}/><span>Adicionar mídia</span><input type="file" accept="image/*,video/*" multiple disabled={busy||!canEdit} onChange={event=>{const files=Array.from(event.target.files||[]);event.target.value='';void upload(files);}}/></label>
      <button type="button" className="approval-drive-tile" disabled title="Integração com Google Drive: implementação futura"><Cloud size={16}/><span>Google Drive</span><small>Implementação futura</small></button>
     </div>
     <p className="approval-media-help">Fotos, vídeos e links de mídia podem ser aprovados ou receber pedido de alteração separadamente.</p>
     {activeFiles.length===0&&attached.length>0&&<p className="small error">Selecione ao menos uma mídia para incluir no próximo envio.</p>}
    </section>

    <PostApprovalFields fields={byKey.tasks.fields} value={value} onChange={(key,next)=>setValue(current=>({...current,[key]:next}))} disabled={busy||!canEdit} media={activeFiles}/>

    <section className="approval-timeline"><div className="approval-section-heading"><div><h3><History size={15}/> Histórico de aprovação</h3><p>As rodadas anteriores e suas respostas ficam preservadas.</p></div></div>{historyEvents.length?<ol>{historyEvents.map((entry:any)=><li key={entry.key} className={entry.kind}><span className="approval-timeline-dot"/><div><strong>{entry.title}</strong><small>{entry.detail||'—'}</small></div><time>{entry.date?dateLabel(entry.date):'—'}</time></li>)}</ol>:<p className="approval-history-empty">Ainda não há eventos de aprovação registrados.</p>}</section>

    {canEdit&&<details className="approval-link-management"><summary>Gerenciar link de aprovação</summary><div className="approval-link-actions"><button type="button" className="btn" disabled={busy} onClick={()=>void copyLink()}><Link2 size={13}/>Copiar / abrir link</button><button type="button" className="btn" disabled={busy} onClick={()=>void renewLink()}><RotateCw size={13}/>Renovar link</button><button type="button" className="btn" disabled={busy} onClick={()=>setRevokeOpen(true)}><Link2 size={13}/>Revogar link</button></div></details>}

    {approval.status==='Pendente'&&data.canCapability('approval')&&<section className="approval-internal-decision"><h3>Registrar decisão da equipe</h3><p>Use este controle apenas quando a decisão do cliente tiver sido recebida fora do portal.</p><div>{approval.snapshot.components?.length?<ApprovalComponents names={approval.snapshot.components} value={componentDecisions} onChange={setComponentDecisions}/>:<><ApprovalDecision value={decision} onChange={setDecision} disabled={busy}/><label>Justificativa<textarea rows={3} required={decision!=='Aprovado'} value={reason} onChange={event=>setReason(event.target.value)}/></label></>}<button type="button" className="btn" disabled={busy||(!reason.trim()&&decision!=='Aprovado')} onClick={()=>void registerDecision()}><Check size={14}/>Registrar resposta recebida</button></div></section>}

    <details className="approval-comments"><summary><MessageSquare size={14}/> Comentários e histórico do post</summary><div>{details?.comments?.map((entry:any)=><article className="approval-comment" key={entry.id}><strong>{entry.author}</strong><time>{dateLabel(entry.created_at)}</time><p>{entry.body}</p></article>)}{!details?.comments?.length&&<p className="small muted">Nenhum comentário registrado.</p>}{details?.history?.map((entry:any,index:number)=><article className="approval-comment" key={`${entry.created_at}-${index}`}><strong>{entry.author} · {entry.action==='request_approval'?'Envio para aprovação':'Atualização do post'}</strong><time>{dateLabel(entry.created_at)}</time><p>{entry.detail?.round?`Rodada ${entry.detail.round}`:'Registro atualizado'}</p></article>)}<div className="approval-comment-form"><label>Novo comentário<textarea rows={2} value={comment} onChange={event=>setComment(event.target.value)} placeholder="Escreva um comentário para a equipe"/></label><button type="button" className="btn" disabled={busy||!comment.trim()} onClick={sendComment}><Send size={13}/>Comentar</button></div></div></details>
   </form>
   {freshLink&&<div className="approval-fresh-link" role="status"><strong>Rodada {newRound?.round||'nova'} criada</strong><span>Copie e compartilhe este link com o cliente:</span><input readOnly value={freshLink} onFocus={event=>event.target.select()}/></div>}
   <footer className="ref-modal-footer approval-post-footer"><div className="approval-post-footer-left">{canEdit&&<button type="button" className="btn danger" disabled={busy} onClick={()=>setRemoveOpen(true)}><Trash2 size={14}/>Excluir</button>}<div className="approval-post-footer-meta"><span>Versão {saved.version}{dirty?' · Alterações não salvas':''}</span>{approval.status==='Pendente'&&<span>Aguardando resposta do cliente</span>}</div></div><div className="approval-post-footer-actions"><button type="button" className="btn" disabled={busy} onClick={onClose}>Cancelar</button>{canEdit&&<button type="submit" form="approval-post-form" className="btn primary" disabled={busy}>{busy?'Salvando…':'Salvar'}</button>}</div></footer>
  </Modal>
  {removeOpen&&<ConfirmAction title="Excluir este post?" message={<>Excluir <strong>{saved.title}</strong>? O servidor preserva as regras de dependência de aprovações e histórico.</>} busy={busy} confirmLabel="Excluir post" onClose={()=>setRemoveOpen(false)} onConfirm={deleteTask}/>}
  {revokeOpen&&<ConfirmAction title="Revogar link de aprovação?" message={<>O link público da rodada {approval.round} deixará de funcionar. O registro e as decisões continuam no histórico.</>} busy={busy} confirmLabel="Revogar link" onClose={()=>setRevokeOpen(false)} onConfirm={async()=>{await revokeLink();setRevokeOpen(false);}}/>}
 </>;
}

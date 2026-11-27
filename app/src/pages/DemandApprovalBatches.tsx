import {useRef,useState,type FormEvent} from 'react';
import {Link,useNavigate,useSearchParams} from 'react-router-dom';
import {ArrowDown,ArrowLeft,Check,ClipboardList,ExternalLink,Layers,Link2,Plus,Send} from 'lucide-react';
import ConfirmAction from '../components/ConfirmAction';
import {SelectMenu} from '../components/ReferenceUI';
import DemandApprovalFields from '../components/DemandApprovalFields';
import {newDraft,submitDemandApproval,maxFiles,type Draft,type PublishedBatch} from '../lib/demandApproval';
import {api,dateLabel,json} from '../lib/api';
import {useData} from '../lib/data';

type SentRound={id:string;batchId:string;batchName?:string;createdAt:string;status:string;round:number;snapshot:{title:string;kind?:string;clientId?:string;boardId?:string}};
const maxItems=20;
export default function DemandApprovalBatches(){
 const data=useData();
 const navigate=useNavigate();
 const [params]=useSearchParams();
 const [client,setClient]=useState(params.get('cliente')||'');
 const [name,setName]=useState('');
 const [drafts,setDrafts]=useState(()=>[newDraft()]);
 const [pendingLink,setPendingLink]=useState<string|null>(null);
 const [published,setPublished]=useState<PublishedBatch|null>(null);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [leaving,setLeaving]=useState(false);
 const [copying,setCopying]=useState<string|null>(null);
 const requestId=useRef(crypto.randomUUID());
 const sending=useRef(false);
 const result=useRef<HTMLHeadingElement>(null);
 const boardId=params.get('quadro')||'';
 const board=data.records.boards.find(item=>item.id===boardId);
 const scopedClient=board?.clientId;
 const clients=data.records.clients.filter(item=>!scopedClient||item.id===scopedClient);
 const clientId=scopedClient||client;
 const fileCount=drafts.reduce((count,item)=>count+item.files.length,0);
 const canSend=data.canCapability('approval')&&data.canEditResource('tasks');
 const backQuery=new URLSearchParams();
 if(boardId)backQuery.set('quadro',boardId);
 if(clientId)backQuery.set('cliente',clientId);
 const back='/app/aprovacoes/demandas'+(backQuery.size?'?'+backQuery:'');
 const dirty=!!name.trim()||!!pendingLink||drafts.some(item=>item.title.trim()||item.description||item.links.length||item.files.length);
 const sent=new Map<string,SentRound[]>();
 for(const approval of data.approvals as SentRound[]){
  if(!approval.batchId||(approval.snapshot.kind||'Demanda')!=='Demanda')continue;
  if(boardId&&approval.snapshot.boardId!==boardId)continue;
  const items=sent.get(approval.batchId)||[];
  items.push(approval);
  sent.set(approval.batchId,items);
 }

 const update=(id:string,patch:Partial<Draft>)=>setDrafts(items=>items.map(item=>item.id===id?{...item,...patch}:item));
 const openLink=async(id:string,url?:string|null)=>{
  if(copying)return;
  setCopying(id);
  setError('');
  try{
   const review=url??(await api<{url:string}>(`/approvals/${id}/link/copy`,json('POST'))).url;
   await navigator.clipboard.writeText(new URL(review,location.origin).href);
   data.toast('Link de revisão copiado.');
  }catch(error){
   setError(error instanceof Error?error.message:'Não foi possível copiar o link.');
  }finally{setCopying(null);}
 };
 const submit=async(event:FormEvent<HTMLFormElement>)=>{
  event.preventDefault();
  if(sending.current||!canSend)return;
  setError('');
  if(pendingLink){setError('Adicione ou cancele o link aberto antes de enviar.');return;}
  if(!clients.some(item=>item.id===clientId)){setError('Selecione o cliente do lote.');return;}
  if(drafts.some(item=>!item.title.trim())){setError('Preencha o título de todas as demandas.');return;}
  sending.current=true;
  setBusy(true);
  try{
   const response=await submitDemandApproval({requestId:requestId.current,clientId,name,boardId},drafts);
   setPublished(response);
   setName('');
   setDrafts([newDraft()]);
   requestId.current=crypto.randomUUID();
   requestAnimationFrame(()=>result.current?.focus());
   try{await data.refresh();}
   catch{setError('O lote foi enviado. Recarregue a página para atualizar o histórico.');}
  }catch(error){
   setError(error instanceof Error?error.message:'Não foi possível enviar o lote.');
  }finally{sending.current=false;setBusy(false);}
 };
 return <section className="production-page demand-approval-composer">
  <Link to={back} className="btn demand-batch-back" onClick={event=>{
   if(busy||dirty){event.preventDefault();if(!busy)setLeaving(true);}
  }}><ArrowLeft size={16}/>Aprovação de demandas</Link>
  <div className="demand-lot-title">
   <h1><ClipboardList size={26}/>Enviar demandas em lote</h1>
   <a className="btn" href="#demand-lot-history-heading"><ArrowDown size={15}/>Histórico de envios</a>
  </div>
  {published&&<section className="demand-lot-result" aria-labelledby="demand-lot-confirmation">
   <h2 tabIndex={-1} ref={result} id="demand-lot-confirmation"><Check size={19}/>{published.name} enviado para aprovação</h2>
   <ul>{published.results.map(item=><li key={item.id}>
    <strong>{item.title}</strong>
    <button type="button" className="btn" disabled={!!copying} onClick={()=>void openLink(item.id,item.url)}><Link2 size={15}/>Copiar link</button>
    {item.url&&<a className="btn" href={item.url} target="_blank" rel="noreferrer"><ExternalLink size={15}/>Abrir revisão</a>}
   </li>)}</ul>
  </section>}
  {error&&<p className="error" role="alert">{error}</p>}
  {canSend&&<form className="demand-lot-form" onSubmit={submit} aria-busy={busy}>
   <div className="demand-lot-fields">
    <div><span className="demand-lot-label">Cliente</span>
     <SelectMenu label="Cliente" placeholder="Selecione um cliente" value={clientId} disabled={busy||!!scopedClient}
      onChange={setClient} searchable options={clients.map(item=>({value:item.id,label:item.title}))}/>
    </div>
    <label><span>Nome do lote <small>(opcional)</small></span><input value={name} maxLength={140} onChange={event=>setName(event.target.value)}
     placeholder="Ex.: Materiais da campanha" disabled={busy}/></label>
   </div>
   <section className="demand-lot-items" aria-labelledby="demand-lot-items-heading">
    <div className="demand-lot-section-head"><h2 id="demand-lot-items-heading">Demandas do lote <span>{drafts.length}</span></h2>
     <button type="button" className="btn" disabled={busy||drafts.length>=maxItems} onClick={()=>setDrafts(items=>[...items,newDraft()])}><Plus size={16}/>Adicionar demanda</button></div>
    <ol>{drafts.map((item,index)=><li className="demand-lot-draft" key={item.id}><DemandApprovalFields item={item} index={index+1} busy={busy}
     fileSlots={maxFiles-fileCount} canRemove={drafts.length>1} linkOpen={pendingLink===item.id}
     onOpenLink={open=>setPendingLink(open?item.id:null)} onChange={patch=>update(item.id,patch)} onRemove={()=>{
      if(pendingLink===item.id)setPendingLink(null);
      setDrafts(items=>items.filter(row=>row.id!==item.id));
     }}/></li>)}</ol>
   </section>
   <div className="demand-lot-actions">
    <span aria-live="polite">{drafts.length} {drafts.length===1?'demanda':'demandas'} para aprovação</span>
    <button className="btn primary" type="submit" disabled={busy||!clientId||(!!boardId&&!board)}><Send size={16}/>{busy?'Enviando…':'Enviar lote para aprovação'}</button>
   </div>
  </form>}
  <section className="demand-lot-history" aria-labelledby="demand-lot-history-heading">
   <h2 id="demand-lot-history-heading" tabIndex={-1}><Layers size={19}/>Lotes de demandas enviados</h2>
   {sent.size===0&&<p className="muted">Nenhum lote de demandas enviado ainda.</p>}
   {[...sent].map(([id,items])=>{
    const first=items[0];
    const customer=data.records.clients.find(item=>item.id===first.snapshot.clientId)?.title;
    return <details className="demand-lot-history-entry" key={id}><summary>
     <strong>{first.batchName||'Lote de demandas'}</strong>
     <span>{[customer,dateLabel(first.createdAt),`${items.length} ${items.length===1?'demanda':'demandas'}`].filter(Boolean).join(' · ')}</span>
    </summary><ul>{items.map(item=><li key={item.id}><div><strong>{item.snapshot.title}</strong><small>{item.status} · Rodada {item.round}</small></div>
     {canSend&&<button type="button" className="btn" disabled={!!copying} onClick={()=>void openLink(item.id)}><Link2 size={15}/>Copiar link</button>}
    </li>)}</ul></details>;
   })}
  </section>
  {leaving&&<ConfirmAction title="Descartar rascunho?" message="As demandas deste rascunho ainda não foram enviadas."
   confirmLabel="Descartar rascunho" onClose={()=>setLeaving(false)} onConfirm={()=>navigate(back)}/>}
 </section>;
}

import {useState} from 'react';
import {ArrowRight,Check,Layers,Send,User,X} from 'lucide-react';
import {useData,byKey,editable,type Item} from '../lib/data';
import {Popover} from './ReferenceUI';
import {initials} from './TaskFields';
import {submitApprovalBatch,type BatchResult} from '../lib/approvalBatch';
import './DemandSelectionBar.css';

// Barra de ação em escala (print 07). Cada ação informa quantos cards mudaram e quais falharam;
// os que falharam continuam marcados para uma nova tentativa.
export default function DemandSelectionBar({items,columns,boardId,onCancel,onKeep,onQueue}:{items:Item[];columns:string[];boardId:string;onCancel:()=>void;onKeep:(ids:string[])=>void;onQueue:(ids:string[])=>void}){
 const data=useData(),[busy,setBusy]=useState(false),[menu,setMenu]=useState<''|'move'|'owner'>(''),[report,setReport]=useState<{ok:string[];failed:{title:string;error:string}[];links?:BatchResult[]}|null>(null);
 const n=items.length,none=!n||busy;
 const eligiblePost=(t:Item)=>t.kind==='Post'&&!!t.clientId&&!data.approvals.some(a=>a.taskId===t.id&&a.status==='Pendente');
 async function each(label:string,patch:(t:Item)=>Record<string,any>|null){
  setBusy(true);setMenu('');const ok:string[]=[],failed:{title:string;error:string}[]=[];
  for(const t of items){const p=patch(t);if(!p){ok.push(t.title);continue;}try{await data.save('tasks',{...editable(byKey.tasks,t),...p},t.id,t.version);ok.push(t.title);}catch(e){failed.push({title:t.title,error:(e as Error).message});}}
  setBusy(false);setReport({ok,failed});data.toast(`${label}: ${ok.length} de ${n} ${n===1?'card':'cards'}.`);
 }
 async function send(){
  setBusy(true);setMenu('');
  try{
   const groups=[['Post',items.filter(t=>t.kind==='Post')],['Demanda',items.filter(t=>t.kind!=='Post')]] as const;let results:BatchResult[]=[];
   for(const [kind,list] of groups)if(list.length)results=results.concat(await submitApprovalBatch(list,kind,boardId));
   const failed=results.filter(r=>r.error).map(r=>({title:r.title,error:r.error!}));
   setReport({ok:results.filter(r=>!r.error).map(r=>r.title),failed,links:results.filter(r=>r.url)});
   await data.refresh();onKeep(results.filter(r=>r.error).map(r=>r.id));
  }catch(e){setReport({ok:[],failed:[{title:'Envio',error:(e as Error).message}]});}
  finally{setBusy(false);}
 }
 const queue=()=>{const ok=items.filter(eligiblePost);const skipped=items.filter(t=>!eligiblePost(t));if(skipped.length)data.toast(`${skipped.length} ${skipped.length===1?'card ficou':'cards ficaram'} de fora do lote: só posts com cliente e sem aprovação pendente entram.`);if(ok.length)onQueue(ok.map(t=>t.id));};
 return <div className="demand-selection-bar" role="region" aria-label="Ações nos cards marcados">
  <div className="demand-selection-info"><span className="demand-selection-icon" aria-hidden="true"><Layers size={18}/></span><span><strong role="status">{n?`${n} ${n===1?'card marcado':'cards marcados'}`:'Nenhum card marcado'}</strong><small>Marque os cards para mover, trocar responsável ou enviar para aprovação.</small></span></div>
  <div className="demand-selection-actions">
   <button type="button" className="sel-btn" onClick={onCancel}><X size={14}/>Cancelar</button>
   <Popover label="Mover cards marcados" role="menu" width={220} disabled={none} open={menu==='move'&&!none} onOpenChange={v=>setMenu(v?'move':'')} className="sel-btn" trigger={<><ArrowRight size={14}/>Mover</>}>
    <div className="ref-options">{columns.map(c=><button type="button" role="menuitem" key={c} onClick={()=>void each('Movidos para '+c,t=>t.column===c?null:{column:c})}>{c}</button>)}</div>
   </Popover>
   <Popover label="Trocar responsável dos cards marcados" role="menu" width={240} disabled={none} open={menu==='owner'&&!none} onOpenChange={v=>setMenu(v?'owner':'')} className="sel-btn" trigger={<><User size={14}/>Responsável</>}>
    <p className="sel-menu-hint">Substitui os responsáveis de cada card marcado.</p>
    <div className="ref-options"><button type="button" role="menuitem" onClick={()=>void each('Sem responsável',()=>({ownerId:'',assignees:[]}))}>Ninguém</button>{data.users.map(u=><button type="button" role="menuitem" key={u.id} onClick={()=>void each('Responsável '+u.name,()=>({ownerId:u.id,assignees:[]}))}><span className="people-avatar" aria-hidden="true">{initials(u.name)}</span>{u.name}</button>)}</div>
   </Popover>
   <button type="button" className="sel-btn" disabled={none} onClick={queue}><Layers size={14}/>Colocar no lote</button>
  </div>
  <button type="button" className="sel-btn sel-send" disabled={none} onClick={()=>void send()}><Send size={14}/>{busy?'Enviando…':'Enviar para aprovação'}</button>
  {report&&<div className="demand-selection-report" role="status">
   <p><Check size={13}/>{report.ok.length} {report.ok.length===1?'card atualizado':'cards atualizados'}{report.failed.length?` · ${report.failed.length} com erro (continuam marcados para tentar de novo)`:''}</p>
   {report.failed.map((f,i)=><p className="error-line" key={i}><strong>{f.title}</strong>: {f.error}</p>)}
   {report.links?.map(l=><p key={l.id}><strong>{l.title}</strong>: <a href={l.url} target="_blank" rel="noreferrer">link de aprovação</a></p>)}
   <button type="button" className="icon-btn" aria-label="Fechar resumo" onClick={()=>setReport(null)}><X size={13}/></button>
  </div>}
 </div>;
}

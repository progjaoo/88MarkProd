import {useState} from 'react';
import {ArrowLeft,Plus,Trash2,Zap} from 'lucide-react';
import Modal from './Modal';
import {SelectMenu,MultiSelectMenu} from './ReferenceUI';
import {useData,byKey,editable,type Item} from '../lib/data';
import {powerUpTriggers,powerUpActions} from '../../../shared/powerUps.js';
import './PowerUpsDialog.css';

type Rule={id:string;column:string;taskId?:string;trigger:string;triggerValue?:string;action:string;actionValue?:any;enabled:boolean};
const priorities=['Baixa','Normal','Alta','Urgente'];
const label=(list:any[],key:string)=>list.find(x=>x[0]===key)?.[1]||key;

// Power-ups da coluna ou de um card (referência): lista das regras e criação em dois passos, "Quando isso acontecer" e "Faça isto".
// Com task, as regras valem só para aquele card (taskId), em qualquer coluna.
export default function PowerUpsDialog({board,column,task,onClose}:{board:Item;column:string;task?:Item;onClose:()=>void}){
 const mine=(r:Rule)=>task?r.taskId===task.id:r.column===column&&!r.taskId;
 const data=useData(),rules:Rule[]=(board.powerUps||[]).filter(mine);
 const [draft,setDraft]=useState<Rule|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const types=data.records.taskTypes||[],users=data.users.filter(u=>u.active!==false);
 const persist=async(next:Rule[])=>{setBusy(true);setError('');try{await data.save('boards',{...editable(byKey.boards,board),powerUps:[...(board.powerUps||[]).filter((r:Rule)=>!mine(r)),...next]},board.id,board.version);return true;}catch(e){setError((e as Error).message);return false;}finally{setBusy(false);}};
 const valueText=(r:Rule)=>{const v=r.actionValue;const a=powerUpActions.find(x=>x[0]===r.action)?.[3];if(a==='people')return (v||[]).map((id:string)=>users.find(u=>u.id===id)?.name).filter(Boolean).join(', ');if(a==='person')return users.find(u=>u.id===v)?.name||'';if(a==='type')return types.find(t=>t.id===v)?.title||'';if(a==='days')return v+' dias';if(a==='hours')return v+' h';if(a==='boardColumn'||a==='chat'){try{const t=JSON.parse(v);return a==='chat'?(data.records.conversations||[]).find(c=>c.id===t.conversationId)?.title||'conversa':(data.records.boards.find(b=>b.id===t.boardId)?.title||'')+' · '+t.column;}catch{return '';}}return typeof v==='string'?v.split('\n')[0]:v??'';};
 const triggerText=(r:Rule)=>label(powerUpTriggers,r.trigger).replace(' X ',['stale','dueSoon','overdue'].includes(r.trigger)&&r.triggerValue?` ${r.triggerValue} `:' X ')+(r.triggerValue&&!['stale','dueSoon','overdue'].includes(r.trigger)?' '+(types.find(t=>t.id===r.triggerValue)?.title||r.triggerValue):'');
 const ready=(r:Rule)=>{const a=powerUpActions.find(x=>x[0]===r.action)?.[3];if(['type','priority','tag','stale','dueSoon','overdue'].includes(r.trigger)&&!r.triggerValue)return false;if(a==='chat'){try{const t=JSON.parse(r.actionValue||'{}');return !!t.conversationId&&!!String(t.text||'').trim();}catch{return false;}}if(a==='url')return String(r.actionValue||'').startsWith('https://')&&!/\s/.test(r.actionValue);if(a==='people')return Array.isArray(r.actionValue)&&r.actionValue.length>0;if(a)return r.actionValue!==undefined&&r.actionValue!=='';return true;};
 const set=(patch:Partial<Rule>)=>setDraft(d=>d&&({...d,...patch}));
 const actionKind=draft?powerUpActions.find(x=>x[0]===draft.action)?.[3]:'';
 return <Modal title={task?'Power-ups deste card':'Power-ups da coluna'} className="powerups-modal" onClose={()=>{if(!busy)onClose();}}>
  {!draft?<div className="ref-modal-body powerups-body">
   {rules.length?<ul className="powerups-list">{rules.map(r=><li key={r.id}><span className="powerups-icon" aria-hidden="true"><Zap size={15}/></span><span><strong>{triggerText(r)}</strong><small>→ {label(powerUpActions,r.action)}{valueText(r)?`: ${valueText(r)}`:''}</small></span>
    <button type="button" role="switch" className="ref-switch" aria-label={'Ativar power-up '+triggerText(r)} aria-checked={r.enabled} disabled={busy} onClick={()=>void persist(rules.map(x=>x.id===r.id?{...x,enabled:!x.enabled}:x))}><i/></button>
    <button type="button" className="icon-btn" aria-label="Excluir power-up" disabled={busy} onClick={()=>void persist(rules.filter(x=>x.id!==r.id))}><Trash2 size={14}/></button></li>)}</ul>
   :<div className="powerups-empty"><span aria-hidden="true"><Zap size={20}/></span><strong>Nenhum power-up ainda</strong><p>Automações que rodam sozinhas quando algo acontece {task?'neste card':'nesta coluna'}.</p><p className="muted">{task?'Ex.: quando o card entrar em "Aprovação", atribuir um responsável e mandar o link pro cliente.':`Ex.: quando o card entrar em "${column}", atribuir um responsável e avisar a equipe.`}</p></div>}
   {error&&<p className="error" role="alert">{error}</p>}
   <footer className="ref-modal-footer"><button type="button" className="btn" onClick={onClose}>Fechar</button><button type="button" className="btn primary" disabled={busy} onClick={()=>setDraft({id:crypto.randomUUID(),column:task?.column||column,...(task?{taskId:task.id}:{}),trigger:'enter',action:'addPeople',enabled:true})}><Plus size={15}/>Novo power-up</button></footer>
  </div>:<div className="ref-modal-body powerups-body">
   <button type="button" className="powerups-back" onClick={()=>setDraft(null)}><ArrowLeft size={14}/>Voltar para a lista de power-ups</button>
   <section className="powerups-step"><h3><b>1</b>Quando isso acontecer</h3>
    <label>Gatilho<SelectMenu label="Gatilho" value={draft.trigger} onChange={v=>set({trigger:v,triggerValue:undefined})} options={powerUpTriggers.map(t=>({value:t[0],label:t[1]}))}/></label>
    <small className="powerups-hint">{powerUpTriggers.find(t=>t[0]===draft.trigger)?.[2]}</small>
    {draft.trigger==='type'&&<label>Tipo<SelectMenu label="Tipo do gatilho" value={draft.triggerValue||''} onChange={v=>set({triggerValue:v})} options={types.map(t=>({value:t.id,label:t.title}))}/></label>}
    {draft.trigger==='priority'&&<label>Prioridade<SelectMenu label="Prioridade do gatilho" value={draft.triggerValue||''} onChange={v=>set({triggerValue:v})} options={priorities.map(p=>({value:p,label:p}))}/></label>}
    {draft.trigger==='tag'&&<label>Etiqueta<input value={draft.triggerValue||''} maxLength={80} onChange={e=>set({triggerValue:e.target.value})}/></label>}
    {['stale','dueSoon','overdue'].includes(draft.trigger)&&<label>Dias<input type="number" min={0} max={365} value={draft.triggerValue||''} onChange={e=>set({triggerValue:String(Math.max(0,Math.min(365,Math.round(Number(e.target.value)||0))))})}/></label>}
    {draft.trigger==='approval'&&<label>Decisão<SelectMenu label="Decisão do cliente" value={draft.triggerValue||''} onChange={v=>set({triggerValue:v||undefined})} options={[{value:'',label:'Qualquer decisão'},{value:'Aprovado',label:'Aprovado'},{value:'Alterações',label:'Alteração pedida'},{value:'Reprovado',label:'Reprovado'}]}/></label>}
   </section>
   <section className="powerups-step"><h3><b>2</b>Faça isto</h3>
    <label>Ação<SelectMenu label="Ação" value={draft.action} onChange={v=>set({action:v,actionValue:v==='cover'?'#faa422':undefined})} options={powerUpActions.map(a=>({value:a[0],label:a[1]}))}/></label>
    <small className="powerups-hint">{powerUpActions.find(a=>a[0]===draft.action)?.[2]}</small>
    {actionKind==='people'&&<label>Quem entra<MultiSelectMenu label="Pessoas" value={draft.actionValue||[]} onChange={v=>set({actionValue:v})} options={users.map(u=>({value:u.id,label:u.name}))}/><small className="powerups-hint">Dá para marcar mais de uma pessoa</small></label>}
    {actionKind==='person'&&<label>Pessoa<SelectMenu label="Pessoa" value={draft.actionValue||''} onChange={v=>set({actionValue:v})} options={users.map(u=>({value:u.id,label:u.name}))}/></label>}
    {actionKind==='column'&&<label>Coluna<SelectMenu label="Coluna de destino" value={draft.actionValue||''} onChange={v=>set({actionValue:v})} options={(board.columns||[]).filter((c:string)=>c!==(task?.column||column)).map((c:string)=>({value:c,label:c}))}/></label>}
    {actionKind==='type'&&<label>Tipo<SelectMenu label="Tipo de demanda" value={draft.actionValue||''} onChange={v=>set({actionValue:v})} options={types.map(t=>({value:t.id,label:t.title}))}/></label>}
    {actionKind==='priority'&&<label>Prioridade<SelectMenu label="Prioridade" value={draft.actionValue||''} onChange={v=>set({actionValue:v})} options={priorities.map(p=>({value:p,label:p}))}/></label>}
    {actionKind==='days'&&<label>Dias<input type="number" min={0} max={365} value={draft.actionValue??''} onChange={e=>set({actionValue:Math.max(0,Math.min(365,Math.round(Number(e.target.value)||0)))})}/></label>}
    {actionKind==='text'&&<label>{draft.action==='checklist'?'Checklist (primeira linha é o nome)':'Comentário'}<textarea rows={3} maxLength={2000} value={draft.actionValue||''} onChange={e=>set({actionValue:e.target.value})}/></label>}
    {actionKind==='hours'&&<label>Horas<input type="number" min={0} max={draft.action==='estimate'?10000:8760} step={draft.action==='estimate'?0.5:1} value={draft.actionValue??''} onChange={e=>set({actionValue:Math.max(0,Number(e.target.value)||0)})}/></label>}
    {actionKind==='color'&&<label>Cor da capa<input type="color" value={draft.actionValue||'#faa422'} onChange={e=>set({actionValue:e.target.value})}/></label>}
    {actionKind==='url'&&<label>Endereço HTTPS<input type="url" placeholder="https://" maxLength={2000} value={draft.actionValue||''} onChange={e=>set({actionValue:e.target.value.trim()})}/><small className="powerups-hint">Recebe um POST com título, situação, coluna e prazo do cartão. Endereços internos são recusados.</small></label>}
    {actionKind==='boardColumn'&&(()=>{let cur:any={};try{cur=JSON.parse(draft.actionValue||'{}');}catch{}return <label>Quadro e coluna<SelectMenu label="Quadro e coluna de destino" value={draft.actionValue||''} onChange={v=>set({actionValue:v})} options={data.records.boards.filter(b=>b.id!==board.id).flatMap(b=>(b.columns||[]).map((c:string)=>({value:JSON.stringify({boardId:b.id,column:c}),label:b.title+' · '+c})))}/>{cur.boardId&&<small className="powerups-hint">O cartão sai deste quadro.</small>}</label>;})()}
    {actionKind==='chat'&&(()=>{let cur:any={};try{cur=JSON.parse(draft.actionValue||'{}');}catch{}const put=(p:any)=>set({actionValue:JSON.stringify({...cur,...p})});return <><label>Conversa<SelectMenu label="Conversa do chat" value={cur.conversationId||''} onChange={v=>put({conversationId:v})} options={(data.records.conversations||[]).map(c=>({value:c.id,label:c.title}))}/></label><label>Mensagem<textarea rows={2} maxLength={1500} value={cur.text||''} onChange={e=>put({text:e.target.value})}/></label></>;})()}
   </section>
   <div className="powerups-preview"><small>COMO VAI FICAR</small><p>{triggerText(draft)} → {label(powerUpActions,draft.action)}{valueText(draft)?`: ${valueText(draft)}`:''}</p></div>
   {error&&<p className="error" role="alert">{error}</p>}
   <footer className="ref-modal-footer"><button type="button" className="btn" onClick={()=>setDraft(null)}>Cancelar</button><button type="button" className="btn primary" disabled={busy||!ready(draft)} onClick={()=>void persist([...rules,draft]).then(ok=>ok&&setDraft(null))}>{busy?'Salvando…':'Salvar power-up'}</button></footer>
  </div>}
 </Modal>;
}

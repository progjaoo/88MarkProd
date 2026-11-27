import {useState} from 'react';
import {ListChecks,NotebookPen,CalendarDays} from 'lucide-react';
import {api,json,dateLabel} from '../lib/api';
export default function PortalSharedNotes({clientId,notes,reload,canEdit}:{clientId:string;notes:any[];reload:()=>Promise<void>;canEdit:boolean}){
 const [busy,setBusy]=useState(''),[error,setError]=useState('');
 if(!notes.length)return null;
 return <section className="portal-surface portal-shared-notes"><h3>Anotações compartilhadas pelo cliente</h3>{error&&<p className="error" role="alert">{error}</p>}<div className="portal-notes-grid">{notes.map(n=><article className="portal-note-card" key={n.id}><header>{n.kind==='Checklist'?<ListChecks size={18}/>:<NotebookPen size={18}/>}<h4>{n.title}</h4></header>{n.kind==='Nota'?<p className="portal-note-content">{n.data.content}</p>:<ul className="portal-check-items">{n.data.items?.map((item:any,index:number)=><li key={index}><label className="check-label"><input type="checkbox" checked={item.done} disabled={!canEdit||!!busy} onChange={()=>{setBusy(n.id);setError('');api(`/clients/${clientId}/portal/notes/${n.id}/item`,json('PATCH',{index,done:!item.done,version:n.version})).then(reload).catch(e=>setError(e.message)).finally(()=>setBusy(''));}}/><span className={item.done?'done':''}>{item.title}<span className="portal-task-meta"><small>{item.owner==='Agência'?'Agência':'Cliente'}</small>{item.due&&<em><CalendarDays size={11}/>{dateLabel(item.due)}</em>}</span></span></label></li>)}</ul>}</article>)}</div></section>;
}

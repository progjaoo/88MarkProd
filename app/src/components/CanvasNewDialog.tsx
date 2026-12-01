import {useMemo,useState} from 'react';
import {useNavigate} from 'react-router-dom';
import Modal from './Modal';
import {SelectMenu} from './ReferenceUI';
import CanvasThumb from './CanvasThumb';
import {api,json} from '../lib/api';
import {useData,type Item} from '../lib/data';
import {mindMapTemplates,funnelTemplates,buildMindMap,buildFunnel} from '../../../shared/canvasTemplates.js';

const newId=()=>crypto.randomUUID();
// "Novo mapa mental" / "Novo funil": título, cliente e modelo com miniatura; "Criar e abrir" vai direto para o editor.
export default function CanvasNewDialog({kind,folder,onClose}:{kind:'mindMaps'|'funnels';folder:string;onClose:()=>void}){
 const data=useData(),navigate=useNavigate(),mind=kind==='mindMaps';
 const [title,setTitle]=useState(''),[clientId,setClientId]=useState(''),[template,setTemplate]=useState('Em branco'),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const templates=mind?mindMapTemplates:funnelTemplates;
 const previews=useMemo(()=>Object.fromEntries(templates.map(t=>[t.name,mind?buildMindMap(t.name,'Tema central',newId):buildFunnel(t.name,newId)])),[mind,templates]);
 const create=async()=>{const name=title.trim();if(!name)return;setBusy(true);setError('');try{
  const doc=mind?buildMindMap(template,name,newId):buildFunnel(template,newId);
  const row=await api<Item>('/records/'+kind,json('POST',{title:name,clientId,template,folder,...doc}));
  await data.refresh();navigate('/app/'+(mind?'mapa-mental':'funil')+'/'+row.id);
 }catch(e){setError((e as Error).message);setBusy(false);}};
 return <Modal wide title={mind?'Novo mapa mental':'Novo funil'} className="canvas-new-modal" onClose={()=>{if(!busy)onClose();}}>
  <div className="ref-modal-body canvas-new">
   <div className="canvas-new-fields"><label>{mind?'Título':'Nome do funil'} <span className="ref-required" aria-hidden="true">*</span><input data-autofocus required maxLength={200} aria-label={mind?'Título':'Nome do funil'} placeholder={mind?'Ex.: Campanha de lançamento':'Ex.: Webinar de dezembro'} value={title} onChange={e=>setTitle(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();void create();}}}/></label>
    <div className="canvas-new-client"><span>Cliente</span><SelectMenu label="Cliente" value={clientId} onChange={setClientId} searchable options={[{value:'',label:'Sem cliente'},...data.records.clients.map(c=>({value:c.id,label:c.title}))]}/></div></div>
   <p className="canvas-new-label">Começar com</p>
   <div className="canvas-new-templates" role="radiogroup" aria-label="Modelo">{templates.map(t=><button type="button" role="radio" aria-checked={template===t.name} key={t.name} className={template===t.name?'is-on':''} onClick={()=>setTemplate(t.name)}><CanvasThumb kind={kind} doc={previews[t.name]} label=""/><strong>{t.name}</strong><small>{t.description}</small></button>)}</div>
   {error&&<p className="error" role="alert">{error}</p>}
  </div>
  <footer className="ref-modal-footer"><button type="button" className="btn" disabled={busy} onClick={onClose}>Cancelar</button><button type="button" className="btn primary" disabled={busy||!title.trim()} onClick={()=>void create()}>{busy?'Criando…':'Criar e abrir'}</button></footer>
 </Modal>;
}

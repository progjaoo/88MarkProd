import {useRef,useState} from 'react';
import {HardDrive,Link2,Paperclip,Trash2,X} from 'lucide-react';
import GoogleDrivePicker from './GoogleDrivePicker';
import {RichTextEditor} from './RichText';
import {maxBytesPerFile,type Draft} from '../lib/demandApproval';
import '../pages/DemandApprovalBatches.css';

export default function DemandApprovalFields({item,index,busy,fileSlots,canRemove,linkOpen,onOpenLink,onChange,onRemove,onPickerActive}:{
 item:Draft;index?:number;busy:boolean;fileSlots:number;canRemove?:boolean;linkOpen:boolean;
 onOpenLink:(open:boolean)=>void;onChange:(patch:Partial<Draft>)=>void;onRemove?:()=>void;onPickerActive?:(active:boolean)=>void
}){
 const picker=useRef<HTMLInputElement>(null);
 const [url,setUrl]=useState('');
 const [error,setError]=useState('');
 const addLink=()=>{
  let parsed:URL;
  try{parsed=new URL(url.trim());}catch{setError('Insira um link válido.');return;}
  if(!['http:','https:'].includes(parsed.protocol)){setError('Use um link HTTP ou HTTPS.');return;}
  if(parsed.href.length>2048){setError('O link precisa ter até 2.048 caracteres.');return;}
  if(item.links.some(link=>link.url===parsed.href)){setError('Este link já está anexado.');return;}
  if(item.links.length>=10){setError('Cada demanda pode ter até 10 links.');return;}
  onChange({links:[...item.links,{url:parsed.href}]});
  setUrl('');
  setError('');
  onOpenLink(false);
 };
 const attachments=item.files.length>0||item.links.length>0;
 const title=index?'Título da demanda '+index:'Título';
 const description=index?'Texto da demanda '+index:'Descrição da demanda';
 return <>
  <div className="demand-lot-draft-head">
   <label>{title}<input placeholder="O que será aprovado?"
    value={item.title} onChange={event=>onChange({title:event.target.value})} maxLength={500} required disabled={busy} autoFocus={!index}/></label>
   {onRemove&&<button type="button" className="btn demand-lot-icon" disabled={!canRemove||busy} aria-label={`Remover a demanda ${index}`} onClick={onRemove}><Trash2 size={17}/></button>}
  </div>
  <div className="demand-lot-editor">
   {!index&&<span className="demand-field-label">Descrição</span>}
   <RichTextEditor label={description} value={item.description} rows={4} disabled={busy} onChange={description=>onChange({description})}/>
  </div>
  {attachments&&<ul className="demand-lot-attachments">
   {item.files.map((file,i)=><li key={`file-${i}`}><Paperclip size={14}/><span>{file.name}</span>
    <button type="button" aria-label={`Remover o arquivo ${file.name}`} disabled={busy} onClick={()=>onChange({files:item.files.filter((_,position)=>position!==i)})}><X size={14}/></button>
   </li>)}
   {item.links.map(link=><li key={link.url}>{link.name?<HardDrive size={14}/>:<Link2 size={14}/>}<a href={link.url} target="_blank" rel="noreferrer">{link.name||link.url}</a>
    <button type="button" aria-label={`Remover o link ${link.name||link.url}`} disabled={busy} onClick={()=>onChange({links:item.links.filter(attachment=>attachment.url!==link.url)})}><X size={14}/></button>
   </li>)}
  </ul>}
  {item.links.some(link=>!!link.name)&&<p className="muted small">O cliente precisa ter acesso ao arquivo no Google Drive para abri-lo.</p>}
  {linkOpen&&<div className="demand-lot-link">
   <input type="url" aria-label={index?"Link do anexo da demanda "+index:"Link do anexo"} onKeyDown={event=>{
    if(event.key==='Enter'){event.preventDefault();if(url.trim()&&!busy)addLink();}
   }} placeholder="https://…" value={url} onChange={event=>setUrl(event.target.value)} maxLength={2048} disabled={busy}/>
   <button type="button" className="btn" disabled={!url.trim()||busy} onClick={addLink}>Adicionar</button>
   <button type="button" className="btn" disabled={busy} onClick={()=>{setUrl('');setError('');onOpenLink(false);}}>Cancelar</button>
  </div>}
  {error&&<p className="error" role="alert">{error}</p>}
  {!index&&<span className="demand-field-label">Anexos</span>}
  <div className="demand-lot-attach-actions" role="group" aria-label="Anexos">
   <input ref={picker} type="file" multiple hidden aria-label={index?"Arquivos da demanda "+index:"Arquivos da demanda"} onChange={event=>{
    const files=Array.from(event.currentTarget.files||[]);
    event.currentTarget.value='';
    if(!files.length)return;
    if(files.some(file=>file.size>maxBytesPerFile)){setError('Cada arquivo pode ter até 20 MB.');return;}
    if(files.length>fileSlots){setError('O envio comporta até 20 arquivos.');return;}
    onChange({files:[...item.files,...files]});
    setError('');
   }}/>
   <button type="button" className="btn" disabled={!fileSlots||busy} onClick={()=>picker.current?.click()}><Paperclip size={15}/>Anexar arquivo</button>
   <button type="button" className="btn" disabled={linkOpen||busy||item.links.length>=10} onClick={()=>{setError('');onOpenLink(true);}}><Link2 size={15}/>Anexar link</button>
   <GoogleDrivePicker onActive={onPickerActive} disabled={busy||linkOpen||item.links.length>=10} onSelected={file=>{
    if(!item.links.some(link=>link.url===file.url))onChange({links:[...item.links,{url:file.url,name:file.name.trim().slice(0,200)||'Arquivo do Google Drive'}]});
   }}/>
  </div>
 </>;
}

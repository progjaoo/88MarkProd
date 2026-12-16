import {useEffect,useState} from 'react';
import {ArrowDownToLine,ArrowRightLeft,ExternalLink,FileText,Film,Link2,Pencil,UploadCloud,X} from 'lucide-react';
import {api,apiUrl,json} from '../lib/api';
import {driveSources} from '../lib/googleDrive';
import {useData} from '../lib/data';
import Modal from './Modal';
import {SelectMenu} from './ReferenceUI';
import './TaskAttachments.css';

export type Attachment={id:string;name:string;size:number;mime?:string;role?:string|null;url?:string|null;created_at?:string;source_attachment_id?:string|null;thumbnail_url?:string|null};
const imageMime=/^image\/(png|jpe?g|webp|gif)$/i,videoMime=/^video\/(mp4|webm)$/i;
export const isImage=(file:Pick<Attachment,'mime'|'name'|'url'>)=>!file.url&&(file.mime?imageMime.test(file.mime):/\.(png|jpe?g|webp|gif)$/i.test(file.name));
export const isVideo=(file:Pick<Attachment,'mime'|'name'|'url'>)=>!file.url&&(file.mime?videoMime.test(file.mime):/\.(mp4|webm)$/i.test(file.name));
export const previewSrc=(id:string)=>apiUrl('/attachments/'+id+'?preview=1');

// Prévia ampliada como na referência: título com o nome, a mídia inteira e o botão Baixar.
export function MediaPreview({name,src,download,video,onClose}:{name:string;src:string;download:string;video?:boolean;onClose:()=>void}){
 return <Modal wide title={name} className="media-preview-modal" onClose={onClose} headerAction={<a className="btn" href={download} download={name}><ArrowDownToLine size={15}/>Baixar</a>}>
  <div className="media-preview-stage">{video?<video controls autoPlay src={src} aria-label={name}/>:<img src={src} alt={name} width={800} height={600} loading="lazy"/>}</div>
 </Modal>;
}

// Linha do anexo: miniatura, nome (abre a prévia), dar nome, mover para outra demanda, baixar e remover.
export default function TaskAttachmentRow({file,taskId,canEdit,disabled,onChanged,onError,thumbnailSrc}:{file:Attachment;taskId:string;canEdit:boolean;disabled:boolean;onChanged:()=>Promise<void>;onError:(message:string)=>void;thumbnailSrc?:string}){
 const data=useData();
 const [preview,setPreview]=useState(false),[renaming,setRenaming]=useState<string|null>(null),[moving,setMoving]=useState(false),[target,setTarget]=useState(''),[busy,setBusy]=useState(false);
 const image=isImage(file),video=isVideo(file),locked=disabled||busy;
 const act=async(fn:()=>Promise<unknown>)=>{setBusy(true);onError('');try{await fn();await onChanged();return true;}catch(e){onError((e as Error).message);return false;}finally{setBusy(false);}};
 const saveName=async()=>{const name=renaming?.trim();if(!name||name===file.name){setRenaming(null);return;}if(await act(()=>api('/attachments/'+file.id,json('PATCH',{name}))))setRenaming(null);};
 const move=async()=>{if(!target)return;if(await act(()=>api('/attachments/'+file.id,json('PATCH',{recordId:target})))){setMoving(false);data.toast('Arquivo movido para a outra demanda.');}};
 const [agency,setAgency]=useState(false);
 useEffect(()=>{if(!canEdit||file.url)return;let live=true;driveSources().then(s=>{if(live)setAgency(s.agency);}).catch(()=>{});return()=>{live=false;};},[canEdit,file.url]);
 // Cópia para Clientes/<cliente>/<mês>/<demanda> no Drive da agência; o anexo continua na demanda.
 const copyToDrive=async()=>{setBusy(true);onError('');try{await api('/attachments/'+file.id+'/copy-to-drive',json('POST'));data.toast('Cópia salva no Drive da equipe.');}catch(e){onError((e as Error).message);}finally{setBusy(false);}};
 const remove=()=>void act(async()=>{await api('/attachments/'+file.id,json('DELETE'));data.toast('Anexo removido.');});
 const thumb=<span className="task-file-thumb" aria-hidden="true">{image?<img src={previewSrc(file.id)} alt="" loading="lazy" draggable={false} width={32} height={32}/>:file.url?(thumbnailSrc?<img src={thumbnailSrc} alt="" loading="lazy" draggable={false} width={32} height={32}/>:<Link2 size={15}/>):video?<Film size={15}/>:<FileText size={15}/>}</span>;
 const others=data.records.tasks.filter(t=>t.id!==taskId&&t.status!=='Arquivada');
 return <div className="task-file-row" data-kind={image?'image':video?'video':file.url?'link':'file'}>
  {renaming!==null?<div className="task-file-rename" role="group" aria-label={'Renomear '+file.name}>{thumb}<input autoFocus aria-label={'Novo nome de '+file.name} maxLength={250} value={renaming} disabled={locked} onChange={e=>setRenaming(e.target.value)} onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();setRenaming(null);}else if(e.key==='Enter'){e.preventDefault();e.stopPropagation();void saveName();}}}/><button type="button" className="btn primary" disabled={locked||!renaming.trim()} onClick={()=>void saveName()}>Salvar</button><button type="button" className="btn" disabled={locked} onClick={()=>setRenaming(null)}>Cancelar</button></div>
  :file.url?<a className="task-file-open" href={file.url} target="_blank" rel="noopener noreferrer" title={file.url}>{thumb}<span>{file.name}</span><ExternalLink size={11} aria-hidden="true"/></a>
  :image||video?<button type="button" className="task-file-open" title={file.name} onClick={()=>setPreview(true)}>{thumb}<span>{file.name}</span></button>
  :<a className="task-file-open" href={apiUrl('/attachments/'+file.id)} download={file.name} title={file.name}>{thumb}<span>{file.name}</span></a>}
  {renaming===null&&<span className="task-file-actions">
   {canEdit&&<button type="button" className="task-file-btn" disabled={locked} title={file.role==='final'?'Dar nome à arte (o cliente vê na aprovação)':'Renomear arquivo'} aria-label={'Dar nome a '+file.name} onClick={()=>setRenaming(file.name)}><Pencil size={13}/></button>}
   {canEdit&&<button type="button" className="task-file-btn" disabled={locked||!others.length} title="Mover para outra demanda" aria-label={'Mover '+file.name+' para outra demanda'} onClick={()=>{setTarget('');setMoving(true);}}><ArrowRightLeft size={13}/></button>}
   {canEdit&&!file.url&&agency&&<button type="button" className="task-file-btn" disabled={locked} title="Copiar para o Drive da equipe" aria-label={'Copiar '+file.name+' para o Drive da equipe'} onClick={()=>void copyToDrive()}><UploadCloud size={13}/></button>}
   {!file.url&&<a className="task-file-btn" href={apiUrl('/attachments/'+file.id)} download={file.name} title="Baixar" aria-label={'Baixar '+file.name}><ArrowDownToLine size={13}/></a>}
   {canEdit&&<button type="button" className="task-file-remove" disabled={locked} title="Remover" aria-label={'Remover '+file.name} onClick={remove}><X size={13}/></button>}
  </span>}
  {preview&&<MediaPreview name={file.name} src={previewSrc(file.id)} download={apiUrl('/attachments/'+file.id)} video={video} onClose={()=>setPreview(false)}/>}
  {moving&&<Modal title="Mover para outra demanda" onClose={()=>{if(!busy)setMoving(false);}}><div className="task-file-move"><p className="small muted">O arquivo sai desta demanda e entra na escolhida, no mesmo grupo ({file.role==='final'?'Arte pronta':'Anexos da equipe'}).</p><SelectMenu label="Demanda de destino" value={target} onChange={setTarget} searchable options={[{value:'',label:'Escolha a demanda'},...others.map(t=>({value:t.id,label:t.title}))]}/><div className="ag-form-actions"><button type="button" className="btn" disabled={busy} onClick={()=>setMoving(false)}>Cancelar</button><button type="button" className="btn primary" disabled={busy||!target} onClick={()=>void move()}>Mover arquivo</button></div></div></Modal>}
 </div>;
}

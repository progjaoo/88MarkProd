import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {ArrowDownToLine,CheckCircle2,ChevronRight,Copy,Eye,FileText,Film,Folder,FolderPlus,HardDrive,LayoutGrid,Link2,List,Move,PenLine,RotateCcw,Search,Share2,Trash2,Upload,X,AlertCircle} from 'lucide-react';
import {Link,useSearchParams} from 'react-router-dom';
import {MediaPreview} from '../components/TaskAttachmentRow';
import '../components/TaskAttachments.css';
import {api,apiUrl,json,dateLabel} from '../lib/api';
import {useData} from '../lib/data';
import {useAuth} from '../lib/session';
import Modal from '../components/Modal';
import {ActionMenu} from '../components/ReferenceUI';
import AgencyDrivePanel from '../components/AgencyDrivePanel';
import './Drive.css';

type FolderItem={id:string;name:string;parentId:string|null;clientId:string|null;version:number;updatedAt:string};
type FileItem={id:string;name:string;folderId:string|null;clientId:string|null;mime:string;size:number;version:number;updatedAt:string};
type Share={id:string;expiresAt:string;revokedAt:string|null;createdAt:string};
type Listing={folders:FolderItem[];files:FileItem[];folder:FolderItem|null;breadcrumbs:{id:string;name:string}[]};
type Upload={key:string;file:File;folderId:string;status:'queued'|'sending'|'done'|'error';error?:string};
type AgencyStatus={configured:boolean;connected:boolean;expired?:boolean;email?:string|null;rootName?:string|null};

const MAX=20*1024*1024,PAGE=200;
export const bytes=(size:number)=>size<1024?`${size} B`:size<1024*1024?`${(size/1024).toFixed(0)} KB`:`${(size/1024/1024).toFixed(1).replace('.',',')} MB`;
const fileType=(mime:string)=>mime?.split('/').at(-1)?.toUpperCase()||'ARQUIVO';
const previewable=(mime:string)=>/^(image\/(png|jpeg|webp|gif)|video\/(mp4|webm))$/.test(mime);
const fileUrl=(id:string,preview=false)=>apiUrl(`/drive/files/${id}/download`+(preview?'?preview=1':''));
const folderColors=['#f59e0b','#3b6ef5','#8b5cf6','#14b8a6','#ec4899','#22c55e','#0ea5e9','#ef4444'];
const colorFor=(key:string)=>folderColors[[...key].reduce((n,c)=>(n*31+c.charCodeAt(0))>>>0,7)%folderColors.length];
const readView=()=>{try{return localStorage.getItem('drive:view')==='list'?'list':'grid';}catch{return 'grid';}};
// Validação antes do envio: o servidor repete a regra, mas assim o erro aparece na hora e por arquivo.
export const uploadProblem=(file:{size:number})=>!file.size?'Arquivo vazio.':file.size>MAX?'Maior que 20 MB.':'';

export default function Drive(){
 const data=useData(),{user}=useAuth();
 const [params,setParams]=useSearchParams();
 const tab=params.get('aba')==='google'?'google':'local';
 const folderId=params.get('pasta')||'';
 const [folders,setFolders]=useState<FolderItem[]>([]),[files,setFiles]=useState<FileItem[]>([]),[breadcrumbs,setBreadcrumbs]=useState<Listing['breadcrumbs']>([]),[loading,setLoading]=useState(true),[loadError,setLoadError]=useState('');
 const [searchDraft,setSearchDraft]=useState(''),[search,setSearch]=useState(''),[view,setView]=useState<'grid'|'list'>(readView),[limit,setLimit]=useState(PAGE);
 const [dialog,setDialog]=useState<'folder'|'rename'|'move'|'share'|null>(null),[target,setTarget]=useState<FolderItem|FileItem|null>(null),[draftName,setDraftName]=useState(''),[clientId,setClientId]=useState(''),[moveTo,setMoveTo]=useState('');
 const [preview,setPreview]=useState<FileItem|null>(null),[dragging,setDragging]=useState(false),[queue,setQueue]=useState<Upload[]>([]);
 const [google,setGoogle]=useState<{configured:boolean;connection:unknown}|null>(null),[agency,setAgency]=useState<AgencyStatus|null>(null);
 const [shareDays,setShareDays]=useState(7),[shares,setShares]=useState<Share[]>([]),[newLink,setNewLink]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[allFolders,setFoldersAll]=useState<FolderItem[]>([]);
 const input=useRef<HTMLInputElement>(null),running=useRef(false);
 const clients=data.records.clients||[];
 const clientNames=useMemo(()=>Object.fromEntries(clients.map(c=>[c.id,c.title])) as Record<string,string>,[clients]);
 const canWrite=data.canWrite;
 const openFolder=(id:string)=>{setSearch('');setSearchDraft('');setLimit(PAGE);setParams(p=>{const next=new URLSearchParams(p);if(id)next.set('pasta',id);else next.delete('pasta');return next;});};
 const setTab=(next:'local'|'google')=>setParams(p=>{const n=new URLSearchParams(p);if(next==='google')n.set('aba','google');else n.delete('aba');n.delete('pasta');return n;});
 const changeView=(next:'grid'|'list')=>{setView(next);try{localStorage.setItem('drive:view',next);}catch{/* preferência só deste navegador */}};
 const load=useCallback(async()=>{
  const q=new URLSearchParams();if(folderId)q.set('folderId',folderId);if(search)q.set('q',search);
  setLoading(true);
  try{const result=await api<Listing>('/drive'+(q.size?'?'+q.toString():''));setFolders(result.folders);setFiles(result.files);setBreadcrumbs(result.breadcrumbs);setLoadError('');}
  catch(e:any){setLoadError(e.status===404?'Esta pasta não existe mais ou você não tem acesso a ela.':e.message);}
  finally{setLoading(false);}
 },[folderId,search]);
 const loadFolders=useCallback(async()=>setFoldersAll(await api<FolderItem[]>('/drive/folders')),[]);
 useEffect(()=>{if(tab==='local')void load();},[load,tab]);
 useEffect(()=>{loadFolders().catch(()=>{});},[loadFolders]);
 useEffect(()=>{let live=true;api<{drive:{configured:boolean;connection:unknown};agencyDrive?:AgencyStatus}>('/integrations/google').then(v=>{if(!live)return;setGoogle(v.drive);setAgency(v.agencyDrive||{configured:false,connected:false});}).catch(()=>{});return()=>{live=false;};},[]);
 const action=async(fn:()=>Promise<any>,message:string)=>{setBusy(true);setError('');try{await fn();await Promise.all([load(),loadFolders()]);data.toast(message);return true;}catch(e:any){setError(e.message);return false;}finally{setBusy(false);}};
 const clientFor=(id:string|null|undefined)=>id?(clientNames[id]||'Cliente vinculado'):'Agência';

 // Fila de envio: um arquivo por vez, cada um com o próprio estado, erro e nova tentativa.
 // queueRef espelha o estado para o laço de envio ler a fila atual sem depender do render.
 const queueRef=useRef<Upload[]>([]);
 const mutate=(fn:(q:Upload[])=>Upload[])=>{queueRef.current=fn(queueRef.current);setQueue(queueRef.current);};
 const pump=useCallback(async()=>{
  if(running.current)return;running.current=true;
  try{
   for(let next=queueRef.current.find(u=>u.status==='queued');next;next=queueRef.current.find(u=>u.status==='queued')){
    const item=next;mutate(q=>q.map(u=>u.key===item.key?{...u,status:'sending'}:u));
    try{const body=new FormData();body.append('file',item.file);if(item.folderId)body.append('folderId',item.folderId);await api('/drive/files',{method:'POST',body});mutate(q=>q.map(u=>u.key===item.key?{...u,status:'done'}:u));}
    catch(e:any){mutate(q=>q.map(u=>u.key===item.key?{...u,status:'error',error:e.message||'Falha no envio.'}:u));}
   }
  }finally{running.current=false;}
  await Promise.all([load(),loadFolders()]).catch(()=>{});
 },[load,loadFolders]);
 const enqueue=(list:File[])=>{
  if(!list.length||!canWrite)return;
  const added=list.map(file=>{const problem=uploadProblem(file);return {key:crypto.randomUUID(),file,folderId,status:problem?'error':'queued',error:problem||undefined} as Upload;});
  mutate(q=>[...q.filter(u=>u.status!=='done'),...added]);
  void pump();
 };
 const retry=(key:string)=>{mutate(q=>q.map(u=>u.key===key&&!uploadProblem(u.file)?{...u,status:'queued',error:undefined}:u));void pump();};
 const clearQueue=()=>mutate(()=>[]);
 const sent=queue.filter(u=>u.status==='done').length,failed=queue.filter(u=>u.status==='error').length,pending=queue.filter(u=>u.status==='queued'||u.status==='sending').length;
 useEffect(()=>{if(queue.length&&!pending&&!failed){data.toast(sent===1?'Arquivo enviado.':`${sent} arquivos enviados.`);const t=setTimeout(clearQueue,2500);return()=>clearTimeout(t);}},[pending,failed]); // eslint-disable-line react-hooks/exhaustive-deps

 const createFolder=async(e:React.FormEvent)=>{e.preventDefault();if(await action(()=>api('/drive/folders',json('POST',{name:draftName,parentId:folderId,clientId:clientId||undefined})),'Pasta criada.')){setDialog(null);setDraftName('');setClientId('');}};
 const rename=async(e:React.FormEvent)=>{e.preventDefault();if(!target)return;const isFile='folderId' in target;const path=`/drive/${isFile?'files':'folders'}/${target.id}`;const body=isFile?{name:draftName,folderId:(target as FileItem).folderId||'',version:target.version}:{name:draftName,parentId:(target as FolderItem).parentId||'',version:target.version};if(await action(()=>api(path,json('PATCH',body)),'Nome atualizado.'))setDialog(null);};
 const openMove=(item:FolderItem|FileItem)=>{setTarget(item);setMoveTo('');setDialog('move');};
 const move=async(e:React.FormEvent)=>{e.preventDefault();if(!target)return;const isFile='folderId' in target;const path=isFile?`/drive/files/${target.id}`:`/drive/folders/${target.id}`;const body=isFile?{name:target.name,folderId:moveTo,version:target.version}:{name:target.name,parentId:moveTo,version:target.version};if(await action(()=>api(path,json('PATCH',body)),'Item movido.'))setDialog(null);};
 const remove=async(item:FolderItem|FileItem)=>{const isFile='folderId' in item;if(!window.confirm(isFile?`Excluir o arquivo “${item.name}” e seus links compartilhados?`:`Excluir a pasta “${item.name}”? Ela precisa estar vazia.`))return;await action(()=>api(`/drive/${isFile?'files':'folders'}/${item.id}`,json('DELETE',{version:item.version})),'Item excluído.');};
 const openShares=async(item:FileItem)=>{setTarget(item);setNewLink('');setError('');try{setShares(await api<Share[]>(`/drive/files/${item.id}/shares`));setDialog('share');}catch(e:any){setError(e.message);}};
 const createShare=async()=>{if(!target)return;setBusy(true);setError('');try{const created=await api<{token:string}>(`/drive/files/${target.id}/shares`,json('POST',{expiresInDays:shareDays}));setNewLink(new URL(apiUrl(`/public/drive/${created.token}`),location.origin).toString());setShares(await api<Share[]>(`/drive/files/${target.id}/shares`));}catch(e:any){setError(e.message);}finally{setBusy(false);}};
 const revokeShare=async(id:string)=>{await action(()=>api(`/drive/shares/${id}`,json('DELETE')),'Link revogado.');if(target&&'folderId' in target)setShares(await api<Share[]>(`/drive/files/${target.id}/shares`));};
 const folderMoveOptions=useMemo(()=>{
  if(!target)return [];
  const isFolder=!('folderId' in target);const blocked=new Set<string>();
  if(isFolder){let changed=true;blocked.add(target.id);while(changed){changed=false;for(const f of allFolders)if(f.parentId&&blocked.has(f.parentId)&&!blocked.has(f.id)){blocked.add(f.id);changed=true;}}}
  return allFolders.filter(f=>!blocked.has(f.id)&&(!f.clientId||f.clientId===target.clientId));
 },[allFolders,target]);
 const folderMenu=(item:FolderItem)=>[{label:'Abrir',icon:<Folder size={15}/>,onClick:()=>openFolder(item.id)},...(canWrite?[{label:'Renomear',icon:<PenLine size={15}/>,onClick:()=>{setTarget(item);setDraftName(item.name);setDialog('rename');}},{label:'Mover',icon:<Move size={15}/>,onClick:()=>openMove(item)},{label:'Excluir',icon:<Trash2 size={15}/>,danger:true,onClick:()=>void remove(item)}]:[])];
 const fileMenu=(item:FileItem)=>[...(previewable(item.mime)?[{label:'Ver',icon:<Eye size={15}/>,onClick:()=>setPreview(item)}]:[]),{label:'Baixar',icon:<ArrowDownToLine size={15}/>,onClick:()=>{location.href=fileUrl(item.id);}},...(canWrite?[{label:'Compartilhar',icon:<Share2 size={15}/>,onClick:()=>void openShares(item)},{label:'Renomear',icon:<PenLine size={15}/>,onClick:()=>{setTarget(item);setDraftName(item.name);setDialog('rename');}},{label:'Mover',icon:<Move size={15}/>,onClick:()=>openMove(item)},{label:'Excluir',icon:<Trash2 size={15}/>,danger:true,onClick:()=>void remove(item)}]:[])];
 const thumb=(item:FileItem,size:number)=>item.mime.startsWith('image/')&&previewable(item.mime)?<img src={fileUrl(item.id,true)} alt="" loading="lazy" decoding="async" width={48} height={36}/>:item.mime.startsWith('video/')?<Film size={size}/>:<FileText size={size}/>;
 const shownFiles=files.slice(0,Math.max(0,limit-folders.length)),hidden=folders.length+files.length-Math.min(limit,folders.length+files.length);
 const dropProps=canWrite?{
  onDragOver:(e:React.DragEvent)=>{if(!e.dataTransfer.types.includes('Files'))return;e.preventDefault();e.dataTransfer.dropEffect='copy';setDragging(true);},
  onDragLeave:(e:React.DragEvent)=>{if(!e.currentTarget.contains(e.relatedTarget as Node|null))setDragging(false);},
  onDrop:(e:React.DragEvent)=>{if(!e.dataTransfer.files.length)return;e.preventDefault();setDragging(false);enqueue(Array.from(e.dataTransfer.files));}
 }:{};
 const empty=!loading&&!loadError&&!folders.length&&!files.length;
 const chooseClient=<select value={clientId} onChange={e=>setClientId(e.target.value)}><option value="">Pasta geral da agência</option>{clients.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}</select>;

 return <section className="drv-page">
  <header className="drv-head">
   <h1><HardDrive size={26} aria-hidden="true"/>Drive</h1>
   {tab==='local'&&canWrite&&<div className="drv-head-actions"><button type="button" className="drv-btn" onClick={()=>{setDraftName('');setClientId('');setDialog('folder');}}><FolderPlus size={16}/>Nova pasta</button><button type="button" className="drv-btn drv-primary" onClick={()=>input.current?.click()}><Upload size={16}/>Enviar arquivos</button></div>}
   <input ref={input} type="file" multiple hidden onChange={e=>{enqueue(Array.from(e.target.files||[]));e.target.value='';}}/>
  </header>
  <div className="drv-tabs" role="tablist" aria-label="Origem dos arquivos">
   <button role="tab" aria-selected={tab==='local'} onClick={()=>setTab('local')}><HardDrive size={15}/>Arquivos da agência</button>
   <button role="tab" aria-selected={tab==='google'} onClick={()=>setTab('google')}><svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true"><path fill="#0066da" d="M3.4 18.3 4.5 20c.2.4.5.7.9.9L9 14.8H2c0 .4.1.9.3 1.3z"/><path fill="#00ac47" d="M12 8.6 8.4 2.4c-.4.2-.7.5-.9.9L2.3 12.4c-.2.4-.3.9-.3 1.3h7z"/><path fill="#ea4335" d="M18.6 20.9c.4-.2.7-.5.9-.9l.4-.7 2-3.4c.2-.4.3-.9.3-1.3h-7.1l1.5 3z"/><path fill="#00832d" d="M12 8.6 15.6 2.4c-.4-.2-.8-.3-1.2-.3H9.6c-.5 0-.9.1-1.2.3z"/><path fill="#2684fc" d="M15 14.8H9l-3.6 6.1c.4.2.8.3 1.2.3h10.8c.5 0 .9-.1 1.2-.3z"/><path fill="#ffba00" d="M18.6 9.2 15.4 3.3c-.2-.4-.5-.7-.9-.9L12 8.6l3 5.2h7c0-.4-.1-.9-.3-1.3z"/></svg>Google Drive da equipe</button>
  </div>

  {tab==='google'?<AgencyDrivePanel status={agency} admin={user?.role==='admin'} canWrite={canWrite} onStatus={setAgency}/>:<>
   {google&&!google.connection&&google.configured&&<p className="drv-note"><HardDrive size={15} aria-hidden="true"/>Conecte o seu Google Drive em <Link to="/app/configuracoes?aba=Integra%C3%A7%C3%B5es">Configurações → Integrações</Link> para anexar arquivos do Google nas demandas como link, sem ocupar espaço aqui.</p>}
   <div className="drv-toolbar">
    <nav className="drv-crumbs" aria-label="Caminho da pasta"><button onClick={()=>openFolder('')} aria-current={!folderId?'page':undefined}>Arquivos</button>{breadcrumbs.map((crumb,i)=><span key={crumb.id}><ChevronRight size={13} aria-hidden="true"/><button onClick={()=>openFolder(crumb.id)} aria-current={i===breadcrumbs.length-1?'page':undefined}>{crumb.name}</button></span>)}</nav>
    <form className="drv-search" role="search" onSubmit={e=>{e.preventDefault();setSearch(searchDraft.trim());setLimit(PAGE);}}><Search size={16} aria-hidden="true"/><input value={searchDraft} onChange={e=>setSearchDraft(e.target.value)} placeholder="Buscar arquivos e pastas" aria-label="Buscar arquivos e pastas"/>{search&&<button type="button" aria-label="Limpar busca" onClick={()=>{setSearch('');setSearchDraft('');}}><X size={14}/></button>}</form>
    <div className="drv-view" role="group" aria-label="Visualização"><button aria-pressed={view==='grid'} aria-label="Grade" title="Grade" onClick={()=>changeView('grid')}><LayoutGrid size={16}/></button><button aria-pressed={view==='list'} aria-label="Lista" title="Lista" onClick={()=>changeView('list')}><List size={16}/></button></div>
   </div>
   {error&&<p className="error" role="alert">{error}</p>}
   {queue.length>0&&<section className="drv-queue" aria-label="Envios" aria-live="polite">
    <header><strong>{pending?`Enviando ${Math.min(queue.length,sent+failed+1)} de ${queue.length}`:failed?`${failed} ${failed===1?'envio falhou':'envios falharam'}`:'Envios concluídos'}</strong><button type="button" className="drv-icon" aria-label="Fechar painel de envios" disabled={pending>0} onClick={clearQueue}><X size={15}/></button></header>
    <ul>{queue.map(u=><li key={u.key} data-status={u.status}><span className="drv-queue-icon">{u.status==='done'?<CheckCircle2 size={16}/>:u.status==='error'?<AlertCircle size={16}/>:<Upload size={16}/>}</span><span className="drv-queue-name"><strong>{u.file.name}</strong><small>{u.status==='error'?u.error:u.status==='done'?'Enviado':u.status==='sending'?'Enviando…':'Na fila'} · {bytes(u.file.size)}</small>{u.status==='sending'&&<i className="drv-bar" aria-hidden="true"/>}</span>{u.status==='error'&&!uploadProblem(u.file)&&<button type="button" className="drv-icon" aria-label={'Tentar de novo '+u.file.name} title="Tentar de novo" onClick={()=>retry(u.key)}><RotateCcw size={15}/></button>}</li>)}</ul>
   </section>}
   <div className={'drv-area'+(dragging?' is-drop':'')} {...dropProps}>
    {loadError?<div className="drv-state" role="alert"><AlertCircle size={28}/><strong>Não foi possível abrir o Drive</strong><p>{loadError}</p><div className="row"><button className="drv-btn" onClick={()=>void load()}><RotateCcw size={15}/>Tentar de novo</button>{folderId&&<button className="drv-btn" onClick={()=>openFolder('')}>Voltar para Arquivos</button>}</div></div>
    :loading&&!folders.length&&!files.length?<div className="drv-grid" aria-busy="true">{Array.from({length:6},(_,i)=><div key={i} className="drv-skeleton"/>)}</div>
    :empty?<div className="drv-state drv-drop">{search?<><Search size={28}/><strong>Nenhum resultado</strong><p>Tente outro termo de busca.</p></>:<><Upload size={30}/><strong>{canWrite?'Arraste arquivos para cá':'Esta pasta está vazia'}</strong><p>{canWrite?'ou use o botão abaixo. Até 20 MB por arquivo.':'Ainda não há arquivos aqui.'}</p>{canWrite&&<div className="row"><button className="drv-btn drv-primary" onClick={()=>input.current?.click()}><Upload size={15}/>Selecionar arquivos</button><button className="drv-btn" onClick={()=>{setDraftName('');setClientId('');setDialog('folder');}}><FolderPlus size={15}/>Nova pasta</button></div>}</>}</div>
    :view==='grid'?<>
     {folders.length>0&&<><h2 className="drv-section">Pastas <span>{folders.length}</span></h2><div className="drv-folders">{folders.slice(0,limit).map(item=><div key={item.id} className="drv-folder" style={{'--drv-color':colorFor(item.clientId||item.id)} as React.CSSProperties}><button type="button" className="drv-folder-open" onClick={()=>openFolder(item.id)}><Folder size={22} aria-hidden="true"/><span><strong>{item.name}</strong><small>{clientFor(item.clientId)}</small></span></button><ActionMenu label={'Ações da pasta '+item.name} items={folderMenu(item)}/></div>)}</div></>}
     {shownFiles.length>0&&<><h2 className="drv-section">Arquivos <span>{files.length}</span></h2><div className="drv-grid">{shownFiles.map(item=><article key={item.id} className="drv-file"><button type="button" className="drv-file-thumb" aria-label={(previewable(item.mime)?'Ver ':'Baixar ')+item.name} onClick={()=>previewable(item.mime)?setPreview(item):(location.href=fileUrl(item.id))}>{thumb(item,30)}<span className="drv-type">{fileType(item.mime)}</span></button><div className="drv-file-meta"><span><strong title={item.name}>{item.name}</strong><small>{bytes(Number(item.size))} · {dateLabel(item.updatedAt)}</small></span><ActionMenu label={'Ações do arquivo '+item.name} items={fileMenu(item)}/></div></article>)}</div></>}
    </>
    :<div className="drv-list" role="table" aria-label="Arquivos e pastas">
     <div className="drv-row drv-row-head" role="row"><span role="columnheader">Nome</span><span role="columnheader">Cliente</span><span role="columnheader">Alterado</span><span role="columnheader">Tamanho</span><span role="columnheader"><span className="sr-only">Ações</span></span></div>
     {folders.slice(0,limit).map(item=><div key={'f'+item.id} className="drv-row" role="row"><span role="cell"><button className="drv-name" onClick={()=>openFolder(item.id)}><span className="drv-mini" style={{color:colorFor(item.clientId||item.id)}}><Folder size={17}/></span><strong>{item.name}</strong></button></span><span role="cell">{clientFor(item.clientId)}</span><span role="cell">{dateLabel(item.updatedAt)}</span><span role="cell">—</span><span role="cell"><ActionMenu label={'Ações da pasta '+item.name} items={folderMenu(item)}/></span></div>)}
     {shownFiles.map(item=><div key={item.id} className="drv-row" role="row"><span role="cell"><button className="drv-name" onClick={()=>previewable(item.mime)?setPreview(item):(location.href=fileUrl(item.id))}><span className="drv-mini">{thumb(item,16)}</span><span><strong>{item.name}</strong><small>{fileType(item.mime)}</small></span></button></span><span role="cell">{clientFor(item.clientId)}</span><span role="cell">{dateLabel(item.updatedAt)}</span><span role="cell">{bytes(Number(item.size))}</span><span role="cell"><ActionMenu label={'Ações do arquivo '+item.name} items={fileMenu(item)}/></span></div>)}
    </div>}
    {hidden>0&&<button className="drv-btn drv-more" onClick={()=>setLimit(n=>n+PAGE)}>Mostrar mais {Math.min(hidden,PAGE)}</button>}
    {!empty&&!loadError&&(folders.length+files.length)>0&&<p className="drv-foot">{folders.length} {folders.length===1?'pasta':'pastas'} · {files.length} {files.length===1?'arquivo':'arquivos'}{canWrite&&' · arraste arquivos para esta área para enviar'}</p>}
   </div>
  </>}

  {preview&&<MediaPreview name={preview.name} src={fileUrl(preview.id,true)} download={fileUrl(preview.id)} video={preview.mime.startsWith('video/')} onClose={()=>setPreview(null)}/>}
  {dialog==='folder'&&<Modal title="Nova pasta" onClose={()=>setDialog(null)}><form className="drive-form" onSubmit={createFolder}><label>Nome da pasta<input autoFocus required maxLength={180} value={draftName} onChange={e=>setDraftName(e.target.value)}/></label>{!folderId&&<label>Vincular ao cliente{chooseClient}</label>}{folderId&&<p className="muted">Local: {breadcrumbs.at(-1)?.name||'Arquivos'} · {clientFor(allFolders.find(f=>f.id===folderId)?.clientId)}</p>}<div className="form-actions"><button type="button" className="btn" onClick={()=>setDialog(null)}>Cancelar</button><button className="btn primary" disabled={busy}>Criar pasta</button></div></form></Modal>}
  {dialog==='rename'&&<Modal title="Renomear item" onClose={()=>setDialog(null)}><form className="drive-form" onSubmit={rename}><label>Novo nome<input autoFocus required maxLength={'folderId' in (target||{})?250:180} value={draftName} onChange={e=>setDraftName(e.target.value)}/></label>{error&&<p className="error" role="alert">{error}</p>}<div className="form-actions"><button type="button" className="btn" onClick={()=>setDialog(null)}>Cancelar</button><button className="btn primary" disabled={busy}>Salvar</button></div></form></Modal>}
  {dialog==='move'&&target&&<Modal title={`Mover “${target.name}”`} onClose={()=>setDialog(null)}><form className="drive-form" onSubmit={move}><label>Destino<select value={moveTo} onChange={e=>setMoveTo(e.target.value)}><option value="">Arquivos (raiz)</option>{folderMoveOptions.map(f=><option key={f.id} value={f.id}>{f.name}{f.clientId?' · '+clientFor(f.clientId):''}</option>)}</select></label><p className="muted">O escopo de cliente do item será mantido.</p>{error&&<p className="error" role="alert">{error}</p>}<div className="form-actions"><button type="button" className="btn" onClick={()=>setDialog(null)}>Cancelar</button><button className="btn primary" disabled={busy}>Mover</button></div></form></Modal>}
  {dialog==='share'&&target&&'folderId' in target&&<Modal title={`Links de “${target.name}”`} onClose={()=>setDialog(null)}><div className="drive-form"><p className="muted">Qualquer pessoa com o link pode baixar o arquivo enquanto ele estiver ativo. Você pode revogar o acesso a qualquer momento.</p><div className="row drive-share-create"><label>Validade<select value={shareDays} onChange={e=>setShareDays(Number(e.target.value))}><option value={1}>1 dia</option><option value={7}>7 dias</option><option value={30}>30 dias</option><option value={90}>90 dias</option><option value={365}>365 dias</option></select></label><button className="btn primary" disabled={busy} onClick={()=>createShare()}><Link2 size={15}/> Gerar link</button></div>{newLink&&<div className="drive-new-link"><label>Link disponível agora<input readOnly value={newLink}/></label><button className="btn" onClick={()=>navigator.clipboard.writeText(newLink).then(()=>data.toast('Link copiado.')).catch(()=>setError('Não foi possível copiar o link.'))}><Copy size={15}/> Copiar link</button></div>}{shares.length>0&&<div className="drive-share-list"><h3>Links anteriores</h3>{shares.map(share=><div className="drive-share-row" key={share.id}><span><strong>{share.revokedAt?'Revogado':new Date(share.expiresAt).getTime()<Date.now()?'Expirado':'Ativo'}</strong><small>Expira em {dateLabel(share.expiresAt)}</small></span>{!share.revokedAt&&new Date(share.expiresAt).getTime()>=Date.now()&&<button className="btn danger" onClick={()=>revokeShare(share.id)}>Revogar</button>}</div>)}</div>}{error&&<p className="error" role="alert">{error}</p>}</div></Modal>}
 </section>;
}

import {useCallback,useEffect,useRef,useState} from 'react';
import {AlertCircle,CheckCircle2,ChevronRight,ExternalLink,FileText,Folder,FolderPlus,Link2,RotateCcw,Search,Trash2,Upload,X} from 'lucide-react';
import {Link} from 'react-router-dom';
import {api,apiUrl,json,dateLabel,ApiError} from '../lib/api';
import {toWebpFile} from '../lib/directUpload';
import {useData} from '../lib/data';
import {forgetDriveSources} from '../lib/googleDrive';
import {ActionMenu} from './ReferenceUI';
import Modal from './Modal';

type Status={configured:boolean;connected:boolean;expired?:boolean;email?:string|null;rootName?:string|null};
type Item={id:string;name:string;mime:string;folder:boolean;size:number|null;updatedAt:string;url:string|null;thumbnail:boolean};
type Listing={folderId:string;breadcrumbs:{id:string;name:string}[];items:Item[];nextPageToken:string|null};
type Upload={key:string;file:File;parentId:string;status:'queued'|'sending'|'done'|'error';error?:string};
const MAX=20*1024*1024;
const size=(n:number|null)=>n==null?'—':n<1024*1024?`${Math.max(1,Math.round(n/1024))} KB`:`${(n/1024/1024).toFixed(1).replace('.',',')} MB`;

// Envia direto ao Google pela sessão retomável; se o navegador bloquear (rede/CORS), arquivos de até 4 MB passam pelo servidor.
async function sendToAgencyDrive(original:File,parentId:string){
 const file=await toWebpFile(original);
 const {url}=await api<{url:string}>('/agency-drive/upload-session',json('POST',{name:file.name.slice(0,250),mime:file.type||'application/octet-stream',size:file.size,parentId}));
 try{
  const response=await fetch(url,{method:'PUT',body:file,headers:{'Content-Type':file.type||'application/octet-stream'}});
  if(!response.ok)throw new ApiError('O Google Drive recusou o envio.',response.status);
  return;
 }catch(error){
  if(file.size>4*1024*1024)throw error instanceof ApiError?error:new ApiError('O navegador não conseguiu enviar direto ao Google Drive.',0);
 }
 const body=new FormData();body.append('file',file);if(parentId)body.append('parentId',parentId);
 const response=await fetch(apiUrl('/agency-drive/files'),{method:'POST',body,credentials:'include'});
 if(!response.ok){const data=await response.json().catch(()=>({}));throw new ApiError(data.error||'Falha no envio.',response.status);}
}

export default function AgencyDrivePanel({status,admin,canWrite,onStatus}:{status:Status|null;admin:boolean;canWrite:boolean;onStatus:(s:Status)=>void}){
 const data=useData();
 const [folderId,setFolderId]=useState(''),[listing,setListing]=useState<Listing|null>(null),[loading,setLoading]=useState(false),[error,setError]=useState(''),[errorStatus,setErrorStatus]=useState(0);
 const [searchDraft,setSearchDraft]=useState(''),[search,setSearch]=useState(''),[newFolder,setNewFolder]=useState<string|null>(null),[busy,setBusy]=useState(false),[queue,setQueue]=useState<Upload[]>([]),[dragging,setDragging]=useState(false);
 const input=useRef<HTMLInputElement>(null),queueRef=useRef<Upload[]>([]),running=useRef(false);
 const ready=!!status?.connected&&!status.expired;
 const load=useCallback(async(more?:string)=>{
  const q=new URLSearchParams();if(folderId)q.set('folderId',folderId);if(search)q.set('q',search);if(more)q.set('pageToken',more);
  setLoading(true);
  try{const result=await api<Listing>('/agency-drive/files'+(q.size?'?'+q:''));setListing(prev=>more&&prev?{...result,items:[...prev.items,...result.items]}:result);setError('');setErrorStatus(0);}
  catch(e:any){setError(e.message);setErrorStatus(e.status||0);if(e.status===409&&status)onStatus({...status,expired:true});}
  finally{setLoading(false);}
 },[folderId,search]); // eslint-disable-line react-hooks/exhaustive-deps
 useEffect(()=>{if(ready)void load();},[ready,load]);
 const connect=async()=>{setBusy(true);setError('');try{const {url}=await api<{url:string}>('/integrations/google/agency-drive/start',json('POST'));location.assign(url);}catch(e:any){setError(e.message);setBusy(false);}};
 const mutate=(fn:(q:Upload[])=>Upload[])=>{queueRef.current=fn(queueRef.current);setQueue(queueRef.current);};
 const pump=async()=>{
  if(running.current)return;running.current=true;
  try{for(let next=queueRef.current.find(u=>u.status==='queued');next;next=queueRef.current.find(u=>u.status==='queued')){
   const item=next;mutate(q=>q.map(u=>u.key===item.key?{...u,status:'sending'}:u));
   try{await sendToAgencyDrive(item.file,item.parentId);mutate(q=>q.map(u=>u.key===item.key?{...u,status:'done'}:u));}
   catch(e:any){mutate(q=>q.map(u=>u.key===item.key?{...u,status:'error',error:e.message||'Falha no envio.'}:u));}
  }}finally{running.current=false;}
  await load();
 };
 const enqueue=(files:File[])=>{if(!files.length||!canWrite)return;mutate(q=>[...q.filter(u=>u.status!=='done'),...files.map(file=>({key:crypto.randomUUID(),file,parentId:folderId,status:(!file.size||file.size>MAX)?'error':'queued',error:!file.size?'Arquivo vazio.':file.size>MAX?'Maior que 20 MB.':undefined} as Upload))]);void pump();};
 const createFolder=async(e:React.FormEvent)=>{e.preventDefault();if(!newFolder?.trim())return;setBusy(true);try{await api('/agency-drive/folders',json('POST',{name:newFolder.trim(),parentId:folderId}));setNewFolder(null);data.toast('Pasta criada no Drive da equipe.');await load();}catch(err:any){setError(err.message);}finally{setBusy(false);}};
 const trash=async(item:Item)=>{if(!window.confirm(`Mover “${item.name}” para a lixeira do Google Drive da agência?`))return;try{await api('/agency-drive/files/'+item.id,json('DELETE'));data.toast('Item movido para a lixeira do Google Drive.');await load();}catch(e:any){setError(e.message);}};
 const openFolder=(id:string)=>{setSearch('');setSearchDraft('');setFolderId(id);};

 if(!status)return <div className="drv-area"><div className="drv-state" role="status">Consultando o Drive da equipe…</div></div>;
 if(!status.configured)return <div className="drv-area"><div className="drv-state"><AlertCircle size={28}/><strong>Google Drive ainda não configurado</strong><p>Esta instalação ainda não tem as credenciais do Google. Quem administra o servidor precisa preencher as variáveis do Google Drive (veja docs/GOOGLE_WORKSPACE.md).</p></div></div>;
 if(!status.connected||status.expired)return <div className="drv-area"><div className="drv-state">
  <svg width="34" height="34" viewBox="0 0 24 24" aria-hidden="true"><path fill="#0066da" d="M3.4 18.3 4.5 20c.2.4.5.7.9.9L9 14.8H2c0 .4.1.9.3 1.3z"/><path fill="#00ac47" d="M12 8.6 8.4 2.4c-.4.2-.7.5-.9.9L2.3 12.4c-.2.4-.3.9-.3 1.3h7z"/><path fill="#ea4335" d="M18.6 20.9c.4-.2.7-.5.9-.9l.4-.7 2-3.4c.2-.4.3-.9.3-1.3h-7.1l1.5 3z"/><path fill="#00832d" d="M12 8.6 15.6 2.4c-.4-.2-.8-.3-1.2-.3H9.6c-.5 0-.9.1-1.2.3z"/><path fill="#2684fc" d="M15 14.8H9l-3.6 6.1c.4.2.8.3 1.2.3h10.8c.5 0 .9-.1 1.2-.3z"/><path fill="#ffba00" d="M18.6 9.2 15.4 3.3c-.2-.4-.5-.7-.9-.9L12 8.6l3 5.2h7c0-.4-.1-.9-.3-1.3z"/></svg>
  <strong>{status.expired?'O acesso ao Drive da equipe expirou':'Conecte o Google Drive da equipe'}</strong>
  <p>{status.expired?'Um administrador precisa reconectar a conta Google da agência.':'Uma conta Google da agência, conectada uma vez por um administrador. Toda a equipe usa a mesma pasta “88MarkPro”, sem conectar a própria conta, e pode transitar anexos das demandas.'}</p>
  {admin?<button className="drv-btn drv-primary" disabled={busy} onClick={()=>void connect()}>{status.expired?'Reconectar Drive da agência':'Conectar Drive da agência'}</button>:<p className="small">Peça a um administrador para conectar em <Link to="/app/configuracoes?aba=Integra%C3%A7%C3%B5es">Configurações → Integrações</Link>.</p>}
  {error&&<p className="error" role="alert">{error}</p>}
 </div></div>;

 const items=listing?.items||[],folders=items.filter(i=>i.folder),files=items.filter(i=>!i.folder);
 const pending=queue.filter(u=>u.status==='queued'||u.status==='sending').length,failed=queue.filter(u=>u.status==='error').length;
 return <>
  <div className="drv-toolbar">
   <nav className="drv-crumbs" aria-label="Caminho no Drive da equipe"><button onClick={()=>openFolder('')} aria-current={!folderId?'page':undefined}>{status.rootName||'88MarkPro'}</button>{listing?.breadcrumbs.map((c,i)=><span key={c.id}><ChevronRight size={13} aria-hidden="true"/><button onClick={()=>openFolder(c.id)} aria-current={i===listing.breadcrumbs.length-1?'page':undefined}>{c.name}</button></span>)}</nav>
   <form className="drv-search" role="search" onSubmit={e=>{e.preventDefault();setSearch(searchDraft.trim());}}><Search size={16} aria-hidden="true"/><input value={searchDraft} onChange={e=>setSearchDraft(e.target.value)} placeholder="Buscar nesta pasta" aria-label="Buscar no Drive da equipe"/>{search&&<button type="button" aria-label="Limpar busca" onClick={()=>{setSearch('');setSearchDraft('');}}><X size={14}/></button>}</form>
   {canWrite&&<><button type="button" className="drv-btn" onClick={()=>setNewFolder('')}><FolderPlus size={15}/>Nova pasta</button><button type="button" className="drv-btn drv-primary" onClick={()=>input.current?.click()}><Upload size={15}/>Enviar arquivos</button></>}
   <input ref={input} type="file" multiple hidden onChange={e=>{enqueue(Array.from(e.target.files||[]));e.target.value='';}}/>
  </div>
  <p className="drv-note"><CheckCircle2 size={15} aria-hidden="true"/>Conta da agência: {status.email}. O app só vê a pasta “{status.rootName||'88MarkPro'}” e os arquivos escolhidos pelo seletor.</p>
  {error&&<p className="error" role="alert">{error}{errorStatus===404&&<> <button className="drv-btn" onClick={()=>openFolder('')}>Voltar ao início</button></>}</p>}
  {queue.length>0&&<section className="drv-queue" aria-label="Envios para o Drive da equipe" aria-live="polite"><header><strong>{pending?`Enviando para o Google Drive (${pending})`:failed?`${failed} ${failed===1?'envio falhou':'envios falharam'}`:'Envios concluídos'}</strong><button type="button" className="drv-icon" aria-label="Fechar painel de envios" disabled={pending>0} onClick={()=>mutate(()=>[])}><X size={15}/></button></header>
   <ul>{queue.map(u=><li key={u.key} data-status={u.status}><span className="drv-queue-icon">{u.status==='done'?<CheckCircle2 size={16}/>:u.status==='error'?<AlertCircle size={16}/>:<Upload size={16}/>}</span><span className="drv-queue-name"><strong>{u.file.name}</strong><small>{u.status==='error'?u.error:u.status==='done'?'Enviado':u.status==='sending'?'Enviando…':'Na fila'}</small>{u.status==='sending'&&<i className="drv-bar" aria-hidden="true"/>}</span>{u.status==='error'&&u.file.size>0&&u.file.size<=MAX&&<button type="button" className="drv-icon" aria-label={'Tentar de novo '+u.file.name} onClick={()=>{mutate(q=>q.map(x=>x.key===u.key?{...x,status:'queued',error:undefined}:x));void pump();}}><RotateCcw size={15}/></button>}</li>)}</ul></section>}
  <div className={'drv-area'+(dragging?' is-drop':'')} onDragOver={e=>{if(!canWrite||!e.dataTransfer.types.includes('Files'))return;e.preventDefault();setDragging(true);}} onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node|null))setDragging(false);}} onDrop={e=>{if(!canWrite||!e.dataTransfer.files.length)return;e.preventDefault();setDragging(false);enqueue(Array.from(e.dataTransfer.files));}}>
   {loading&&!listing?<div className="drv-grid" aria-busy="true">{Array.from({length:6},(_,i)=><div key={i} className="drv-skeleton"/>)}</div>
   :!items.length?<div className="drv-state drv-drop"><Upload size={30}/><strong>{search?'Nenhum resultado':'Pasta vazia'}</strong><p>{search?'Tente outro termo.':canWrite?'Arraste arquivos para cá ou use Enviar arquivos.':'Ainda não há arquivos aqui.'}</p></div>
   :<>
    {folders.length>0&&<><h2 className="drv-section">Pastas <span>{folders.length}</span></h2><div className="drv-folders">{folders.map(item=><div key={item.id} className="drv-folder" style={{'--drv-color':'#1a73e8'} as React.CSSProperties}><button type="button" className="drv-folder-open" onClick={()=>openFolder(item.id)}><Folder size={22} aria-hidden="true"/><span><strong>{item.name}</strong><small>{dateLabel(item.updatedAt)}</small></span></button><ActionMenu label={'Ações da pasta '+item.name} items={[{label:'Abrir',icon:<Folder size={15}/>,onClick:()=>openFolder(item.id)},...(item.url?[{label:'Abrir no Google Drive',icon:<ExternalLink size={15}/>,onClick:()=>window.open(item.url!,'_blank','noopener')}]:[]),...(canWrite?[{label:'Mover para a lixeira',icon:<Trash2 size={15}/>,danger:true,onClick:()=>void trash(item)}]:[])]}/></div>)}</div></>}
    {files.length>0&&<><h2 className="drv-section">Arquivos <span>{files.length}</span></h2><div className="drv-grid">{files.map(item=><article key={item.id} className="drv-file"><a className="drv-file-thumb" href={item.url||undefined} target="_blank" rel="noopener noreferrer" aria-label={'Abrir '+item.name+' no Google Drive'}>{item.thumbnail?<img src={apiUrl(`/agency-drive/files/${item.id}/thumbnail`)} alt="" loading="lazy" decoding="async" width={48} height={36}/>:<FileText size={30}/>}</a><div className="drv-file-meta"><span><strong title={item.name}>{item.name}</strong><small>{size(item.size)} · {dateLabel(item.updatedAt)}</small></span><ActionMenu label={'Ações do arquivo '+item.name} items={[...(item.url?[{label:'Abrir no Google Drive',icon:<ExternalLink size={15}/>,onClick:()=>window.open(item.url!,'_blank','noopener')},{label:'Copiar link',icon:<Link2 size={15}/>,onClick:()=>void navigator.clipboard.writeText(item.url!).then(()=>data.toast('Link copiado.'))}]:[]),...(canWrite?[{label:'Mover para a lixeira',icon:<Trash2 size={15}/>,danger:true,onClick:()=>void trash(item)}]:[])]}/></div></article>)}</div></>}
    {listing?.nextPageToken&&<button className="drv-btn drv-more" disabled={loading} onClick={()=>void load(listing.nextPageToken!)}>Mostrar mais</button>}
   </>}
  </div>
  {newFolder!==null&&<Modal title="Nova pasta no Drive da equipe" onClose={()=>setNewFolder(null)}><form className="drive-form" onSubmit={createFolder}><label>Nome da pasta<input autoFocus required maxLength={180} value={newFolder} onChange={e=>setNewFolder(e.target.value)}/></label><div className="form-actions"><button type="button" className="btn" onClick={()=>setNewFolder(null)}>Cancelar</button><button className="btn primary" disabled={busy}>Criar pasta</button></div></form></Modal>}
 </>;
}

// Cartão em Configurações → Integrações: só administrador conecta, reconecta e desconecta a conta da agência.
export function AgencyDriveCard({admin}:{admin:boolean}){
 const [status,setStatus]=useState<Status|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{let live=true;api<{agencyDrive?:Status}>('/integrations/google').then(v=>{if(live)setStatus(v.agencyDrive||{configured:false,connected:false});}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;};},[]);
 const connect=async()=>{setBusy(true);setError('');try{const {url}=await api<{url:string}>('/integrations/google/agency-drive/start',json('POST'));location.assign(url);}catch(e:any){setError(e.message);setBusy(false);}};
 const disconnect=async()=>{if(!window.confirm('Desconectar o Drive da agência? A equipe deixa de ver a aba Google Drive da equipe até alguém reconectar. Os arquivos continuam no Google.'))return;setBusy(true);setError('');try{await api('/integrations/google/agency-drive',json('DELETE'));forgetDriveSources();setStatus(s=>s&&{...s,connected:false,expired:false,email:null});}catch(e:any){setError(e.message);}finally{setBusy(false);}};
 const on=!!status?.connected&&!status.expired;
 return <article className="integration-card">
  <header><span className="integration-card-icon" aria-hidden="true"><Folder size={20}/></span><span className={'integration-chip'+(on?' is-on':'')}>{on?'Conectada':status?.expired?'Reconectar':'Da agência'}</span></header>
  <h3>Drive da agência</h3><p>Conta Google da agência para a equipe usar na tela Drive e nos anexos das demandas, sem conectar a própria conta.</p>
  <small>{!status?(error?'Status indisponível':'Consultando conexão…'):!status.configured?'Configuração do servidor pendente':status.connected?status.email+(status.expired?' · Reconexão necessária':''):'Não conectado'}</small>
  {error&&<span className="error" role="alert">{error}</span>}
  {admin&&status?.configured&&(on?<button type="button" className="integration-action" disabled={busy} onClick={()=>void disconnect()}>Desconectar <span className="sr-only">Drive da agência</span></button>:<button type="button" className="integration-action is-primary" disabled={busy} onClick={()=>void connect()}>{status.expired?'Reconectar':'Conectar'} <span className="sr-only">Drive da agência</span></button>)}
  {!admin&&!on&&<small>Só administradores conectam.</small>}
 </article>;
}

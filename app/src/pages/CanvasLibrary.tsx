import {useMemo,useState,type DragEvent} from 'react';
import {Link,Navigate,useNavigate,useSearchParams} from 'react-router-dom';
import {Brain,Copy,ExternalLink,Filter,FolderInput,GripVertical,Plus,Search,Star,Trash2} from 'lucide-react';
import {useAuth} from '../lib/session';
import {useData,editable,byKey,type Item} from '../lib/data';
import {api,json} from '../lib/api';
import {ActionMenu,SelectMenu} from '../components/ReferenceUI';
import {NewFolderButton,TrashButton,FolderChips} from '../components/CanvasFolders';
import CanvasThumb from '../components/CanvasThumb';
import CanvasNewDialog from '../components/CanvasNewDialog';
import Modal from '../components/Modal';
import ConfirmAction from '../components/ConfirmAction';
import './CanvasParity.css';

type Kind='mindMaps'|'funnels';
const texts={
 mindMaps:{title:'Mapa Mental',path:'mapa-mental',icon:Brain,new:'Novo mapa',noun:'mapa',plural:'mapas',all:'Todos os mapas',empty:'Nenhum mapa ainda',first:'Criar o primeiro mapa',search:'Buscar mapa ou cliente',count:(n:number)=>n===1?'1 tópico':`${n} tópicos`},
 funnels:{title:'Funil',path:'funil',icon:Filter,new:'Novo funil',noun:'funil',plural:'funis',all:'Todos os funis',empty:'Nenhum funil ainda',first:'Criar o primeiro funil',search:'Buscar funil ou cliente',count:(n:number)=>n===1?'1 etapa':`${n} etapas`}
};
const read=(key:string)=>{try{const v=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(v)?v as string[]:[];}catch{return [];}};
const write=(key:string,value:string[])=>{try{localStorage.setItem(key,JSON.stringify(value));}catch{/* sem armazenamento: vale nesta visita */}};
export function editedAgo(iso?:string){
 if(!iso)return '';const s=Math.max(0,(Date.now()-Date.parse(iso))/1000);
 if(s<60)return 'editado agora';if(s<3600)return `editado há ${Math.floor(s/60)} min`;if(s<86400)return `editado há ${Math.floor(s/3600)} h`;
 const d=Math.floor(s/86400);return d<30?`editado há ${d} ${d===1?'dia':'dias'}`:'editado em '+new Date(iso).toLocaleDateString('pt-BR');
}

// Lista de mapas mentais ou funis como na referência: cards com miniatura, busca, ordenar, favoritos, ordem manual e pastas.
export default function CanvasLibrary({kind}:{kind:Kind}){
 const data=useData(),{user}=useAuth(),navigate=useNavigate(),t=texts[kind],Icon=t.icon,canEdit=data.canEditResource(kind);
 const favKey=`m88_${kind}_favorites_${user!.id}`,orderKey=`m88_${kind}_order_${user!.id}`;
 const [favorites,setFavorites]=useState(()=>read(favKey)),[order,setOrder]=useState(()=>read(orderKey));
 const [query,setQuery]=useState(''),[sort,setSort]=useState('list'),[folder,setFolder]=useState(''),[creating,setCreating]=useState(false),[moving,setMoving]=useState<Item|null>(null),[moveTo,setMoveTo]=useState(''),[removing,setRemoving]=useState<Item|null>(null),[dragging,setDragging]=useState(''),[error,setError]=useState('');
 const all=data.records[kind].filter(x=>!x.trashedAt);
 const [params]=useSearchParams(),item=params.get('item');
 const client=(item:Item)=>data.records.clients.find(c=>c.id===item.clientId)?.title||'';
 const shown=useMemo(()=>{
  const q=query.trim().toLocaleLowerCase('pt-BR');
  const list=all.filter(x=>(!folder||x.folder===folder)&&(!q||(x.title+' '+client(x)).toLocaleLowerCase('pt-BR').includes(q)));
  const rank=(x:Item)=>{const i=order.indexOf(x.id);return i<0?Number.MAX_SAFE_INTEGER:i;};
  const sorted=sort==='name'?[...list].sort((a,b)=>a.title.localeCompare(b.title,'pt-BR')):sort==='edited'?[...list].sort((a,b)=>String(b.updatedAt).localeCompare(String(a.updatedAt))):[...list].sort((a,b)=>rank(a)-rank(b)||String(b.createdAt).localeCompare(String(a.createdAt)));
  return [...sorted.filter(x=>favorites.includes(x.id)),...sorted.filter(x=>!favorites.includes(x.id))];
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[all,query,folder,sort,order,favorites]);
 const toggleFavorite=(id:string)=>{const next=favorites.includes(id)?favorites.filter(x=>x!==id):[...favorites,id];setFavorites(next);write(favKey,next);};
 const drop=(target:string)=>(e:DragEvent)=>{e.preventDefault();if(!dragging||dragging===target)return;const ids=shown.map(x=>x.id).filter(id=>id!==dragging);ids.splice(ids.indexOf(target),0,dragging);setOrder(ids);write(orderKey,ids);setSort('list');setDragging('');};
 const run=async(fn:()=>Promise<unknown>,message:string)=>{setError('');try{await fn();await data.refresh();data.toast(message);}catch(e){setError((e as Error).message);}};
 const duplicate=(item:Item)=>run(()=>api('/records/'+kind,json('POST',{...editable(byKey[kind],item),title:(item.title+' (cópia)').slice(0,500)})),kind==='mindMaps'?'Mapa duplicado.':'Funil duplicado.');
 const move=()=>moving&&run(async()=>{await api(`/records/${kind}/${moving.id}`,json('PUT',{...editable(byKey[kind],moving),folder:moveTo,version:moving.version}));setMoving(null);},'Movido para a pasta.');
 const trash=(item:Item)=>run(()=>api(`/records/${kind}/${item.id}`,json('PUT',{...editable(byKey[kind],item),trashedAt:new Date().toISOString(),version:item.version})),'Funil na lixeira.');
 const folders=[...new Set([...data.records.canvasFolders.filter(f=>f.scope===kind).map(f=>f.title),...all.map(x=>x.folder).filter(Boolean)])] as string[];
 // Links antigos e a busca global usam ?item=id: abrem direto o editor.
 if(item&&/^[0-9a-f-]{36}$/i.test(item))return <Navigate to={`/app/${t.path}/${item}`} replace/>;
 return <section className="canvas-library">
  <header className="canvas-library-head"><h1><Icon size={26} aria-hidden="true"/>{t.title}</h1><div className="canvas-library-actions">{kind==='funnels'&&<TrashButton resource="funnels" label="Funil"/>}{canEdit&&<NewFolderButton scope={kind}/>}{canEdit&&<button type="button" className="btn primary" onClick={()=>setCreating(true)}><Plus size={15}/>{t.new}</button>}</div></header>
  {all.length>0&&<div className="canvas-library-tools"><label className="search-input"><Search size={15}/><input aria-label={t.search} placeholder={t.search} value={query} onChange={e=>setQuery(e.target.value)}/></label><SelectMenu label="Ordenar" value={sort} onChange={setSort} options={[{value:'list',label:'Ordem da lista'},{value:'edited',label:'Editados por último'},{value:'name',label:'Nome (A a Z)'}]}/></div>}
  <FolderChips scope={kind} items={all} value={folder} onChange={setFolder}/>
  {error&&<p className="error" role="alert">{error}</p>}
  {all.length?<>
   <h2 className="canvas-library-section">{folder||t.all} <span>{shown.length}</span></h2>
   {shown.length?<ul className="canvas-cards">{shown.map(item=><li key={item.id} className={dragging===item.id?'is-dragging':''} onDragOver={e=>{if(dragging)e.preventDefault();}} onDrop={drop(item.id)}>
    <Link className="canvas-card-link" to={`/app/${t.path}/${item.id}`} aria-label={`${item.title} ${client(item)||'Sem cliente'} · ${t.count((item.nodes||[]).length)} · ${editedAgo(item.updatedAt)}`}>
     <span className="canvas-card-thumb"><CanvasThumb kind={kind} doc={{nodes:item.nodes||[],edges:item.edges||[]}} label=""/></span>
     <strong>{item.title}</strong><small>{client(item)||'Sem cliente'} · {t.count((item.nodes||[]).length)} · {editedAgo(item.updatedAt)}</small>
    </Link>
    <div className="canvas-card-actions">
     {canEdit&&<button type="button" className="canvas-card-grip" draggable aria-label="Arrastar para mudar a ordem" title="Arraste para mudar a ordem" onKeyDown={e=>{const dir=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0;if(!dir)return;e.preventDefault();const ids=shown.map(x=>x.id);const at=ids.indexOf(item.id),to=at+dir;if(to<0||to>=ids.length)return;const next=ids.filter(id=>id!==item.id);next.splice(to,0,item.id);setOrder(next);write(orderKey,next);setSort('list');}} onDragStart={e=>{e.dataTransfer.effectAllowed='move';setDragging(item.id);}} onDragEnd={()=>setDragging('')}><GripVertical size={15}/></button>}
     <button type="button" className={'canvas-card-star'+(favorites.includes(item.id)?' is-on':'')} aria-pressed={favorites.includes(item.id)} aria-label={(favorites.includes(item.id)?'Tirar dos favoritos ':'Favoritar ')+item.title} onClick={()=>toggleFavorite(item.id)}><Star size={15} fill={favorites.includes(item.id)?'currentColor':'none'}/></button>
     <ActionMenu label={'Ações de '+item.title} items={[{label:'Abrir',icon:<ExternalLink size={14}/>,onClick:()=>navigate(`/app/${t.path}/${item.id}`)},...(canEdit?[{label:'Mover para pasta',icon:<FolderInput size={14}/>,onClick:()=>{setMoveTo(item.folder||'');setMoving(item);}},{label:'Duplicar',icon:<Copy size={14}/>,onClick:()=>void duplicate(item)},{label:kind==='funnels'?'Mover para a lixeira':'Excluir',icon:<Trash2 size={14}/>,danger:true,onClick:()=>kind==='funnels'?void trash(item):setRemoving(item)}]:[])]}/>
    </div>
   </li>)}</ul>:<p className="canvas-library-none">Nada encontrado com esse filtro.</p>}
  </>:<div className="canvas-library-empty"><span><Icon size={22}/></span><strong>{t.empty}</strong>{canEdit&&<button type="button" className="btn primary" onClick={()=>setCreating(true)}><Plus size={15}/>{t.first}</button>}</div>}
  {creating&&<CanvasNewDialog kind={kind} folder={folder} onClose={()=>setCreating(false)}/>}
  {moving&&<Modal title="Mover para pasta" onClose={()=>setMoving(null)}><div className="ref-modal-body"><SelectMenu label="Pasta" value={moveTo} onChange={setMoveTo} options={[{value:'',label:'Sem pasta'},...folders.map(f=>({value:f,label:f}))]}/></div><footer className="ref-modal-footer"><button type="button" className="btn" onClick={()=>setMoving(null)}>Cancelar</button><button type="button" className="btn primary" onClick={()=>void move()}>Mover</button></footer></Modal>}
  {removing&&<ConfirmAction title="Excluir mapa?" message={<>Excluir “{removing.title}”? Essa ação não pode ser desfeita.</>} confirmLabel="Excluir" onClose={()=>setRemoving(null)} onConfirm={async()=>{await data.remove(kind,removing);setRemoving(null);}}/>}
 </section>;
}

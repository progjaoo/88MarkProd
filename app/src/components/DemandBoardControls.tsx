import {useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {Check,ChevronDown,Columns3,Copy,Folder,FolderPlus,FolderTree,Grid2X2,GripVertical,HelpCircle,Layers,MessageSquare,MoreHorizontal,Package,Pencil,Plus,Search,Settings,Tag,Trash2} from 'lucide-react';
import {useAuth} from '../lib/session';
import {byKey,editable,useData,type Item} from '../lib/data';
import ConfirmAction from './ConfirmAction';
import Modal from './Modal';
import {ActionMenu,Popover,SelectMenu} from './ReferenceUI';
import DemandBoardForm,{type BoardEditMode} from './DemandBoardForms';
import {CaptionDefaults} from './WorkspaceSettingsPanels';
import {TaskTypesManager} from './TaskTypes';
import BoardItemsReport from './BoardItemsReport';
import './DemandBoardControls.css';

type Action=BoardEditMode|'organize'|'delete'|'types'|'captions'|'items';
type OpenAction={type:Action;board?:Item};
const searchable=(text:string)=>text.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLocaleLowerCase('pt-BR');

export default function DemandBoardControls({active,onSelect,organize,onCloseOrganizer,client,onBatch}:{active?:Item;onSelect:(id:string)=>void;organize:boolean;onCloseOrganizer:()=>void;client:string;onBatch:()=>void}){
 const data=useData(),{user}=useAuth();
 const boards=data.records.boards;
 const folders=data.records.boardFolders||[];
 const admin=user!.role==='admin',canEdit=data.canEditResource('boards');
 const storageKey='m88_board_favorites_'+user!.id;
 const [favorites]=useState<string[]>(()=>{
  try{const value=JSON.parse(localStorage.getItem(storageKey)||'[]');return Array.isArray(value)?value:[];}
  catch{return [];}
 });
 const [panel,setPanel]=useState<'picker'|'actions'|null>(null);
 const [query,setQuery]=useState('');
 const [action,setAction]=useState<OpenAction|null>(null);
 const currentAction=action||(organize?{type:'organize' as const}:null);
 const target=currentAction?.board;
 const close=()=>{setAction(null);if(organize)onCloseOrganizer();};
 const launch=(type:Action,board=active)=>{setPanel(null);setAction({type,board:['create','organize','items','types','captions'].includes(type)?undefined:board});};
 // Print 04: com dois ou mais quadros em tela larga, o seletor abre o painel "Quadros" abaixo da barra; em tela menor, o popover (print 05).
 const [expanded,setExpanded]=useState(false),viaName=useRef(false);
 const opened=(name:'picker'|'actions',open:boolean)=>{
  if(name==='picker'&&open&&viaName.current){viaName.current=false;setExpanded(e=>!e);setQuery('');return;}
  viaName.current=false;
  setPanel(current=>open?name:current===name?null:current);
  if(open)setQuery('');
 };
 const clientName=(board:Item)=>data.records.clients.find(item=>item.id===board.clientId)?.title||(board.clientId?'Quadro de cliente':'Quadro geral');
 const folderName=(board:Item)=>folders.find(item=>item.id===board.folderId)?.title||board.folder||'';
 const sorted=[...boards].sort((a,b)=>Number(favorites.includes(b.id))-Number(favorites.includes(a.id))||a.title.localeCompare(b.title,'pt-BR'));
 const visible=sorted.filter(board=>searchable([board.title,clientName(board),folderName(board)].join(' ')).includes(searchable(query.trim())));
 const groups=[
  {name:'Quadro',items:[
   {label:'Duplicar quadro',icon:Copy,type:'duplicate',visible:canEdit&&!!active},
   {label:'Salvar como modelo',icon:Layers,type:'model',visible:admin&&!!active},
   {label:'Renomear quadro',icon:Pencil,type:'rename',visible:canEdit&&!!active}
  ]},
  {name:'Produção',items:[
   {label:'Tipos de demanda',icon:Tag,type:'types',visible:true},
   {label:'Legendas padrão',icon:MessageSquare,type:'captions',visible:admin},
   {label:'Itens por cliente',icon:Package,type:'items',visible:true}
  ]},
  {name:'Administração',items:[
   {label:'Configurações',icon:Settings,type:'settings',visible:canEdit&&!!active},
   {label:'Excluir quadro',icon:Trash2,type:'delete',visible:canEdit&&!!active}
  ]},
 ] as const;
 return <>
  {expanded&&<section className="demand-boards-panel" aria-label="Quadros"><header><strong>Quadros</strong><label className="demand-board-search"><Search size={15}/><input type="search" aria-label="Buscar quadro ou cliente" placeholder="Buscar quadro ou cliente" value={query} onChange={e=>setQuery(e.target.value)}/></label>{canEdit&&<button type="button" className="btn primary" onClick={()=>launch('create')}><Plus size={14}/>Novo quadro</button>}<button type="button" className="btn demand-panel-soft" onClick={()=>launch('organize')}><Settings size={14}/>Organizar</button><button type="button" className="btn demand-panel-soft" aria-expanded="true" aria-label="Recolher quadros e pastas" onClick={()=>setExpanded(false)}>Recolher<ChevronDown size={13} className="rotate"/></button></header>
   <div className="demand-boards-cards">{visible.map(board=><button type="button" key={board.id} className={board.id===active?.id?'is-active':''} aria-current={board.id===active?.id?'true':undefined} onClick={()=>onSelect(board.id)}><span aria-hidden="true"><Grid2X2 size={16}/></span><span><strong>{board.title}</strong><small>{clientName(board)}{folderName(board)&&` · ${folderName(board)}`}</small></span></button>)}{!visible.length&&<p className="demand-board-empty" role="status">Nenhum quadro encontrado.</p>}</div></section>}
  <span className="demand-board-trigger-wrap" onPointerDownCapture={e=>{viaName.current=!(e.target as Element).closest('.demand-board-chevron');}}>
  <Popover label={active?.title||'Selecionar quadro'} role="dialog" width={364} maxHeight={470} open={panel==='picker'} onOpenChange={v=>opened('picker',v)} className="demand-board-trigger"
   panelClassName="demand-board-picker" trigger={<><Grid2X2 size={15} className="demand-board-symbol" aria-hidden="true"/><span className="demand-board-selected">{active?.title||'Quadros'}</span><span className="demand-board-count">{boards.length}</span><span className="demand-board-chevron" aria-hidden="true"><ChevronDown size={14} className={panel==='picker'?'rotate':''}/></span></>}>
   <label className="demand-board-search"><Search size={16}/><input autoFocus type="search" aria-label="Buscar quadro ou cliente" placeholder="Buscar quadro ou cliente" value={query} onChange={e=>setQuery(e.target.value)}/></label>
   <div className="demand-board-list">
    {!query&&active&&<><p className="demand-board-section">Último aberto</p><div className="demand-board-row is-active"><button type="button" className="demand-board-choice" aria-current="true" onClick={()=>setPanel(null)}><span><strong>{active.title}</strong><small>{clientName(active)}{folderName(active)&&` · ${folderName(active)}`}</small></span><Check size={16}/></button></div><p className="demand-board-section">Todos os quadros</p></>}
    {visible.map(board=><div className={`demand-board-row ${board.id===active?.id?'is-active':''}`} key={board.id}>
     <button type="button" className="demand-board-choice" aria-current={board.id===active?.id?'true':undefined} onClick={()=>{onSelect(board.id);setPanel(null);}}>
      <span><strong>{board.title}</strong><small>{clientName(board)}{folderName(board)&&` · ${folderName(board)}`}</small></span>
      {board.id===active?.id&&<Check size={16}/>}
     </button>
    </div>)}
    {!visible.length&&<p className="demand-board-empty" role="status">{query?'Nenhum quadro encontrado.':'Nenhum quadro disponível.'}</p>}
   </div>
   <footer className="demand-board-picker-footer">
    {canEdit&&<button type="button" className="btn primary" onClick={()=>launch('create')}><Plus size={16}/>Novo quadro</button>}
    <button type="button" className="btn" onClick={()=>launch('organize')}><FolderTree size={15}/>Organizar pastas</button>
   </footer>
  </Popover>
  </span>
  <Popover label="Mais opções do quadro" role="menu" width={248} maxHeight={540} open={panel==='actions'} onOpenChange={v=>opened('actions',v)}
   trigger={<MoreHorizontal size={19}/>} className="demand-board-actions-trigger" panelClassName="demand-board-actions">
   {groups.map(group=>{
    const items=group.items.filter(item=>item.visible);
    const batch=group.name==='Produção'&&!!active&&data.canCapability('approval')&&data.canEditResource('tasks');
    return items.length||batch?<div key={group.name} role="group" aria-label={group.name} className={group.name==='Administração'?'is-joined':''}>
     {items.map(({label,icon:Icon,type})=><button type="button" role="menuitem" className={`ref-menu-item ${type==='delete'?'danger':''}`} key={type} onClick={()=>launch(type)}><Icon size={16}/>{label}</button>)}
     {batch&&<button type="button" role="menuitem" className="ref-menu-item" onClick={()=>{setPanel(null);onBatch();}}><Layers size={16}/>Enviar posts em lote</button>}
    </div>:null;
   })}
   <div role="group" aria-label="Suporte"><Link role="menuitem" className="ref-menu-item" to="/app/ajuda" onClick={()=>setPanel(null)}><HelpCircle size={16}/>Ajuda e suporte</Link></div>
  </Popover>
  {currentAction?.type==='types'&&<TaskTypesManager onClose={close}/>}
  {currentAction?.type==='captions'&&<CaptionDefaults onClose={close}/>}
  {currentAction?.type==='items'&&<BoardItemsReport client={client} onClose={close}/>}
  {currentAction?.type==='organize'&&<BoardOrganizer active={active} admin={admin} onClose={close} onOpen={id=>{onSelect(id);close();}} onAction={launch}/>}
  {currentAction?.type==='delete'&&target&&<ConfirmAction title="Excluir quadro" message={<>Excluir <strong>{target.title}</strong>? Mova as demandas e posts para outro quadro antes de excluir.</>}
   confirmLabel="Excluir quadro" onClose={close} onConfirm={async()=>{await data.remove('boards',target);close();}}/>}
  {currentAction&&['create','duplicate','rename','model','settings','routes'].includes(currentAction.type)&&
   <DemandBoardForm key={currentAction.type+(target?.id||'')} mode={currentAction.type as BoardEditMode} board={target} admin={admin} onClose={close}
    onSaved={saved=>{
     if(currentAction.type==='create'||currentAction.type==='duplicate'){onSelect(saved.id);setAction(null);}
     else close();
    }} onOption={type=>launch(type,target)}/>}
 </>;
}

function BoardOrganizer({active,admin,onClose,onOpen,onAction}:{active?:Item;admin:boolean;onClose:()=>void;onOpen:(id:string)=>void;onAction:(type:Action,board?:Item)=>void}){
 const data=useData(),canEdit=data.canEditResource('boards');
 const [editing,setEditing]=useState<{title:string;item?:Item}|null>(null);
 const [remove,setRemove]=useState<Item|null>(null);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [dragging,setDragging]=useState<Item|null>(null);
 const [dropTarget,setDropTarget]=useState<string|null>(null);
 const boards=data.records.boards;
 const folders=[...(data.records.boardFolders||[])].sort((a,b)=>a.title.localeCompare(b.title,'pt-BR'));
 const legacy=[...new Set(boards.filter(board=>!board.folderId&&board.folder).map(board=>String(board.folder)))].sort();
 const sections=[
  ...folders.map(folder=>({key:folder.id,title:folder.title,folder,boards:boards.filter(board=>board.folderId===folder.id)})),
  ...legacy.map(title=>({key:`legacy-${title}`,title,folder:undefined,boards:boards.filter(board=>!board.folderId&&board.folder===title)})),
  {key:'loose',title:'Sem pasta',folder:undefined,boards:boards.filter(board=>!board.folderId&&!board.folder)}
 ];
 const run=async(action:()=>Promise<void>)=>{
  setError('');
  setBusy(true);
  try{await action();}
  catch(e){setError((e as Error).message);}
  finally{setBusy(false);}
 };
 const saveFolder=()=>run(async()=>{
  if(!editing?.title.trim())return;
  const title=editing.title.trim();
  if(folders.some(folder=>folder.id!==editing.item?.id&&searchable(folder.title)===searchable(title)))throw Error('Já existe uma pasta com esse nome.');
  await data.save('boardFolders',{title},editing.item?.id,editing.item?.version);
  setEditing(null);
 });
 const moveBoard=(board:Item,folderId:string)=>{
  if(busy||!canEdit||(!board.folder&&(board.folderId||'')===folderId))return;
  void run(async()=>{
   await data.save('boards',{...editable(byKey.boards,board),folder:'',folderId},board.id,board.version);
   data.toast('Quadro movido.');
  });
 };
 const endDrag=()=>{setDragging(null);setDropTarget(null);};
 return <>
  <Modal title="Organizar quadros e pastas" wide className="board-form-modal board-organizer" onClose={()=>{if(!busy)onClose();}}>
   <div className="board-form">
    {canEdit&&<div className="board-settings-links"><button type="button" className="btn" onClick={()=>setEditing({title:''})}><FolderPlus size={16}/>Nova pasta</button>
     <button type="button" className="btn primary" onClick={()=>onAction('create')}><Plus size={16}/>Novo quadro</button></div>}
    {editing&&<form className="board-folder-field" onSubmit={e=>{e.preventDefault();if(!busy)void saveFolder();}}>
     <label>Nome da pasta<input autoFocus required maxLength={100} value={editing.title} onChange={e=>setEditing({...editing,title:e.target.value})}/></label>
     <button className="btn primary" type="submit" disabled={busy||!editing.title.trim()}>Salvar pasta</button>
     <button className="btn" type="button" disabled={busy} onClick={()=>setEditing(null)}>Cancelar</button>
    </form>}
    {error&&<p className="error" role="alert">{error}</p>}
    {sections.map(section=>{
     const folderId=section.folder?.id||'';
     const droppable=canEdit&&!busy&&dragging&&(section.folder||section.key==='loose')&&
      (dragging.folder||(dragging.folderId||'')!==folderId);
     return <section className="board-organizer-group" key={section.key} data-drop-target={dropTarget===section.key||undefined}
      onDragOver={event=>{
       if(!droppable||!event.dataTransfer.types.includes('application/x-88markpro-board'))return;
       event.preventDefault();
       event.dataTransfer.dropEffect='move';
       setDropTarget(section.key);
      }}
      onDragLeave={event=>{
       if(!event.currentTarget.contains(event.relatedTarget as Node|null))setDropTarget(current=>current===section.key?null:current);
      }}
      onDrop={event=>{
       if(!droppable||event.dataTransfer.getData('application/x-88markpro-board')!==dragging.id)return;
       event.preventDefault();
       moveBoard(dragging,folderId);
       endDrag();
      }}>
     <header><Folder size={17}/><h3>{section.title}</h3><span>{section.boards.length}</span>
      {canEdit&&section.folder&&<>
       <button type="button" className="icon-btn" aria-label={`Renomear a pasta ${section.title}`} disabled={busy} onClick={()=>setEditing({title:section.title,item:section.folder})}><Pencil size={14}/></button>
       <button type="button" className="icon-btn danger" aria-label={`Excluir a pasta ${section.title}`} disabled={busy||section.boards.length>0} title={section.boards.length?'Mova os quadros antes de excluir esta pasta':undefined} onClick={()=>setRemove(section.folder!)}><Trash2 size={14}/></button>
      </>}
     </header>
     {!section.boards.length&&<p className="muted small">Nenhum quadro nesta pasta.</p>}
     {section.boards.map(board=><div className="board-organizer-row" key={board.id}>
      {canEdit&&<span className="board-organizer-grip" draggable={!busy} title="Arrastar quadro para outra pasta"
       onDragStart={event=>{
        event.dataTransfer.effectAllowed='move';
        event.dataTransfer.setData('application/x-88markpro-board',board.id);
        setDragging(board);
       }} onDragEnd={endDrag}><GripVertical size={16} aria-hidden="true"/></span>}
      <button className="board-organizer-open" type="button" onClick={()=>onOpen(board.id)}><Columns3 size={16}/>{board.title}{board.id===active?.id&&<Check size={16}/>}</button>
      {canEdit&&<><SelectMenu label={`Mover ${board.title} para a pasta`} value={board.folder&&!board.folderId?'legacy':board.folderId||''} options={[
       ...(board.folder&&!board.folderId?[{value:'legacy',label:board.folder}]:[]),{value:'',label:'Sem pasta'},
       ...folders.map(folder=>({value:folder.id,label:folder.title}))]} disabled={busy}
       onChange={next=>{if(next!=='legacy')moveBoard(board,next);}}/>
       <ActionMenu label={`Ações de ${board.title}`} items={[
        {label:'Configurações',icon:<Settings size={15}/>,onClick:()=>onAction('settings',board)},
        {label:'Renomear quadro',icon:<Pencil size={15}/>,onClick:()=>onAction('rename',board)},
        {label:'Duplicar quadro',icon:<Copy size={15}/>,onClick:()=>onAction('duplicate',board)},
        ...(admin?[{label:'Salvar como modelo',icon:<Layers size={15}/>,onClick:()=>onAction('model',board)}]:[]),
        {label:'Excluir quadro',icon:<Trash2 size={15}/>,danger:true,onClick:()=>onAction('delete',board)}
       ]}/></>}
     </div>)}
    </section>;
    })}
    <footer className="board-form-footer"><button className="btn" type="button" disabled={busy} onClick={onClose}>Fechar</button></footer>
   </div>
  </Modal>
  {remove&&<ConfirmAction title="Excluir pasta" message={<>Excluir a pasta <strong>{remove.title}</strong>?</>} onClose={()=>setRemove(null)} confirmLabel="Excluir pasta"
   onConfirm={async()=>{await data.remove('boardFolders',remove);setRemove(null);}}/>}
 </>;
}

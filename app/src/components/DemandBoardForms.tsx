import {useEffect,useState} from 'react';
import {ArrowDown,ArrowUp,FolderPlus,Plus,Trash2} from 'lucide-react';
import {api,json} from '../lib/api';
import {byKey,editable,useData,type Item} from '../lib/data';
import Modal from './Modal';
import {SelectMenu} from './ReferenceUI';

const boardOrders=[
 {value:'board',label:'Ordem do quadro'},
 {value:'client',label:'Cliente (A a Z)'},
 {value:'title',label:'Título (A a Z)'},
 {value:'due',label:'Prazo mais próximo'},
 {value:'scheduled',label:'Data de postagem mais próxima'},
];
const presets=[
 {value:'Kanban padrão',label:'Padrão · A fazer, Fazendo, Feito',columns:['A fazer','Fazendo','Feito']},
 {value:'Produção de conteúdo',label:'Produção de conteúdo',columns:['Pauta','Produção','Revisão','Aprovação','Publicado']},
 {value:'Aprovação de cliente',label:'Aprovação de cliente',columns:['A preparar','Em aprovação','Ajustes','Aprovado']},
 {value:'Comercial',label:'Comercial',columns:['Novo','Qualificação','Negociação','Fechado']},
];
const routes=[
 {key:'routeApproved',label:'Quando aprovado'},
 {key:'routeChanges',label:'Quando solicitarem alterações'},
 {key:'routeRejected',label:'Quando reprovado'},
] as const;
type Model={id:string;title:string;description:string;isDefault:boolean;columns:{id:string;name:string;color:string;cards:string[]}[]};
type ModelList={value:Model[];version:number};
export type BoardEditMode='create'|'duplicate'|'rename'|'model'|'settings'|'routes';
const headings={create:'Novo quadro',duplicate:'Duplicar quadro',rename:'Renomear quadro',model:'Salvar como modelo',settings:'Configurações do quadro',routes:'Depois da aprovação'};

export default function DemandBoardForm({mode,board,admin,onClose,onSaved,onOption}:{mode:BoardEditMode;board?:Item;admin:boolean;onClose:()=>void;onSaved:(board:Item)=>void;onOption:(option:'types'|'captions'|'routes'|'delete')=>void}){
 const data=useData();
 const folders=data.records.boardFolders||[];
 const [title,setTitle]=useState(mode==='duplicate'?(board?.title||'').slice(0,192)+' · cópia':board?.title||'');
 const [client,setClient]=useState(board?.clientId||'');
 const [folder,setFolder]=useState(board?.folderId||'');
 const [folderName,setFolderName]=useState('');
 const [addingFolder,setAddingFolder]=useState(false);
 const [preset,setPreset]=useState(presets[0].value);
 const [copyCards,setCopyCards]=useState(false);
 const [order,setOrder]=useState(board?.demandOrder||'board');
 const [columns,setColumns]=useState<{original:string;name:string}[]>(
  ()=> (board?.columns as string[]|undefined||[]).map(name=>({original:name,name}))
 );
 const [newColumn,setNewColumn]=useState('');
 const [destinations,setDestinations]=useState<Record<string,string>>(
  ()=>Object.fromEntries(routes.map(({key})=>[key,board?.[key]||'']))
 );
 const [models,setModels]=useState<ModelList|null>(null);
 const [modelTarget,setModelTarget]=useState('');
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [modelError,setModelError]=useState('');
 const selectableClient=mode==='create'||mode==='duplicate'||mode==='settings';
 useEffect(()=>{
  if(!admin||!['create','model'].includes(mode))return;
  let live=true;
  api<ModelList>('/workspace-settings/boardTemplates').then(result=>{if(live)setModels(result);})
   .catch(e=>{if(live)setModelError(e.message);});
  return()=>{live=false;};
 },[admin,mode]);
 const run=async(action:()=>Promise<void>)=>{
  setBusy(true);
  setError('');
  try{await action();}
  catch(e){setError((e as Error).message);}
  finally{setBusy(false);}
 };
 const createFolder=async()=>{
  if(!folderName.trim())return;
  await run(async()=>{
   const existing=folders.find(item=>item.title.toLocaleLowerCase('pt-BR')===folderName.trim().toLocaleLowerCase('pt-BR'));
   if(existing)throw Error('Já existe uma pasta com esse nome.');
   const saved=await data.save('boardFolders',{title:folderName.trim()});
   setFolder(saved.id);
   setAddingFolder(false);
   setFolderName('');
  });
 };
 const moveColumn=(index:number,next:number)=>{
  const ordered=[...columns];
  const [column]=ordered.splice(index,1);
  ordered.splice(next,0,column);
  setColumns(ordered);
 };
 const addColumn=()=>{
  const name=newColumn.trim();
  if(!name||columns.some(item=>item.name.trim()===name))return;
  setColumns(current=>[...current,{original:'',name}]);
  setNewColumn('');
 };
 const save=async()=>{
  if(mode==='create'){
   const builtIn=presets.find(item=>item.value===preset);
   const board=builtIn
    ? await data.save('boards',{title,clientId:client,folderId:folder,template:preset,columns:builtIn.columns})
    : await data.run(()=>api<Item>(`/board-templates/${preset}/instantiate`,json('POST',{title,clientId:client,folderId:folder,version:models!.version})),'Quadro criado.');
   onSaved(board);
   return;
  }
  if(!board)return;
  if(mode==='duplicate'){
   const cloned=await data.run(()=>api<Item>(`/boards/${board.id}/duplicate`,json('POST',{
    title,clientId:client,folderId:folder,copyCards,version:board.version
   })),'Quadro duplicado.');
   onSaved(cloned);
   return;
  }
  if(mode==='model'){
   if(!models)return;
   const previous=models.value.find(item=>item.id===modelTarget);
   if(board.columns.length>30||board.columns.some((name:string)=>name.length>100))throw Error('O modelo aceita até 30 colunas com nomes de até 100 caracteres.');
   const model:Model={
    id:previous?.id||crypto.randomUUID(),title:title.trim(),description:board.description||'',isDefault:previous?.isDefault||false,
    columns:board.columns.map((name:string,i:number)=>{
     const existing=previous?.columns.find(column=>column.name===name);
     return {
      id:existing?.id||crypto.randomUUID(),name,
      color:board.columnColors?.[name]||['#4b9fda','#faa422','#40b875'][i%3],cards:existing?.cards||[]
     };
    })
   };
   await api('/workspace-settings/boardTemplates',json('PUT',{
    version:models.version,value:previous?models.value.map(item=>item.id===previous.id?model:item):[...models.value,model]
   }));
   data.toast('Modelo de quadro salvo.');
   onClose();
   return;
  }
  const payload=editable(byKey.boards,board);
  if(mode==='routes')Object.assign(payload,destinations);
  else payload.title=title;
  if(mode==='settings'){
   const nextColumns=columns.map(column=>column.name.trim());
   const renamed=columns.filter(column=>column.original&&column.original!==column.name.trim());
   const added=columns.some(column=>!column.original),removed=board.columns.some((name:string)=>!columns.some(column=>column.original===name));
   if(renamed.length&&(renamed.length>1||nextColumns.length!==board.columns.length||columns.some(column=>!column.original))){
    throw Error('Salve a mudança de nome de uma coluna por vez, antes de adicionar ou remover colunas.');
   }
   if(added&&removed)throw Error('Salve as remoções antes de adicionar novas colunas.');
   Object.assign(payload,{
    clientId:client,demandOrder:order,columns:nextColumns,
    columnColors:Object.fromEntries(columns.flatMap(c=>board.columnColors?.[c.original]?[[c.name.trim(),board.columnColors[c.original]]]:[]))
   });
  }
  onSaved(await data.save('boards',payload,board.id,board.version));
 };
 const button=mode==='create'?'Adicionar quadro':mode==='duplicate'?'Duplicar quadro':mode==='model'?'Salvar como modelo':'Salvar';
 return <Modal title={headings[mode]} className="board-form-modal" onClose={()=>{if(!busy)onClose();}}>
  <form className="board-form" onSubmit={e=>{e.preventDefault();if(!busy)void run(save);}}>
   {mode==='model'&&<label>Destino do modelo<SelectMenu label="Destino do modelo" value={modelTarget} onChange={id=>{
    setModelTarget(id);
    setTitle(models?.value.find(item=>item.id===id)?.title||board!.title);
   }} options={[{value:'',label:'Criar um modelo novo'},...(models?.value||[]).map(item=>({value:item.id,label:item.title}))]}/></label>}
   {mode!=='routes'&&<label>{mode==='model'?'Nome do modelo':'Nome do quadro'}<input autoFocus required maxLength={200} value={title} onChange={e=>setTitle(e.target.value)}/></label>}
   {selectableClient&&<label>Cliente vinculado<SelectMenu label="Cliente vinculado" searchable value={client} onChange={next=>{
    setClient(next);
    if(next!==board?.clientId)setCopyCards(false);
   }} options={[{value:'',label:'Quadro geral'},...data.records.clients.map(item=>({value:item.id,label:item.title}))]}/></label>}
   {['create','duplicate'].includes(mode)&&<div className="board-folder-field">
    {!addingFolder?<><label>Pasta<SelectMenu label="Pasta do quadro" searchable value={folder} onChange={setFolder} options={[{value:'',label:'Sem pasta'},...folders.map(item=>({value:item.id,label:item.title}))]}/></label>
     <button type="button" className="btn" onClick={()=>setAddingFolder(true)}><FolderPlus size={15}/>Nova pasta</button></>
     :<><label>Nome da pasta<input autoFocus value={folderName} maxLength={100} onChange={e=>setFolderName(e.target.value)} onKeyDown={e=>{
      if(e.key==='Enter'){e.preventDefault();if(!busy)void createFolder();}
     }}/></label><button type="button" className="btn" disabled={busy||!folderName.trim()} onClick={()=>void createFolder()}>Criar pasta</button>
     <button type="button" className="btn" disabled={busy} onClick={()=>setAddingFolder(false)}>Cancelar pasta</button></>}
   </div>}
   {mode==='create'&&<label>Modelo de colunas<SelectMenu label="Modelo de colunas" value={preset} onChange={setPreset} options={[...presets,...(models?.value||[]).map(item=>({value:item.id,label:item.title+(item.isDefault?' · padrão':'')}))]}/></label>}
   {mode==='duplicate'&&<div className="board-option-box">
    <label className="check-label"><input type="checkbox" checked={copyCards} disabled={client!==(board?.clientId||'')} onChange={e=>setCopyCards(e.target.checked)}/>Copiar também as demandas</label>
    <p>{client!==(board?.clientId||'')?'Selecione o cliente do quadro original para incluir as demandas.':'As demandas ativas são copiadas como abertas. A cópia começa sem mídia, aprovações e histórico.'}</p>
   </div>}
   {mode==='settings'&&<>
    <label>Ordem das demandas<SelectMenu label="Ordem das demandas nas colunas" value={order} options={boardOrders} onChange={setOrder}/></label>
    <section className="board-column-editor" aria-label="Colunas do quadro">
     <h3>Colunas</h3>
     {columns.map((column,index)=><div className="board-column-edit" key={column.original||index}>
      <span>{index+1}</span><input aria-label={`Nome da coluna ${index+1}`} required maxLength={200} value={column.name} onChange={e=>setColumns(current=>current.map((item,i)=>i===index?{...item,name:e.target.value}:item))}/>
      <button type="button" className="icon-btn" aria-label={`Subir ${column.name}`} disabled={!index} onClick={()=>moveColumn(index,index-1)}><ArrowUp size={15}/></button>
      <button type="button" className="icon-btn" aria-label={`Descer ${column.name}`} disabled={index===columns.length-1} onClick={()=>moveColumn(index,index+1)}><ArrowDown size={15}/></button>
      <button type="button" className="icon-btn danger" aria-label={`Remover ${column.name}`} disabled={columns.length===1} onClick={()=>setColumns(current=>current.filter((_,i)=>i!==index))}><Trash2 size={15}/></button>
     </div>)}
     <div className="board-folder-field"><input aria-label="Nome da nova coluna" value={newColumn} maxLength={200} onChange={e=>setNewColumn(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();addColumn();}}}/><button type="button" className="btn" disabled={!newColumn.trim()||columns.some(item=>item.name.trim()===newColumn.trim())} onClick={addColumn}><Plus size={15}/>Adicionar</button></div>
    </section>
    <div className="board-settings-links">
     <button type="button" className="btn" onClick={()=>onOption('types')}>Tipos de demanda</button>
     {admin&&<button type="button" className="btn" onClick={()=>onOption('captions')}>Legendas padrão</button>}
     <button type="button" className="btn" onClick={()=>onOption('routes')}>Depois da aprovação</button>
     <button type="button" className="btn danger" onClick={()=>onOption('delete')}>Excluir quadro</button>
    </div>
   </>}
   {mode==='routes'&&routes.map(({key,label})=><label key={key}>{label}<SelectMenu label={label} value={destinations[key]} onChange={value=>setDestinations(current=>({...current,[key]:value}))}
    options={[{value:'',label:'Usar padrão da agência'},{value:'@none',label:'Manter na coluna atual'},...(board?.columns||[]).map((column:string)=>({value:column,label:column}))]}/></label>)}
   {mode==='model'&&<p className="muted small">O modelo guarda a estrutura e as cores das colunas. Você pode adicionar cartões iniciais em Configurações.</p>}
   {(error||modelError)&&<p className="error" role="alert">{error||modelError}</p>}
   <footer className="board-form-footer">
    <button type="button" className="btn" disabled={busy} onClick={onClose}>Cancelar</button>
    <button type="submit" className="btn primary" disabled={busy||addingFolder||(mode!=='routes'&&!title.trim())||(mode==='model'&&!models)}>{busy?'Salvando…':button}</button>
   </footer>
  </form>
 </Modal>;
}

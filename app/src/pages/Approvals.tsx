import {SelectMenu,Popover,ActionMenu} from '../components/ReferenceUI';
import ApprovalDecision from '../components/ApprovalDecision';
import ApprovalMedia from '../components/ApprovalMedia';
import {useEffect,useRef,useState} from 'react';
import {Link,useLocation,useNavigate,useSearchParams} from 'react-router-dom';
import {useData,byKey} from '../lib/data';
import {CheckCircle2,Plus,Eye,SlidersHorizontal,Layers,CalendarClock,ImageOff,Link2,RotateCw,Trash2,Star,Check,ClipboardCheck,History,ImagePlus} from 'lucide-react';
import {useAuth} from '../lib/session';
import {submitApprovalBatch,type BatchResult} from '../lib/approvalBatch';
import {api,json,dateLabel,apiUrl,today,dayOf} from '../lib/api';
import {RichContent} from '../components/RichText';
import {RecordModal} from './ModulePage';
import Modal from '../components/Modal';
import SearchField from '../components/SearchField';
import ApprovalComponents,{type ComponentDecisions} from '../components/ApprovalComponents';
import ConfirmAction from '../components/ConfirmAction';
import ApprovalPostEditor from '../components/ApprovalPostEditor';
import {currentApprovalRounds,approvalPreviewFile,approvalLinkThumbnail} from '../../../shared/approvalPresentation.js';
import './ApprovalsParity.css';
import './DemandApprovalWorkspace.css';
import DemandApprovalReview from '../components/DemandApprovalReview';
import DemandApprovalCreate from '../components/DemandApprovalCreate';
import {DemandApprovalClientFilter,DemandApprovalEmpty,DemandApprovalSections} from '../components/DemandApprovalNavigation';
import DemandApprovalViews,{DemandApprovalBadge} from '../components/DemandApprovalViews';
import {approvalSearchText,demandStatuses,type DemandView} from '../lib/demandApproval';
import {TaskTypesManager} from '../components/TaskTypes';

const views=['Grade','Quadro','Feed','Lista','Calendário','Gantt','Aprovados'] as const;
type ApprovalView=typeof views[number];
const demandViews:readonly DemandView[]=['Quadro','Lista','Calendário','Gantt','Aprovados'];
const statuses=['Pendente','Aprovado','Alterações','Reprovado'];
const approvalDate=(row:any)=>{const value=String(row.snapshot.scheduledAt||row.snapshot.dueDate||row.createdAt);return value.length===10?value:dayOf(value);};
const statusClass=(status:string)=>status==='Reprovado'||status==='Alterações'?'red':'';

export default function Approvals(){
 const data=useData(),{user}=useAuth();
 const [params,setParams]=useSearchParams();
 const boardScope=params.get('quadro')||'';
 const scopedBoard=data.records.boards.find(board=>board.id===boardScope);
 const createBoard=boardScope?scopedBoard:data.records.boards[0];
 const navigate=useNavigate();
 const pathname=useLocation().pathname.replace(/\/$/,'');
 const demandSection=pathname.endsWith('/demandas');
 const batchHistoryPage=pathname.endsWith('/lotes');
 const kind=demandSection?'Demanda':'Post';
 const formats=demandSection?demandViews:views;
 const preferenceKey=(section:string)=>'m88_approval_view_'+(section==='Demanda'?'demand_':'')+user!.id;
 const [sectionViews,setSectionViews]=useState<Record<'Post'|'Demanda',ApprovalView>>(()=>{
  const post=localStorage.getItem(preferenceKey('Post')) as ApprovalView;
  const demand=localStorage.getItem(preferenceKey('Demanda')) as ApprovalView;
  return {Post:views.includes(post)?post:'Grade',Demanda:demandViews.some(name=>name===demand)?demand:'Lista'};
 });
 const [sectionDefaults,setSectionDefaults]=useState(sectionViews);
 const view=sectionViews[kind];
 const setView=(next:ApprovalView)=>setSectionViews(previous=>({...previous,[kind]:next}));
 const [status,setStatus]=useState(''),[selected,setSelected]=useState<any>(null),[decision,setDecision]=useState('Aprovado'),[reason,setReason]=useState(''),[components,setComponents]=useState<ComponentDecisions>({}),[error,setError]=useState(''),[url,setUrl]=useState(''),[busy,setBusy]=useState(false),[savedViews,setSavedViews]=useState<any[]>([]),[activeSavedView,setActiveSavedView]=useState(''),[savedViewName,setSavedViewName]=useState('');
 useEffect(()=>{let mounted=true;api<any[]>('/views?resource=approvals').then(items=>{if(mounted)setSavedViews(items);}).catch(()=>{});return()=>{mounted=false;};},[]);
 const [client,setClient]=useState(params.get('cliente')||''),[showViews,setShowViews]=useState(false),[create,setCreate]=useState(false),[editing,setEditing]=useState<any>(null),[batchOpen,setBatch]=useState(!demandSection&&params.get('lote')==='1'),[picked,setPicked]=useState<string[]>([]),[batchResults,setBatchResults]=useState<BatchResult[]>([]);
 const [workType,setWorkType]=useState(''),[typesOpen,setTypesOpen]=useState(false),[filters,setFilters]=useState(false),[query,setQuery]=useState(''),[historyOpen,setHistoryOpen]=useState<'rounds'|'batches'|null>(params.get('historico')==='lotes'?'batches':null),[remove,setRemove]=useState<any>(null);
 const batch=!demandSection&&batchOpen;
 const sectionQuery=new URLSearchParams();
 if(boardScope)sectionQuery.set('quadro',boardScope);
 if(client)sectionQuery.set('cliente',client);
 const querySuffix=sectionQuery.size?'?'+sectionQuery:'';
 const sectionSavedViews=savedViews.filter(item=>(item.config.format||'Post')===kind);
 const matchesQuery=(title:string,clientId?:string)=>{
  const normalise=demandSection?approvalSearchText:(value:string)=>value.trim().toLocaleLowerCase('pt-BR');
  const term=normalise(query);
  return !term||normalise(title).includes(term)||
   (demandSection&&data.records.clients.some(item=>item.id===clientId&&normalise(item.title).includes(term)));
 };
 const current:typeof data.approvals=currentApprovalRounds(data.approvals);
 const inScope=(id:string)=>!boardScope||data.records.tasks.some(task=>task.id===id&&task.boardId===boardScope);
 const all=current.filter((a:any)=>inScope(a.taskId)&&(a.snapshot.kind||'Demanda')===kind&&(!client||a.snapshot.clientId===client));
 const matches=all.filter(a=>(!workType||a.snapshot.workTypeId===workType)&&matchesQuery(a.snapshot.title,a.snapshot.clientId));
 const shownStatus=view==='Aprovados'&&demandSection?'Aprovado':status;
 const filtered=matches.filter(a=>view==='Aprovados'?a.status==='Aprovado':!status||a.status===status);
 const resetFilters=()=>{
  setClient('');setStatus('');setWorkType('');setQuery('');setActiveSavedView('');
  if(view==='Aprovados')setView('Quadro');
 };
 const statusCounts=demandSection?matches:all;
 const statusOptions=demandSection?[
  {value:'',label:'Todas ('+statusCounts.length+')'},
  ...demandStatuses.map(({value,label,Icon})=>{
   const count=statusCounts.filter(a=>a.status===value).length;
   return {value,label:label+(count?' ('+count+')':''),icon:<Icon size={15} aria-hidden="true"/>};
  })
 ]:[{value:'',label:'Todos ('+all.length+')'},...statuses.map(value=>({
  value,label:({Pendente:'Pendentes',Aprovado:'Aprovados',Alterações:'Alterações',Reprovado:'Reprovados'}[value]||value)+
   ' ('+all.filter(a=>a.status===value).length+')'
 }))];
 const canDecide=data.canCapability('approval')&&data.canEditResource('tasks');
 const eligible=batch?data.records.tasks.filter(t=>(!boardScope||t.boardId===boardScope)&&(t.kind||'Demanda')===kind&&t.status!=='Arquivada'&&(kind!=='Post'||!!t.clientId)&&(!client||t.clientId===client)&&!data.approvals.some(a=>a.taskId===t.id&&a.status==='Pendente')):[];
 const selectedForBatch=picked.filter(id=>eligible.some(t=>t.id===id));
 const sendBatch=()=>run(async()=>{
  const items=eligible.filter(task=>selectedForBatch.includes(task.id));
  setBatchResults(await submitApprovalBatch(items,kind,boardScope));
  setPicked([]);
  await data.refresh();
 });
 const history=data.approvals.filter(a=>(!boardScope||(a.snapshot.boardId?a.snapshot.boardId===boardScope:inScope(a.taskId)))&&(batchHistoryPage||(a.snapshot.kind||'Demanda')===kind)&&(!client||a.snapshot.clientId===client));
 const groupedBatches=history.reduce((groups:Map<string,typeof history>,item)=>{
  if(item.batchId)groups.set(item.batchId,[...(groups.get(item.batchId)||[]),item]);
  return groups;
 },new Map<string,typeof history>());
 const run=async(fn:()=>Promise<any>)=>{setBusy(true);setError('');try{await fn();}catch(e){setError((e as Error).message);}finally{setBusy(false);}};
 const applySavedView=(id:string)=>{const item=savedViews.find(x=>x.id===id);if(!item)return;setStatus(item.config.status||'');setWorkType(item.config.workTypeId||'');setQuery(item.config.query||'');setClient(item.config.clientId||'');setView(formats.includes(item.config.view)?item.config.view:demandSection?'Quadro':'Grade');setActiveSavedView(id);};
 const saveView=()=>{const name=savedViewName.trim();if(!name)return;run(async()=>{const row=await data.run(()=>api<any>('/views',json('POST',{resource:'approvals',name,config:{status,view,clientId:client,format:kind,workTypeId:workType,query}})),'Visualização salva.');setSavedViews(current=>[row,...current]);setActiveSavedView(row.id);setSavedViewName('');});};
 const deleteView=()=>{const item=savedViews.find(x=>x.id===activeSavedView);if(!item)return;run(async()=>{await data.run(()=>api(`/views/${item.id}`,json('DELETE')),'Visualização removida.');setSavedViews(current=>current.filter(x=>x.id!==item.id));setActiveSavedView('');});};
 const inspect=(item:any)=>{setSelected(item);setDecision('Aprovado');setReason('');setComponents(Object.fromEntries((item.snapshot.components||[]).map((name:string)=>[name,{decision:'Aprovado',reason:''}])));setError('');setUrl('');};
 const open=(item:any)=>{if(item.snapshot.kind==='Post'&&canDecide){edit(item);return;}inspect(item);};
 const taskFor=(item:any)=>data.records.tasks.find(t=>t.id===item.taskId);
 const edit=(item:any)=>{const task=taskFor(item);if(task){setSelected(null);setEditing(item.snapshot.kind==='Post'?{...task,_approvalId:item.id,_approvalItem:item}:{...task,_approval:true});}};
 const postParam=params.get('post')||'';
 const openedPost=useRef('');
 const closeEditing=()=>{setEditing(null);if(params.has('post'))setParams(previous=>{const next=new URLSearchParams(previous);next.delete('post');return next;},{replace:true});};
 useEffect(()=>{
  if(!postParam){openedPost.current='';return;}
  if(editing||openedPost.current===postParam)return;
  openedPost.current=postParam;
  const task=data.records.tasks.find(t=>t.id===postParam&&(t.kind||'Demanda')==='Post');
  if(!task){closeEditing();return;}
  const approval=data.approvals.find(a=>a.taskId===task.id);
  if(approval)edit(approval);else{setSelected(null);setEditing(task);}
 },[postParam,editing,data.records.tasks,data.approvals]);
 const renew=(item:any)=>run(async()=>{const result=await data.run(()=>api(`/approvals/${item.id}/link/copy`,json('POST')),'Link de revisão disponível.');inspect(item);setUrl(location.origin+result.url);});
 const copyReviewLink=(item:any)=>run(async()=>{
  const result=await api<{url:string}>(`/approvals/${item.id}/link/copy`,json('POST'));
  const link=new URL(result.url,window.location.origin).href;
  try{await navigator.clipboard.writeText(link);data.toast('Link de revisão copiado.');}
  catch{inspect(item);setUrl(link);}
 });
 const batchArchive=(close:()=>void)=>groupedBatches.size?[...groupedBatches].map(([id,items])=><details className="approval-history-batch" key={id}>
  <summary><span><Layers size={15}/> {items[0].batchName||'Lote de aprovações'} · {items.length} {items.length===1?'conteúdo':'conteúdos'}</span>
   <small>{dateLabel(items[0].createdAt)}{items[0].sentBy?' · '+items[0].sentBy:''}</small></summary>
  {items.map(item=><button type="button" className="btn" key={item.id} onClick={()=>{close();open(item);}}>
   <span>{item.snapshot.title}</span><small>Rodada {item.round} · {item.status}</small>
  </button>)}
 </details>):null;
 const card=(item:any,style='')=>{const file=approvalPreviewFile(item.snapshot.files||[]),linkThumb=file?'':approvalLinkThumbnail(item.snapshot.links||[]),customer=data.records.clients.find(c=>c.id===item.snapshot.clientId),name=customer?.title||'Sem cliente',src=file?apiUrl('/attachments/'+file.id)+'?preview=1':linkThumb;return <article className={`approval-card approval-tile ${style}`} key={item.id}>
  <button type="button" className="approval-tile-media" aria-label={(batch?'Marcar ':'Abrir ')+item.snapshot.title} aria-pressed={batch?picked.includes(item.taskId):undefined} disabled={batch&&!eligible.some(t=>t.id===item.taskId)} onClick={()=>batch?setPicked(ids=>ids.includes(item.taskId)?ids.filter(id=>id!==item.taskId):[...ids,item.taskId]):open(item)}>{file?(/\.(mp4|webm|mov)$/i.test(file.name)?<video src={src} preload="metadata" muted aria-label={file.name}/>:<img src={src} alt={item.snapshot.title} loading="lazy" width={60} height={80}/>):linkThumb?<img src={linkThumb} alt={item.snapshot.title} loading="lazy" width={60} height={80}/>:<span className="approval-tile-placeholder"><ImageOff size={30}/><span>Sem prévia de mídia</span></span>}<span className={'approval-state '+(item.status==='Aprovado'?'approved':item.status==='Pendente'?'pending':'changes')}><CheckCircle2 size={12}/>{item.status}</span>{batch&&<span className={'approval-tile-selection '+(picked.includes(item.taskId)?'selected':'')}>{picked.includes(item.taskId)&&<Check size={16}/>}</span>}</button>
  <div className="approval-tile-body"><div className="approval-tile-client"><span className="approval-client-initial">{name.slice(0,1)}</span><span>{name}</span></div><button type="button" className="approval-tile-title" onClick={()=>open(item)}>{item.snapshot.title}</button><button type="button" className="approval-schedule-pill" onClick={()=>edit(item)}><CalendarClock size={12}/>{item.snapshot.scheduledAt?dateLabel(item.snapshot.scheduledAt):'Não programado'}</button><footer><time>{dateLabel(dayOf(item.createdAt))}</time><div className="approval-tile-actions">{canDecide&&<><button type="button" aria-label={'Programar '+item.snapshot.title} onClick={()=>edit(item)}><CalendarClock size={14}/></button><button type="button" aria-label={'Gerenciar link de aprovação de '+item.snapshot.title} onClick={()=>open(item)}><Link2 size={14}/></button><button type="button" aria-label={'Gerar novo link de aprovação de '+item.snapshot.title} disabled={busy} onClick={()=>renew(item)}><RotateCw size={14}/></button><button type="button" aria-label={'Excluir '+item.snapshot.title} onClick={()=>setRemove(item)}><Trash2 size={14}/></button></>}</div></footer></div></article>;};
 const boardBatchContext=boardScope&&<div className="approval-batch-context"><Link className="btn" to={'/app/demandas?quadro='+boardScope}>Voltar ao quadro</Link><strong>{scopedBoard?.title||'Quadro indisponível'}</strong></div>;
 const calendar=filtered.reduce((groups:any[],item:any)=>{const key=approvalDate(item);let group=groups.find(x=>x.date===key);if(!group){group={date:key,items:[]};groups.push(group);}group.items.push(item);return groups;},[]);
 const gantt=(()=>{const dates=filtered.map(item=>{const start=new Date(item.snapshot.startDate||approvalDate(item));const end=new Date(item.snapshot.dueDate||item.snapshot.scheduledAt||approvalDate(item));return {item,start:Number.isNaN(start.getTime())?new Date(item.createdAt):start,end:Number.isNaN(end.getTime())?new Date(item.createdAt):end};});const min=dates.length?Math.min(...dates.map(x=>x.start.getTime())):0,max=dates.length?Math.max(...dates.map(x=>x.end.getTime()),min+86400000):86400000,span=Math.max(86400000,max-min);return dates.map(x=>({...x,left:Math.max(0,(x.start.getTime()-min)/span*100),width:Math.max(2,(x.end.getTime()-x.start.getTime())/span*100)}));})();
 return <section className={'production-page production-approvals approvals-parity'+(demandSection||batchHistoryPage?' demand-approval-page':'')}>{boardBatchContext}
 <header className="approval-page-heading">
  <h1><ClipboardCheck size={27}/>Aprovação{demandSection&&<span className="sr-only"> de demandas</span>}{batchHistoryPage&&<span className="sr-only"> · Lotes enviados</span>}</h1>
  <DemandApprovalSections counts={{posts:data.approvals.filter((item:any)=>item.status==='Pendente'&&(item.snapshot?.kind||'Demanda')==='Post').length,demands:data.approvals.filter((item:any)=>item.status==='Pendente'&&(item.snapshot?.kind||'Demanda')!=='Post').length}} active={batchHistoryPage?'batches':demandSection?'demands':'posts'} querySuffix={querySuffix} onNavigate={()=>{setBatch(false);setPicked([]);setBatchResults([]);}}/>
 </header>
 {batchHistoryPage?<section className="demand-approval-archive" aria-label="Lotes enviados">
  {groupedBatches.size?batchArchive(()=>{}):<div className="demand-approval-empty"><span aria-hidden="true"><Layers size={22}/></span>
   <h2>Nenhum lote enviado</h2>{canDecide&&<Link className="btn primary" to={'/app/aprovacoes/demandas/lote'+querySuffix}>Montar o primeiro lote</Link>}
  </div>}
 </section>:<>
 <div className="approval-controls">
  {demandSection?<DemandApprovalClientFilter clients={data.records.clients} value={client} onChange={setClient} storageKey={'m88_approval_clients_'+user!.id}/>:
   <SelectMenu label="Filtrar por cliente" value={client} onChange={setClient} searchable options={[{value:'',label:'Todos os clientes'},...data.records.clients.map(c=>({value:c.id,label:c.title}))]}/>}
  {view!=='Feed'&&<SelectMenu label="Filtrar por status" value={shownStatus} onChange={next=>{
   setStatus(next);if(view==='Aprovados'&&(!demandSection||next!=='Aprovado'))setView(demandSection?'Quadro':'Grade');
  }} options={statusOptions}/>}
  <Popover label="Filtros" open={filters} onOpenChange={setFilters} width={280}
   className={workType&&demandSection?'btn demand-filter-active':'btn'} trigger={<><SlidersHorizontal size={15}/>Filtros</>}>
   <SelectMenu label={demandSection?'Filtrar por tipo de demanda':'Tipo de demanda na aprovação'} value={workType}
    onChange={value=>{setWorkType(value);if(demandSection)setFilters(false);}}
    options={[{value:'',label:'Todo tipo'},...(data.records.taskTypes||[]).map(type=>({value:type.id,label:type.title}))]}/>
   {!demandSection&&<>
    <label className="approval-search-label">Buscar conteúdo<input aria-label="Buscar conteúdo da aprovação" value={query}
     onChange={event=>setQuery(event.target.value)} placeholder="Título do post ou demanda"/></label>
    <p className="approval-filter-note">{query?'Filtrando os títulos desta área.':'Use a busca para localizar um conteúdo.'}</p>
    {query&&<button type="button" className="btn" onClick={()=>setQuery('')}>Limpar busca</button>}
   </>}
  </Popover>
  {demandSection&&<SearchField className="approval-inline-search" label="Buscar demanda ou cliente" value={query} onChange={setQuery}/>}
  <Popover label="Visualizações" open={showViews} onOpenChange={setShowViews} width={285} className="btn icon-btn" trigger={<Eye size={17}/>}>
   <div className="approval-view-menu" role="group" aria-label="Visualizar como">
    {formats.map(name=>{
     const label=name==='Aprovados'&&demandSection?'Aprovadas':name;
     const select=()=>{setView(name);if(name==='Aprovados')setStatus('');setShowViews(false);};
     return <div key={name}>
      <button type="button" aria-pressed={view===name} onClick={select}>{label}{view===name&&<Check size={14}/>}</button>
      {(demandSection||name!=='Aprovados')&&<button type="button" aria-label={'Favoritar e abrir '+label}
       aria-pressed={sectionDefaults[kind]===name} onClick={()=>{
        localStorage.setItem(preferenceKey(kind),name);setSectionDefaults(current=>({...current,[kind]:name}));
        select();data.toast('Visualização inicial atualizada.');
       }}><Star size={13}/></button>}
     </div>;
    })}
   </div>
   <details><summary>Visualizações salvas</summary>
    <SelectMenu label="Visualização salva de aprovações" value={sectionSavedViews.some(item=>item.id===activeSavedView)?activeSavedView:''}
     onChange={applySavedView} options={[{value:'',label:'Filtros atuais'},...sectionSavedViews.map(item=>({value:item.id,label:item.name}))]}/>
    {canDecide&&<>
     <input aria-label="Nome da visualização" maxLength={100} value={savedViewName} onChange={event=>setSavedViewName(event.target.value)}
      placeholder="Nome da visualização"/>
     <button type="button" className="btn" disabled={busy||!savedViewName.trim()} onClick={saveView}>Salvar visualização</button>
     {sectionSavedViews.some(item=>item.id===activeSavedView)&&<button type="button" className="btn danger" disabled={busy} onClick={deleteView}>Excluir visualização</button>}
    </>}
   </details>
  </Popover>
  {canDecide&&<>
   {!demandSection&&<button type="button" className="btn approval-batch-trigger" aria-pressed={batch}
    onClick={()=>{setBatch(!batch);setPicked([]);setBatchResults([]);}}><Layers size={15}/>{batch?'Cancelar seleção':'Enviar em lote'}</button>}
   <button type="button" className="btn primary" onClick={()=>setCreate(true)}><Plus size={15}/>{kind==='Post'?'Novo post':'Nova demanda'}</button>
  </>}
  <ActionMenu label="Mais opções da aprovação" items={[
   ...(demandSection&&canDecide?[{label:'Enviar em lote',icon:<Layers size={14}/>,onClick:()=>navigate('/app/aprovacoes/demandas/lote'+querySuffix)}]:[]),
   {label:'Tipos de demanda',onClick:()=>setTypesOpen(true)},
   ...(!demandSection?[{label:'Lotes enviados',icon:<Layers size={14}/>,onClick:()=>setHistoryOpen('batches')}]:[]),
   {label:'Histórico de rodadas',icon:<History size={14}/>,onClick:()=>setHistoryOpen('rounds')},
   {label:'Abrir demandas',onClick:()=>navigate('/app/demandas'+(boardScope?'?quadro='+boardScope:''))}
  ]}/>
 </div>
 {error&&!selected&&<p role="alert" className="error">{error}</p>}
 {batch&&<section className="approval-batch-panel" aria-label="Envio em lote"><div><strong>{selectedForBatch.length} de {eligible.length} selecionados</strong><p>Inicie uma rodada para os conteúdos selecionados. Não publica em redes sociais.</p></div><div className="approval-batch-actions"><button type="button" className="btn" onClick={()=>{setBatch(false);setPicked([]);}}>Cancelar</button><button type="button" className="btn primary" disabled={busy||!selectedForBatch.length||selectedForBatch.length>100} onClick={sendBatch}>{busy?'Enviando…':'Enviar selecionados'}</button></div>{selectedForBatch.length>100&&<p className="error" role="alert">Selecione até 100 conteúdos por lote.</p>}<div className="approval-batch-shortcuts"><button type="button" disabled={busy||!eligible.length} onClick={()=>setPicked(eligible.map(t=>t.id))}>Todos disponíveis</button><button type="button" disabled={busy} onClick={()=>setPicked(eligible.filter(t=>!t.scheduledAt).map(t=>t.id))}>Sem data</button><button type="button" disabled={busy} onClick={()=>setPicked(eligible.filter(t=>String(t.scheduledAt||'').slice(0,7)===today().slice(0,7)).map(t=>t.id))}>Este mês</button></div>{eligible.filter(t=>!filtered.some((a:any)=>a.taskId===t.id)).map(t=><label className="check-label" key={t.id}><input type="checkbox" disabled={busy} checked={picked.includes(t.id)} onChange={e=>setPicked(ids=>e.target.checked?[...ids,t.id]:ids.filter(id=>id!==t.id))}/>{t.title}</label>)}{batchResults.map(result=><article className="comment" key={result.id}><strong>{result.title}</strong>{result.error?<p className="error">{result.error}</p>:<div className="approval-batch-result"><p>Rodada criada.</p><button type="button" className="btn" onClick={async()=>{
  try{await navigator.clipboard.writeText(result.url!);data.toast('Link de revisão copiado.');}
  catch{setError('Não foi possível copiar o link. Use Abrir revisão.');}
 }}><Link2 size={14}/>Copiar link</button><a className="btn" href={result.url} target="_blank" rel="noreferrer">Abrir revisão</a></div>}</article>)}</section>}
 {demandSection?(filtered.length?<DemandApprovalViews view={view as DemandView} rows={filtered} clients={data.records.clients} types={data.records.taskTypes||[]}
  onOpen={open} onEdit={edit} onCopy={item=>void copyReviewLink(item)} canEdit={item=>canDecide&&!!taskFor(item)}/>:
  <DemandApprovalEmpty filtered={!!(client||query.trim()||workType||shownStatus)} onCreate={canDecide?()=>setCreate(true):undefined} onClear={resetFilters}/>):
  !filtered.length?<section className="approval-empty-card"><span className="approval-empty-icon" aria-hidden="true"><ImagePlus size={18}/></span><h3>{client||query.trim()||workType||shownStatus?'Nenhum post nesta visualização':'Nenhum post enviado'}</h3>{client||query.trim()||workType||shownStatus?<button type="button" className="text-link" onClick={resetFilters}>Limpar filtros</button>:canDecide&&<button type="button" className="btn primary" onClick={()=>setCreate(true)}><Plus size={15}/>Novo post</button>}</section>:
   view==='Quadro'?<div className="approval-board">{statuses.map(column=><section className="approval-board-column" key={column}><div className="row between"><h2>{column}</h2><span className="count">{filtered.filter(item=>item.status===column).length}</span></div>{filtered.filter(item=>item.status===column).map(item=>card(item))}</section>)}</div>:
   view==='Feed'?<section className="approval-profile-feed">{!client?<div className="approval-feed-client-picker"><h2>Escolha o perfil do cliente</h2><p>Visualize as peças de um cliente de cada vez.</p><div>{data.records.clients.filter(c=>current.some(a=>a.snapshot.clientId===c.id&&(a.snapshot.kind||'Demanda')===kind)).map(c=><button type="button" key={c.id} onClick={()=>setClient(c.id)}><span className="approval-client-initial">{c.title.slice(0,1)}</span><span>{c.title}</span><small>{current.filter(a=>a.snapshot.clientId===c.id&&(a.snapshot.kind||'Demanda')===kind).length} conteúdo(s)</small></button>)}</div></div>:<><header><span className="approval-profile-avatar">{data.records.clients.find(c=>c.id===client)?.title.slice(0,1)||'C'}</span><div><h2>{data.records.clients.find(c=>c.id===client)?.title||'Cliente'}</h2><dl><div><dd>{filtered.length}</dd><dt>conteúdos</dt></div><div><dd>{filtered.filter(item=>item.snapshot.scheduledAt).length}</dd><dt>com data planejada</dt></div></dl></div><button type="button" className="btn" onClick={()=>setClient('')}>Todos os clientes</button></header><div className="approval-profile-thumbnails">{filtered.map(item=>{const file=approvalPreviewFile(item.snapshot.files||[]),linkThumb=file?'':approvalLinkThumbnail(item.snapshot.links||[]),src=file?apiUrl('/attachments/'+file.id)+'?preview=1':linkThumb;return <button type="button" key={item.id} onClick={()=>open(item)} aria-label={'Abrir '+item.snapshot.title}>{file?(/\.(mp4|webm|mov)$/i.test(file.name)?<video src={src} muted preload="metadata"/>:<img src={src} alt={item.snapshot.title} width={60} height={80} loading="lazy"/>):linkThumb?<img src={linkThumb} alt={item.snapshot.title} width={60} height={80} loading="lazy"/>:<ImageOff size={26}/>}<span>{item.snapshot.title}</span></button>;})}</div></>}</section>:
   view==='Lista'?<ul className="approval-list" aria-label="Conteúdos para aprovação">{filtered.map((item:any)=><li key={item.id}><button type="button" className="approval-list-row" onClick={()=>open(item)}><strong>{item.snapshot.title}</strong><dl><div><dt>Tipo</dt><dd>{item.snapshot.kind||'Demanda'}</dd></div><div><dt>Cliente</dt><dd>{data.records.clients.find(c=>c.id===item.snapshot.clientId)?.title||'Sem cliente'}</dd></div><div><dt>Projeto</dt><dd>{data.records.projects.find(p=>p.id===item.snapshot.projectId)?.title||'—'}</dd></div><div><dt>Status</dt><dd>{item.status}</dd></div><div><dt>Agendado para</dt><dd>{item.snapshot.scheduledAt?dateLabel(item.snapshot.scheduledAt):'Não programado'}</dd></div><div><dt>Criado em</dt><dd>{dateLabel(dayOf(item.createdAt))}</dd></div></dl></button></li>)}</ul>:
   view==='Calendário'?<div className="approval-calendar">{calendar.map((group:any)=><section className="card" key={group.date}><h2>{dateLabel(group.date)}</h2><div className="approval-calendar-items">{group.items.map((item:any)=>card(item))}</div></section>)}</div>:
   view==='Gantt'?<div className="approval-gantt card">{gantt.map((entry:any)=><div className="approval-gantt-row" key={entry.item.id}><button className="record-title" onClick={()=>open(entry.item)}>{entry.item.snapshot.title}</button><div className="approval-gantt-track"><span className={`approval-gantt-bar ${statusClass(entry.item.status)}`} style={{left:`${entry.left}%`,width:`${entry.width}%`}} title={`${entry.item.status} · ${dateLabel(approvalDate(entry.item))}`}/></div><span className="status">{entry.item.status}</span></div>)}</div>:
   <div className="approval-tiles">{filtered.map((item:any)=>card(item))}</div>}
 </>}
  {selected&&((selected.snapshot.kind||'Demanda')==='Demanda'?<DemandApprovalReview key={selected.id}
  approval={selected} client={data.records.clients.find(item=>item.id===selected.snapshot.clientId)}
  canManage={canDecide} onEdit={canDecide&&taskFor(selected)?()=>edit(selected):undefined} onClose={()=>setSelected(null)}/>:
  <Modal wide className="approval-review-modal" title={selected.snapshot.title} onClose={()=>setSelected(null)}><div className="ref-modal-body demand-review-body">
  {(selected.snapshot.kind||'Demanda')==='Demanda'?<div className="demand-review-context">
   <DemandApprovalBadge status={selected.status}/>
   <span>{data.records.clients.find(item=>item.id===selected.snapshot.clientId)?.title||'Sem cliente'}</span>
   <span>Rodada {selected.round} · {dateLabel(dayOf(selected.createdAt))}</span>
  </div>:<p className="small muted">{selected.snapshot.kind} · Rodada {selected.round} · versão {selected.snapshot.version} · {selected.status}</p>}
  <div className="approval-preview"><RichContent value={selected.snapshot.description||'Sem descrição.'}/>{selected.snapshot.caption&&<><h3>Legenda</h3><RichContent value={selected.snapshot.caption}/></>}<ApprovalMedia files={selected.snapshot.files} links={selected.snapshot.links} url={id=>'/attachments/'+id}/></div>{selected.status==='Pendente'&&canDecide&&<form onSubmit={e=>{e.preventDefault();run(async()=>{await data.run(()=>api(`/approvals/${selected.id}/decision`,json('POST',{name:user!.name,...((selected.snapshot.components||[]).length?{components}:{decision,reason})})),'Decisão registrada e demanda atualizada.');setSelected(null);});}}>{selected.snapshot.components?.length?<><p>Revise cada item de forma independente. A situação da demanda será derivada das decisões abaixo.</p><ApprovalComponents names={selected.snapshot.components} value={components} onChange={setComponents}/></>:<><ApprovalDecision value={decision} onChange={setDecision} disabled={busy}/><label>Justificativa<textarea required={decision!=='Aprovado'} value={reason} onChange={e=>setReason(e.target.value)}/></label></>}<button className="btn primary" disabled={busy}>Registrar decisão</button></form>}{selected.decidedBy&&<><p><strong>{selected.decidedBy}</strong> · {selected.reason||'Sem observações'}</p>{Object.entries(selected.components||{}).map(([name,result]:any)=><p key={name}><strong>{name}: {result.decision}</strong>{result.reason&&` · ${result.reason}`}</p>)}</>}{canDecide&&<div className="detail-section row"><button className="btn" onClick={()=>edit(selected)}>Editar {selected.snapshot.kind==='Post'?'post':'demanda'}</button><button className="btn" disabled={busy} onClick={()=>run(async()=>{const result=await data.run(()=>api(`/approvals/${selected.id}/link`,json('POST')),'Link renovado. O link anterior deixou de funcionar.');setUrl(location.origin+result.url);})}>Renovar link de revisão</button><button className="btn" disabled={busy} onClick={()=>run(async()=>{await data.run(()=>api(`/approvals/${selected.id}/link`,json('POST',{revoke:true})),'Link revogado.');setUrl('');})}>Revogar link</button></div>}{url&&<label>Link para o aprovador<input readOnly value={url} onFocus={e=>e.target.select()}/></label>}{error&&<p className="error" role="alert">{error}</p>}</div><footer className="ref-modal-footer"><button type="button" className="btn" onClick={()=>setSelected(null)}>Fechar revisão</button></footer></Modal>)}
 {editing&&('_approvalId' in editing?<ApprovalPostEditor key={editing._approvalId} task={editing} approval={data.approvals.find(a=>a.id===editing._approvalId)||editing._approvalItem} onClose={closeEditing}/>:<RecordModal mod={byKey.tasks} initial={editing} onClose={closeEditing}/>)}
 {typesOpen&&<TaskTypesManager onClose={()=>setTypesOpen(false)}/>}
 {create&&(demandSection?<DemandApprovalCreate boardId={boardScope} initialClientId={client} onClose={()=>setCreate(false)}/>:<RecordModal mod={byKey.tasks} initial={{kind,clientId:client||createBoard?.clientId||'',boardId:createBoard?.id,column:createBoard?.columns?.[0],status:'Aberta',...(kind==='Post'?{priority:'Normal'}:{}),_approval:true}} onClose={()=>setCreate(false)}/>)}{remove&&<ConfirmAction title="Excluir conteúdo" message={<>Excluir <strong>{remove.snapshot.title}</strong> e os dados vinculados? As regras de dependência da API continuam aplicadas.</>} confirmLabel="Excluir" onClose={()=>setRemove(null)} onConfirm={async()=>{const task=taskFor(remove);if(!task)throw Error('A demanda não está disponível para exclusão.');await data.remove('tasks',task);setRemove(null);}}/>}{historyOpen&&<Modal wide title={historyOpen==='batches'?'Lotes enviados':'Histórico de rodadas'} onClose={()=>setHistoryOpen(null)}>
  <div className="ref-modal-body approval-history">
   {historyOpen==='batches'?(batchArchive(()=>setHistoryOpen(null))||<p className="muted">Nenhum lote enviado nesta seleção.</p>):history.length?history.map(item=><button type="button" key={item.id} className="btn" onClick={()=>{setHistoryOpen(null);open(item);}}>
    <span>{item.snapshot.title}</span><small>Rodada {item.round} · {item.status} · {dateLabel(item.createdAt)}</small>
   </button>):<p className="muted">Nenhuma rodada nesta seleção.</p>}
  </div>
 </Modal>}</section>;
}

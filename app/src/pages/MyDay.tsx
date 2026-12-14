import {useState} from 'react';
import {Link} from 'react-router-dom';
import {CalendarClock,ChevronRight,ClipboardCheck,KanbanSquare,ListChecks,Search,Settings} from 'lucide-react';
import Modal from '../components/Modal';
import {previewSrc} from '../components/TaskAttachmentRow';
import {useAuth} from '../lib/session';
import {useData,byKey,editable,type Item} from '../lib/data';
import {today,dayOf} from '../lib/api';
import {RecordModal} from './ModulePage';
import '../production.css';
import {SelectMenu} from '../components/ReferenceUI';
import './MyDayParity.css';
import './MyDayReference.css';
import {priorityLabel,priorityOptions,priorityTone} from '../lib/priority';

// Quadros do Meu Dia que cada pessoa escolhe ver (preferência do navegador, como "Personalizar o Meu Dia" da referência).
const myDayBlocks=[['tarefas','Tarefas','Demandas de hoje e dos próximos 7 dias'],['agenda','Agenda','Compromissos do dia'],['checklist','Checklist','Itens de checklist com você'],['aprovacoes','Aprovações','Ajustes e respostas dos clientes']] as const;
const readMyDayBlocks=(key:string):Record<string,boolean>=>{try{return {tarefas:true,agenda:true,checklist:true,aprovacoes:true,...JSON.parse(localStorage.getItem(key)||'{}')};}catch{return {tarefas:true,agenda:true,checklist:true,aprovacoes:true};}};
const plural=(n:number,one:string,many:string)=>`${n} ${n===1?one:many}`;
const time=(iso:string)=>new Intl.DateTimeFormat('pt-BR',{hour:'2-digit',minute:'2-digit',timeZone:'America/Sao_Paulo'}).format(new Date(iso));
const shortDay=(day:string)=>{const label=new Date(day+'T12:00:00-03:00').toLocaleDateString('pt-BR',{weekday:'short',day:'numeric',month:'short'}).replace(/\./g,'');return label.charAt(0).toUpperCase()+label.slice(1);};
// Frase do topo como na referência: "Seu dia está livre por enquanto." ou "Você tem 1 compromisso e 2 itens de checklist para hoje."
export function daySummary(parts:{tasks:number;events:number;checks:number;adjustments:number}){
 const list=[parts.tasks&&plural(parts.tasks,'demanda','demandas'),parts.events&&plural(parts.events,'compromisso','compromissos'),parts.checks&&plural(parts.checks,'item de checklist','itens de checklist'),parts.adjustments&&plural(parts.adjustments,'ajuste','ajustes')].filter(Boolean) as string[];
 if(!list.length)return 'Seu dia está livre por enquanto.';
 return 'Você tem '+(list.length===1?list[0]:list.slice(0,-1).join(', ')+' e '+list.at(-1))+' para hoje.';
}
const Empty=({icon:Icon,title,text}:{icon:typeof ListChecks;title:string;text:string})=><div className="md-empty"><span className="md-empty-icon"><Icon size={17}/></span><strong>{title}</strong><p>{text}</p></div>;
const Head=({icon:Icon,title,to,count}:{icon:typeof ListChecks;title:string;to:string;count:number})=><header className="md-head"><span className="md-head-icon"><Icon size={16}/></span><Link to={to}><h2>{title}</h2><ChevronRight size={14} aria-hidden="true"/></Link><span className="md-count" aria-label={plural(count,'item','itens')}>{count}</span></header>;

export default function MyDay(){
 const data=useData(),{user}=useAuth();const blocksKey='88markpro:meu-dia:'+user!.id,[show,setShow]=useState(()=>readMyDayBlocks(blocksKey)),[customizing,setCustomizing]=useState<Record<string,boolean>|null>(null);const [period,setPeriod]=useState('Hoje'),[query,setQuery]=useState(''),[dateFilter,setDateFilter]=useState(''),[client,setClient]=useState(''),[priority,setPriority]=useState(''),[opened,setOpened]=useState<{resource:string;item:Item}|null>(null);
 const day=today(),next=new Date(day+'T12:00:00-03:00');next.setDate(next.getDate()+7);const until=next.toISOString().slice(0,10),mine=(t:Item)=>t.ownerId===user!.id||t.assignees?.includes(user!.id);
 // Abertas no período e as concluídas hoje (aparecem riscadas, como no print 13, e contam no progresso).
 const doneToday=(t:Item)=>t.status==='Concluída'&&((t.completedAt&&dayOf(t.completedAt)===day)||t.dueDate===day);
 const own=data.records.tasks.filter(t=>mine(t)&&t.status==='Aberta'),inPeriod=(t:Item,p:string)=>!t.dueDate||t.dueDate<=(p==='Hoje'?day:until);
 const listed=data.records.tasks.filter(t=>mine(t)&&(t.status==='Aberta'?inPeriod(t,period):doneToday(t)));
 const rows=listed.filter(t=>(!query||t.title.toLocaleLowerCase('pt-BR').includes(query.toLocaleLowerCase('pt-BR')))&&(!client||t.clientId===client)&&(!priority||(t.priority||'')===priority)&&(!dateFilter||(dateFilter==='Sem prazo'?!t.dueDate:dateFilter==='Atrasadas'?t.dueDate&&t.dueDate<day&&t.status==='Aberta':t.dueDate===day)));
 const todayOpen=own.filter(t=>inPeriod(t,'Hoje')),todayDone=data.records.tasks.filter(t=>mine(t)&&doneToday(t)),todayTotal=todayOpen.length+todayDone.length;
 const agenda=data.records.events.filter(t=>t.status!=='Cancelada'&&(t.ownerId===user!.id||t.createdBy===user!.id||t.assignees?.includes(user!.id))&&t.startAt&&dayOf(t.startAt)===day).sort((a,b)=>String(a.startAt).localeCompare(String(b.startAt)));
 // Marca o item direto na checklist de origem (mesma regra de status da tela de checklists).
 const toggleCheck=async(t:any,id:string)=>{const checkItems=(t.checkItems||[]).map((i:any)=>i.id===id?{...i,done:!i.done}:i);try{await data.save('checklists',{...editable(byKey.checklists,t),checkItems,status:checkItems.length&&checkItems.every((i:any)=>i.done)?'Concluído':'Em andamento'},t.id,t.version);}catch(e){data.toast((e as Error).message);}};
 const checks=data.records.checklists.filter(t=>(mine(t)||t.createdBy===user!.id)&&t.status!=='Concluído');
 const onboarding=data.records.onboardings.flatMap(t=>(t.checkItems||[]).filter((step:any)=>!step.done&&step.ownerId===user!.id&&(!step.dueDate||step.dueDate<=day)).map((step:any)=>({item:t,step})));
 const pendingChecks=checks.reduce((n,t)=>n+((t.checkItems||[]) as any[]).filter(i=>!i.done).length,0)+onboarding.length;
 const latest=(a:any)=>!data.approvals.some(newer=>newer.taskId===a.taskId&&newer.round>a.round);
 const adjustments=data.approvals.filter(a=>a.status==='Alterações'&&latest(a)&&own.some(t=>t.id===a.taskId));
 const waiting=data.approvals.filter(a=>a.status==='Pendente'&&latest(a)&&own.some(t=>t.id===a.taskId));
 const open=(resource:string,item:Item)=>setOpened({resource,item});
 const boardName=(t:Item)=>data.records.boards.find(b=>b.id===t.boardId)?.title||'Sem quadro';
 // Grupos por dia como no print 13: chip (Atrasadas, Hoje, Amanhã, dia da semana ou Sem prazo), data e total.
 const groups=[...rows.reduce((map,t)=>{const key=t.status==='Concluída'||!t.dueDate?(t.status==='Concluída'?day:'sem-prazo'):t.dueDate<day?'atrasadas':t.dueDate;map.set(key,[...(map.get(key)||[]),t]);return map;},new Map<string,Item[]>())].sort(([a],[b])=>(a==='atrasadas'?'0':a==='sem-prazo'?'9':a).localeCompare(b==='atrasadas'?'0':b==='sem-prazo'?'9':b));
 const chip=(key:string)=>key==='atrasadas'?'Atrasadas':key==='sem-prazo'?'Sem prazo':key===day?'Hoje':new Date(key+'T12:00:00-03:00').getTime()-new Date(day+'T12:00:00-03:00').getTime()===86400000?'Amanhã':shortDay(key).split(',')[0];
 const summary=daySummary({tasks:todayOpen.length,events:agenda.length,checks:pendingChecks,adjustments:adjustments.length});
 return <section className="production-page my-day md-ref">
  <header className="my-day-greeting"><h1>Olá, {user!.name.split(' ')[0]} <span className="md-wave" aria-hidden="true">👋</span></h1><div className="my-day-actions"><button type="button" className="btn" onClick={()=>setCustomizing({...show})}><Settings size={14}/>Personalizar</button><Link className="btn" to="/app/recompensas">Recompensas</Link></div><p>{(data.settings.agency?.name?data.settings.agency.name+' · ':'')+new Date(day+'T12:00:00-03:00').toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'})}</p></header>
  <section className="md-overview" aria-label="Resumo do dia">
   <div className="my-day-summary">{[['Demandas',todayOpen.length,'demandas',KanbanSquare],['Agenda',agenda.length,'agenda',CalendarClock],['Checklist',pendingChecks,'tarefas',ListChecks],['Ajustes',adjustments.length,'aprovacoes',ClipboardCheck]].map(([label,n,id,Icon]:any)=><a key={id} href={'#meu-dia-'+id}><span className="my-day-summary-icon"><Icon size={16}/></span><strong>{n}</strong><small>{label}</small></a>)}</div>
   <p className="md-summary-text">{summary}</p>
   {todayTotal>0&&<div className="md-progress"><span className="md-progress-bar" role="progressbar" aria-valuemin={0} aria-valuemax={todayTotal} aria-valuenow={todayDone.length} aria-label="Demandas de hoje concluídas"><i style={{width:Math.round(todayDone.length/todayTotal*100)+'%'}}/></span><small>{todayDone.length} de {plural(todayTotal,'demanda de hoje','demandas de hoje')}</small></div>}
  </section>
  <div className="my-day-grid">
   <section className="card my-day-tasks" id="meu-dia-demandas" aria-label="Tarefas de hoje" hidden={!show.tarefas}>
    <Head icon={ListChecks} title="Tarefas de hoje" to="/app/demandas" count={rows.length}/>
    <div className="tabs" aria-label="Período das tarefas">{['Hoje','Próximos 7 dias'].map(p=><button key={p} aria-pressed={period===p} onClick={()=>setPeriod(p)}>{p} <span>{own.filter(t=>inPeriod(t,p)).length}</span></button>)}</div>
    <div className="my-day-filters"><label className="search-input"><Search size={15}/><input aria-label="Buscar tarefa" placeholder="Buscar tarefa" value={query} onChange={e=>setQuery(e.target.value)}/></label><SelectMenu label="Filtrar por data" value={dateFilter} onChange={setDateFilter} options={[{value:"",label:"Todas as datas",icon:<CalendarClock size={14}/>},...["Hoje","Atrasadas","Sem prazo"].map(value=>({value,label:value}))]}/><SelectMenu label="Filtrar por prioridade" value={priority} onChange={setPriority} options={[{value:"",label:"Toda prioridade"},...priorityOptions.filter(o=>o.value).map(o=>({value:o.value,label:o.label}))]}/><SelectMenu label="Filtrar por cliente" value={client} onChange={setClient} searchable options={[{value:"",label:"Todo cliente"},...data.records.clients.map(c=>({value:c.id,label:c.title}))]}/></div>
    {groups.map(([key,items])=><div className="md-group" key={key}><p className="md-group-head"><span className={'md-day-chip'+(key==='atrasadas'?' is-late':key===day?' is-today':'')}>{chip(key)}</span>{key!=='atrasadas'&&key!=='sem-prazo'&&<span>{shortDay(key)}</span>}<span>{plural(items.length,'tarefa','tarefas')}</span></p>
     {items.map(t=>{const done=t.status==='Concluída',tone=priorityTone(t.priority);return <button type="button" className={'md-task'+(done?' is-done':'')} key={t.id} onClick={()=>open('tasks',t)}>
      <span className="md-task-thumb">{t.previewId?<img src={previewSrc(t.previewId)} alt="" loading="lazy" width={48} height={48}/>:<KanbanSquare size={16} aria-hidden="true"/>}</span>
      <span className="md-task-text"><strong>{t.title}</strong><small>{boardName(t)} · {t.column||'Sem coluna'}</small></span>
      {done?<span className="md-status is-done">Concluída</span>:t.dueDate&&t.dueDate<day?<span className="md-status is-late">Atrasada</span>:null}
      {tone!=='none'&&<span className={'md-priority tone-'+tone}><i aria-hidden="true">{priorityLabel(t.priority).charAt(0)}</i>{priorityLabel(t.priority)}</span>}
      <ChevronRight size={15} className="md-chevron" aria-hidden="true"/>
     </button>;})}
    </div>)}
    {!rows.length&&<Empty icon={ListChecks} title={period==='Hoje'?'Nenhuma tarefa para hoje':'Nenhuma tarefa nos próximos 7 dias'} text={period==='Hoje'?'Boa hora para adiantar o que vem pela frente.':'Nada com prazo para esta semana.'}/>}
   </section>
   <section className="card" id="meu-dia-agenda" aria-label="Agenda" hidden={!show.agenda}>
    <Head icon={CalendarClock} title="Agenda" to="/app/agenda" count={agenda.length}/>
    {agenda.map(t=><button type="button" className="md-event" key={t.id} onClick={()=>open('events',t)}><span className="md-time">{time(t.startAt)}</span><span className="md-task-text"><strong>{t.title}</strong><small>{t.endAt?'até '+time(t.endAt):''}{t.location?(t.endAt?' · ':'')+t.location:''}</small></span></button>)}
    {!agenda.length&&<Empty icon={CalendarClock} title="Agenda livre hoje" text="Sem reuniões nem eventos marcados para você."/>}
   </section>
   <section className="card" id="meu-dia-tarefas" aria-label="Checklist" hidden={!show.checklist}>
    <Head icon={ListChecks} title="Checklist" to="/app/checklist" count={pendingChecks}/>
    {checks.map(t=>{const items=(t.checkItems||[]) as any[];return <div className="md-checklist" key={t.id}><button type="button" className="md-checklist-title" onClick={()=>open('checklists',t)}>{t.title}</button>{items.length?<ul>{items.map(i=><li key={i.id}><label className={i.done?'is-done':''}><input type="checkbox" checked={!!i.done} disabled={!data.canEditResource('checklists')} onChange={()=>void toggleCheck(t,i.id)}/><span>{i.title}</span></label></li>)}</ul>:<p className="md-checklist-empty">Sem itens ainda</p>}</div>;})}
    {onboarding.length>0&&<div className="md-checklist"><p className="md-checklist-title">Onboarding</p><ul>{onboarding.map(({item,step}:any)=><li key={step.id}><button type="button" className="md-step" onClick={()=>open('onboardings',item)}><span className="md-step-dot" aria-hidden="true"/>{step.title}<small>{item.title}</small></button></li>)}</ul></div>}
    {!checks.length&&!onboarding.length&&<Empty icon={ListChecks} title="Nenhum item pendente" text="Suas checklists estão em dia."/>}
   </section>
   <section className="card" id="meu-dia-aprovacoes" aria-label="Aprovações" hidden={!show.aprovacoes}>
    <Head icon={ClipboardCheck} title="Aprovações" to="/app/aprovacoes" count={adjustments.length+waiting.length}/>
    {[...adjustments,...waiting].map(a=>{const task=own.find(t=>t.id===a.taskId)!;return <button type="button" className="md-event" key={a.id} onClick={()=>open('tasks',task)}><span className="md-task-text"><strong>{a.snapshot?.title||task.title}</strong><small>{a.status==='Alterações'?(a.reason||'O cliente pediu ajustes'):'Rodada '+a.round+' esperando o cliente'}</small></span><span className={'md-status '+(a.status==='Alterações'?'is-late':'is-wait')}>{a.status==='Alterações'?'Ajuste pedido':'Com o cliente'}</span></button>;})}
    {!adjustments.length&&!waiting.length&&<Empty icon={ClipboardCheck} title="Nada pendente com clientes" text="Nenhum ajuste pedido e nenhuma aprovação esperando resposta nas suas demandas."/>}
   </section>
  </div>
  {opened&&<RecordModal mod={byKey[opened.resource]} initial={opened.item} onClose={()=>setOpened(null)}/>}
  {customizing&&<Modal title="Personalizar o Meu Dia" className="my-day-customize" onClose={()=>setCustomizing(null)}><div className="ref-modal-body"><p className="my-day-customize-intro">Escolha os quadros que aparecem para você. O topo com os números do dia continua sempre visível.</p><div className="my-day-customize-list">{myDayBlocks.map(([key,label,hint])=><div className="my-day-customize-row" key={key}><div><p>{label}</p><small>{hint}</small></div><button type="button" role="switch" className="ref-switch" aria-label={'Mostrar '+label} aria-checked={customizing[key]!==false} onClick={()=>setCustomizing(c=>({...c!,[key]:c![key]===false}))}><i/></button></div>)}</div></div><footer className="ref-modal-footer"><button type="button" className="btn" onClick={()=>setCustomizing(null)}>Cancelar</button><button type="button" className="btn primary" onClick={()=>{setShow(customizing);try{localStorage.setItem(blocksKey,JSON.stringify(customizing));}catch{/* sem armazenamento: vale só nesta visita */}setCustomizing(null);}}>Salvar</button></footer></Modal>}
 </section>;
}

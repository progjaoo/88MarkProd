import {agendaDay,addDays} from './agenda.js';
export const defaultDemandVisual={intensity:14,width:310,gap:18,image:'thumb'};
// Imagem nos cards (Visualizações): miniatura ao lado do título, capa no topo do card ou sem imagem.
export const demandCardImages=[['thumb','Miniatura'],['cover','Capa'],['none','Sem imagem']];
export function demandVisual(input={}){return {intensity:[0,8,14,24].includes(input.intensity)?input.intensity:14,width:[270,310,360].includes(input.width)?input.width:310,gap:[10,18,28].includes(input.gap)?input.gap:18,image:demandCardImages.some(([key])=>key===input.image)?input.image:'thumb'};}
// Filtro de data como na referência: período (hoje, semana de segunda a domingo, mês, atrasadas, sem data
// ou intervalo escolhido) aplicado à data de entrega, início, postagem ou criação.
export const demandDateFields={due:'dueDate',start:'startDate',post:'scheduledAt',created:'createdAt'};
export const demandDatePeriods=['today','tomorrow','week','nextWeek','month','nextMonth','overdue','none','custom'];
const monthEnd=day=>{const d=new Date(day.slice(0,7)+'-01T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+1);d.setUTCDate(0);return d.toISOString().slice(0,10);};
const nextMonthStart=day=>{const d=new Date(day.slice(0,7)+'-01T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+1);return d.toISOString().slice(0,10);};
/** @param {string} period @param {string} today @param {string} [from] @param {string} [to] */
export function demandDateRange(period,today,from='',to=''){
 const monday=addDays(today,-((new Date(today+'T12:00:00Z').getUTCDay()+6)%7));
 switch(period){
  case 'today':return {from:today,to:today};
  case 'tomorrow':{const day=addDays(today,1);return {from:day,to:day};}
  case 'week':return {from:monday,to:addDays(monday,6)};
  case 'nextWeek':return {from:addDays(monday,7),to:addDays(monday,13)};
  case 'month':return {from:today.slice(0,7)+'-01',to:monthEnd(today)};
  case 'nextMonth':{const start=nextMonthStart(today);return {from:start,to:monthEnd(start)};}
  case 'custom':return from&&to&&from>to?{from:to,to:from}:{from,to};
  default:return null;
 }
}
/** @param {any} task @param {any} options */
export function matchesDemandDate(task,{period='',field='due',from='',to='',today=''}={}){
 if(!period||!demandDatePeriods.includes(period))return true;
 const raw=task[demandDateFields[field]||'dueDate'],day=raw?agendaDay(String(raw)):'';
 if(period==='none')return !day;
 if(!day)return false;
 if(period==='overdue')return day<today&&task.status!=='Concluída';
 const range=demandDateRange(period,today,from,to);
 return !!range&&(!range.from||day>=range.from)&&(!range.to||day<=range.to);
}
/** @param {any[]} tasks @param {any} options */
export function selectDemands(tasks,options={}){
 const {board,view='Quadro',query='',client='',owner='',priority='',kind='',workTypeId='',sort='board',clients=[],date}=options;
 const rows=tasks.filter(t=>t.boardId===board&&(view==='Arquivadas'?t.status==='Arquivada':t.status!=='Arquivada')&&(!query||t.title.toLocaleLowerCase('pt-BR').includes(query.toLocaleLowerCase('pt-BR')))&&(!client||t.clientId===client)&&(!owner||t.ownerId===owner||t.assignees?.includes(owner))&&(!priority||t.priority===priority)&&(!kind||t.kind===kind)&&(!workTypeId||t.workTypeId===workTypeId)&&(!date||matchesDemandDate(t,date)));
 const name=id=>clients.find(c=>c.id===id)?.title||'';
 if(sort==='board')return rows.map((t,i)=>[t,i]).sort((a,b)=>(Number(a[0].boardRank)||0)-(Number(b[0].boardRank)||0)||a[1]-b[1]).map(x=>x[0]);
 return rows.sort((a,b)=>{const left=sort==='client'?name(a.clientId):sort==='title'?a.title:sort==='due'?a.dueDate:a.scheduledAt;const right=sort==='client'?name(b.clientId):sort==='title'?b.title:sort==='due'?b.dueDate:b.scheduledAt;if(!left&&right)return 1;if(left&&!right)return -1;return String(left||'').localeCompare(String(right||''),'pt-BR',{numeric:true})||a.title.localeCompare(b.title,'pt-BR');});
}
const fold=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
/** Busca do quadro: demandas não arquivadas de todos os quadros cujo título contém o texto (sem diferenciar acento), as do quadro aberto primeiro. */
export function searchDemands(tasks,query,{board='',limit=8}={}){
 const q=fold(query).trim();if(!q)return [];
 return tasks.filter(t=>t.status!=='Arquivada'&&fold(t.title).includes(q)).map((t,i)=>[t,i]).sort((a,b)=>(Number(b[0].boardId===board)-Number(a[0].boardId===board))||a[1]-b[1]).slice(0,limit).map(x=>x[0]);
}
/** Filtro de uma coluna (Ordenar e filtrar): cliente e responsável, independentes dos filtros do quadro. */
export function matchesColumnFilter(task,{client='',owner=''}={}){
 return (!client||task.clientId===client)&&(!owner||task.ownerId===owner||(Array.isArray(task.assignees)&&task.assignees.includes(owner)));
}

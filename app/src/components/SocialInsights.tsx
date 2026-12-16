import {useCallback,useEffect,useMemo,useState} from 'react';
import {Link} from 'react-router-dom';
import {AlertCircle,AtSign,Camera,ExternalLink,MessageCircle,RefreshCw} from 'lucide-react';
import Modal from './Modal';
import {SelectMenu} from './ReferenceUI';
import {SocialMetrics} from './SocialParts';
import {Comments} from './SocialSchedule';
import type {SocialAccount} from './SocialAccounts';
import {api,dateLabel,dayOf,json} from '../lib/api';
import {useData,type Item} from '../lib/data';
import {accountMetrics,formatMetric,itemKindLabel,itemMetrics} from '../../../shared/socialMetrics.js';
import './SocialSchedule.css';

type Values=Record<string,number|null>;
type Report={today:string;days:number;insightsGranted:boolean;collectedAt:string|null;series:{day:string;metrics:Values}[]};
type Kind='FEED'|'REELS'|'STORY'|'PAGE';
type LibraryItem={id:string;kind:Kind;mediaType:string;caption:string;permalink:string;thumbnail:string;publishedAt:string;fromSystem:boolean;metrics:Values|null;collectedAt:string|null;unread:number};
type Audience={day:string;data:Record<string,Record<string,Record<string,number>|null>>};
type Library={items:LibraryItem[];audience:Audience|null;lastRun:{status:string;detail:string;at:string}|null};
type Tab='geral'|'FEED'|'REELS'|'STORY'|'PAGE'|'publico';
const accountMetricList=accountMetrics as unknown as Record<string,[string,string,'sum'|'last',string][]>;
const itemMetricList=itemMetrics as unknown as Record<Kind,[string,string][]>;
const tabsOf:Record<string,[Tab,string][]>={Instagram:[['geral','Visão geral'],['FEED','Postagens'],['REELS','Reels'],['STORY','Stories'],['publico','Público']],Facebook:[['geral','Visão geral'],['PAGE','Postagens']]};
const show=(v:number|null|undefined)=>typeof v==='number'?v.toLocaleString('pt-BR'):'—';
const shiftDay=(day:string,n:number)=>{const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
const shortDay=(day:string)=>day.slice(8)+'/'+day.slice(5,7);
function total(rows:{metrics:Values}[],key:string,mode:'sum'|'last'){const values=rows.map(r=>r.metrics[key]).filter((v):v is number=>typeof v==='number');return !values.length?null:mode==='last'?values[values.length-1]:values.reduce((a,b)=>a+b,0);}
const summed=['reach','page_total_media_view_unique','accounts_engaged'];

export default function SocialInsights({canEdit,manual}:{canEdit:boolean;manual:Item[]}){
 const data=useData();
 const [accounts,setAccounts]=useState<SocialAccount[]|null>(null),[client,setClient]=useState(''),[account,setAccount]=useState(''),[days,setDays]=useState(30),[compare,setCompare]=useState(true),[metric,setMetric]=useState('views'),[tab,setTab]=useState<Tab>('geral');
 const [report,setReport]=useState<Report|null>(null),[library,setLibrary]=useState<Library|null>(null),[loading,setLoading]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[openItem,setOpenItem]=useState<LibraryItem|null>(null);
 useEffect(()=>{let live=true;api<SocialAccount[]>('/social/accounts').then(list=>{if(!live)return;setAccounts(list);const first=list[0];if(first){setClient(first.clientId);setAccount(first.id);}}).catch(e=>{if(live){setError(e.message);setAccounts([]);}});return()=>{live=false;};},[]);
 const current=accounts?.find(a=>a.id===account);
 const load=useCallback(async(id:string,period:number)=>{setLoading(true);try{const [r,l]=await Promise.all([api<Report>(`/social/metrics?accountId=${id}&days=${period}`),api<Library>(`/social/library?accountId=${id}&days=${period}`)]);setReport(r);setLibrary(l);setError('');}catch(e){setError((e as Error).message);}finally{setLoading(false);}},[]);
 // oxlint-disable-next-line react/set-state-in-effect -- troca de conta ou período busca na API.
 useEffect(()=>{if(account)void load(account,days);},[account,days,load]);
 const pick=(id:string)=>{setReport(null);setLibrary(null);setTab('geral');setAccount(id);};
 const own=(accounts||[]).filter(a=>a.clientId===client),list=accountMetricList[current?.network||'Instagram'],tabs=tabsOf[current?.network||'Instagram'];
 const start=report?shiftDay(report.today,-(days-1)):'';
 const now=useMemo(()=>report?.series.filter(r=>r.day>=start)||[],[report,start]),before=useMemo(()=>report?.series.filter(r=>r.day<start)||[],[report,start]);
 const chosen=list.find(m=>m[0]===metric)||list.find(m=>m[3]==='Alcance')!;
 const sync=async()=>{if(!current)return;setBusy(true);setError('');try{const out=await api<{denied:boolean;items:number;measured:number}>(`/social/accounts/${current.id}/sync`,json('POST',{}));data.toast(out.measured<out.items?'Dados atualizados em parte; o restante entra na próxima coleta.':out.denied?'Dados atualizados; a Meta negou parte das métricas.':'Dados atualizados.');}catch(e){setError((e as Error).message);}finally{await load(current.id,days);setBusy(false);}};
 const groups=useMemo(()=>[...new Set(list.map(m=>m[3]))],[list]);
 const hasData=list.some(([key])=>now.some(r=>typeof r.metrics[key]==='number'));
 const card=([key,name,mode]:[string,string,'sum'|'last',string])=>{const value=total(now,key,mode),old=total(before,key,mode),known=(rows:Report['series'])=>rows.filter(r=>typeof r.metrics[key]==='number').length,fair=mode==='last'||known(before)>=known(now)*.8,delta=fair&&value!==null&&old?Math.round((value-old)/old*100):null;return <button type="button" key={key} aria-pressed={chosen[0]===key} onClick={()=>setMetric(key)}><small>{name}</small><strong>{show(value)}</strong>{compare&&<small>{delta===null?'sem comparação':`${delta>0?'+':''}${delta}% sobre ${show(old)}`}</small>}</button>;};
 return <div className="social-insights">
  {error&&<p className="error" role="alert">{error}</p>}
  {!accounts?<div className="social-empty" role="status"><p>Carregando contas…</p></div>:!accounts.length?<div className="social-empty"><p>Nenhuma conta conectada</p><small>Conecte o Instagram ou a Página do cliente para acompanhar os resultados daqui.</small>{canEdit&&<Link className="btn primary social-new" to="/app/social?aba=contas&conectar=1">Conectar conta</Link>}</div>:<>
  <div className="social-insights-filters"><div className="social-seg" role="group" aria-label="Período">{[7,14,30,90].map(n=><button type="button" key={n} aria-pressed={days===n} onClick={()=>setDays(n)}>{n} dias</button>)}</div>
   <SelectMenu label="Cliente" searchable className="social-filter" value={client} onChange={id=>{setClient(id);pick(accounts.find(a=>a.clientId===id)?.id||'');}} options={data.records.clients.filter(c=>accounts.some(a=>a.clientId===c.id)).map(c=>({value:c.id,label:c.title}))}/>
   {own.length>1&&<div className="social-seg" role="group" aria-label="Conta">{own.map(a=><button type="button" key={a.id} aria-pressed={a.id===account} onClick={()=>pick(a.id)}>{a.network==='Instagram'?<Camera size={13}/>:<AtSign size={13}/>}{a.username?'@'+a.username:a.name}</button>)}</div>}</div>
  {current&&<section className="card social-insights-profile"><div><strong>{current.username?'@'+current.username:current.name}</strong><small className="muted">{current.network} · {report?.collectedAt?'atualizado em '+dateLabel(report.collectedAt):'ainda sem coleta'}</small>{library?.lastRun?.status==='erro'&&<small className="social-account-error">Última coleta com erro: {library.lastRun.detail}</small>}</div>{canEdit&&<button type="button" className="btn" disabled={busy||current.status!=='Conectada'} onClick={()=>void sync()}><RefreshCw size={14}/>{busy?'Buscando na Meta…':'Atualizar dados'}</button>}</section>}
  {report&&!report.insightsGranted&&<p className="social-accounts-notice is-warn"><AlertCircle size={15}/><span>A conta não autorizou a leitura de desempenho. Reconecte com todas as permissões.</span></p>}
  {current&&<nav className="social-seg social-insights-tabs" aria-label="Seções das métricas">{tabs.map(([key,label])=><button type="button" key={key} aria-pressed={tab===key} onClick={()=>setTab(key)}>{label}{library&&!['geral','publico'].includes(key)?` (${library.items.filter(x=>x.kind===key).length})`:''}</button>)}</nav>}
  {report&&library&&<div className="social-insights-body" data-loading={loading||undefined}>
   {tab==='geral'&&(!hasData?<div className="social-empty"><p>Sem dados de desempenho neste período</p><small>Clique em Atualizar dados ou espere a coleta diária. Um traço (—) significa que a Meta não informou; zero é zero mesmo.</small></div>:<>
    <label className="check-row"><input type="checkbox" checked={compare} onChange={e=>setCompare(e.target.checked)}/>Comparar com o período anterior</label>
    {groups.map(g=><section key={g} className="social-metric-group"><h2>{g}</h2><div className="social-metric-cards" role="group" aria-label={g}>{list.filter(m=>m[3]===g).map(card)}</div></section>)}
    <section className="card"><h2>{chosen[1]} por dia</h2>{summed.includes(chosen[0])&&<p className="small muted">O total soma os dias; a mesma pessoa pode contar em dias diferentes.</p>}<LineChart name={chosen[1]} metric={chosen[0]} rows={now.map(r=>({day:r.day,value:r.metrics[chosen[0]]??null}))} from={start} days={days}/><p className="small muted">A Meta pode atualizar os últimos 2 dias.</p>
     <details><summary>Ver em tabela</summary><div className="table-wrap"><table><thead><tr><th>Dia</th>{list.map(([key,name])=><th key={key}>{name}</th>)}</tr></thead><tbody>{[...now].reverse().map(r=><tr key={r.day}><td>{shortDay(r.day)}</td>{list.map(([key])=><td key={key}>{show(r.metrics[key])}</td>)}</tr>)}</tbody></table></div></details></section></>)}
   {tab==='publico'&&<AudiencePanel audience={library.audience}/>}
   {!['geral','publico'].includes(tab)&&<Posts key={tab} kind={tab as Kind} items={library.items.filter(x=>x.kind===tab)} onOpen={setOpenItem}/>}
  </div>}</>}
  {manual.length>0&&<section><h2 className="social-insights-title">Resultados registrados à mão</h2><SocialMetrics rows={manual}/></section>}
  {openItem&&current&&<ItemModal item={openItem} canEdit={canEdit} onSeen={()=>setLibrary(l=>l&&{...l,items:l.items.map(x=>x.id===openItem.id?{...x,unread:0}:x)})} onClose={()=>setOpenItem(null)}/>}
 </div>;
}

function Thumb({item}:{item:LibraryItem}){const [broken,setBroken]=useState(false);const onImgError=()=>setBroken(true);return <span className="social-thumb">{item.thumbnail&&!broken?<img src={item.thumbnail} alt="" loading="lazy" referrerPolicy="no-referrer" width={56} height={56} onError={onImgError}/>:<Camera size={18} aria-hidden="true"/>}</span>;}
const titleOf=(item:LibraryItem)=>item.caption.replace(/\s+/g,' ').trim().slice(0,90)||`${itemKindLabel[item.kind]} sem legenda`;

function Posts({kind,items,onOpen}:{kind:Kind;items:LibraryItem[];onOpen:(item:LibraryItem)=>void}){
 const metrics=itemMetricList[kind];const [sort,setSort]=useState('date'),[source,setSource]=useState('');
 const shown=items.filter(x=>!source||(source==='sistema')===x.fromSystem).sort((a,b)=>sort==='date'?b.publishedAt.localeCompare(a.publishedAt):(b.metrics?.[sort]??-1)-(a.metrics?.[sort]??-1));
 if(!items.length)return <div className="social-empty"><p>{kind==='STORY'?'Nenhum story medido no período':'Nenhuma postagem no período'}</p><small>{kind==='STORY'?'A Meta só informa stories por 24 horas; medimos a cada 4 horas enquanto estão no ar.':'Aparecem também as postagens feitas fora do sistema, depois de Atualizar dados.'}</small></div>;
 return <><div className="social-insights-filters"><SelectMenu label="Ordenar" className="social-filter" value={sort} onChange={setSort} options={[{value:'date',label:'Mais recentes'},...metrics.map(([key,label])=>({value:key,label}))]}/><SelectMenu label="Origem" className="social-filter" value={source} onChange={setSource} options={[{value:'',label:'Todas as origens'},{value:'sistema',label:'Publicadas pelo sistema'},{value:'fora',label:'Feitas fora do sistema'}]}/></div>
  <section className="card"><div className="table-wrap"><table className="social-posts-table"><thead><tr><th>Postagem</th><th>Data</th>{metrics.map(([key,label])=><th key={key}>{label}</th>)}</tr></thead><tbody>{shown.map(item=><tr key={item.id}><td><button type="button" className="social-post-cell" onClick={()=>onOpen(item)}><Thumb item={item}/><span><strong>{titleOf(item)}</strong><small>{item.fromSystem?'Pelo sistema':'Fora do sistema'}{item.unread>0?` · ${item.unread} novos comentários`:''}</small></span></button></td><td>{dateLabel(item.publishedAt)}</td>{metrics.map(([key])=><td key={key}>{formatMetric(key,item.metrics?.[key] as number)}</td>)}</tr>)}</tbody></table></div>{!shown.length&&<p className="small muted">Nenhuma postagem desta origem.</p>}</section></>;
}

function ItemModal({item,canEdit,onSeen,onClose}:{item:LibraryItem;canEdit:boolean;onSeen:()=>void;onClose:()=>void}){
 const metrics=itemMetricList[item.kind];
 const [series,setSeries]=useState<{day:string;metrics:Values}[]|null>(null),[metric,setMetric]=useState(metrics[1][0]),[error,setError]=useState(''),[comments,setComments]=useState(false);
 useEffect(()=>{let live=true;api<{series:{day:string;metrics:Values}[]}>('/social/items/'+item.id).then(r=>{if(live)setSeries(r.series);}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;};},[item.id]);
 const first=series?.[0]?.day||dayOf(item.publishedAt),last=series?.at(-1)?.day||first,days=Math.max(2,Math.round((Date.parse(last)-Date.parse(first))/86400000)+1);
 return <Modal title={titleOf(item)} className="social-post-modal" onClose={onClose}><div className="ref-modal-body social-post-body">
  <p className="small muted">{itemKindLabel[item.kind]} · {dateLabel(item.publishedAt)} · {item.fromSystem?'pelo sistema':'fora do sistema'}</p>
  {item.caption&&<p className="social-post-caption">{item.caption}</p>}
  {error&&<p className="error" role="alert">{error}</p>}
  {!item.metrics?<p className="small muted">Ainda sem medição. Clique em Atualizar dados.</p>:<div className="social-metric-cards">{metrics.map(([key,label])=><button type="button" key={key} aria-pressed={metric===key} onClick={()=>setMetric(key)}><small>{label}</small><strong>{formatMetric(key,item.metrics?.[key] as number)}</strong></button>)}</div>}
  {series&&series.length>1&&<section><h3 className="social-insights-title">{metrics.find(m=>m[0]===metric)?.[1]}: acumulado por dia medido</h3><LineChart name={metrics.find(m=>m[0]===metric)?.[1]||''} metric={metric} rows={series.map(r=>({day:r.day,value:r.metrics[metric]??null}))} from={first} days={Math.min(days,90)}/></section>}
  {series&&series.length===1&&<p className="small muted">A evolução aparece a partir da segunda medição diária.</p>}
  {item.kind!=='STORY'&&<><button type="button" className="btn" aria-expanded={comments} onClick={()=>setComments(v=>!v)}><MessageCircle size={13}/>Comentários{item.unread>0?` (${item.unread} novos)`:''}</button>{comments&&<Comments path={'/social/items/'+item.id} canEdit={canEdit} onSeen={onSeen}/>}</>}
 </div><footer className="ref-modal-footer">{item.permalink&&<a className="btn" href={item.permalink} target="_blank" rel="noreferrer"><ExternalLink size={13}/>Ver na rede</a>}<button type="button" className="btn primary" onClick={onClose}>Fechar</button></footer></Modal>;
}

const genders:Record<string,string>={F:'Mulheres',M:'Homens',U:'Não informado'};
function AudiencePanel({audience}:{audience:Audience|null}){
 const [who,setWho]=useState('follower_demographics');const data=audience?.data?.[who];
 if(!audience||!Object.values(audience.data||{}).some(g=>Object.values(g||{}).some(Boolean)))return <div className="social-empty"><p>Público ainda não informado</p><small>A Meta só informa o público de contas com 100 seguidores ou mais, e pode levar 48 horas.</small></div>;
 const block=(title:string,key:string,label=(v:string)=>v)=>{const rows=Object.entries(data?.[key]||{}).sort((a,b)=>key==='age'?a[0].localeCompare(b[0]):b[1]-a[1]).slice(0,10),max=Math.max(1,...rows.map(r=>r[1]));return <section className="card" key={key}><h2>{title}</h2>{!rows.length?<p className="small muted">Não informado pela Meta.</p>:<ul className="social-bars">{rows.map(([name,value])=><li key={name}><span>{label(name)}</span><i aria-hidden="true"><b style={{width:`${value/max*100}%`}}/></i><strong>{show(value)}</strong></li>)}</ul>}</section>;};
 return <><div className="social-seg" role="group" aria-label="Qual público">{[['follower_demographics','Seguidores'],['engaged_audience_demographics','Quem interagiu']].map(([key,label])=><button type="button" key={key} aria-pressed={who===key} onClick={()=>setWho(key)}>{label}</button>)}</div>
  <p className="small muted">Dados de {shortDay(audience.day)}, referentes a este mês. A Meta mostra só os maiores grupos, então a soma pode ser menor que o total.</p>
  <div className="social-audience">{block('Faixa etária','age')}{block('Gênero','gender',v=>genders[v]||v)}{block('Cidades','city')}{block('Países','country')}</div></>;
}

function LineChart({name,metric,rows,from,days}:{name:string;metric:string;rows:{day:string;value:number|null}[];from:string;days:number}){
 const [hover,setHover]=useState<number|null>(null);
 const width=720,height=220,left=60,right=14,top=12,bottom=26;
 const values=new Map(rows.map(r=>[r.day,r.value])),points=Array.from({length:days},(_,i)=>{const day=shiftDay(from,i);return {day,value:values.get(day)??null};});
 const max=Math.max(0,...points.map(p=>p.value??0)),magnitude=10**Math.floor(Math.log10(Math.max(1,max))),step=[1,2,5,10].map(n=>n*magnitude).find(n=>n*4>=max)||magnitude,ceil=Math.max(4,step*Math.ceil(max/step||1));
 const x=(i:number)=>left+(width-left-right)*(days>1?i/(days-1):0),y=(v:number)=>height-bottom-(height-top-bottom)*v/ceil;
 const segments:string[]=[];let open=false;points.forEach((p,i)=>{if(p.value===null){open=false;return;}segments.push((open?'L':'M')+x(i).toFixed(1)+' '+y(p.value).toFixed(1));open=true;});
 const ticks=[...new Set([0,.25,.5,.75,1].map(f=>Math.round(ceil*f)))],known=points.map((p,i)=>({...p,i})).filter(p=>p.value!==null),focus=hover===null?null:points[hover];
 const time=metric.startsWith('ig_reels');
 const nearest=(clientX:number,box:DOMRect)=>{const at=(clientX-box.left)/box.width*width;return known.reduce<number|null>((best,p)=>best===null||Math.abs(x(p.i)-at)<Math.abs(x(best)-at)?p.i:best,null);};
 return <div className="social-chart"><svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${name} por dia, ${days} dias.`} tabIndex={0} onPointerMove={e=>setHover(nearest(e.clientX,e.currentTarget.getBoundingClientRect()))} onPointerLeave={()=>setHover(null)} onBlur={()=>setHover(null)} onKeyDown={e=>{if(!['ArrowLeft','ArrowRight'].includes(e.key)||!known.length)return;e.preventDefault();const at=known.findIndex(p=>p.i===hover),next=at<0?(e.key==='ArrowRight'?0:known.length-1):Math.min(known.length-1,Math.max(0,at+(e.key==='ArrowRight'?1:-1)));setHover(known[next].i);}}>
  {ticks.map(t=><g key={t}><line className="social-chart-grid" x1={left} x2={width-right} y1={y(t)} y2={y(t)}/><text x={left-8} y={y(t)+4} textAnchor="end">{time?formatMetric(metric,t):t>=10000?Math.round(t/1000)+' mil':t.toLocaleString('pt-BR')}</text></g>)}
  {[...new Set([0,Math.floor((days-1)/2),days-1])].map((i,n,all)=><text key={i} x={x(i)} y={height-6} textAnchor={n===0?'start':n===all.length-1?'end':'middle'}>{shortDay(points[i].day)}</text>)}
  <path className="social-chart-line" d={segments.join('')}/>
  {known.length<=31&&known.map(p=><circle key={p.day} className="social-chart-dot" cx={x(p.i)} cy={y(p.value!)} r={known.length===1?5:3}/>)}
  {focus&&focus.value!==null&&hover!==null&&<><line className="social-chart-cross" x1={x(hover)} x2={x(hover)} y1={top} y2={height-bottom}/><circle className="social-chart-dot" cx={x(hover)} cy={y(focus.value)} r={5}/></>}
 </svg>{focus&&focus.value!==null&&hover!==null&&<div className="social-chart-tip" role="status" style={{left:`${Math.min(86,Math.max(6,x(hover)/width*100))}%`}}><strong>{formatMetric(metric,focus.value)}</strong><small>{name} · {shortDay(focus.day)}</small></div>}</div>;
}

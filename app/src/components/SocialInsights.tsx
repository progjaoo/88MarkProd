import {useCallback,useEffect,useMemo,useState} from 'react';
import {Link} from 'react-router-dom';
import {AlertCircle,AtSign,Camera,ExternalLink,RefreshCw} from 'lucide-react';
import {SelectMenu} from './ReferenceUI';
import {SocialMetrics} from './SocialParts';
import type {SocialAccount} from './SocialAccounts';
import {api,dateLabel,json} from '../lib/api';
import {useData,type Item} from '../lib/data';
import './SocialSchedule.css';

type Values=Record<string,number|null>;
type Report={today:string;days:number;insightsGranted:boolean;collectedAt:string|null;series:{day:string;metrics:Values}[];posts:{id:string;title:string;caption:string;kind:string;permalink:string;publishedAt:string|null;metrics:Values}[]};
// A comparação só aparece quando o período anterior tem dias coletados suficientes (80%).
// Cada métrica: nome, como soma no período (soma dos dias ou último valor).
const metricsOf:Record<string,[string,string,'sum'|'last'][]>={
 Instagram:[['followers','Seguidores','last'],['reach','Alcance','sum'],['views','Visualizações','sum'],['total_interactions','Interações','sum'],['accounts_engaged','Contas que interagiram','sum'],['likes','Curtidas','sum'],['comments','Comentários','sum'],['saves','Salvamentos','sum'],['shares','Compartilhamentos','sum']],
 Facebook:[['followers','Seguidores','last'],['page_total_media_view_unique','Alcance','sum'],['page_media_view','Visualizações','sum'],['page_post_engagements','Interações','sum'],['page_views_total','Visitas à Página','sum']],
};
const postMetrics:Record<string,[string,string][]>={Instagram:[['reach','Alcance'],['views','Visualizações'],['likes','Curtidas'],['comments','Comentários'],['saved','Salvamentos'],['shares','Compartilhamentos']],Facebook:[['post_total_media_view_unique','Alcance'],['post_media_view','Visualizações'],['post_clicks','Cliques']]};
const show=(v:number|null|undefined)=>typeof v==='number'?v.toLocaleString('pt-BR'):'—';
const shiftDay=(day:string,n:number)=>{const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
const shortDay=(day:string)=>day.slice(8)+'/'+day.slice(5,7);
function total(rows:{metrics:Values}[],key:string,mode:'sum'|'last'){const values=rows.map(r=>r.metrics[key]).filter((v):v is number=>typeof v==='number');return !values.length?null:mode==='last'?values[values.length-1]:values.reduce((a,b)=>a+b,0);}

export default function SocialInsights({canEdit,manual}:{canEdit:boolean;manual:Item[]}){
 const data=useData();
 const [accounts,setAccounts]=useState<SocialAccount[]|null>(null),[client,setClient]=useState(''),[account,setAccount]=useState(''),[days,setDays]=useState(30),[compare,setCompare]=useState(true),[metric,setMetric]=useState('reach');
 const [report,setReport]=useState<Report|null>(null),[loading,setLoading]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{let live=true;api<SocialAccount[]>('/social/accounts').then(list=>{if(!live)return;setAccounts(list);const first=list[0];if(first){setClient(first.clientId);setAccount(first.id);}}).catch(e=>{if(live){setError(e.message);setAccounts([]);}});return()=>{live=false;};},[]);
 const current=accounts?.find(a=>a.id===account);
 const load=useCallback(async(id:string,period:number)=>{setLoading(true);try{setReport(await api<Report>(`/social/metrics?accountId=${id}&days=${period}`));setError('');}catch(e){setError((e as Error).message);}finally{setLoading(false);}},[]);
 // oxlint-disable-next-line react/set-state-in-effect -- troca de conta ou período busca na API.
 useEffect(()=>{if(account)void load(account,days);},[account,days,load]);
 const own=(accounts||[]).filter(a=>a.clientId===client),list=current?metricsOf[current.network]:metricsOf.Instagram;
 const start=report?shiftDay(report.today,-(days-1)):'';
 const now=useMemo(()=>report?.series.filter(r=>r.day>=start)||[],[report,start]),before=useMemo(()=>report?.series.filter(r=>r.day<start)||[],[report,start]);
 const chosen=list.find(m=>m[0]===metric)||list[1];
 const sync=async()=>{if(!current)return;setBusy(true);setError('');try{const out=await api<{denied:boolean}>(`/social/accounts/${current.id}/sync`,json('POST',{}));data.toast(out.denied?'Dados atualizados; a Meta negou parte das métricas.':'Dados atualizados.');await load(current.id,days);}catch(e){setError((e as Error).message);}finally{setBusy(false);}};
 const noData=report&&!list.slice(1).some(([key])=>now.some(r=>typeof r.metrics[key]==='number'));
 return <div className="social-insights">
  {error&&<p className="error" role="alert">{error}</p>}
  {!accounts?<div className="social-empty" role="status"><p>Carregando contas…</p></div>:!accounts.length?<div className="social-empty"><p>Nenhuma conta conectada</p><small>Conecte o Instagram ou a Página do cliente para acompanhar os resultados daqui.</small>{canEdit&&<Link className="btn primary social-new" to="/app/social?aba=contas&conectar=1">Conectar conta</Link>}</div>:<>
  <div className="social-insights-filters"><div className="social-seg" role="group" aria-label="Período">{[7,14,30,90].map(n=><button type="button" key={n} aria-pressed={days===n} onClick={()=>setDays(n)}>{n} dias</button>)}</div>
   <SelectMenu label="Cliente" searchable className="social-filter" value={client} onChange={id=>{setClient(id);setReport(null);setAccount(accounts.find(a=>a.clientId===id)?.id||'');}} options={data.records.clients.filter(c=>accounts.some(a=>a.clientId===c.id)).map(c=>({value:c.id,label:c.title}))}/>
   {own.length>1&&<div className="social-seg" role="group" aria-label="Conta">{own.map(a=><button type="button" key={a.id} aria-pressed={a.id===account} onClick={()=>{setReport(null);setAccount(a.id);}}>{a.network==='Instagram'?<Camera size={13}/>:<AtSign size={13}/>}{a.username?'@'+a.username:a.name}</button>)}</div>}
   <label className="check-row"><input type="checkbox" checked={compare} onChange={e=>setCompare(e.target.checked)}/>Comparar com o período anterior</label></div>
  {current&&<section className="card social-insights-profile"><div><strong>{current.username?'@'+current.username:current.name}</strong><small className="muted">{current.network} · {report?.collectedAt?'atualizado em '+dateLabel(report.collectedAt):'ainda sem coleta'}</small></div>{canEdit&&<button type="button" className="btn" disabled={busy||current.status!=='Conectada'} onClick={()=>void sync()}><RefreshCw size={14}/>{busy?'Buscando na Meta…':'Atualizar dados'}</button>}</section>}
  {report&&!report.insightsGranted&&<p className="social-accounts-notice is-warn"><AlertCircle size={15}/><span>A conta não autorizou a leitura de desempenho. Reconecte com todas as permissões e confira, na Meta, o acesso para analisar resultados.</span></p>}
  {report&&noData&&<div className="social-empty"><p>Sem dados de desempenho neste período</p><small>Os números são guardados uma vez por dia a partir da conexão. Um traço (—) significa que a Meta não informou; zero é zero mesmo.</small></div>}
  {report&&!noData&&<div className="social-insights-body" data-loading={loading||undefined}>
   <div className="social-metric-cards" role="group" aria-label="Indicadores">{list.map(([key,name,mode])=>{const value=total(now,key,mode),old=total(before,key,mode),known=(rows:Report['series'])=>rows.filter(r=>typeof r.metrics[key]==='number').length,fair=mode==='last'||known(before)>=known(now)*.8,delta=fair&&value!==null&&old?Math.round((value-old)/old*100):null;return <button type="button" key={key} aria-pressed={chosen[0]===key} onClick={()=>setMetric(key)}><small>{name}</small><strong>{show(value)}</strong>{compare&&<small>{delta===null?'sem comparação':`${delta>0?'+':''}${delta}% sobre ${show(old)}`}</small>}</button>;})}</div>
   <section className="card"><h2>{chosen[1]} por dia</h2>{chosen[0]==='reach'||chosen[0]==='page_total_media_view_unique'||chosen[0]==='accounts_engaged'?<p className="small muted">O total soma os dias; a mesma pessoa pode contar em dias diferentes.</p>:null}<LineChart name={chosen[1]} rows={now.map(r=>({day:r.day,value:r.metrics[chosen[0]]??null}))} from={start} days={days}/>
    <details><summary>Ver em tabela</summary><div className="table-wrap"><table><thead><tr><th>Dia</th>{list.map(([key,name])=><th key={key}>{name}</th>)}</tr></thead><tbody>{[...now].reverse().map(r=><tr key={r.day}><td>{shortDay(r.day)}</td>{list.map(([key])=><td key={key}>{show(r.metrics[key])}</td>)}</tr>)}</tbody></table></div></details></section>
   {report.posts.length>0&&current&&<section className="card"><h2>Publicações</h2><div className="table-wrap"><table><thead><tr><th>Publicação</th><th>Data</th>{postMetrics[current.network].map(([key,name])=><th key={key}>{name}</th>)}</tr></thead><tbody>{[...report.posts].sort((a,b)=>String(b.publishedAt||'').localeCompare(String(a.publishedAt||''))).map(p=><tr key={p.id}><td>{p.permalink?<a href={p.permalink} target="_blank" rel="noreferrer">{p.title||p.caption.slice(0,60)||'Publicação'} <ExternalLink size={11}/></a>:p.title||p.caption.slice(0,60)||'Publicação'}</td><td>{p.publishedAt?dateLabel(p.publishedAt):'—'}</td>{postMetrics[current.network].map(([key])=><td key={key}>{show(p.metrics[key])}</td>)}</tr>)}</tbody></table></div></section>}
  </div>}</>}
  {manual.length>0&&<section><h2 className="social-insights-title">Resultados registrados à mão</h2><SocialMetrics rows={manual}/></section>}
 </div>;
}

function LineChart({name,rows,from,days}:{name:string;rows:{day:string;value:number|null}[];from:string;days:number}){
 const [hover,setHover]=useState<number|null>(null);
 const width=720,height=220,left=52,right=14,top=12,bottom=26;
 const values=new Map(rows.map(r=>[r.day,r.value])),points=Array.from({length:days},(_,i)=>{const day=shiftDay(from,i);return {day,value:values.get(day)??null};});
 const max=Math.max(0,...points.map(p=>p.value??0)),magnitude=10**Math.floor(Math.log10(Math.max(1,max))),step=[1,2,5,10].map(n=>n*magnitude).find(n=>n*4>=max)||magnitude,ceil=Math.max(4,step*Math.ceil(max/step||1));
 const x=(i:number)=>left+(width-left-right)*(days>1?i/(days-1):0),y=(v:number)=>height-bottom-(height-top-bottom)*v/ceil;
 const segments:string[]=[];let open=false;points.forEach((p,i)=>{if(p.value===null){open=false;return;}segments.push((open?'L':'M')+x(i).toFixed(1)+' '+y(p.value).toFixed(1));open=true;});
 const ticks=[...new Set([0,.25,.5,.75,1].map(f=>Math.round(ceil*f)))],known=points.map((p,i)=>({...p,i})).filter(p=>p.value!==null),focus=hover===null?null:points[hover];
 const nearest=(clientX:number,box:DOMRect)=>{const at=(clientX-box.left)/box.width*width;return known.reduce<number|null>((best,p)=>best===null||Math.abs(x(p.i)-at)<Math.abs(x(best)-at)?p.i:best,null);};
 return <div className="social-chart"><svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${name} por dia, ${days} dias. Os valores estão na tabela abaixo.`} tabIndex={0} onPointerMove={e=>setHover(nearest(e.clientX,e.currentTarget.getBoundingClientRect()))} onPointerLeave={()=>setHover(null)} onBlur={()=>setHover(null)} onKeyDown={e=>{if(!['ArrowLeft','ArrowRight'].includes(e.key)||!known.length)return;e.preventDefault();const at=known.findIndex(p=>p.i===hover),next=at<0?(e.key==='ArrowRight'?0:known.length-1):Math.min(known.length-1,Math.max(0,at+(e.key==='ArrowRight'?1:-1)));setHover(known[next].i);}}>
  {ticks.map(t=><g key={t}><line className="social-chart-grid" x1={left} x2={width-right} y1={y(t)} y2={y(t)}/><text x={left-8} y={y(t)+4} textAnchor="end">{t>=10000?Math.round(t/1000)+' mil':t.toLocaleString('pt-BR')}</text></g>)}
  {[0,Math.floor((days-1)/2),days-1].map((i,n)=><text key={i} x={x(i)} y={height-6} textAnchor={n===0?'start':n===2?'end':'middle'}>{shortDay(points[i].day)}</text>)}
  <path className="social-chart-line" d={segments.join('')}/>
  {known.length<=31&&known.map(p=><circle key={p.day} className="social-chart-dot" cx={x(p.i)} cy={y(p.value!)} r={known.length===1?5:3}/>)}
  {focus&&focus.value!==null&&hover!==null&&<><line className="social-chart-cross" x1={x(hover)} x2={x(hover)} y1={top} y2={height-bottom}/><circle className="social-chart-dot" cx={x(hover)} cy={y(focus.value)} r={5}/></>}
 </svg>{focus&&focus.value!==null&&hover!==null&&<div className="social-chart-tip" role="status" style={{left:`${Math.min(86,Math.max(6,x(hover)/width*100))}%`}}><strong>{show(focus.value)}</strong><small>{name} · {shortDay(focus.day)}</small></div>}</div>;
}

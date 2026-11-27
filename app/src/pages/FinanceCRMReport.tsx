import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {useData} from '../lib/data';
import {api,today,money,dateLabel} from '../lib/api';
import {recurringRevenue,weightedPipeline,financeTotal,financeForecast} from '../../../shared/financeReports.js';
import {addDays,agendaDay} from '../../../shared/agenda.js';
import {crmPeriodStats} from '../../../shared/crmMetrics.js';
import FinanceForecastPanel from './FinanceForecastPanel';
type Churn={from:string;asOf:string;partial:boolean;base:number;lost:number;rate:number|null};
type SeriesPoint={month:string;type:string;clientId:string|null;amount:number};
const percentage=(value:number)=>new Intl.NumberFormat('pt-BR',{style:'percent',maximumFractionDigits:1}).format(value/100);
const shift=(month:string,n:number)=>{const d=new Date(month+'-01T12:00Z');d.setUTCMonth(d.getUTCMonth()+n);return d.toISOString().slice(0,7);};
export default function FinanceCRMReport({month}:{month:string}){
 const data=useData(),r=data.records,date=today(),mrr=recurringRevenue(r),pipeline=weightedPipeline(r.leads),mrrTotal=financeTotal(mrr),totalPipeline=financeTotal(pipeline),income=r.transactions.filter(t=>t.type==='Receita'&&t.status!=='Cancelado'&&!t.transferId),pending=income.filter(t=>t.status==='Pendente'),won=r.leads.filter(l=>l.status==='Fechado'&&agendaDay(l.stageEnteredAt||l.updatedAt).startsWith(month)),late=pending.filter(t=>t.clientId&&t.dueDate<date),received=income.filter(t=>t.status==='Pago'&&t.paidDate?.startsWith(month));
 const sum=(rows:any[])=>financeTotal(rows),metric=(label:string,n:number)=><article key={label}><small>{label}</small><strong>{money(n)}</strong></article>;
 const age=(t:any)=>Math.floor((Date.parse(date+'T12:00Z')-Date.parse(t.dueDate+'T12:00Z'))/86400000);
 const twelve=income.filter(t=>t.status==='Pago'&&t.clientId&&t.paidDate>=shift(month,-11)+'-01'&&t.paidDate<shift(month,1)+'-01'),twelveTotal=sum(twelve);
 const activeLeads=r.leads.filter(l=>!['Fechado','Perdido'].includes(l.status));
 const lastOfMonth=addDays(shift(month,1)+'-01',-1);
 const asOf=lastOfMonth<date?lastOfMonth:date;
 const conversion=crmPeriodStats(r.leads,[],addDays(asOf,-89),asOf);
 const [churn,setChurn]=useState<Churn|null>(null),[churnFailure,setChurnFailure]=useState('');
 const [series,setSeries]=useState<SeriesPoint[]|null>(null),[seriesError,setSeriesError]=useState(false);
 useEffect(()=>{
  let live=true;
  api<SeriesPoint[]>('/finance/recurring-forecast')
   .then(value=>{if(live)setSeries(value);})
   .catch(()=>{if(live)setSeriesError(true);});
  return()=>{live=false;};
 },[]);
 useEffect(()=>{
  let live=true;
  api<Churn>('/finance/client-churn?asOf='+asOf)
   .then(value=>{if(live){setChurn(value);setChurnFailure('');}})
   .catch(error=>{if(live)setChurnFailure(error.message);});
  return()=>{live=false;};
 },[asOf]);
 const currentChurn=churn?.asOf===asOf?churn:null;
 const churnDetail=currentChurn?.partial?'Histórico observado desde '+dateLabel(currentChurn.from):'Clientes perdidos da carteira inicial';
 const closed=conversion.closed+conversion.lost;
 return <><div className="finance-report-metrics">{metric('Receita recorrente mensal',mrrTotal)}{metric('Funil ponderado',totalPipeline)}{metric('Ganhos no mês',sum(won))}{metric('Em atraso de clientes',sum(late))}
  <article><small>Conversão em 90 dias</small><strong>{closed?percentage(conversion.closeRate):'—'}</strong>
   <span>{conversion.closed} ganhos de {closed} negócios encerrados</span></article>
  <article><small>Perda de clientes (churn) em 90 dias</small><strong>{currentChurn?.rate==null?'—':percentage(currentChurn.rate)}</strong>
   <span>{churnFailure?'Indicador indisponível.':currentChurn?
    (currentChurn.base?currentChurn.lost+' de '+currentChurn.base+' clientes · ':'')+churnDetail:'Consultando histórico…'}</span></article>
 </div><FinanceForecastPanel forecast={financeForecast(r,date,series||[])} seriesStatus={seriesError?'unavailable':series?'ready':'loading'}/><div className="finance-crm-grid"><section className="finance-report-panel"><h2>Funil comercial ponderado</h2><p className="finance-report-note">As etapas abertas recebem pesos crescentes conforme sua posição; ganhos e perdas ficam separados da previsão.</p>{pipeline.map(p=><div className="finance-crm-line" key={p.stage}><strong>{p.stage} <small>{p.count} · {Math.round(p.probability*100)}%</small></strong><span>{money(p.amount)}</span><progress max={Math.max(1,totalPipeline)} value={p.amount}/></div>)}<p className="finance-report-note">{won.length} negócios ganhos no mês · ticket médio {won.length?money(sum(won)/won.length):'—'}</p><Link className="btn" to="/app/comercial">Abrir CRM</Link></section><section className="finance-report-panel"><h2>Previsão comercial por mês</h2>{Array.from({length:6},(_,i)=>{const m=shift(month,i),values=weightedPipeline(activeLeads.filter(l=>l.expectedClose?.startsWith(m)));return <div className="finance-crm-line" key={m}><strong>{m.slice(5)}/{m.slice(0,4)}</strong><span>{money(sum(values))}</span></div>;})}<h3>Maiores oportunidades em aberto</h3>{[...activeLeads].sort((a,b)=>(b.amount||0)-(a.amount||0)).slice(0,5).map(l=><div className="finance-crm-line" key={l.id}><Link to={'/app/comercial?item='+l.id}>{l.title}</Link><span>{money(l.amount||0)}</span></div>)}{!activeLeads.length&&<p className="finance-report-empty">Sem oportunidades em andamento.</p>}</section><section className="finance-report-panel"><h2>Contratado e recebido no mês</h2><div className="finance-crm-line"><strong>Contratado recorrente</strong><span>{money(mrrTotal)}</span></div><div className="finance-crm-line"><strong>Receitas com vencimento no mês</strong><span>{money(sum(income.filter(t=>t.dueDate.startsWith(month))))}</span></div><div className="finance-crm-line"><strong>Recebido no mês</strong><span>{money(sum(received))}</span></div><p className="finance-report-note">{mrr.length} clientes ativos. Mensalidade do cadastro tem prioridade; contratos recorrentes são usados quando o cadastro não tem mensalidade.</p>{mrr.map(({client,amount,source}:any)=><div className="finance-crm-line" key={client.id}><Link to={'/app/clientes/'+client.id}>{client.title}<small>{source}</small></Link><span>{money(amount)}</span></div>)}</section><section className="finance-report-panel"><h2>Contratos que precisam de atenção</h2><h3>Assinados sem lançamento de receita</h3>{r.contracts.filter(c=>['Assinado no sistema','Assinado externamente'].includes(c.status)&&!income.some(t=>t.id===c.activation?.transactionId)).map(c=><div className="finance-crm-line" key={c.id}><Link to={'/app/contratos?item='+c.id}>{c.title}</Link><span>{money(c.amount||0)}</span></div>)}<h3>Renovações nos próximos 60 dias</h3>{r.contracts.filter(c=>c.status!=='Encerrado'&&c.renewalDate>=date&&Date.parse(c.renewalDate+'T12:00Z')<=Date.parse(date+'T12:00Z')+60*86400000).map(c=><div className="finance-crm-line" key={c.id}><Link to={'/app/contratos?item='+c.id}>{c.title}</Link><span>{dateLabel(c.renewalDate)}</span></div>)}</section><section className="finance-report-panel"><h2>Inadimplência por faixa</h2>{[['A vencer',(t:any)=>age(t)<=0],['1 a 30 dias',(t:any)=>age(t)>0&&age(t)<=30],['31 a 60 dias',(t:any)=>age(t)>30&&age(t)<=60],['61 dias ou mais',(t:any)=>age(t)>60]].map(([label,filter])=><div className="finance-crm-line" key={String(label)}><strong>{String(label)}</strong><span>{money(sum(pending.filter(t=>t.clientId).filter(filter as (t:any)=>boolean)))}</span></div>)}<Link className="btn" to="/app/financeiro/cobrancas">Abrir cobranças</Link></section><section className="finance-report-panel"><h2>Concentração de receita em 12 meses</h2>{r.clients.map(c=>({c,amount:sum(twelve.filter(t=>t.clientId===c.id))})).filter(x=>x.amount>0).sort((a,b)=>b.amount-a.amount).map(({c,amount})=><div className="finance-crm-line" key={c.id}><strong>{c.title}</strong><span>{money(amount)} · {twelveTotal?(amount/twelveTotal*100).toFixed(1):0}%</span><progress max={twelveTotal||1} value={amount}/></div>)}{!twelve.length&&<p className="finance-report-empty">Ainda não há receitas de clientes neste intervalo.</p>}</section></div><div className="finance-crm-grid"><section className="finance-report-panel"><h2>Custo da equipe e receita</h2>{Array.from({length:6},(_,i)=>{const m=shift(month,i-5),revenue=sum(income.filter(t=>t.status==='Pago'&&t.paidDate?.startsWith(m))),cost=sum(r.payroll.filter(p=>p.status!=='Cancelado'&&p.competenceDate.startsWith(m)));return <div className="finance-crm-line" key={m}><strong>{m}</strong><span>{money(revenue)} · equipe {money(cost)} · {revenue?(cost/revenue*100).toFixed(1)+'%':'—'}</span></div>;})}<Link className="btn" to="/app/folha-de-pagamento">Abrir folha</Link></section><section className="finance-report-panel"><h2>Receita por serviço em 12 meses</h2>{r.services.map(s=>({s,amount:sum(income.filter(t=>t.status==='Pago'&&t.serviceId===s.id&&t.paidDate>=shift(month,-11)+'-01'&&t.paidDate<shift(month,1)+'-01'))})).filter(x=>x.amount>0).sort((a,b)=>b.amount-a.amount).map(({s,amount})=><div className="finance-crm-line" key={s.id}><strong>{s.title}</strong><span>{money(amount)}</span></div>)}<Link className="btn" to="/app/servicos">Abrir serviços</Link></section></div></>;
}

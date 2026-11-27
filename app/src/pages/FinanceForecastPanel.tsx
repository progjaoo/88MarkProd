import {useId,useState} from 'react';
import {money} from '../lib/api';
import {financeForecast} from '../../../shared/financeReports.js';

type Forecast=ReturnType<typeof financeForecast>;
const monthLabel=new Intl.DateTimeFormat('pt-BR',{month:'short',timeZone:'UTC'});
const shortMonth=(month:string)=>monthLabel.format(new Date(month+'-01T12:00Z')).replace('.','');

export default function FinanceForecastPanel({forecast,seriesStatus}:{forecast:Forecast;seriesStatus:'loading'|'ready'|'unavailable'}){
 const [includeCrm,setIncludeCrm]=useState(false);
 const title=useId(),description=useId();
 const {points,startingCash}=forecast;
 const series=[
  {key:'recordedBalance',label:'Saldo com lançamentos e séries',style:'recorded'},
  {key:'recurringBalance',label:'Com mensalidades projetadas',style:'recurring'},
  ...(includeCrm?[{key:'crmBalance',label:'Com oportunidades do CRM',style:'crm'}]:[])
 ] as Array<{key:'recordedBalance'|'recurringBalance'|'crmBalance';label:string;style:string}>;
 const values=series.flatMap(line=>points.map(point=>point[line.key]));
 const low=Math.min(0,...values),high=Math.max(0,...values),range=high-low||1;
 const x=(index:number)=>25+index*85;
 const y=(value:number)=>24+(high-value)/range*140;
 const polyline=(key:typeof series[number]['key'])=>points.map((point,index)=>x(index)+','+y(point[key])).join(' ');
 return <section className="finance-report-panel finance-forecast" aria-labelledby={title}>
  <header className="finance-forecast-head">
   <div><h2 id={title}>Previsão de caixa</h2><p>Saldo de hoje <strong>{money(startingCash)}</strong></p></div>
   <label className="finance-forecast-toggle"><input type="checkbox" checked={includeCrm} onChange={event=>setIncludeCrm(event.target.checked)}/><span>Incluir previsão do CRM</span></label>
  </header>
  <p className="finance-report-note">A primeira linha reúne lançamentos, séries financeiras, folha e faturas. A segunda acrescenta mensalidades e contratos recorrentes ainda sem lançamento. A linha pontilhada simula oportunidades ponderadas do CRM.</p>
  {seriesStatus==='loading'&&<p role="status" className="finance-report-note">Consultando as recorrências financeiras…</p>}
  {seriesStatus==='unavailable'&&<p role="status" className="finance-report-note">A previsão mostra os dados carregados. As recorrências ainda sem lançamento estão temporariamente indisponíveis.</p>}
  <figure className="finance-forecast-figure">
   <svg width="560" height="196" viewBox="0 0 560 196" role="img" aria-labelledby={description}>
    <title id={description}>Evolução dos saldos previstos. Os valores de cada mês estão na tabela abaixo.</title>
    <line className="finance-forecast-zero" x1={x(0)} x2={x(6)} y1={y(0)} y2={y(0)}/>
    {points.map((point,index)=><text key={point.month} x={x(index)} y="188" textAnchor="middle">{shortMonth(point.month)}</text>)}
    {series.map(line=><polyline key={line.key} className={'finance-forecast-line '+line.style} points={polyline(line.key)} vectorEffect="non-scaling-stroke"/>)}
   </svg>
   <figcaption>{series.map(line=><span key={line.key}><i className={line.style} aria-hidden="true"/>{line.label}</span>)}</figcaption>
  </figure>
  <div className="table-wrap finance-forecast-table" tabIndex={0} role="region" aria-label="Tabela de previsão de caixa">
   <table><caption>Valores por mês, em reais</caption><thead><tr><th scope="col">Mês</th><th scope="col">Entradas previstas</th><th scope="col">Saídas previstas</th>
    <th scope="col">Mensalidades projetadas</th><th scope="col">Saldo com lançamentos e séries</th><th scope="col">Saldo com mensalidades</th>
    {includeCrm&&<><th scope="col">CRM ponderado</th><th scope="col">Saldo com CRM</th></>}
   </tr></thead><tbody>
    {points.map(point=><tr key={point.month}><th scope="row">{shortMonth(point.month)}/{point.month.slice(0,4)}</th>
     <td>{money(point.incoming)}</td><td>{money(point.outgoing)}</td><td>{money(point.recurring)}</td>
     <td>{money(point.recordedBalance)}</td><td>{money(point.recurringBalance)}</td>
     {includeCrm&&<><td>{money(point.crm)}</td><td>{money(point.crmBalance)}</td></>}
    </tr>)}
   </tbody></table>
  </div>
 </section>;
}

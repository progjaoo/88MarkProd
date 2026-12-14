import {apiUrl,dateLabel,money} from '../lib/api';
import {FileText,Clock3,CalendarDays,CircleCheck,FileSignature,PenLine,Hash} from 'lucide-react';
import PublicExperience from './PublicExperience';
import {RichContent} from './RichText';
import ProposalAcceptance from './ProposalAcceptance';
const hasText=(value:unknown)=>typeof value==='string'&&value.replace(/<[^>]*>/g,'').replace(/&nbsp;/g,' ').trim().length>0;
export default function PublicProposal({record,token}:{record:any;token:string}){
 const items:any[]=record.items||[];
 const total=items.reduce((sum:number,i:any)=>sum+i.quantity*i.price,0);
 const monthly=items.length>0&&items.every((i:any)=>i.cadence==='Mensal');
 const per=monthly?'/mês':'';
 const steps:[string,string,typeof CircleCheck][]=[['Revise a proposta','Confira os serviços e as condições aqui mesmo nesta página.',CircleCheck],['Registre sua resposta','Aceite, solicite ajustes ou recuse em poucos cliques.',FileSignature],['Alinhe a contratação','A agência acompanha sua decisão e prepara a continuidade.',PenLine]];
 return <PublicExperience agency={record.agency} title="Proposta comercial" print><article className="public-proposal-document public-proposal-ref">
  <header className="public-proposal-heading public-hero"><div className="public-hero-top"><span className="public-eyebrow"><FileText size={11} aria-hidden="true"/>PROPOSTA COMERCIAL</span><span className="status"><Clock3 size={12} aria-hidden="true"/>{record.status}</span></div><h1>{record.title}</h1><p>Preparada para <strong>{record.contact||record.clientName||'você'}</strong></p><div className="public-hero-meta">{record.number&&<span><Hash size={12} aria-hidden="true"/>Proposta nº {record.number}</span>}{record.createdAt&&<span><CalendarDays size={12} aria-hidden="true"/>Emitida em {dateLabel(record.createdAt).split(' ')[0].replace(/,$/,'')}</span>}{record.expiresAt&&<span><CalendarDays size={12} aria-hidden="true"/>Válida até {dateLabel(record.expiresAt)}</span>}</div></header>
  <div className="public-proposal-body">
   {record.coverId&&<img className="public-proposal-cover" src={apiUrl('/public/share/'+token+'/cover')} alt="Capa da proposta" width={400} height={300} loading="lazy"/>}
   {hasText(record.proposalText)&&<section className="public-proposal-text public-proposal-card"><RichContent value={record.proposalText}/></section>}
   <section className="public-proposal-items"><h2 className="public-section-title">O que está incluído</h2><div className="public-proposal-card">{items.map((i:any,index:number)=><article key={index}><span className="public-item-number">{String(index+1).padStart(2,'0')}</span><div><h3>{i.title}</h3>{hasText(i.scope)&&<RichContent value={i.scope}/>}<small>{i.quantity} × {money(i.price)}{i.cadence&&' · '+i.cadence}</small></div></article>)}</div></section>
   <section className="public-investment-ref"><h2 className="public-section-title">Investimento</h2>
    <div className="public-proposal-card public-investment-main"><div className="public-investment-head"><div><span className="public-investment-eyebrow">{monthly?'INVESTIMENTO MENSAL':'INVESTIMENTO'}</span><p className="public-investment-amount">{money(total)}{per&&<small>{per}</small>}</p></div><span className="public-investment-condition"><small>CONDIÇÃO</small><strong>{record.paymentCondition||(monthly?'Pago todo mês':'A combinar')}</strong></span></div><div className="public-investment-grid"><div><small>SERVIÇOS</small><strong>{items.length===1?'1 serviço incluído':items.length+' serviços incluídos'}</strong></div><div><small>FORMAS DE PAGAMENTO</small><strong>{record.paymentMethods?.join(' · ')||'A combinar'}</strong></div>{record.setupFee>0&&<div><small>ENTRADA / SETUP</small><strong>{money(record.setupFee)}</strong></div>}</div></div>
    {items.length>0&&<div className="public-proposal-card public-investment-lines">{items.map((i:any,index:number)=><p key={index}><span>{i.title}</span><i aria-hidden="true"/><strong>{money(i.quantity*i.price)}{i.cadence==='Mensal'&&<small>/mês</small>}</strong></p>)}</div>}
    {record.paymentSchedule?.length>0&&<div className="public-proposal-card table-wrap"><table><thead><tr><th>Parcela</th><th>Vencimento</th><th>Valor</th></tr></thead><tbody>{record.paymentSchedule.map((p:any,i:number)=><tr key={i}><td>{i+1}</td><td>{dateLabel(p.dueDate)}</td><td>{money(p.amount)}</td></tr>)}</tbody></table></div>}
    <div className="public-investment-total"><div><span className="public-investment-eyebrow">{monthly?'INVESTIMENTO MENSAL':'INVESTIMENTO TOTAL'}</span><small>{money(total)}{monthly?' por mês':''}{record.paymentCondition?' · '+record.paymentCondition:''}</small></div><strong>{money(total)}{per&&<small>{per}</small>}</strong></div>
   </section>
   {record.terms&&<section><h2 className="public-section-title">Condições comerciais</h2><div className="public-proposal-card"><p className="public-preserve-lines">{record.terms}</p></div></section>}
   {hasText(record.observations)&&<section><h2 className="public-section-title">Observações</h2><div className="public-proposal-card"><RichContent value={record.observations}/></div></section>}
   <section className="public-next-steps public-next-steps-ref"><h2 className="public-section-title">Próximos passos</h2><ol>{steps.map(([title,text,Icon],index)=><li key={title}><div><span>{String(index+1).padStart(2,'0')}</span><Icon size={13} aria-hidden="true"/></div><strong>{title}</strong><p>{text}</p></li>)}</ol></section>
  </div>
  <ProposalAcceptance record={record} token={token}/></article></PublicExperience>;
}

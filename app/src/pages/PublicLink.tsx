import PlanningPresentation from '../components/PlanningPresentation';
import './EditorialPlanning.css';
import ScriptPresentation from '../components/ScriptPresentation';
import SharedDocumentReview from '../components/SharedDocumentReview';
import '../pages/Scripts.css';
import PublicApproval from '../components/PublicApproval';
import PublicServiceCatalog from '../components/PublicServiceCatalog';
import PublicProposal from '../components/PublicProposal';
import PublicExperience from '../components/PublicExperience';
import ApprovalDecision from '../components/ApprovalDecision';
import ApprovalMedia from '../components/ApprovalMedia';
import {useEffect,useState} from 'react';
import {useParams} from 'react-router-dom';
import {CheckCircle2} from 'lucide-react';
import {api,apiUrl,json,money} from '../lib/api';
import {RichContent} from '../components/RichText';
import {approvalClientDescription} from '../../../shared/approvalPresentation.js';
import ProposalAcceptance from '../components/ProposalAcceptance';
import ApprovalComponents,{type ComponentDecisions} from '../components/ApprovalComponents';
import QuestionAnswer from '../components/QuestionAnswer';
export default function PublicLink(){const {kind,token}=useParams();return <PublicLinkContent key={kind+':'+token}/>;}
function PublicLinkContent(){
 const {kind,token}=useParams();
 const [record,setRecord]=useState<any>(null),[error,setError]=useState(''),[done,setDone]=useState(false),[busy,setBusy]=useState(false),[name,setName]=useState(''),[decision,setDecision]=useState('Aprovado'),[reason,setReason]=useState(''),[components,setComponents]=useState<ComponentDecisions>({}),[answers,setAnswers]=useState<Record<string,any>>({}),[submissionKey]=useState(()=>crypto.randomUUID());
 useEffect(()=>{api(`/public/${kind}/${token}`).then((value:any)=>{setRecord(value);setComponents(Object.fromEntries((value.snapshot?.components||[]).map((part:string)=>[part,{decision:'Aprovado',reason:''}])));}).catch(e=>setError(e.message));},[kind,token]);
 const reload=async()=>{const value=await api(`/public/${kind}/${token}`);setRecord(value);};
 if(record&&kind==='approval')return <PublicApproval key={record.decisionId||record.id} record={record} token={token!} onReload={reload}/>;
 if(record?.resource==='contracts')return <PublicExperience agency={record.agency} title="Contrato" print><header className="public-hero"><span className="public-eyebrow">CONSULTA DO CONTRATO</span><h1>{record.title}</h1><p>{record.clientName} · {record.status}</p></header><section className="public-content-panel"><RichContent value={record.contractText||record.scope}/><p>{money(record.amount||0)} · {record.cadence}</p>{record.sourceMode==='PDF'&&record.sourcePdfId&&<a className="btn primary" href={apiUrl('/public/share/'+token+'/document')} target="_blank" rel="noreferrer">Abrir PDF</a>}<p className="small muted">Esta página disponibiliza o documento para consulta. A assinatura é realizada separadamente.</p></section>{record.includeManual&&record.manualContent&&<section className="public-content-panel"><h2>{record.manualTitle}</h2><RichContent value={record.manualContent}/></section>}</PublicExperience>;
 if(record?.resource==='proposals')return <PublicProposal record={record} token={token!}/>;
 if(record?.resource==='scripts')return <PublicExperience agency={record.agency} title={record.kind==='Stories'?'Roteiro de Stories':'Roteiro de vídeo'} print><ScriptPresentation record={record}/><SharedDocumentReview token={token!} record={record}/></PublicExperience>;
 if(record?.resource==='editorialPlans')return <PublicExperience agency={record.agency} title="Planejamento editorial" print><PlanningPresentation record={record} reviewToken={token!}/><SharedDocumentReview token={token!} record={record}/></PublicExperience>;
 if(record?.resource==='serviceCatalog')return <PublicServiceCatalog record={record}/>;
 if(error&&!record)return <PublicExperience title="Conteúdo compartilhado"><section className="public-link-error"><h1>Conteúdo indisponível</h1><p role="alert">{error}</p><p>Peça à agência um link atualizado.</p><button className="btn" onClick={()=>{setError('');void reload().catch(e=>setError(e.message));}}>Tentar novamente</button></section></PublicExperience>;
 const send=async(fn:()=>Promise<any>)=>{setBusy(true);setError('');try{await fn();setDone(true);}catch(e){setError((e as Error).message);}finally{setBusy(false);}};
 const setAnswer=(id:string,value:any)=>setAnswers(current=>({...current,[id]:value}));
 return <PublicExperience agency={record?.agency} title="Conteúdo compartilhado"><article className="public-link-card public-content-panel">
  {error&&<p className="error" role="alert">{error}</p>}
  {done?<div className="empty"><CheckCircle2 size={40}/><h1>Resposta registrada</h1><p>Obrigado! A equipe já pode acompanhar sua resposta.</p></div>:!record?<p>{error?'Este conteúdo está indisponível.':'Carregando…'}</p>:kind==='approval'?<>
   <span className="eyebrow">REVISÃO · RODADA {record.round}</span><h1>{record.snapshot.title}</h1><div className="approval-preview">{approvalClientDescription(record.snapshot)&&<RichContent value={approvalClientDescription(record.snapshot)}/>}<ApprovalMedia files={record.snapshot.files} links={record.snapshot.links} url={id=>`/public/approval/${token}/files/${id}`}/>{record.snapshot.caption&&<><h2>Legenda</h2><RichContent value={record.snapshot.caption}/></>}</div>
   {record.status==='Pendente'?<form onSubmit={e=>{e.preventDefault();send(()=>api(`/public/approval/${token}`,json('POST',{name,...((record.snapshot.components||[]).length?{components}:{decision,reason})})));}}><label>Seu nome<input required minLength={2} value={name} onChange={e=>setName(e.target.value)}/></label>{record.snapshot.components?.length?<><p>Revise cada item individualmente.</p><ApprovalComponents names={record.snapshot.components} value={components} onChange={setComponents}/></>:<><ApprovalDecision value={decision} onChange={setDecision} disabled={busy}/><label>Justificativa<textarea required={decision!=='Aprovado'} value={reason} onChange={e=>setReason(e.target.value)}/></label></>}<p className="small muted">Esta é uma revisão de conteúdo por link. O nome informado identifica a resposta e não equivale a uma assinatura eletrônica.</p><button className="btn primary" disabled={busy}>Enviar decisão</button></form>:<p className="info-banner">Esta rodada já recebeu uma decisão: {record.status}.</p>}
  </>:record.resource==='strategies'?<><span className="eyebrow">CENTRAL ESTRATÉGICA</span><h1>{record.title}</h1>{[['overview','Visão geral'],['persona','Persona'],['moodboard','Moodboard e referências'],['xray','Raio-X do negócio'],['competitors','Concorrentes'],['positioning','Posicionamento'],['visualIdentity','Identidade visual'],['editorialLine','Linha editorial']].filter(([key])=>record[key]).map(([key,label])=><section key={key}><h2>{label}</h2><RichContent value={record[key]}/></section>)}</>:record.resource==='forms'?<><h1>{record.title}</h1><p className="muted">{record.description}</p><form onSubmit={e=>{e.preventDefault();send(()=>api(`/public/share/${token}/responses`,json('POST',{version:record.version,submissionKey,answers})));}}>{record.questions.map((question:any)=><label key={question.id} className="public-question">{question.title}{question.required?' *':''}<QuestionAnswer question={question} value={answers[question.id]} onChange={value=>setAnswer(question.id,value)}/></label>)}<button className="btn primary" disabled={busy}>{busy?'Enviando…':'Enviar respostas'}</button></form></>:<>
   {record.resource==='proposals'&&record.coverId&&<img src={apiUrl('/public/share/'+token+'/cover')} alt="Capa da proposta" width={400} height={360} loading="lazy" style={{width:'100%',maxHeight:360,objectFit:'cover',borderRadius:20,marginBottom:24}}/>}<span className="eyebrow">{record.resource==='proposals'?'PROPOSTA COMERCIAL':'SERVIÇO'}</span>
   <h1>{record.title}</h1>
   {record.description&&<p>{record.description}</p>}
   {record.resource==='proposals'&&<RichContent value={record.proposalText||undefined}/>}
   {record.items&&<table><thead><tr><th>Item</th><th>Qtd.</th><th>Valor</th></tr></thead><tbody>{record.items.map((item:any,index:number)=><tr key={index}><td><strong>{item.title}</strong>{item.cadence&&<p className="small muted">{item.cadence}</p>}{item.scope&&<RichContent value={item.scope}/>}</td><td>{item.quantity}</td><td>{money(item.quantity*item.price)}</td></tr>)}</tbody></table>}
   <h2>{money(record.amount??record.items?.reduce((sum:number,item:any)=>sum+item.quantity*item.price,0))}</h2>
   {record.cadence&&<p>{record.cadence}</p>}
   {record.inclusions?.map((item:string)=><p key={item}>✓ {item}</p>)}
   {record.terms&&<p>{record.terms}</p>}
   {record.resource==='proposals'&&<section aria-label="Condições comerciais"><h2>Pagamento</h2>{record.paymentCondition&&<p>{record.paymentCondition}</p>}{record.setupFee>0&&<p>Entrada: {money(record.setupFee)}</p>}{record.paymentMethods?.length>0&&<p>Formas: {record.paymentMethods.join(' · ')}</p>}{record.paymentSchedule?.length>0&&<table><thead><tr><th>Parcela</th><th>Vencimento</th><th>Valor</th></tr></thead><tbody>{record.paymentSchedule.map((p:any,i:number)=><tr key={i}><td>{i+1}</td><td>{p.dueDate.split('-').reverse().join('/')}</td><td>{money(p.amount)}</td></tr>)}</tbody></table>}{record.observations&&<><h2>Observações</h2><RichContent value={record.observations}/></>}</section>}
   <ProposalAcceptance record={record} token={token!}/>
  </>}
  </article></PublicExperience>;
}

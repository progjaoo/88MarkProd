import FinanceReports from './FinanceReports';
import {SelectMenu} from '../components/ReferenceUI';
import DatePicker from '../components/DatePicker';
import './FinanceRegisters.css';
import FinanceNavigation from '../components/FinanceNavigation';
import {Wallet} from 'lucide-react';
import {useEffect,useState} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {useData} from '../lib/data';
import {api,json,today,money,dateLabel} from '../lib/api';
import {parseCsv} from '../../../shared/csv.js';
import {Empty} from './ModulePage';
function parseOfx(text:string){
 const blocks=text.split(/<STMTTRN>/i).slice(1).map(part=>part.split(/<\/STMTTRN>|<STMTTRN>|<\/BANKTRANLIST>/i)[0]);
 const rows=blocks.map(block=>{
  const value=(tag:string)=>block.match(new RegExp(`<${tag}>([^<\\r\\n]+)`,'i'))?.[1]?.trim()||'';
  const rawDate=value('DTPOSTED').match(/^(\d{4})(\d{2})(\d{2})/);
  const amount=Number(value('TRNAMT'));
  if(!rawDate||!Number.isFinite(amount)||amount===0)return null;
  return {reference:value('FITID'),date:`${rawDate[1]}-${rawDate[2]}-${rawDate[3]}`,title:value('NAME')||value('MEMO')||value('TRNTYPE')||'Lançamento OFX',amount};
 }).filter(Boolean);
 if(!rows.length)throw new Error('O arquivo OFX não contém transações reconhecíveis.');
 if(rows.length>1000)throw new Error('Importe no máximo 1.000 transações por arquivo.');
 return rows;
}
export default function FinanceOperations(){
 const data=useData(),[params,setParams]=useSearchParams();const tab=['Relatórios','Conciliação','Transferência','Contas'].includes(params.get('aba')||'')?params.get('aba')!:'Relatórios';const setTab=(next:string)=>setParams(p=>{const out=new URLSearchParams(p);out.set('aba',next);return out;});const [account,setAccount]=useState(''),[bankLines,setBankLines]=useState<any[]>([]),[error,setError]=useState(''),[busy,setBusy]=useState(false),[transfer,setTransfer]=useState({from:'',to:'',amount:0,date:today(),description:'Transferência entre contas'}),[selected,setSelected]=useState<Record<string,string>>({});
 const load=async()=>setBankLines(await api('/finance/bank-imports'));
 // oxlint-disable-next-line react/set-state-in-effect -- Loads bank statement rows from the server on entering reconciliation.
 useEffect(()=>{if(tab==='Conciliação'&&data.canManage)load().catch(e=>setError(e.message));},[tab,data.canManage]);
 const run=async(fn:()=>Promise<any>)=>{setBusy(true);setError('');try{await fn();await data.refresh();if(tab==='Conciliação')await load();}catch(e){setError((e as Error).message);}finally{setBusy(false);}};
 if(!data.canManage)return <Empty title="Acesso de gestão necessário"/>;
 const reconcile=(line:any,patch:any)=>run(()=>data.run(()=>api('/finance/bank-imports/'+line.id+'/reconcile',json('POST',patch)),'Conciliação atualizada.'));
 const importStatement=(file:File)=>run(async()=>{
  const text=await file.text();
  const rows=file.name.toLowerCase().endsWith('.ofx')?parseOfx(text):parseCsv(text).map((x:any)=>({reference:x.referencia||'',date:x.data,title:x.descricao,amount:Number((x.valor||'').includes(',')?x.valor.replaceAll('.','').replace(',','.'):x.valor)}));
  const out=await api('/finance/bank-imports',json('POST',{accountId:account,rows}));
  data.toast(`${out.imported} linhas importadas.`);
 });
 return <section className="fin-workspace finance-operations"><header className="fin-heading"><h1><Wallet size={25}/>Financeiro</h1><FinanceNavigation area={tab}/></header><div className="tabs">{['Relatórios','Contas','Transferência','Conciliação'].map(s=><button key={s} aria-pressed={tab===s} onClick={()=>{setTab(s);setError('');}}>{s}</button>)}</div>{error&&<p className="error" role="alert">{error}</p>}
 {tab==='Relatórios'&&<FinanceReports embedded/>}
 {tab==='Contas'&&<><Link className="btn" to="/app/contas">Gerenciar contas</Link><div className="record-grid" style={{marginTop:20}}>{data.records.accounts.map(a=>{const income=data.records.transactions.filter(x=>x.accountId===a.id&&x.status==='Pago').reduce((n,x)=>n+(x.type==='Receita'?x.amount:-x.amount),0);return <div className="card" key={a.id}><span className="status">{a.status}</span><h2 style={{marginTop:15}}>{a.title}</h2><p className="tool-result">{money((a.openingBalance||0)+income)}</p><p className="small muted">Saldo inicial + receitas recebidas − despesas pagas, incluindo transferências.</p></div>;})}</div></>}
 {tab==='Transferência'&&<form className="card" onSubmit={e=>{e.preventDefault();const operationId=crypto.randomUUID();run(async()=>{await data.run(()=>api('/finance/transfer',json('POST',{...transfer,operationId})),'Transferência registrada nas duas contas.');setTransfer({...transfer,amount:0});});}}><div className="form-grid">{['from','to'].map(key=><label key={key}>{key==='from'?'Conta de origem':'Conta de destino'}<SelectMenu label={key==='from'?'Conta de origem':'Conta de destino'} value={String(transfer[key as keyof typeof transfer])} onChange={next=>setTransfer({...transfer,[key]:next})} options={[{value:'',label:'Selecionar'},...data.records.accounts.filter(a=>a.status==='Ativa').map(a=>({value:a.id,label:a.title}))]}/></label>)}<label>Valor<input required type="number" min="0.01" step="0.01" value={transfer.amount||''} onChange={e=>setTransfer({...transfer,amount:Number(e.target.value)})}/></label><label>Data<DatePicker label="Data da transferência" value={transfer.date} onChange={next=>setTransfer({...transfer,date:next})}/></label><label>Descrição<input required value={transfer.description} onChange={e=>setTransfer({...transfer,description:e.target.value})}/></label></div><button className="btn primary" style={{marginTop:20}} disabled={busy}>Registrar transferência</button></form>}
 {tab==='Conciliação'&&<><section className="card"><h2>Importar extrato CSV ou OFX</h2><p className="small muted">CSV: colunas referencia;data;descricao;valor (data AAAA-MM-DD e valor positivo para entrada ou negativo para saída). OFX padrão também é reconhecido. Linhas repetidas não são importadas duas vezes.</p><label>Conta do extrato<SelectMenu label="Conta do extrato" value={account} onChange={setAccount} options={[{value:'',label:'Selecionar'},...data.records.accounts.map(a=>({value:a.id,label:a.title}))]}/></label><label style={{marginTop:15}}>Arquivo CSV/OFX<input type="file" accept=".csv,.ofx,text/csv,application/x-ofx,application/ofx" disabled={!account||busy} onChange={e=>{const file=e.target.files?.[0];if(file)importStatement(file);e.target.value='';}}/></label></section><div className="table-wrap card" style={{marginTop:20}}><table><thead><tr><th>Data</th><th>Descrição</th><th>Valor</th><th>Conciliação</th></tr></thead><tbody>{bankLines.filter(l=>!account||l.account_id===account).map(line=><tr key={line.id}><td>{dateLabel(typeof line.date==='string'?line.date.slice(0,10):line.date)}</td><td>{line.title}</td><td>{money(Number(line.amount))}</td><td>{line.transaction_id||line.ignored?<div className="row"><span className="status">{line.ignored?'Ignorada':'Conciliada'}</span><button className="btn" disabled={busy} onClick={()=>reconcile(line,{undo:true})}>Desfazer</button></div>:<><SelectMenu label={'Associar '+line.title} value={selected[line.id]||''} onChange={next=>setSelected({...selected,[line.id]:next})} options={[{value:'',label:'Selecionar lançamento'},...data.records.transactions.filter(x=>x.accountId===line.account_id&&Math.round(x.amount*100)===Math.round(Math.abs(Number(line.amount))*100)).map(x=>({value:x.id,label:x.title}))]}/><div className="row" style={{marginTop:8}}><button className="btn" disabled={busy||!selected[line.id]} onClick={()=>reconcile(line,{transactionId:selected[line.id]})}>Associar</button><button className="btn" disabled={busy} onClick={()=>reconcile(line,{create:true})}>Criar lançamento</button><button className="btn" disabled={busy} onClick={()=>reconcile(line,{ignore:true})}>Ignorar</button></div></>}</td></tr>)}</tbody></table>{!bankLines.length&&<Empty title="Nenhum extrato importado"/>}</div></>}
 </section>;
}

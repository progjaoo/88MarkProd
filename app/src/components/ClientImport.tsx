import {useState} from 'react';
import {Download,Upload} from 'lucide-react';
import Modal from './Modal';
import {useData} from '../lib/data';
import {api,json,today} from '../lib/api';
import {parseCsv} from '../../../shared/csv.js';

// Importar clientes no desenho da referência: modelo para baixar, CSV ou células coladas do Excel,
// conferência antes de gravar e importação pela rota /import/clients (duplicados são ignorados no servidor).
const columns=['Nome','CNPJ/CPF','E-mail','Telefone','Contato','Mensalidade','Dia de cobrança','Cliente desde','Status','Endereço','Observações'];
const rules:[string,string,boolean?][]=[
 ['Nome','Nome do cliente ou razão social, de 2 a 200 letras.',true],
 ['CNPJ/CPF','Só números ou com pontuação. Conferimos a quantidade de dígitos. No Excel, formate a coluna como Texto para não perder zeros.'],
 ['E-mail','Um e-mail. Com mais de um, usamos o primeiro.'],
 ['Telefone','Com DDD, fixo ou celular. Aceitamos +55 e pontuação.'],
 ['Contato','Nome da pessoa que fala com a agência.'],
 ['Mensalidade','Em reais: 1500, 1.500,00 ou R$ 1.500,00. Vazio = 0.'],
 ['Dia de cobrança','Dia do mês, de 1 a 28. Vazio = dia 5. Dia 29 a 31 vira 28.'],
 ['Cliente desde','Data no formato dd/mm/aaaa. Vazio = hoje.'],
 ['Status','Ativo, Pausado, Inativo ou Arquivado. Vazio = Ativo.'],
 ['Endereço','Endereço completo em uma célula, até 400 caracteres.'],
 ['Observações','Texto livre, até 2.000 caracteres.']
];
const key=(v:string)=>v.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]/g,'');
const field:Record<string,string>={nome:'title',cnpjcpf:'document',documento:'document',cnpj:'document',cpf:'document',email:'email',telefone:'phone',contato:'contact',mensalidade:'monthlyFee',diadecobranca:'billingDay',clientedesde:'since',status:'status',endereco:'address',observacoes:'notes'};
type Row={line:number;data:Record<string,any>;problems:string[]};
function readSheet(text:string):Record<string,string>[]{
 const clean=text.replace(/^﻿/,'').trim();if(!clean)throw new Error('Cole as células ou envie um CSV.');
 if(!clean.split(/\r?\n/,1)[0].includes('\t'))return parseCsv(clean);
 const lines=clean.split(/\r?\n/).filter(l=>l.trim());if(lines.length<2)throw new Error('A planilha precisa do cabeçalho e de ao menos uma linha.');
 const head=lines[0].split('\t').map(h=>h.trim());
 return lines.slice(1).map(l=>{const cells=l.split('\t');return Object.fromEntries(head.map((h,i)=>[h,(cells[i]||'').trim()]));});
}
function toRows(sheet:Record<string,string>[]):Row[]{
 return sheet.map((raw,i)=>{
  const data:Record<string,any>={},problems:string[]=[];
  for(const [h,v] of Object.entries(raw)){const target=field[key(h)];if(target&&v!=='')data[target]=v;}
  const title=String(data.title||'').trim();if(title.length<2||title.length>200)problems.push('Nome deve ter de 2 a 200 letras');data.title=title;
  if(data.document){const digits=String(data.document).replace(/\D/g,'');if(![11,14].includes(digits.length))problems.push('CNPJ/CPF com quantidade de dígitos inválida');data.document=digits;}
  if(data.email){const first=String(data.email).split(/[;,\s]+/).find(Boolean)||'';if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(first))problems.push('E-mail inválido');data.email=first.toLowerCase();}
  if(data.phone&&String(data.phone).replace(/\D/g,'').length<10)problems.push('Telefone sem DDD');
  const fee=String(data.monthlyFee||'0').replace(/R\$|\s/g,'');const feeNumber=Number(fee.includes(',')?fee.replace(/\./g,'').replace(',','.'):fee);
  if(!Number.isFinite(feeNumber)||feeNumber<0)problems.push('Mensalidade inválida');data.monthlyFee=Number.isFinite(feeNumber)?feeNumber:0;
  const dayNumber=data.billingDay?Number(String(data.billingDay).replace(/\D/g,'')):5;if(!Number.isInteger(dayNumber)||dayNumber<1)problems.push('Dia de cobrança inválido');data.billingDay=Math.min(Math.max(dayNumber||5,1),28);
  if(data.since){const m=String(data.since).match(/^(\d{2})\/(\d{2})\/(\d{4})$/);if(!m)problems.push('Cliente desde fora do formato dd/mm/aaaa');else data.since=`${m[3]}-${m[2]}-${m[1]}`;}else data.since=today();
  const status=String(data.status||'Ativo');const known=['Ativo','Pausado','Inativo','Arquivado'].find(s=>key(s)===key(status));if(!known)problems.push('Status desconhecido');data.status=known||'Ativo';
  if(data.address&&String(data.address).length>400)problems.push('Endereço acima de 400 caracteres');
  if(data.notes&&String(data.notes).length>2000)problems.push('Observações acima de 2.000 caracteres');
  return {line:i+2,data,problems};
 });
}
export default function ClientImport(){
 const data=useData(),[open,setOpen]=useState(false),[text,setText]=useState(''),[rows,setRows]=useState<Row[]|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const close=()=>{if(busy)return;setOpen(false);setRows(null);setText('');setError('');};
 const template=()=>{const csv='﻿'+columns.join(';')+'\n'+['Padaria Exemplo','','contato@padaria.com.br','(11) 99999-0000','Ana','1.500,00','5','01/02/2026','Ativo','',''].join(';')+'\n';const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='modelo-importar-clientes.csv';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 const check=(source=text)=>{setError('');try{const list=toRows(readSheet(source));if(list.length>1000)throw new Error('Importe até 1.000 clientes por vez.');setRows(list);}catch(e){setRows(null);setError((e as Error).message);}};
 const valid=(rows||[]).filter(r=>!r.problems.length),invalid=(rows||[]).filter(r=>r.problems.length);
 const save=async()=>{setBusy(true);setError('');try{const out=await data.run(()=>api<{imported:number;skipped:number}>('/import/clients',json('POST',{rows:valid.map(r=>r.data),duplicates:'skip'})),'');data.toast(`${out.imported} clientes importados; ${out.skipped} já existiam e foram ignorados.`);setOpen(false);setRows(null);setText('');}catch(e){setError((e as Error).message);}finally{setBusy(false);}};
 return <><button type="button" className="btn" onClick={()=>setOpen(true)}><Upload size={15}/>Importar clientes</button>
  {open&&<Modal title="Importar clientes" className="client-import-modal" onClose={close}>
   <div className="ref-modal-body client-import-body">
    {!rows?<>
     <p className="client-import-intro">Baixe o modelo, preencha uma linha por cliente e envie. Só o Nome é obrigatório. Antes de gravar, mostramos o que vai entrar e o que tem problema; clientes que já existem são ignorados.</p>
     <div className="client-import-actions"><button type="button" className="btn" onClick={template}><Download size={13}/>Baixar modelo</button><label className="btn client-import-file"><Upload size={13}/>Enviar CSV preenchido<input type="file" accept=".csv,text/csv" onChange={async e=>{const file=e.target.files?.[0];e.target.value='';if(!file)return;const content=await file.text();setText(content);check(content);}}/></label></div>
     <details className="client-import-help"><summary>Como preencher cada coluna</summary><ul>{rules.map(([name,rule,required])=><li key={name}><strong>{name}{required&&' (obrigatório)'}</strong>: {rule}</li>)}<li>Pelo Excel: copie as células, com o cabeçalho, e cole no campo abaixo. Ou salve como CSV.</li></ul></details>
     <textarea className="client-import-paste" aria-label="Planilha colada" rows={6} value={text} onChange={e=>setText(e.target.value)} placeholder={'Cole aqui as células do Excel ou envie o CSV.\nNome\tCNPJ/CPF\tE-mail\tTelefone\nPadaria Exemplo\t\tcontato@padaria.com.br\t(11) 99999-0000'}/>
    </>:<>
     <p className="client-import-intro"><strong>{valid.length}</strong> {valid.length===1?'cliente vai':'clientes vão'} entrar{invalid.length?<>; <strong>{invalid.length}</strong> {invalid.length===1?'linha tem':'linhas têm'} problema e {invalid.length===1?'fica':'ficam'} de fora</>:''}.</p>
     {valid.length>0&&<div className="table-wrap client-import-preview"><table><thead><tr><th>Linha</th><th>Nome</th><th>E-mail</th><th>Telefone</th><th>Status</th></tr></thead><tbody>{valid.slice(0,8).map(r=><tr key={r.line}><td>{r.line}</td><td>{r.data.title}</td><td>{r.data.email||'—'}</td><td>{r.data.phone||'—'}</td><td>{r.data.status}</td></tr>)}</tbody></table>{valid.length>8&&<p className="small muted">E mais {valid.length-8}.</p>}</div>}
     {invalid.length>0&&<ul className="client-import-problems">{invalid.slice(0,20).map(r=><li key={r.line}>Linha {r.line}{r.data.title?` (${r.data.title})`:''}: {r.problems.join('; ')}.</li>)}</ul>}
    </>}
    {error&&<p className="error" role="alert">{error}</p>}
   </div>
   <footer className="ref-modal-footer">{rows?<><button type="button" className="btn" disabled={busy} onClick={()=>setRows(null)}>Voltar</button><button type="button" className="btn primary" disabled={busy||!valid.length} onClick={()=>void save()}>{busy?'Importando…':`Importar ${valid.length} ${valid.length===1?'cliente':'clientes'}`}</button></>:<button type="button" className="btn primary" disabled={!text.trim()} onClick={()=>check()}>Conferir planilha</button>}</footer>
  </Modal>}
 </>;
}

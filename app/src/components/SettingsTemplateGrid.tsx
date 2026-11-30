import {useState} from 'react';
import {Link} from 'react-router-dom';
import {FileText,PenLine,Trash2,Plus,Sparkles} from 'lucide-react';
import {useData} from '../lib/data';
import {api,json} from '../lib/api';
import {useAuth} from '../lib/session';
import ConfirmAction from './ConfirmAction';
const day=(s?:string)=>s?new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short'}).format(new Date(s.length===10?s+'T12:00:00-03:00':s)):'—';

// Grade de modelos de contrato/proposta nas Configurações, no mesmo desenho da referência:
// card branco de raio 28, ícone em bloco de 40 px, título, data e rodapé com Editar e Excluir.
export default function SettingsTemplateGrid({kind}:{kind:'Contratos'|'Propostas'}){
 const data=useData(),{user}=useAuth(),[deleting,setDeleting]=useState<any>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const contracts=kind==='Contratos',resource=contracts?'contractTemplates':'proposalTemplates';
 const items=[...(contracts?data.records.contractTemplates:data.records.proposalTemplates)].sort((a:any,b:any)=>Number(!!b.isDefault)-Number(!!a.isDefault));
 const href=(id?:string)=>'/app/'+(contracts?'modelos-de-contrato'+(id?'?item='+id:''):'modelos-de-proposta'+(id?'/'+id:''));
 const canEdit=data.canEditResource(resource);
 const seed=async()=>{setBusy(true);setError('');try{const out=await api<{created:number}>(contracts?'/contracts/templates/seed':'/proposals/templates/seed',json('POST'));await data.refresh();data.toast(`${out.created} modelos adicionados; personalize o conteúdo antes de usar.`);}catch(e){setError((e as Error).message);}finally{setBusy(false);}};
 const agency=data.settings.agency||{},missing=contracts&&user?.role==='admin'?[['document','CNPJ'],['address','endereço'],['email','e-mail'],['phone','telefone'],['pixKey','chave PIX']].filter(([key])=>!String((agency as any)[key]||'').trim()).map(([,label])=>label):[];
 return <section className="settings-model-panel">
  <header className="settings-model-toolbar"><h2 className="sr-only">Modelos de {kind.toLowerCase()}</h2>{canEdit&&<Link className="btn primary settings-model-new" to={href()}><Plus size={15}/>Novo modelo</Link>}</header>
  {missing.length>0&&<p className="settings-model-warning"><strong>Dados da agência incompletos:</strong> falta cadastrar {missing.join(', ')}. Esses dados entram como CONTRATADA em todos os contratos e, sem eles, o contrato sai com lacunas. <Link to="/app/configuracoes?aba=Ag%C3%AAncia">Completar agora</Link></p>}
  {error&&<p className="error" role="alert">{error}</p>}
  {items.length?<div className="settings-model-grid">{items.map((t:any)=><article key={t.id} className="settings-model-card">
   <Link className="settings-model-main" to={href(t.id)}><span className="settings-model-icon" aria-hidden="true"><FileText size={18}/></span><span className="settings-model-text"><strong>{t.isDefault&&<em>Padrão</em>}{t.title}</strong><small>Atualizado em {day(t.updatedAt)}</small></span></Link>
   <footer><Link className="settings-model-edit" to={href(t.id)}><PenLine size={12}/>Editar</Link>{canEdit&&<button type="button" className="settings-model-delete" aria-label={'Excluir o modelo '+t.title} onClick={()=>setDeleting(t)}><Trash2 size={13}/></button>}</footer>
  </article>)}</div>:<div className="settings-model-empty"><span className="settings-model-icon" aria-hidden="true"><FileText size={18}/></span><strong>Nenhum modelo de {contracts?'contrato':'proposta'} ainda</strong>{canEdit&&<button type="button" className="btn" disabled={busy} onClick={()=>void seed()}><Sparkles size={14}/>{busy?'Adicionando…':'Adicionar modelos prontos'}</button>}</div>}
  {deleting&&<ConfirmAction title="Excluir modelo" message={'Excluir “'+deleting.title+'”? '+(contracts?'Contratos':'Propostas')+' existentes preservam seu conteúdo.'} confirmLabel="Excluir" onClose={()=>setDeleting(null)} onConfirm={async()=>{await data.remove(resource,deleting);setDeleting(null);}}/>}
 </section>;
}

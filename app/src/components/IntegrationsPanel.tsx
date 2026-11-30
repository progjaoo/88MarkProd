import {useState} from 'react';
import {Search,Plug,Share2,Mail,PenTool,MessageCircle,CreditCard} from 'lucide-react';
import GoogleConnections from './GoogleConnections';
import {SelectMenu} from './ReferenceUI';

// Integrações no desenho da referência: busca, filtro por categoria e grupos de cards.
const external=[
 {name:'Redes sociais',desc:'Publicação, contas e métricas',icon:Share2},
 {name:'Resend',desc:'Convites para o portal e recuperação de senha por e-mail',icon:Mail},
 {name:'Assinatura eletrônica',desc:'Validação pelo serviço de assinatura',icon:PenTool},
 {name:'WhatsApp',desc:'Atendimento externo',icon:MessageCircle},
 {name:'Pagamentos',desc:'Cobrança e conciliação automática',icon:CreditCard}
];
export default function IntegrationsPanel({mailConfigured}:{mailConfigured:boolean|null}){
 const [query,setQuery]=useState(''),[category,setCategory]=useState('');
 const term=query.trim().toLocaleLowerCase('pt-BR');
 const rows=external.filter(x=>!term||(x.name+' '+x.desc).toLocaleLowerCase('pt-BR').includes(term));
 const googleHits=['Google Agenda Consulte seus compromissos e envie atividades da sua agenda.','Google Drive Selecione arquivos do seu Drive para compartilhar como links.'].filter(x=>!term||x.toLocaleLowerCase('pt-BR').includes(term)).length;
 const status=(name:string)=>name==='Resend'?(mailConfigured===null?['Consultando…',false]:mailConfigured?['Configurado',true]:['Configuração pendente',false]):['Não configurado',false];
 return <div className="integrations-panel">
  <h2 className="sr-only">Integrações</h2>
  <div className="integrations-toolbar">
   <label className="integrations-search"><Search size={15} aria-hidden="true"/><input type="search" aria-label="Buscar integração" placeholder="Buscar integração" value={query} onChange={e=>setQuery(e.target.value)}/></label>
   <SelectMenu label="Categoria de integração" value={category} onChange={setCategory} options={[{value:'',label:`Todas (${2+external.length})`},{value:'google',label:'Google (2)'},{value:'external',label:`Conexões externas (${external.length})`}]} className="integrations-category"/>
  </div>
  {category!=='external'&&<GoogleConnections query={query}/>}
  {category!=='google'&&rows.length>0&&<section className="integration-group" aria-label="Conexões externas">
   <h2><span className="integration-group-icon" aria-hidden="true"><Plug size={14}/></span>Conexões externas<small>{rows.length}</small></h2>
   <p className="integration-note">Indica se o transporte está preparado no servidor. O aceite do provedor é confirmado no envio.</p>
   <div className="integration-grid">{rows.map(({name,desc,icon:Icon})=>{const [label,on]=status(name);return <article className="integration-card" key={name}>
    <header><span className="integration-card-icon" aria-hidden="true"><Icon size={20}/></span><span className={'integration-chip'+(on?' is-on':'')}>{label}</span></header>
    <h3>{name}</h3><p>{desc}</p>
   </article>;})}</div>
  </section>}
  {((category==='google'?0:rows.length)+(category==='external'?0:googleHits))===0&&<p className="integration-empty">Nenhuma integração encontrada.</p>}
 </div>;
}

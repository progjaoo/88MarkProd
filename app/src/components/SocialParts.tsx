import {useState} from 'react';
import {Link2,Plus,CalendarDays,Layers,BarChart3,List,Calendar,LayoutGrid,Images,Camera,PlaySquare,AtSign} from 'lucide-react';
import Modal from './Modal';
import {SelectMenu} from './ReferenceUI';
import {useData,type Item} from '../lib/data';
import './SocialParts.css';

// Social no desenho da referência. A conexão de contas, a publicação e a coleta de métricas
// dependem dos provedores; por isso os passos de conexão explicam o que falta em vez de simular um vínculo.
const providerNetworks=[['Instagram',Camera],['Facebook',AtSign],['LinkedIn',AtSign],['YouTube',PlaySquare]] as const;
export function SocialAccountActions({canEdit}:{canEdit:boolean}){
 const data=useData(),[open,setOpen]=useState<''|'contas'|'nova'>(''),[client,setClient]=useState('');
 return <><button type="button" className="btn social-accounts" onClick={()=>setOpen('contas')}><Link2 size={14}/>Contas</button>{canEdit&&<button type="button" className="btn primary" onClick={()=>setOpen('nova')}><Plus size={14}/>Adicionar nova conta</button>}
  {open==='contas'&&<Modal title="Contas conectadas" className="social-connect-modal" onClose={()=>setOpen('')}><div className="ref-modal-body"><div className="social-connect-empty"><p>Nenhuma conta conectada</p><small>A conexão com Instagram, Facebook, LinkedIn e YouTube fica disponível depois que os provedores forem configurados no servidor. Até lá, o planejamento das publicações fica salvo aqui.</small></div></div><footer className="ref-modal-footer"><button type="button" className="btn" onClick={()=>setOpen('')}>Fechar</button></footer></Modal>}
  {open==='nova'&&<Modal title="Conectar uma conta" className="social-connect-modal" onClose={()=>setOpen('')}><div className="ref-modal-body social-connect-steps">
   <section><h3><span>1</span>Cliente</h3><label>Cliente<SelectMenu label="Cliente" searchable placeholder="Selecione o cliente" value={client} onChange={setClient} options={data.records.clients.map(c=>({value:c.id,label:c.title}))}/></label></section>
   <section><h3><span>2</span>Onde conectar</h3><div className="social-connect-networks">{providerNetworks.map(([name,Icon])=><button type="button" key={name} disabled title="Disponível após configurar o provedor"><Icon size={16}/>{name}</button>)}</div><small className="post-field-hint">A conexão depende da configuração dos provedores no servidor. Nada é enviado para as redes por esta tela.</small></section>
  </div><footer className="ref-modal-footer"><button type="button" className="btn" onClick={()=>setOpen('')}>Cancelar</button></footer></Modal>}
 </>;
}
export type SocialSection='Agendamentos'|'Agendados'|'Métricas';
export const socialSectionRows=(rows:Item[],section:SocialSection)=>section==='Agendados'?rows.filter(r=>r.status==='Pronto para conexão'):section==='Métricas'?rows.filter(r=>r.status==='Publicado'):rows.filter(r=>r.status!=='Cancelado'&&r.status!=='Publicado');
export function SocialToolbar({section,onSection,network,onNetwork,format,onFormat,view,onView,canEdit,onNew}:{section:SocialSection;onSection:(s:SocialSection)=>void;network:string;onNetwork:(v:string)=>void;format:string;onFormat:(v:string)=>void;view:string;onView:(v:string)=>void;canEdit:boolean;onNew:()=>void}){
 return <div className="social-toolbar">
  <nav className="social-seg" aria-label="Seções do Social">{([['Agendamentos',CalendarDays],['Agendados',Layers],['Métricas',BarChart3]] as const).map(([name,Icon])=><button type="button" key={name} aria-pressed={section===name} onClick={()=>onSection(name)}><Icon size={14}/>{name}</button>)}</nav>
  <SelectMenu label="Filtrar por rede social" className="social-filter" value={network} onChange={onNetwork} options={[{value:'',label:'Toda rede'},...['Instagram','Facebook','LinkedIn','YouTube'].map(n=>({value:n,label:n}))]}/>
  <SelectMenu label="Imagens" className="social-filter is-icon" value={format} onChange={onFormat} options={[{value:'',label:'Todos os formatos',icon:<Images size={14}/>},...['Feed','Reels','Story','Automático'].map(n=>({value:n,label:n}))]}/>
  {section!=='Métricas'&&<div className="social-seg is-icons" role="group" aria-label="Visualização">{([['list','Lista',List],['calendar','Calendário',Calendar],['board','Quadro',LayoutGrid]] as const).map(([key,label,Icon])=><button type="button" key={key} aria-label={label} title={label} aria-pressed={view===key} onClick={()=>onView(key)}><Icon size={15}/></button>)}</div>}
  {canEdit&&<button type="button" className="btn primary social-new" onClick={onNew}><Plus size={14}/>Novo</button>}
 </div>;
}
export function SocialMetrics({rows}:{rows:Item[]}){
 const sum=(key:string)=>rows.reduce((total,r)=>total+Number(r[key]||0),0);
 if(!rows.length)return <div className="social-empty"><span aria-hidden="true"><BarChart3 size={18}/></span><p>Nenhuma métrica ainda</p><small>Os resultados aparecem aqui quando uma publicação marcada como Publicado tiver alcance, curtidas ou outros números registrados.</small></div>;
 return <div className="social-metrics"><div className="social-metric-cards">{[['Alcance','reach'],['Impressões','impressions'],['Curtidas','likes'],['Comentários','comments'],['Salvamentos','saves'],['Cliques no link','linkClicks']].map(([label,key])=><div key={key}><small>{label}</small><strong>{sum(key).toLocaleString('pt-BR')}</strong></div>)}</div>
  <div className="table-wrap"><table><thead><tr><th>Publicação</th><th>Data</th><th>Alcance</th><th>Curtidas</th><th>Comentários</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td>{r.title}</td><td>{r.publishedDate?new Date(r.publishedDate+'T12:00:00').toLocaleDateString('pt-BR'):'—'}</td><td>{Number(r.reach||0).toLocaleString('pt-BR')}</td><td>{Number(r.likes||0).toLocaleString('pt-BR')}</td><td>{Number(r.comments||0).toLocaleString('pt-BR')}</td></tr>)}</tbody></table></div></div>;
}
export function SocialEmpty({section}:{section:SocialSection}){
 return <div className="social-empty"><span aria-hidden="true"><CalendarDays size={18}/></span><p>{section==='Agendados'?'Nenhuma publicação pronta para agendar':'Nenhuma publicação agendada'}</p></div>;
}

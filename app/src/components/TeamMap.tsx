import {Building2,FolderKanban,Layers,UserRound,Users} from 'lucide-react';
import type {ReactNode} from 'react';
import {useData} from '../lib/data';
import {useWorkspaceSettingValue} from './teamStructureValue';
import './TeamStructure.css';

type Row={label:string;value:number;color?:string;hint?:string};
function Panel({icon,title,subtitle,total,rows,empty,footer}:{icon:ReactNode;title:string;subtitle:string;total:number;rows:Row[];empty:string;footer?:ReactNode}){
 return <section className="team-map-panel" aria-label={title}>
  <header><span className="team-map-icon" aria-hidden="true">{icon}</span><span><h3>{title}</h3><small>{subtitle}</small></span><strong className="team-map-total">{total}</strong></header>
  {rows.length?<ul>{rows.map(row=><li key={row.label}><i style={{background:row.color||'var(--muted)'}} aria-hidden="true"/><span><strong>{row.label}</strong>{row.hint&&<small>{row.hint}</small>}</span><b>{row.value}</b></li>)}</ul>:<p className="team-map-empty">{empty}</p>}
  {footer}
 </section>;
}
// Equipe → Mapa: indicadores e painéis calculados a partir dos cadastros reais.
export default function TeamMap(){
 const data=useData(),structure=useWorkspaceSettingValue();
 const people=data.users.filter(u=>u.active),departments=structure?.departments||[];
 const squads=data.records.squads||[],clients=data.records.clients||[],projects=data.records.projects||[];
 const plural=(n:number,one:string,many:string)=>n+' '+(n===1?one:many);
 const withoutDept=people.filter(u=>!u.department||!departments.some((d:any)=>d.name===u.department)).length;
 const withoutSquad=clients.filter(c=>c.status==='Ativo'&&!squads.some(s=>(s.clientIds||[]).includes(c.id))).length;
 const clientRows=[['Ativo','Ativos','#30a46c'],['Pausado','Pausados','#e2b203'],['Inativo','Inativos','#e5484d'],['Arquivado','Arquivados','#8b8b94']].map(([status,label,color])=>({label,color,value:clients.filter(c=>c.status===status).length}));
 const projectRows=[[['Planejado','Em andamento','Revisão','Pausado'],'Em aberto','#e2b203'],[['Concluído'],'Concluídos','#30a46c'],[['Cancelado'],'Cancelados','#e5484d']].map(([statuses,label,color]:any)=>({label,color,value:projects.filter(p=>statuses.includes(p.status)).length}));
 const kpis:[ReactNode,number,string][]=[[<Building2 size={16}/>,departments.length,'Setores'],[<Layers size={16}/>,squads.length,'Squads'],[<Users size={16}/>,clients.filter(c=>c.status==='Ativo').length,'Clientes ativos'],[<FolderKanban size={16}/>,projects.filter(p=>p.status==='Em andamento').length,'Projetos em andamento'],[<UserRound size={16}/>,people.length,'Pessoas ativas']];
 return <div className="team-map">
  <div className="team-map-kpis" role="list" aria-label="Resumo da equipe">{kpis.map(([icon,value,label])=><div role="listitem" key={label} className="team-map-kpi"><span className="team-map-icon" aria-hidden="true">{icon}</span><span><strong>{value}</strong><small>{label}</small></span></div>)}</div>
  <div className="team-map-grid">
   <Panel icon={<Building2 size={16}/>} title="Setores" subtitle="Pessoas em cada setor" total={departments.length} empty="Nenhum setor criado ainda."
    rows={departments.map((d:any)=>{const n=people.filter(u=>u.department===d.name).length;return {label:d.name,color:d.color,value:n,hint:plural(n,'pessoa','pessoas')};})}
    footer={withoutDept>0&&<p className="team-map-flag"><span>Pessoas sem setor</span><b>{withoutDept}</b></p>}/>
   <Panel icon={<Layers size={16}/>} title="Squads" subtitle="Clientes em cada squad" total={squads.length} empty="Nenhum squad criado ainda."
    rows={squads.map(s=>({label:s.title,value:(s.clientIds||[]).length,hint:plural((s.members||[]).length,'pessoa','pessoas')}))}/>
   <Panel icon={<Users size={16}/>} title="Clientes" subtitle="Por situação" total={clients.length} empty="Nenhum cliente cadastrado." rows={clientRows}
    footer={withoutSquad>0&&<p className="team-map-flag"><span>Ativos sem squad</span><b>{withoutSquad}</b></p>}/>
   <Panel icon={<FolderKanban size={16}/>} title="Projetos" subtitle="Por situação" total={projects.length} empty="Nenhum projeto cadastrado." rows={projectRows}/>
  </div>
 </div>;
}

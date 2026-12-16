import {useEffect,useRef,useState} from 'react';
import {Link,useLocation} from 'react-router-dom';
import {Home,Layers,CalendarDays,MessageSquare,NotebookPen,FolderOpen,BarChart3,FileText,UserRound,ClipboardCheck,ChevronLeft,ChevronRight} from 'lucide-react';
export function PortalAgency({record}:{record:any}){
 const light=record.agencyBrand?.horizontalLight||record.agencyLogo,dark=record.agencyBrand?.horizontalDark||light;
 return <Link className="portal-agency" aria-label="Início do portal" to="/portal">{light?<><img className="portal-logo-light" src={light} alt={record.agencyName||'88MarkPro'} width={184} height={40} loading="lazy"/><img className="portal-logo-dark" src={dark} alt={record.agencyName||'88MarkPro'} width={184} height={40} loading="lazy"/></>:<><span className="portal-avatar">{(record.agencyName||'M').slice(0,1)}</span><strong>{record.agencyName||'88MarkPro'}</strong></>}</Link>;
}
const entries=[
 {path:'',label:'Início',group:0,Icon:Home},
 {path:'andamento',label:'Em andamento',group:0,area:'andamento',Icon:Layers},
 {path:'aprovacoes',label:'Aprovações',group:0,area:'aprovações',aliases:['revisao','aprovados'],Icon:ClipboardCheck},
 {path:'calendario',label:'Calendário',group:0,area:'agenda',aliases:['stories'],Icon:CalendarDays},
 {path:'mensagens',label:'Mensagens',group:1,area:'mensagens',Icon:MessageSquare},
 {path:'anotacoes',label:'Anotações',group:1,area:'anotações',Icon:NotebookPen},
 {path:'arquivos',label:'Arquivos',group:1,Icon:FolderOpen},
 {path:'metricas',label:'Resultados',group:2,area:'métricas',aliases:['relatorios'],Icon:BarChart3},
 {path:'servicos',label:'Contrato',group:2,area:'serviços',aliases:['faturas'],Icon:FileText},
 {path:'conta',label:'Conta',group:2,aliases:['acessos','credenciais'],Icon:UserRound}
];
export default function PortalNavigation({areas,record}:{areas:string[];record:any}){
 const {pathname}=useLocation(),segment=pathname.split('/')[2]||'',ref=useRef<HTMLElement>(null),[overflow,setOverflow]=useState({left:false,right:false});
 const offered=[...areas,...(record.lockedAreas||[])],areaKey=offered.join('|');
 const visible=entries.filter(e=>e.path==='servicos'?offered.some(a=>['serviços','faturas'].includes(a)):e.path==='metricas'?areas.some(a=>['métricas','relatórios'].includes(a)):!e.area||areas.includes(e.area)).map(e=>e.path==='servicos'&&!offered.includes('serviços')?{...e,path:'faturas',label:'Faturas',aliases:['servicos']}:e.path==='metricas'&&!areas.includes('métricas')?{...e,path:'relatorios',aliases:['metricas']}:e);
 useEffect(()=>{const nav=ref.current;if(!nav)return;const update=()=>setOverflow({left:nav.scrollLeft>2,right:nav.scrollLeft+nav.clientWidth<nav.scrollWidth-2});const observer=new ResizeObserver(update);observer.observe(nav);nav.addEventListener('scroll',update,{passive:true});update();return()=>{observer.disconnect();nav.removeEventListener('scroll',update);};},[areaKey]);
 useEffect(()=>{const nav=ref.current,active=nav?.querySelector<HTMLElement>('[aria-current="page"]');if(nav&&active&&nav.clientWidth){const left=active.offsetLeft,right=left+active.offsetWidth;if(left<nav.scrollLeft||right>nav.scrollLeft+nav.clientWidth)nav.scrollTo({left:Math.max(0,left-16),behavior:'instant'});}},[pathname]);
 const item=({path,label,Icon,aliases}:typeof entries[number])=><Link key={path} to={'/portal'+(path?'/'+path:'')} aria-current={segment===path||aliases?.includes(segment)?'page':undefined}><Icon size={16}/>{label}</Link>;
 return <><aside className="portal-sidebar" aria-label="Menu do portal"><PortalAgency record={record}/><nav aria-label="Menu do cliente">{['Dia a dia','Com a agência','Conta e resultados'].map((label,index)=>{const group=visible.filter(e=>e.group===index);return group.length>0&&<section key={label}><p className="portal-nav-heading">{label}</p>{group.map(item)}</section>;})}</nav><small>Portal do cliente · 88MarkPro</small></aside><div className="portal-navigation">{overflow.left&&<button type="button" className="portal-nav-scroll previous" aria-label="Abas anteriores" onClick={()=>ref.current?.scrollBy({left:-260,behavior:'smooth'})}><ChevronLeft size={16}/></button>}<nav ref={ref} aria-label="Menu do cliente em tela reduzida">{visible.map(item)}</nav>{overflow.right&&<button type="button" className="portal-nav-scroll next" aria-label="Mais abas" onClick={()=>ref.current?.scrollBy({left:260,behavior:'smooth'})}><ChevronRight size={16}/></button>}</div></>;
}

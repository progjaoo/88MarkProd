import {accentInk} from '../../../shared/colorContrast.js';
import {api} from '../lib/api';
import {useEffect,useRef,useState} from 'react';
import {Outlet,Link,useNavigate} from 'react-router-dom';
import {LayoutDashboard,Sun,Calendar,KanbanSquare,BookOpen,CheckCircle2,Share2,Users,FileText,ScrollText,Wallet,MonitorPlay,Brain,Filter,Briefcase,MessageSquare,Settings,Search,Menu,ArrowRight,Clock,FolderOpen,GraduationCap} from 'lucide-react';
import {useAuth} from '../lib/session';
import {useData,modules} from '../lib/data';
import {NotificationBell} from '../pages/Notifications';
import Modal from './Modal';
import ProductionSidebar from './ProductionSidebar';
import useMediaQuery from '../lib/useMediaQuery';
import './WorkspaceLayout.css';
const nav=[['','Início',LayoutDashboard],['meu-dia','Meu Dia',Sun],['agenda','Agenda',Calendar],['demandas','Demandas',KanbanSquare],['acervo','Acervo de Pauta',BookOpen],['aprovacoes','Aprovação',CheckCircle2],['social','Social',Share2],['arquivos','Arquivos',FolderOpen],['clientes','Clientes',Users],['tutoriais','Tutoriais',GraduationCap],['propostas','Propostas',FileText],['contratos','Contratos',ScrollText],['financeiro','Financeiro',Wallet],['plano-de-midia','Plano de Mídia',MonitorPlay],['mapa-mental','Mapa Mental',Brain],['funil','Funil',Filter],['comercial','Comercial',Briefcase],['comunicacao','Comunicação',MessageSquare],['configuracoes','Configurações',Settings]] as const;
const navCapability:Record<string,string>={'meu-dia':'production','agenda':'production','demandas':'production','acervo':'ideas','aprovacoes':'approval','social':'production','arquivos':'drive','clientes':'clients','propostas':'proposals','contratos':'proposals','financeiro':'finance','plano-de-midia':'mediaPlans','mapa-mental':'mindMaps','funil':'funnels','comercial':'crm','comunicacao':'chat','configuracoes':''};
export default function WorkspaceShell(){
 const sidebarRef=useRef<HTMLElement>(null);
 useEffect(()=>{const node=sidebarRef.current;if(!node)return;const update=()=>node.style.setProperty('--sidebar-sticky-top',Math.min(0,window.innerHeight-node.getBoundingClientRect().height)+'px');const observer=new ResizeObserver(update);observer.observe(node);window.addEventListener('resize',update);update();return()=>{observer.disconnect();window.removeEventListener('resize',update);};},[]);
 const {user,logout}=useAuth(),data=useData(),navigate=useNavigate();const [mobile,setMobile]=useState(false),[search,setSearch]=useState<string|null>(null),[dark,setDark]=useState(()=>localStorage.getItem('m88_theme')==='dark'),[error,setError]=useState('');
 const narrow=useMediaQuery('(max-width:767px)'),compactScreen=useMediaQuery('(min-width:768px) and (max-width:1023px)'),drawerOpen=narrow&&mobile;
 const mobileTrigger=useRef<HTMLButtonElement>(null);
 useEffect(()=>{
  const media=window.matchMedia('(max-width:767px)');
  const closeOnDesktop=()=>{if(!media.matches)setMobile(false);};
  media.addEventListener('change',closeOnDesktop);
  return()=>media.removeEventListener('change',closeOnDesktop);
 },[]);
 useEffect(()=>{
  if(!drawerOpen)return;
  const node=sidebarRef.current!,opener=mobileTrigger.current;
  const bodyOverflow=document.body.style.overflow,htmlOverflow=document.documentElement.style.overflow;
  document.body.style.overflow='hidden';document.documentElement.style.overflow='hidden';
  const frame=requestAnimationFrame(()=>node.querySelector<HTMLButtonElement>('.sidebar-mobile-close')?.focus());
  const keyboard=(event:KeyboardEvent)=>{
   if(event.defaultPrevented||document.querySelector('dialog[open],.ref-popover'))return;
   if(event.key==='Escape'){event.preventDefault();setMobile(false);return;}
   if(event.key!=='Tab')return;
   const controls=Array.from(node.querySelectorAll<HTMLElement>('a[href],button:not(:disabled),input:not(:disabled),[tabindex="0"]')).filter(control=>control.getClientRects().length&&getComputedStyle(control).visibility!=='hidden');
   const first=controls[0],last=controls.at(-1);
   if(!first)return;
   if(event.shiftKey&&(document.activeElement===first||!node.contains(document.activeElement))){event.preventDefault();last?.focus();}
   else if(!event.shiftKey&&(document.activeElement===last||!node.contains(document.activeElement))){event.preventDefault();first.focus();}
  };
  document.addEventListener('keydown',keyboard);
  return()=>{cancelAnimationFrame(frame);document.removeEventListener('keydown',keyboard);document.body.style.overflow=bodyOverflow;document.documentElement.style.overflow=htmlOverflow;if(opener?.getClientRects().length)opener.focus();};
 },[drawerOpen]);
 useEffect(()=>{document.documentElement.dataset.theme=dark?'dark':'light';localStorage.setItem('m88_theme',dark?'dark':'light');},[dark]);
 useEffect(()=>{const handler=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();setSearch('');}};window.addEventListener('keydown',handler);return()=>window.removeEventListener('keydown',handler);},[]);
 useEffect(()=>{const apply=(e:Event)=>setDark((e as CustomEvent).detail==='dark');window.addEventListener('m88-theme-change',apply);return()=>window.removeEventListener('m88-theme-change',apply);},[]);
 const [quickMenu,setQuickMenu]=useState(false);
 useEffect(()=>{let live=true;api('/preferences/navigation').then(p=>{if(live)setQuickMenu(!!p?.quickMenu);}).catch(()=>{});const update=(event:Event)=>setQuickMenu(!!(event as CustomEvent).detail?.quickMenu);window.addEventListener('navigation-preferences-changed',update);return()=>{live=false;window.removeEventListener('navigation-preferences-changed',update);};},[]);
 useEffect(()=>{const color=data.settings.brand?.accent;if(color){document.documentElement.style.setProperty('--accent',color);document.documentElement.style.setProperty('--accentText',accentInk(color));}else{document.documentElement.style.removeProperty('--accent');document.documentElement.style.removeProperty('--accentText');}return()=>{document.documentElement.style.removeProperty('--accent');document.documentElement.style.removeProperty('--accentText');};},[data.settings.brand?.accent]);
 const quickResults=search===null||!search.trim()?[]:modules.flatMap(m=>(data.records[m.key]||[]).filter(x=>x.title.toLowerCase().includes(search.toLowerCase())).map(x=>({record:x,mod:m}))).slice(0,25);
 const go=(url:string)=>{navigate(url);setSearch(null);setMobile(false);};
 return <div className="workspace">{drawerOpen&&<div className="sidebar-scrim" aria-hidden="true" onClick={()=>setMobile(false)}/>}<aside id="workspace-navigation" ref={sidebarRef} role={drawerOpen?'dialog':undefined} aria-modal={drawerOpen||undefined} aria-label="Menu principal" inert={narrow&&!drawerOpen} className={'sidebar '+(drawerOpen?'mobile-open':'')}><ProductionSidebar mobileMode={narrow} autoCompact={compactScreen} onClose={()=>setMobile(false)} nav={nav.filter(([path])=>!navCapability[path]||data.canCapability(navCapability[path]))} onSearch={()=>{setMobile(false);setSearch('');}} onTheme={()=>setDark(!dark)} onLogout={()=>logout().catch(e=>setError(e.message))} onNavigate={()=>setMobile(false)}/></aside><div className="workspace-body" inert={drawerOpen}><header className="topbar"><div className="row workspace-header-start"><button ref={mobileTrigger} type="button" className="icon-btn mobile-menu" aria-label="Abrir menu" aria-expanded={drawerOpen} aria-controls="workspace-navigation" onClick={()=>setMobile(!mobile)}><Menu size={20}/></button><span className="small muted workspace-desktop-label">{quickMenu?<nav className="workspace-quick-menu" aria-label="Atalhos rápidos">{nav.filter(([path])=>['agenda','demandas','aprovacoes','clientes'].includes(path)&&(!navCapability[path]||data.canCapability(navCapability[path]))).map(([path,label,Icon])=><Link key={path} to={'/app/'+path}><Icon size={14}/>{label}</Link>)}</nav>:'Seu espaço de trabalho'}</span><Link className="workspace-mobile-brand" to="/app" title={data.settings.agency?.name||'88MarkPro'}>{data.settings.agency?.name||'88MarkPro'}</Link></div><div className="row workspace-header-actions">{data.timer&&<Link className="running-timer" to="/app/timesheet" aria-label="Cronômetro em andamento"><Clock size={14}/><span>Cronômetro em andamento</span></Link>}<button type="button" className="icon-btn workspace-mobile-search" aria-label="Buscar na agência" onClick={()=>setSearch('')}><Search size={19}/></button><NotificationBell/><span className="avatar small-avatar workspace-header-avatar">{user!.name.slice(0,2).toUpperCase()}</span></div></header>{error&&<p className="error">{error}</p>}<main id="conteudo" className="workspace-content"><Outlet/></main><footer className="workspace-footer">88MarkPro <span>America/Sao_Paulo</span></footer></div>
 {search!==null&&<Modal title="Buscar na agência" onClose={()=>setSearch(null)}><label className="search-input"><Search size={18}/><input autoFocus value={search} onChange={e=>setSearch(e.target.value)} placeholder="Clientes, demandas, projetos…" aria-label="Busca global"/></label>{!search.trim()?<div className="quick-modules">{nav.filter(([path])=>!navCapability[path]||data.canCapability(navCapability[path])).map(([path,label,Icon])=><button key={path} className="search-result" onClick={()=>go('/app/'+path)}><Icon size={16}/>{label}</button>)}</div>:quickResults.length?quickResults.map(({record,mod})=><button className="search-result" key={mod.key+record.id} onClick={()=>go('/app/'+mod.path+'?item='+record.id)}><span><strong>{record.title}</strong><small>{mod.title}</small></span><ArrowRight size={15}/></button>):<p className="muted">Nenhum registro encontrado.</p>}</Modal>}
 </div>;
}



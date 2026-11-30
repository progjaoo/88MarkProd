import PortalAccessPeople from '../components/PortalAccessPeople';
import PortalAccountNavigation from '../components/PortalAccountNavigation';
import PortalCommerce,{PortalCommerceNavigation} from '../components/PortalCommerce';
import PortalResults from '../components/PortalResults';
import PortalAccount from '../components/PortalAccount';
import PortalHeader from '../components/PortalHeader';
import PortalNavigation from '../components/PortalNavigation';
import PortalProgress from '../components/PortalProgress';
import PortalMessages from '../components/PortalMessages';
import PortalHome from '../components/PortalHome';
import PortalRequest from '../components/PortalRequest';
import PortalCalendar from '../components/PortalCalendar';
import PortalApprovals from '../components/PortalApprovals';
import PortalNotes from '../components/PortalNotes';
import './PortalWorkspace.css';
import './PortalParity.css';
import './PortalShellRefined.css';
import './PortalAccessRefined.css';
import '../components/PortalReview.css';
import '../components/PortalNotesRefined.css';
import '../components/PortalCalendarRefined.css';
import {useCallback,useEffect,useState} from 'react';
import {Link,useLocation,useNavigate,useParams} from 'react-router-dom';
import {FolderOpen,AudioLines,Copy,ExternalLink,Eye,EyeOff,ShieldCheck,CheckCircle2,MessageSquare,ClipboardCheck,Clock3,Smartphone,LogIn} from 'lucide-react';
import {portalRestrictedAreaTitle} from '../lib/portalPasswordReturn';
import {api,json,ApiError} from '../lib/api';

export default function Portal(){
 const {token}=useParams();const {pathname}=useLocation(),navigate=useNavigate();const directToken=pathname.startsWith('/portal/direto/')?pathname.split('/')[3]:'';
 const [record,setRecord]=useState<any>(null),[invite,setInvite]=useState<any>(null),[loaded,setLoaded]=useState(false),[email,setEmail]=useState(()=>pathname.startsWith('/portal/login/')?pathname.split('/')[3]:''),[password,setPassword]=useState(''),[confirmPassword,setConfirmPassword]=useState(''),[showPassword,setShowPassword]=useState(false),[remember,setRemember]=useState(true),[error,setError]=useState(''),[busy,setBusy]=useState(false),[requestOpen,setRequestOpen]=useState(false),[revealedAccesses,setRevealedAccesses]=useState<Record<string,boolean>>({}),[copiedAccess,setCopiedAccess]=useState(''),[forgotOpen,setForgotOpen]=useState(false);
 const paths:Record<string,string>={'aprovacoes':'aprovações','revisao':'aprovações','aprovados':'aprovações','calendario':'agenda','stories':'agenda','andamento':'andamento','mensagens':'mensagens','arquivos':'arquivos','servicos':'serviços','faturas':'faturas','metricas':'métricas','relatorios':'relatórios','acessos':'acessos','credenciais':'acessos','anotacoes':'anotações'};const segment=pathname.split('/')[2]||'',tab=paths[segment]||segment;
 const load=useCallback(async()=>{try{const out=await api('/portal/data');setRecord(out);if(out.mustChangePassword)navigate('/portal/conta?trocar-senha=1',{replace:true});}catch(e){if(e instanceof ApiError&&e.status===401)setRecord(null);else throw e;}setLoaded(true);},[navigate]);
 // oxlint-disable-next-line react/set-state-in-effect -- Hydrates the external portal after validating its independent session.
 useEffect(()=>{if(directToken){api('/portal/direct/'+directToken,json('POST')).then(async()=>{navigate('/portal',{replace:true});await load();}).catch(e=>{setError(e.message);setLoaded(true);});}else if(token)api('/portal/invite/'+token).then(x=>{setInvite(x);setLoaded(true);}).catch(e=>{setError(e.message);setLoaded(true);});else load().catch(e=>{setError(e.message);setLoaded(true);});},[token,directToken,load,navigate]);
 const loggedIn=!!record;useEffect(()=>{if(!loggedIn)return;const timer=setInterval(()=>{if(document.visibilityState==='visible')void load().catch(()=>{});},15000);return()=>clearInterval(timer);},[loggedIn,load]);
 const run=async(fn:()=>Promise<any>)=>{setBusy(true);setError('');try{await fn();}catch(e){setError((e as Error).message);}finally{setBusy(false);}};
 const copyAccess=async(id:string,value:string)=>run(async()=>{await navigator.clipboard.writeText(value);setCopiedAccess(id);});
 if(record?.mustChangePassword)return <div className="portal-page portal-workspace authenticated first-access"><PortalHeader record={record} onLogout={()=>void run(async()=>{await api('/portal/logout',json('POST'));setRecord(null);})}/><main className="portal-content"><PortalAccount record={record} reload={load}/></main></div>;
 return <div className={'portal-page portal-workspace '+(record?'authenticated':'anonymous')}>
  {record&&<a className="portal-skip-link" href="#conteudo-portal">Pular para o conteúdo</a>}
  {record?<PortalHeader record={record} onLogout={()=>void run(async()=>{await api('/portal/logout',json('POST'));setRecord(null);navigate('/portal',{replace:true});})}/>:<header className="portal-header portal-access-mobile-brand"><span className="brand"><AudioLines/>88MarkPro <small>Portal do cliente</small></span></header>}
  {!record&&<aside className="portal-access-intro"><span className="portal-access-brand"><AudioLines/>88MarkPro</span><div><h2>Acompanhe e aprove o conteúdo da sua marca em um só lugar.</h2><p>Veja tudo o que está aguardando sua aprovação, peça alterações e acompanhe o histórico, sem precisar de e-mail ou WhatsApp.</p><ul><li><span><ClipboardCheck size={15}/></span>Aprovar ou reprovar posts com um clique</li><li><span><MessageSquare size={15}/></span>Pedir alterações com comentários</li><li><span><Clock3 size={15}/></span>Acompanhar o status de cada peça</li><li><span><Smartphone size={15}/></span>Aprovação simples, direto do celular</li></ul><div className="portal-access-proof"><span><CheckCircle2 size={17}/></span><span><strong>Post aprovado agora mesmo</strong><small>Decisões registradas em tempo real</small></span></div></div><small>88MarkPro · Gestão de agências</small></aside>}
  {record&&<PortalNavigation areas={record.areas} record={record}/>}
  <main id="conteudo-portal" tabIndex={-1} className={record?'portal-content':'portal-access card'}>
   {error&&<p className="error" role="alert">{error}</p>}
   {!loaded?<p>Carregando portal…</p>:!record?<>
    <div className="portal-access-head"><span className="portal-access-icon" aria-hidden="true"><ClipboardCheck size={18}/></span><h1>{token?'Ative seu acesso':'Portal do cliente'}</h1>
    <p className="muted">{token?invite?`Defina uma senha para ${invite.title}.`:'Solicite um novo convite à agência.':'Acompanhe suas aprovações de posts'}</p></div>
    {(!token||invite)&&<form onSubmit={e=>{e.preventDefault();if(busy)return;if(token&&password!==confirmPassword){setError('A confirmação precisa ser igual à senha.');return;}run(async()=>{if(token){await api('/portal/invite/'+token,json('POST',{password}));navigate('/portal',{replace:true});setInvite(null);}else await api('/portal/login',json('POST',{email,password,remember}));await load();setPassword('');setConfirmPassword('');});}}>
     <fieldset disabled={busy}>
     <label>E-mail ou endereço do painel<input required type="text" placeholder="voce@suaempresa.com ou endereço do painel" autoComplete="section-portal username" readOnly={!!token} value={invite?.email||email} onChange={e=>setEmail(e.target.value)}/></label>
     <label>{token?'Defina sua senha (12+ caracteres)':'Senha'}<span className="portal-password"><input type={showPassword?"text":"password"} placeholder="••••••••" required maxLength={200} minLength={token?12:1} aria-label={token?'Defina sua senha':'Senha'} autoComplete={token?'section-portal new-password':'section-portal current-password'} value={password} onChange={e=>setPassword(e.target.value)}/><button type="button" className="icon-btn" aria-label={showPassword?'Ocultar senha':'Mostrar senha'} onClick={()=>setShowPassword(!showPassword)}>{showPassword?<EyeOff size={17}/>:<Eye size={17}/>}</button></span></label>
     {token&&<label>Confirme sua senha<input type="password" required maxLength={200} autoComplete="new-password" value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)}/></label>}
     {!token&&<div className="portal-access-options"><label className="check-label"><input type="checkbox" checked={remember} onChange={e=>setRemember(e.target.checked)}/>Manter-me conectado</label><button type="button" className="portal-access-forgot" aria-expanded={forgotOpen} onClick={()=>setForgotOpen(!forgotOpen)}>Esqueci minha senha</button></div>}
     {!token&&forgotOpen&&<p className="portal-access-help" role="status"><ShieldCheck size={14}/>O acesso ao portal é liberado pela sua agência. Peça a ela um novo convite para definir outra senha.</p>}
     </fieldset><button className="btn primary" disabled={busy}>{busy?'Aguarde…':token?'Ativar acesso':<><LogIn size={15}/>Entrar</>}</button>
     <p className="portal-access-legal">Seus dados são usados pela sua agência só para este atendimento, no sistema 88MarkPro.</p>
    </form>}
   </>:<>

    <section className="card">
     {record.lockedAreas?.includes(tab)&&['serviços','faturas'].includes(tab)&&
      <PortalCommerceNavigation areas={record.lockedAreas} invoices={tab==='faturas'}/>}
     {record.lockedAreas?.includes(tab)&&tab==='acessos'&&<PortalAccountNavigation record={record} active={segment}/>}
     {segment&&segment!=='conta'&&segment!=='login'&&(!paths[segment]||!record.areas.includes(tab))&&tab!=='arquivos'&&<div className="portal-surface portal-locked-area">
      <span className="portal-soft-icon"><ShieldCheck size={21} aria-hidden="true"/></span>
      <h1>{record.lockedAreas?.includes(tab) ? portalRestrictedAreaTitle(pathname) || 'Área protegida' : 'Área indisponível'}</h1>
      <p>{record.lockedAreas?.includes(tab) ? 'Confirme sua senha pessoal para continuar. Se ainda não tem uma senha, solicite um convite à agência.' : 'A agência ainda não liberou esta área para seu acesso.'}</p>
      <div className="row">
       {record.lockedAreas?.includes(tab)&&<Link className="btn primary" to={'/portal/conta?senha=1&retorno='+encodeURIComponent(pathname)}>Confirmar senha</Link>}
       <Link className="btn" to="/portal">Voltar ao início</Link>
      </div>
     </div>}
     {!record.areas.length&&<p className="empty">A agência ainda não habilitou áreas para este acesso.</p>}
     {(!segment||segment==='login')&&<PortalHome record={record} onRequest={()=>setRequestOpen(true)}/>}
     {segment==='conta'&&<PortalAccount record={record} reload={load}/>}
     {tab==='aprovações'&&record.areas.includes(tab)&&<PortalApprovals key={segment==='revisao'?pathname:'list'} rows={record.approvals} reload={load} clientTitle={record.title}/>}
     {tab==='anotações'&&record.areas.includes(tab)&&<PortalNotes notes={record.notes||[]} reload={load}/>}
     {tab==='andamento'&&record.areas.includes(tab)&&<PortalProgress tasks={record.tasks} reload={load} onRequest={()=>setRequestOpen(true)}/>}
     {tab==='agenda'&&record.areas.includes(tab)&&<PortalCalendar events={record.events||[]} posts={(record.calendarPosts||record.approvals||[]).map((p:any)=>record.approvals?.find((a:any)=>a.id===p.id)||p)} canReview={record.areas.includes('aprovações')}/>}
     {tab==='mensagens'&&record.areas.includes(tab)&&<PortalMessages messages={record.messages} reload={load}/>}
     {tab==='serviços'&&record.areas.includes(tab)&&<PortalCommerce record={record}/>}
     {tab==='faturas'&&record.areas.includes(tab)&&<PortalCommerce record={record} invoices/>}
     {tab==='arquivos'&&<section className="portal-surface portal-future"><FolderOpen size={32}/><h1>Arquivos e Google Drive</h1><p>Implementação futura</p></section>}
     {((tab==='métricas'&&record.areas.includes(tab))||(tab==='relatórios'&&record.areas.includes(tab)))&&<PortalResults record={record} report={tab==='relatórios'}/>}
     {segment==='acessos'&&record.areas.includes('acessos')&&<PortalAccessPeople record={record}/>}
     {segment==='credenciais'&&record.areas.includes('acessos')&&<><PortalAccountNavigation record={record} active="credenciais"/><h1>Credenciais compartilhadas</h1><p className="info-banner">A agência compartilhou estes acessos com você. As senhas ficam ocultas até você escolher mostrá-las ou copiá-las.</p>{record.accesses.map((entry:any)=><article className="comment portal-access-entry" key={entry.id}><h3>{entry.title}</h3>{entry.url&&<p><a href={entry.url} target="_blank" rel="noreferrer">Abrir serviço <ExternalLink size={13}/></a></p>}<label>Usuário<div className="portal-secret-value"><input readOnly value={entry.username||'—'} aria-label={`Usuário de ${entry.title}`}/><button className="icon-btn" aria-label={`Copiar usuário de ${entry.title}`} onClick={()=>copyAccess(`user-${entry.id}`,entry.username||'')}><Copy size={15}/></button></div></label><label>Senha<div className="portal-secret-value"><input readOnly type={revealedAccesses[entry.id]?'text':'password'} value={entry.password} aria-label={`Senha de ${entry.title}`}/><button className="icon-btn" aria-label={revealedAccesses[entry.id]?'Ocultar senha':'Mostrar senha'} onClick={()=>setRevealedAccesses({...revealedAccesses,[entry.id]:!revealedAccesses[entry.id]})}>{revealedAccesses[entry.id]?<EyeOff size={15}/>:<Eye size={15}/>}</button><button className="icon-btn" aria-label={`Copiar senha de ${entry.title}`} onClick={()=>copyAccess(`password-${entry.id}`,entry.password)}><Copy size={15}/></button></div></label>{copiedAccess.endsWith(entry.id)&&<small className="muted">Copiado para a área de transferência.</small>}</article>)}{!record.accesses.length&&<p className="empty">A agência ainda não compartilhou acessos com você.</p>}</>}
    </section>
   </>}

   {requestOpen&&<PortalRequest onClose={()=>setRequestOpen(false)} onSent={load}/>}
  </main>
 </div>;
}

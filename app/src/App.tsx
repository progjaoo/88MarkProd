import SpecialDates from './pages/SpecialDates';
import FinanceReports from './pages/FinanceReports';
import FinanceAccounts from './pages/FinanceAccounts';
import FinanceCategories from './pages/FinanceCategories';
import FinanceContacts from './pages/FinanceContacts';
import FinanceDue from './pages/FinanceDue';
import PublicContractSigning from './pages/PublicContractSigning';
import EditorialPlanning from './pages/EditorialPlanning';
import Tutorials from './pages/Tutorials'
import Rewards from './components/Rewards';
import PrivacyPolicy from './pages/PrivacyPolicy';
import Scripts from './pages/Scripts';
import Forms from './pages/Forms';
import Services from './pages/Services';
import Onboarding from './pages/Onboarding';
import ProductionDesign from './pages/ProductionDesign';
import {BrowserRouter,Navigate,Route,Routes,Link,useLocation} from 'react-router-dom';
import {applyPwaRoute} from './lib/pwa';
import {useEffect} from 'react';
import {AuthProvider,useAuth} from './lib/session';
import {DataProvider,modules} from './lib/data';
import Access from './pages/Access';
import RecoveryAccess from './pages/RecoveryAccess';
import WorkspaceShell from './components/WorkspaceShell';
import Overview from './pages/Home';
import ModulePage,{PageHead} from './pages/ModulePage';
import {Gift} from 'lucide-react';
import Agenda from './pages/Agenda';
import Demands from './pages/Demands';
import ProductionWorkspace from './pages/ProductionWorkspace';
import ClientDetail from './pages/ClientDetail';
import ClientPortalDetail from './pages/ClientPortalDetail';
import Clients from './pages/Clients';
import Projects from './pages/Projects';
import Squads from './pages/Squads';
import Contracts from './pages/Contracts';
import CommercialCRM from './pages/CommercialCRM';
import MyDay from './pages/MyDay';
import Ideas from './pages/Ideas';
import ProposalPage from './pages/ProposalEditor';
import Proposals from './pages/Proposals';
import ProposalTemplates from './pages/ProposalTemplates';
import AgendaBooking from './pages/AgendaBooking';
import Approvals from './pages/Approvals';
import DemandApprovalBatches from './pages/DemandApprovalBatches';
import Communication from './pages/Communication';
import Settings from './pages/Settings';
import Tools from './pages/Tools';
import {Timesheet} from './pages/Operations';
import Performance from './pages/Performance';
import PublicLink from './pages/PublicLink';
import Help from './pages/Help';
import Portal from './pages/Portal';
import FinanceOperations from './pages/FinanceOperations';
import InviteAcceptance from './pages/InviteAcceptance';
import Drive from './pages/Drive';
import SocialComposer from './pages/SocialComposer';
import Storage from './pages/Storage';
import CanvasLibrary from './pages/CanvasLibrary';
import MindMapEditor from './pages/MindMapEditor';
import FunnelEditor from './pages/FunnelEditor';
import Notifications,{NotificationSettings} from './pages/Notifications';
import FinanceWorkspace from './pages/FinanceWorkspace';
import MediaPlans from './pages/MediaPlans';
import NotesWorkspace from './pages/NotesWorkspace';
import {useData} from './lib/data';
function CapabilityGate({capability,children}:{capability:string|string[];children:React.ReactNode}){const data=useData();const keys=Array.isArray(capability)?capability:[capability];return keys.some(data.canCapability)?<>{children}</>:<main className="workspace-content"><div className="empty"><h1>Acesso não liberado</h1><p>Peça ao administrador que habilite esta capacidade nas suas permissões.</p></div></main>;}
function Protected(){const {user,ready}=useAuth();if(!ready)return <div className="connection-screen">Conectando à agência…</div>;return user?<DataProvider><WorkspaceShell/></DataProvider>:<Navigate to="/login" replace/>;}
function AppRoutes(){const {user,ready}=useAuth();return <Routes>
 <Route path="/privacidade" element={<PrivacyPolicy/>}/>
 <Route path="/forgot-password" element={<RecoveryAccess key="request"/>}/>
 <Route path="/reset-password" element={<RecoveryAccess key="reset" reset/>}/>
 <Route path="/public/contract-sign/:token" element={<PublicContractSigning/>}/><Route path="/public/:kind/:token" element={<PublicLink/>}/>
 <Route path="/agendar/:token" element={<AgendaBooking key="booking"/>}/>
 <Route path="/agendar/reserva/:managementKey" element={<AgendaBooking key="reservation"/>}/>
 <Route path="/convite/:token" element={<InviteAcceptance/>}/>
 <Route path="/portal/*" element={<Portal/>}/><Route path="/portal/convite/:token" element={<Portal/>}/>
 <Route path="/login" element={!ready?<div className="connection-screen">Conectando…</div>:user?<Navigate to="/app" replace/>:<Access/>}/>
 <Route path="/app" element={<Protected/>}>
 <Route path="design-producao" element={<CapabilityGate capability="production"><ProductionDesign/></CapabilityGate>}/>
 <Route path="clientes/paineis" element={<CapabilityGate capability="clientData"><Clients panels/></CapabilityGate>}/><Route path="clientes/paineis/:id" element={<CapabilityGate capability="clientData"><ClientPortalDetail/></CapabilityGate>}/><Route path="clientes/:id" element={<CapabilityGate capability="clients"><ClientDetail/></CapabilityGate>}/>
 <Route path="social/novo" element={<CapabilityGate capability="production"><SocialComposer/></CapabilityGate>}/>
 <Route path="modelos-de-proposta/:id" element={<ProposalTemplates/>}/>
 <Route path="propostas/nova" element={<CapabilityGate capability="proposals"><ProposalPage/></CapabilityGate>}/>
 <Route path="propostas/:id" element={<CapabilityGate capability="proposals"><ProposalPage/></CapabilityGate>}/>
 <Route path="tutoriais" element={<Tutorials/>}/><Route path="tutoriais/:curso" element={<Tutorials/>}/><Route path="recompensas" element={<><PageHead icon={<Gift size={24} aria-hidden="true"/>} title="Recompensas" description="Regras que rendem pontos, prêmios da equipe e resgates."/><Rewards/></>}/><Route path="notificacoes" element={<Notifications/>}/><Route path="notificacoes/configurar" element={<NotificationSettings/>}/><Route path="financeiro/lancamentos" element={<CapabilityGate capability="finance"><FinanceWorkspace entries/></CapabilityGate>}/><Route index element={<Overview/>}/><Route path="meu-dia" element={<CapabilityGate capability="production"><MyDay/></CapabilityGate>}/><Route path="aprovacoes" element={<CapabilityGate capability="approval"><Approvals/></CapabilityGate>}/><Route path="aprovacoes/demandas" element={<CapabilityGate capability="approval"><Approvals/></CapabilityGate>}/><Route path="aprovacoes/lotes" element={<CapabilityGate capability="approval"><Approvals/></CapabilityGate>}/><Route path="aprovacoes/demandas/lote" element={<CapabilityGate capability="approval"><DemandApprovalBatches/></CapabilityGate>}/><Route path="comunicacao" element={<CapabilityGate capability="chat"><Communication/></CapabilityGate>}/><Route path="configuracoes" element={<Settings/>}/><Route path="desempenho/:section" element={<CapabilityGate capability="performance"><Performance/></CapabilityGate>}/><Route path="timesheet" element={<CapabilityGate capability="timesheet"><Timesheet/></CapabilityGate>}/><Route path="desempenho" element={<CapabilityGate capability="performance"><Performance/></CapabilityGate>}/><Route path="maestro" element={<Navigate to="/app" replace/>}/><Route path="ferramentas" element={<CapabilityGate capability={['forms','characterCounter','videoScripts','storyScripts','scriptTime','storyCalendar','monthlyPlanning','internalPlanning','editorialLine','bestTimes','engagementRate','profileAnalysis','gridManual','socialCrop','feedPreview','captionFormatter','textBank','campaignLinks','resultsSummary','holidays']}><Tools/></CapabilityGate>}/><Route path="ajuda" element={<Help/>}/>
 {modules.filter(m=>m.key!=='mindMaps'&&m.key!=='funnels').map(m=><Route key={m.key} path={m.path} element={m.key==='specialDates'?<CapabilityGate capability='holidays'><SpecialDates/></CapabilityGate>:m.key==='accounts'?<CapabilityGate capability='finance'><FinanceAccounts/></CapabilityGate>:m.key==='cards'?<CapabilityGate capability='finance'><FinanceAccounts cards/></CapabilityGate>:m.key==='categories'?<CapabilityGate capability='finance'><FinanceCategories/></CapabilityGate>:m.key==='financeContacts'?<CapabilityGate capability='finance'><FinanceContacts/></CapabilityGate>:m.key==='editorialPlans'?<EditorialPlanning/>:m.key==='forms'?<Forms/>:m.key==='scripts'?<Scripts/>:m.key==='services'?<Services/>:m.key==='onboardings'?<Onboarding/>:m.key==='proposals'?<Proposals/>:m.key==='proposalTemplates'?<ProposalTemplates/>:m.key==='projects'?<Projects/>:m.key==='squads'?<Squads/>:m.key==='transactions'?<CapabilityGate capability='finance'><FinanceWorkspace/></CapabilityGate>:m.key==='mediaPlans'?<CapabilityGate capability='mediaPlans'><MediaPlans/></CapabilityGate>:['notes','checklists'].includes(m.key)?<NotesWorkspace key={m.key} resource={m.key as 'notes'|'checklists'}/>:m.key==='events'?<Agenda/>:m.key==='boards'?<Navigate to='/app/demandas?organizar=1' replace/>:m.key==='tasks'?<Demands/>:m.key==='ideas'?<Ideas/>:m.key==='clients'?<Clients/>:m.key==='contracts'?<Contracts/>:m.key==='leads'?<CommercialCRM/>:['ideas','clients','proposals'].includes(m.key)?<ProductionWorkspace key={m.key} resource={m.key as 'ideas'|'clients'|'proposals'}/>:<ModulePage key={m.key} mod={m}/>}/>)}
 <Route path="arquivos" element={<CapabilityGate capability="drive"><Drive/></CapabilityGate>}/><Route path="armazenamento" element={<Storage/>}/><Route path="mapa-mental" element={<CapabilityGate capability="mindMaps"><CanvasLibrary kind="mindMaps"/></CapabilityGate>}/><Route path="mapa-mental/:id" element={<CapabilityGate capability="mindMaps"><MindMapEditor/></CapabilityGate>}/><Route path="funil" element={<CapabilityGate capability="funnels"><CanvasLibrary kind="funnels"/></CapabilityGate>}/><Route path="funil/:id" element={<CapabilityGate capability="funnels"><FunnelEditor/></CapabilityGate>}/><Route path="inicio" element={<Navigate to="/app" replace/>}/><Route path="kanban" element={<Navigate to="/app/demandas" replace/>}/><Route path="crm" element={<Navigate to="/app/comercial" replace/>}/><Route path="acervo-de-pauta" element={<Navigate to="/app/acervo" replace/>}/>
 <Route path="financeiro/relatorios/:report?" element={<CapabilityGate capability="finance"><FinanceReports/></CapabilityGate>}/><Route path="financeiro/cobrancas" element={<CapabilityGate capability="finance"><FinanceDue charges/></CapabilityGate>}/><Route path="financeiro/agenda" element={<CapabilityGate capability="finance"><FinanceDue calendar/></CapabilityGate>}/><Route path="financeiro/a-pagar-e-receber" element={<CapabilityGate capability="finance"><FinanceDue/></CapabilityGate>}/><Route path="financeiro/operacoes" element={<CapabilityGate capability="finance"><FinanceOperations/></CapabilityGate>}/>
 <Route path="*" element={<div className="empty"><h1>Página não encontrada</h1><Link className="btn" to="/app">Ir para o início</Link></div>}/>
 </Route><Route path="/" element={<Navigate to="/app" replace/>}/>{modules.map(m=><Route key={m.key} path={'/'+m.path} element={<Navigate to={'/app/'+m.path} replace/>}/>)}{['meu-dia','maestro','aprovacoes','comunicacao','configuracoes','timesheet','desempenho','ferramentas','ajuda','arquivos'].map(path=><Route key={path} path={'/'+path} element={<Navigate to={'/app/'+path} replace/>}/>)}<Route path="*" element={<Navigate to="/app" replace/>}/>
 </Routes>;}
function PwaRoute(){const {pathname}=useLocation();useEffect(()=>{applyPwaRoute(pathname);},[pathname]);return null;}
export default function App(){return <BrowserRouter><PwaRoute/><AuthProvider><AppRoutes/></AuthProvider></BrowserRouter>;}




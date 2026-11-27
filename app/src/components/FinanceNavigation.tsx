import {useState} from 'react';
import {Link} from 'react-router-dom';
import {LayoutGrid,Receipt,ChevronDown,Wallet,CalendarDays,Building2,CreditCard,ListChecks,ChartNoAxesCombined,Users,Tag,Contact,Plug} from 'lucide-react';
import {Popover} from './ReferenceUI';
import '../pages/FinanceWorkspace.css';
export default function FinanceNavigation({area=''}:{area?:string}){
 const [open,setOpen]=useState(false);
 const groups=[{label:'FINANCEIRO',links:[['A pagar e receber','financeiro/a-pagar-e-receber',Receipt],['Agenda','financeiro/agenda',CalendarDays],['Contas','contas',Building2],['Cartões','cartoes',CreditCard],['Conciliação','financeiro/operacoes?aba=Concilia%C3%A7%C3%A3o',ListChecks],['Relatórios','financeiro/relatorios/dre',ChartNoAxesCombined],['Cobranças','financeiro/cobrancas',Wallet],['Folha da equipe','folha-de-pagamento',Users]]},{label:'CADASTROS',links:[['Categorias','categorias',Tag],['Contatos','financeiro/contatos',Contact],['Integrações','configuracoes?aba=Integra%C3%A7%C3%B5es',Plug]]}];
 return <nav className="fin-area-nav" aria-label="Áreas do Financeiro"><Link className={area==='Visão geral'?'active':''} to="/app/financeiro"><LayoutGrid size={13}/>Visão geral</Link><Link className={area==='Lançamentos'?'active':''} to="/app/financeiro/lancamentos"><Receipt size={13}/>Lançamentos</Link><Popover className={area&&!['Visão geral','Lançamentos'].includes(area)?'fin-current-area':''} label="Mais áreas do Financeiro" width={544} panelClassName="fin-areas-menu" trigger={<><Building2 size={13}/>{area&&!['Visão geral','Lançamentos'].includes(area)?area:'Mais áreas'}<ChevronDown size={12}/></>} open={open} onOpenChange={setOpen}>{groups.map(group=><section key={group.label}><h2>{group.label}</h2>{group.links.map(([label,path,Icon])=><Link className="ref-menu-item" key={String(label)} to={'/app/'+path} onClick={()=>setOpen(false)}>{typeof Icon!=='string'&&<Icon size={15}/>}<span>{String(label)}</span></Link>)}</section>)}</Popover></nav>;
}

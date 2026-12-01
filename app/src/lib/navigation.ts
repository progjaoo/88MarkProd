import {LayoutDashboard,Sun,Calendar,KanbanSquare,BookOpen,CheckCircle2,Share2,Users,FileText,ScrollText,Wallet,MonitorPlay,Brain,Filter,Briefcase,MessageSquare,Settings,FolderOpen,GraduationCap} from 'lucide-react';

// Áreas do menu lateral na ordem original da referência.
export const mainNav=[['','Início',LayoutDashboard],['meu-dia','Meu Dia',Sun],['agenda','Agenda',Calendar],['demandas','Demandas',KanbanSquare],['acervo','Acervo de Pauta',BookOpen],['aprovacoes','Aprovação',CheckCircle2],['social','Social',Share2],['arquivos','Arquivos',FolderOpen],['clientes','Clientes',Users],['tutoriais','Tutoriais',GraduationCap],['propostas','Propostas',FileText],['contratos','Contratos',ScrollText],['financeiro','Financeiro',Wallet],['plano-de-midia','Plano de Mídia',MonitorPlay],['mapa-mental','Mapa Mental',Brain],['funil','Funil',Filter],['comercial','Comercial',Briefcase],['comunicacao','Comunicação',MessageSquare],['configuracoes','Configurações',Settings]] as const;
export type NavEntry=readonly [string,string,typeof Sun];
export const navCapability:Record<string,string>={'meu-dia':'production','agenda':'production','demandas':'production','acervo':'ideas','aprovacoes':'approval','social':'production','arquivos':'drive','clientes':'clients','propostas':'proposals','contratos':'proposals','financeiro':'finance','plano-de-midia':'mediaPlans','mapa-mental':'mindMaps','funil':'funnels','comercial':'crm','comunicacao':'chat','configuracoes':''};

import * as order from '../../../shared/navigationOrder.js';
export const {NAV_HOME,NAV_GROUP_START,NAV_SETTINGS,NAV_VISIBLE_LIMIT}=order as {NAV_HOME:string;NAV_GROUP_START:string;NAV_SETTINGS:string;NAV_VISIBLE_LIMIT:number};
export const pinnedNav:Set<string>=order.pinnedNav;
type OrderPrefs={order?:string[];hidden?:string[];shown?:string[]};
export const arrangeNav=(prefs:OrderPrefs,mainKeys:string[],extraKeys:string[]=[]):{visible:string[];more:string[]}=>order.arrangeNav(prefs,mainKeys,extraKeys);
export const splitNav=(visible:string[]):{top:string[];group:string[]}=>order.splitNav(visible);
export const normalizeNavPrefs=<T extends OrderPrefs>(prefs:T,mainKeys:string[],extraKeys:string[]):T=>order.normalizeNavPrefs(prefs,mainKeys,extraKeys);
export const isOriginalNav=(prefs:OrderPrefs,mainKeys:string[],extraKeys:string[]):boolean=>order.isOriginalNav(prefs,mainKeys,extraKeys);
export const moveInNav=(seq:string[],from:number,to:number):string[]=>order.moveInNav(seq,from,to);

export type NavigationPrefs={collapsed:boolean;order:string[];hidden:string[];shown?:string[];quickMenu?:boolean;groupCollapsed?:boolean};
export const emptyNavigationPrefs:NavigationPrefs={collapsed:false,order:[],hidden:[]};

// Áreas permitidas ao usuário (Arquivos aparece como Drive em Mais áreas).
export const sidebarAreas=(can:(capability:string)=>boolean)=>mainNav.filter(([path])=>path!=='arquivos'&&(!navCapability[path]||can(navCapability[path]))) as readonly NavEntry[];

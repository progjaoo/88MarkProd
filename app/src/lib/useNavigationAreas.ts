import {FolderKanban,ListChecks,Shield,Route,ChartNoAxesCombined,NotebookPen,Clock,HardDrive,Wrench,BriefcaseBusiness} from 'lucide-react';
import {useData,modules} from './data';
import {sidebarAreas,type NavEntry} from './navigation';

const extraIcons:Record<string,NavEntry[2]>={projetos:FolderKanban,servicos:BriefcaseBusiness,squads:Shield,onboarding:Route,desempenho:ChartNoAxesCombined,notas:NotebookPen,checklist:ListChecks,timesheet:Clock,arquivos:HardDrive,ferramentas:Wrench};
const extraOrder=['projetos','servicos','squads','onboarding','desempenho','notas','checklist','timesheet','arquivos','ferramentas'];

// Áreas do menu que o usuário pode ver: principais (lista "À vista") e extras (que começam em Mais áreas).
export default function useNavigationAreas(){
 const data=useData();
 const main=sidebarAreas(cap=>data.canCapability(cap));
 const extras:NavEntry[]=[...modules.filter(m=>['projects','services','squads','onboardings','notes','checklists'].includes(m.key)&&data.canResource(m.key)).map(m=>[m.path,m.title,extraIcons[m.path]||FolderKanban] as const),...(data.canCapability('performance')?[['desempenho','Desempenho',extraIcons.desempenho] as const]:[]),...(data.canCapability('timesheet')?[['timesheet','Timesheet',Clock] as const]:[]),...(data.canCapability('drive')?[['arquivos','Drive',HardDrive] as const]:[]),['ferramentas','Ferramentas',Wrench] as const];
 extras.sort((a,b)=>extraOrder.indexOf(a[0])-extraOrder.indexOf(b[0]));
 const byKey=new Map<string,NavEntry>([...main,...extras].map(entry=>[entry[0],entry]));
 return {main,extras,byKey,mainKeys:main.map(e=>e[0]),extraKeys:extras.map(e=>e[0])};
}

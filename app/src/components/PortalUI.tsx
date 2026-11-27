import type {ReactNode} from 'react';
import {CheckCircle2,Clock3,MessageSquareWarning,XCircle,FileImage} from 'lucide-react';
import './PortalUI.css';
const statusLabels:Record<string,string>={Pendente:'Aguardando aprovação',Alterações:'Em alteração',Aprovado:'Aprovado',Reprovado:'Reprovado'};
export function PortalStatus({status}:{status:string}){const Icon=status==='Aprovado'?CheckCircle2:status==='Alterações'?MessageSquareWarning:status==='Reprovado'?XCircle:Clock3;return <span className={'portal-status status-'+status}><Icon size={12}/>{statusLabels[status]||status}</span>;}
export function PortalEmpty({icon:Icon=FileImage,title,children,action}:{icon?:typeof FileImage;title:string;children?:ReactNode;action?:ReactNode}){return <div className="portal-empty-state"><span className="portal-empty-icon"><Icon size={20}/></span><strong>{title}</strong>{children&&<p>{children}</p>}{action}</div>;}

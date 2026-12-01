import {useEffect,useState} from 'react';
import {CalendarDays,HardDrive,ShieldCheck,Globe} from 'lucide-react';
import {Link,useSearchParams} from 'react-router-dom';
import {api,json} from '../lib/api';
import ConfirmAction from './ConfirmAction';
import Modal from './Modal';
import {AgencyDriveCard} from './AgencyDrivePanel';
import {useAuth} from '../lib/session';
import './GoogleConnections.css';

const services={
 calendar:{title:'Google Agenda',description:'Consulte seus compromissos e envie atividades da sua agenda.',icon:CalendarDays},
 drive:{title:'Google Drive',description:'Selecione arquivos do seu Drive para compartilhar como links.',icon:HardDrive}
};
type Service=keyof typeof services;
type Status=Record<Service,{
 configured:boolean;
 connection:{email:string;needs_reconnect:boolean;tasks_enabled:boolean}|null;
}>;
const messages:Record<string,string>={
 connected:'Conta Google vinculada.',cancelled:'Autorização cancelada.',
 invalid:'A sessão de autorização expirou. Inicie a conexão novamente.',
 failed:'O Google não confirmou a conexão.',scope:'As permissões necessárias não foram concedidas.',
 tasks_scope:'Google Agenda vinculada. A permissão de leitura do Google Tasks ainda está pendente.',
 agency_connected:'Drive da agência conectado. A equipe já pode usar a aba Google Drive da equipe.'
};

function useGoogleConnections(){
 const [status,setStatus]=useState<Status>(),[error,setError]=useState('');
 useEffect(()=>{
  let active=true;
  api<Status>('/integrations/google').then(value=>{if(active)setStatus(value);}).catch(error=>{if(active)setError(error.message);});
  return()=>{active=false;};
 },[]);
 return {status,setStatus,error};
}

type ConnectionState=ReturnType<typeof useGoogleConnections>;

export default function GoogleConnections({query=''}:{query?:string}){
 const [params]=useSearchParams();
 const state=useGoogleConnections();
 const [selected,setSelected]=useState<Service|null>(null);
 const result=messages[params.get('google')||''];
 const term=query.trim().toLocaleLowerCase('pt-BR');
 const {user}=useAuth();
 const agencyShown=!term||'drive da agência google drive equipe'.includes(term);
 const ids=(Object.keys(services) as Service[]).filter(id=>!term||(services[id].title+' '+services[id].description).toLocaleLowerCase('pt-BR').includes(term));
 if(!ids.length&&!selected&&!agencyShown)return null;
 return <section className="integration-group" aria-label="Integrações do Google">
  <h2><span className="integration-group-icon" aria-hidden="true"><Globe size={14}/></span>Google<small>{ids.length+(agencyShown?1:0)}</small></h2>
  {result&&<p role="status" className="integration-note">{result}</p>}
  {state.error&&<p role="alert" className="error">{state.error}</p>}
  <div className="integration-grid">{ids.map(id=>{
   const {title,description,icon:Icon}=services[id];
   const entry=state.status?.[id],connected=!!entry?.connection;
   return <article className="integration-card" key={id}>
    <header><span className="integration-card-icon" aria-hidden="true"><Icon size={20}/></span><span className={'integration-chip'+(connected?' is-on':'')}>{connected?'Conectada':'Pessoal'}</span></header>
    <h3>{title}</h3><p>{description}</p>
    {(connected||!entry?.configured)&&<small>{connectionLabel(entry,state.error)}</small>}
    <button type="button" className={'integration-action'+(connected?'':' is-primary')} onClick={()=>setSelected(id)}>{connected?'Gerenciar':'Conectar'} <span className="sr-only">{title}</span></button>
   </article>;
  })}{agencyShown&&<AgencyDriveCard admin={user?.role==='admin'}/>}</div>
  {selected&&<GoogleConnectionDialog service={selected} state={state} onClose={()=>setSelected(null)}/>}
 </section>;
}

export function GoogleAgendaDialog({result,onClose,onChange}:{
 result:string|null;onClose:()=>void;onChange:()=>void;
}){
 const state=useGoogleConnections();
 return <GoogleConnectionDialog service="calendar" state={state} inAgenda result={result} onClose={onClose} onChange={onChange}/>;
}

function connectionLabel(entry:Status[Service]|undefined,error:string){
 if(entry?.connection)return entry.connection.email+(entry.connection.needs_reconnect?' · Reconexão necessária':'');
 if(entry)return entry.configured?'Conta pessoal desconectada':'Configuração do servidor pendente';
 return error?'Status indisponível':'Consultando conexão…';
}

function GoogleConnectionDialog({service,state,onClose,inAgenda=false,result,onChange}:{
 service:Service;state:ConnectionState;onClose:()=>void;inAgenda?:boolean;result?:string|null;onChange?:()=>void;
}){
 const {title,description,icon:Icon}=services[service];
 const entry=state.status?.[service],connection=entry?.connection;
 const [error,setError]=useState(''),[busy,setBusy]=useState(false),[disconnect,setDisconnect]=useState(false);
 const statusMessage=messages[result||''];
 const path='/integrations/google/'+service;
 const connect=async(tasks=false)=>{
  setBusy(true);setError('');
  try{
   const {url}=await api<{url:string}>(path+'/start',json('POST',{tasks,returnTo:inAgenda?'agenda':'settings'}));
   location.assign(url);
  }catch(error){setError((error as Error).message);setBusy(false);}
 };
 return <>
  <Modal title={title} className="google-connection-modal" onClose={()=>{if(!busy)onClose();}}>
   <div className="google-modal-body">
    <div className="google-modal-card"><Icon size={24} aria-hidden="true"/><div><strong>{connectionLabel(entry,state.error)}</strong><p>{description}</p></div></div>
    {statusMessage&&<p role="status">{statusMessage}</p>}
    <div className="google-modal-permissions">
     <ShieldCheck size={18} aria-hidden="true"/>
     {service==='calendar'
      ? <p>Compromissos e tarefas do Google ficam em <strong>Minha agenda</strong>. O envio de uma atividade ao Google é iniciado por você. A leitura do Google Tasks é opcional.</p>
      : <p>Você escolhe quais arquivos anexar. Quem receber um link ainda precisa da permissão de acesso no Drive.</p>}
    </div>
    {connection&&<div className="google-modal-management">
     {inAgenda&&(connection.tasks_enabled?<span className="status">Google Tasks autorizado</span>:<button type="button" className="btn" disabled={busy||!entry?.configured} onClick={()=>void connect(true)}>Ativar Google Tasks</button>)}
     {(service==='drive'||inAgenda)&&<button type="button" className="btn danger" disabled={busy} onClick={()=>setDisconnect(true)}>Desconectar</button>}
    </div>}
    {(error||state.error)&&<p role="alert" className="error">{error||state.error}</p>}
   </div>
   <footer className="ref-modal-footer">
    <button type="button" className="btn" disabled={busy} onClick={onClose}>Fechar</button>
    {service==='calendar'&&!inAgenda?<Link className="btn primary" to="/app/agenda?googleAgenda=1">Abrir na Agenda</Link>
     :<button type="button" className={connection&&!connection.needs_reconnect?'btn':'btn primary'} disabled={busy||!entry?.configured}
       onClick={()=>void connect()}>{busy?'Abrindo Google…':!connection?'Conectar conta Google':connection.needs_reconnect?'Reconectar':'Trocar conta'}</button>}
   </footer>
  </Modal>
  {disconnect&&<ConfirmAction title="Desconectar conta Google?" message="O 88MarkPro perderá o acesso concedido para esta integração." confirmLabel="Desconectar" onClose={()=>setDisconnect(false)}
   onConfirm={async()=>{
    await api(path,json('DELETE'));
    if(state.status&&entry)state.setStatus({...state.status,[service]:{...entry,connection:null}});
    setDisconnect(false);
    onChange?.();
   }}/>}
 </>;
}

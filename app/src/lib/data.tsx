import {io} from 'socket.io-client';
/* oxlint-disable react/only-export-components -- The context hook, catalog types and provider are one public data module. */
import {createContext,useContext,useEffect,useState,useCallback} from 'react';
import {api,json} from './api';
import {useAuth} from './session';
import {modules as catalog} from '../../../shared/catalog.js';
import {capabilitiesForResource,roleDefaults} from '../../../shared/permissions.js';
export type Field={key:string;label:string;type:string;system?:boolean;required?:boolean;resource?:string;options?:string[];default?:any;min?:number;max?:number};
export type Module={key:string;path:string;title:string;singular:string;description:string;fields:Field[];statuses:string[];group:string;hidden?:boolean;source:string;view?:string;canvas?:boolean;checklist?:boolean};
export type Item={id:string;title:string;status:string;version:number;clientId?:string;ownerId?:string;createdAt:string;updatedAt:string;createdBy:string;[key:string]:any};
export const modules=catalog as Module[];
export const byKey=Object.fromEntries(modules.map(m=>[m.key,m]));
type State={records:Record<string,Item[]>;users:any[];settings:Record<string,any>;approvals:any[];timeEntries:any[];timeEntryHistory:any[];timer:any;notifications:any[];notificationPreferences?:Record<string,boolean>;storageBytes:number;onboardingFacts?:{portal:boolean;social:boolean;post:boolean}|null};
type Data=State&{refresh:()=>Promise<void>;save:(resource:string,item:any,id?:string,version?:number)=>Promise<Item>;remove:(resource:string,item:Item)=>Promise<void>;run:(fn:()=>Promise<any>,message?:string)=>Promise<any>;canWrite:boolean;canManage:boolean;canCapability:(key:string)=>boolean;canResource:(resource:string)=>boolean;canEditResource:(resource:string)=>boolean;toast:(text:string)=>void};
const Ctx=createContext<Data>(null!);
export function DataProvider({children}:{children:React.ReactNode}){
 const {user}=useAuth();const [state,setState]=useState<State|null>(null),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const refresh=useCallback(async()=>{const value=await api<State>('/bootstrap');setState(value);setError('');},[]);
 // oxlint-disable-next-line react/set-state-in-effect -- Initial server hydration and subsequent polling are asynchronous.
 useEffect(()=>{refresh().catch(e=>setError(e.message));const id=setInterval(()=>{if(document.visibilityState==='visible')refresh().catch(e=>setError(e.message));},30000);return()=>clearInterval(id);},[refresh]);
 // Tempo real (Socket.IO): notificações e mudanças de registros chegam na hora; o polling de 30 s continua como reserva.
 useEffect(()=>{let timer:ReturnType<typeof setTimeout>|undefined;const later=()=>{clearTimeout(timer);timer=setTimeout(()=>{refresh().catch(()=>{});},300);};const socket=io({path:'/api/socket.io',withCredentials:true,transports:['websocket','polling']});socket.on('records:changed',later);socket.on('notification',(n:{title?:string})=>{later();if(n?.title)setNotice(n.title);});socket.on('conversation:message',(m:{conversationId:string})=>window.dispatchEvent(new CustomEvent('m88:conversation-message',{detail:m})));return()=>{clearTimeout(timer);socket.close();};},[refresh]);
 useEffect(()=>{if(notice){const id=setTimeout(()=>setNotice(''),6000);return()=>clearTimeout(id);}},[notice]);
 if(!state)return <main className="connection-screen"><p>{error||'Carregando sua agência…'}</p>{error&&<button className="btn" onClick={()=>refresh().catch(e=>setError(e.message))}>Tentar novamente</button>}</main>;
 const run=async(fn:()=>Promise<any>,message='Salvo com sucesso.')=>{const result=await fn();await refresh();if(message)setNotice(message);return result;};
 const canCapability=(key:string)=>user?.role==='admin'||(user?.permissions?.includes(key)??roleDefaults[user!.role].includes(key));
 const canResource=(resource:string)=>resource==='clients'?canCapability('clients'):capabilitiesForResource(resource).some(canCapability);
 const canEditResource=(resource:string)=>user?.role!=='viewer'&&canResource(resource)&&(resource!=='clients'||canCapability('clientData'));
  return <Ctx.Provider value={{...state,refresh,run,toast:setNotice,canCapability,canResource,canEditResource,canWrite:user?.role!=='viewer',canManage:canCapability('finance')||user?.role==='admin',save:(resource,item,id,version)=>run(()=>api<Item>(`/records/${resource}${id?'/'+id:''}`,json(id?'PUT':'POST',{...item,...(id?{version}:{})}))),remove:(resource,item)=>run(()=>api(`/records/${resource}/${item.id}`,json('DELETE',{version:item.version,...(['tasks','socialPosts','clients'].includes(resource)?{confirmed:true}:{})})),'Registro excluído.')}}>
 {error&&<div className="error sync-error" role="alert">Falha ao atualizar: {error} <button onClick={()=>refresh().catch(e=>setError(e.message))}>Tentar novamente</button></div>}{children}{notice&&<div className="toast" role="status">{notice}<button aria-label="Fechar aviso" onClick={()=>setNotice('')}>×</button></div>}
 </Ctx.Provider>;
}
export const useData=()=>useContext(Ctx);
export function editable(mod:Module,item:Item|Record<string,any>){const keys=mod.fields.map(f=>f.key).concat(['status','checkItems','nodes','edges']);return Object.fromEntries(Object.entries(item).filter(([key])=>keys.includes(key)));}

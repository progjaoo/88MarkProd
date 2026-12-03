/* oxlint-disable react/only-export-components -- Session context and its hook intentionally share their public module. */
import {createContext,useContext,useEffect,useState} from 'react';
import {api,json} from './api';
export type User={id:string;name:string;email:string;role:'admin'|'manager'|'member'|'viewer';active:boolean;phone?:string;jobTitle?:string;document?:string;department?:string;avatarDataUrl?:string;signatureStyle?:string;signatureDataUrl?:string;financeEmails?:boolean;permissions:string[];clientScope:{all:boolean;clientIds:string[]}};
type Auth={user:User|null;ready:boolean;needsSetup:boolean;login:(email:string,password:string,otp?:string,remember?:boolean)=>Promise<void>;setup:(data:Record<string,string>)=>Promise<void>;refreshUser:()=>Promise<void>;logout:()=>Promise<void>};
const Ctx=createContext<Auth>(null!);
export function AuthProvider({children}:{children:React.ReactNode}){
 const [user,setUser]=useState<User|null>(null),[ready,setReady]=useState(false),[needsSetup,setSetup]=useState(false),[error,setError]=useState('');
 useEffect(()=>{let live=true;Promise.all([api('/auth/status'),api<User>('/auth/me').catch(e=>{if(e.status===401)return null;throw e;})]).then(([status,u])=>{if(live){setSetup(status.needsSetup);setUser(u);setReady(true);}}).catch(e=>{if(live)setError(e.message);});const expired=()=>setUser(null);window.addEventListener('session-expired',expired);return()=>{live=false;window.removeEventListener('session-expired',expired);};},[]);
 if(error)return <div className="connection-screen"><h1>Não foi possível conectar ao servidor</h1><p>{error}</p><button className="btn" onClick={()=>location.reload()}>Tentar novamente</button></div>;
 return <Ctx.Provider value={{user,ready,needsSetup,refreshUser:async()=>{setUser(await api<User>('/auth/me'));},login:async(email,password,otp,remember=true)=>{setUser(await api<User>('/auth/login',json('POST',{email,password,remember,...(otp?{otp}:{})})));},setup:async(data)=>{setUser(await api<User>('/auth/setup',json('POST',data)));setSetup(false);},logout:async()=>{await api('/auth/logout',json('POST'));setUser(null);}}}>{children}</Ctx.Provider>;
}
export const useAuth=()=>useContext(Ctx);

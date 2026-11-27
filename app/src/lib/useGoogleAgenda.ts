import {useEffect,useState} from 'react';
import {api} from './api';

export type GoogleAgendaItem={
 id:string;title:string;start:string;end:string;allDay:boolean;done:boolean;kind:'event'|'task';url:string
};
type Result={connected:false}|{
 connected:true;calendars:{id:string;title:string;primary:boolean}[];calendar:string;
 items:GoogleAgendaItem[];tasksEnabled:boolean;tasksError:boolean
};

export function useGoogleAgenda(enabled:boolean,from:string,to:string,calendar:string){
 const [snapshot,setSnapshot]=useState<{key:string;result:Result;error:string}|null>(null);
 const [revision,refresh]=useState(0);
 const key=new URLSearchParams({from,to,...(calendar?{calendar}:{})}).toString();
 useEffect(()=>{
  if(!enabled)return;
  let closed=false,request:AbortController|null=null;
  async function load(){
   if(request)return;
   request=new AbortController();
   try{
    const result=await api<Result>('/integrations/google/calendar/agenda?'+key,{signal:request.signal});
    if(!closed)setSnapshot({key,result,error:''});
   }catch(error){
    if(!closed)setSnapshot({key,result:{connected:false},error:(error as Error).message});
   }finally{request=null;}
  }
  void load();
  const refreshVisible=()=>{if(document.visibilityState==='visible')void load();};
  const interval=window.setInterval(refreshVisible,60000);
  document.addEventListener('visibilitychange',refreshVisible);
  return()=>{closed=true;request?.abort();window.clearInterval(interval);document.removeEventListener('visibilitychange',refreshVisible);};
 },[enabled,key,revision]);
 const current=enabled&&snapshot?.key===key?snapshot:null;
 return {result:current?.result,error:current?.error||'',refresh:()=>refresh(value=>value+1)};
}


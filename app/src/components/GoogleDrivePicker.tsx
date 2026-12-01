import {useState} from 'react';
import {HardDrive} from 'lucide-react';
import {api,json} from '../lib/api';
import './GoogleDrivePicker.css';

type Builder={
 setAppId(value:string):Builder;
 setDeveloperKey(value:string):Builder;
 setOAuthToken(value:string):Builder;
 setOrigin(value:string):Builder;
 addView(value:unknown):Builder;
 setCallback(callback:(result:{action:string;docs?:{id:string}[]})=>void):Builder;
 build():{setVisible(visible:boolean):void};
};
type PickerWindow=Window&{
 gapi?:{load(module:string,options:{callback:()=>void;onerror:()=>void;timeout:number;ontimeout:()=>void}):void};
 google?:{picker:{PickerBuilder:new()=>Builder;DocsView:new()=>{setMode(mode:string):unknown};DocsViewMode:{LIST:string}}};
};
let loading:Promise<void>|undefined;
function loadPicker(){
 const w=window as PickerWindow;
 return loading??=(new Promise<void>((resolve,reject)=>{
  const failed=()=>reject(Error('Não foi possível carregar o seletor do Google Drive.'));
  const ready=()=>w.gapi?w.gapi.load('picker',{callback:resolve,onerror:failed,timeout:12000,ontimeout:failed}):failed();
  if(w.gapi){ready();return;}
  const script=document.createElement('script');
  script.src='https://apis.google.com/js/api.js';
  script.async=true;
  script.onload=ready;
  script.onerror=()=>{script.remove();failed();};
  document.head.append(script);
 }).catch(error=>{loading=undefined;throw error;}));
}

// Abre o seletor do Google Drive e devolve o arquivo escolhido (nome e link), ou null se a pessoa cancelar.
// Erros da API (Drive não conectado, seletor não configurado) chegam como ApiError com o status.
// source 'agency' usa a conta Google da agência (Drive da equipe), sem a pessoa conectar a própria conta.
export async function pickDriveFile(onActive?:(open:boolean)=>void,source:'mine'|'agency'='mine'){
 const base=source==='agency'?'/agency-drive':'/integrations/google/drive';
 const session=await api<{token:string;key:string;project:string}>(base+'/picker',json('POST'));
 await loadPicker();
 const picker=(window as PickerWindow).google!.picker;
 return new Promise<{url:string;name:string}|null>((resolve,reject)=>{
  const overlay=new picker.PickerBuilder().setAppId(session.project).setDeveloperKey(session.key).setOAuthToken(session.token)
   .setOrigin(location.origin).addView(new picker.DocsView().setMode(picker.DocsViewMode.LIST))
   .setCallback(async result=>{
    if(result.action==='cancel'){onActive?.(false);resolve(null);return;}
    if(result.action!=='picked')return;
    try{resolve(await api<{url:string;name:string}>(base+'/file',json('POST',{id:result.docs?.[0]?.id})));}
    catch(error){reject(error);}
    finally{onActive?.(false);}
   }).build();
  onActive?.(true);
  overlay.setVisible(true);
 });
}
export default function GoogleDrivePicker({disabled,onSelected,onActive}:{disabled:boolean;onSelected:(file:{url:string;name:string})=>void;onActive?:(open:boolean)=>void}){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 async function choose(){
  setBusy(true);setError('');
  try{
   const session=await api<{token:string;key:string;project:string}>('/integrations/google/drive/picker',json('POST'));
   await loadPicker();
   const picker=(window as PickerWindow).google!.picker;
   const overlay=new picker.PickerBuilder().setAppId(session.project).setDeveloperKey(session.key).setOAuthToken(session.token)
    .setOrigin(location.origin).addView(new picker.DocsView().setMode(picker.DocsViewMode.LIST))
    .setCallback(async result=>{
     if(result.action==='cancel'){onActive?.(false);setBusy(false);return;}
     if(result.action!=='picked')return;
     try{
      const id=result.docs?.[0]?.id;
      const file=await api<{url:string;name:string}>('/integrations/google/drive/file',json('POST',{id}));
      onSelected(file);
     }catch(error){setError((error as Error).message);}
     finally{onActive?.(false);setBusy(false);}
    }).build();
   onActive?.(true);
   overlay.setVisible(true);
  }catch(error){onActive?.(false);setError((error as Error).message);setBusy(false);}
 }
 return <>
  <button type="button" data-drive-picker className="btn" disabled={disabled||busy} onClick={()=>void choose()}><HardDrive size={15}/>{busy?'Abrindo Drive…':'Google Drive'}</button>
  {error&&<span className="error" role="alert">{error}</span>}
 </>;
}

import {workbookXlsx} from '../../../shared/xlsx.js';
export class ApiError extends Error { status:number; needsCode?:boolean; constructor(message:string,status:number){super(message);this.status=status;} }
const apiBase=import.meta.env.VITE_API_BASE_URL || (['127.0.0.1','localhost'].includes(location.hostname)&&location.port==='56252'?`http://${location.hostname}:8088/api`:'/api');
export const apiUrl=(path:string)=>apiBase+path;
export async function api<T=any>(path:string, options:RequestInit={}):Promise<T>{
  if(options.body instanceof FormData){
    const {prepareFormData,uploadBody}=await import('./directUpload');
    const form=await prepareFormData(path,options.body);
    options={...options,body:form};
    const prepared=await uploadBody(path,form,apiBase);
    if(prepared)options={...options,body:JSON.stringify(prepared),headers:{...options.headers,'Content-Type':'application/json','X-Direct-Upload':'1'}};
  }
  const multipart=options.body instanceof FormData;
  // Falha de rede (servidor reiniciando, sem conexão) vira mensagem em português em vez do 'Failed to fetch' do navegador.
  let response:Response;
  try{response=await fetch(apiUrl(path),{credentials:'include',...options,headers:{...(!multipart&&options.body?{'Content-Type':'application/json'}:{}),...options.headers}});}
  catch(error){if((error as Error)?.name==='AbortError')throw error;throw new ApiError('Não foi possível falar com o servidor. Confira a conexão e tente de novo.',0);}
  if(!response.headers.get('content-type')?.includes('application/json'))throw new ApiError('O servidor não respondeu com JSON. Confira o endereço da API e os containers.',502);
  const data=await response.json();
  if(!response.ok){if(response.status===401&&!['/auth/','/portal/','/public/'].some(prefix=>path.startsWith(prefix)))window.dispatchEvent(new Event('session-expired'));const failure=new ApiError(data.error||'Falha na solicitação.',response.status);if(data.needsCode)failure.needsCode=true;throw failure;}
  return data;
}
export const json=(method:string,body?:unknown):RequestInit=>({method,...(body===undefined?{}:{body:JSON.stringify(body)})});
export const money=(n:number=0)=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n);
export const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export const dayOf=(s:string)=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(s));
export const dateLabel=(s?:string)=>s?new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',...(s.length>10?{timeStyle:'short'}:{})}).format(new Date(s.length===10?s+'T12:00:00-03:00':s)):'—';
export function localDateTime(s:string){if(!s)return '';return new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(s)).replace(' ','T');}
export const hours=(seconds:number)=>`${Math.floor(seconds/3600)}h ${Math.floor((seconds%3600)/60)}min`;
export function downloadCsv(name:string, rows:unknown[][]){
  const cell=(x:unknown)=>{let v=String(x??'');if(/^[=+@\-\t\r]/.test(v))v="'"+v;return '"'+v.replaceAll('"','""')+'"';};
  const blob=new Blob(['\uFEFF'+rows.map(r=>r.map(cell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'});
  const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;a.click();URL.revokeObjectURL(url);
}

export function downloadXlsx(name:string,rows:unknown[][]){
 const bytes=workbookXlsx(rows),url=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
 const anchor=document.createElement('a');anchor.href=url;anchor.download=name;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}

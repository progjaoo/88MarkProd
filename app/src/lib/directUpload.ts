import {upload} from '@vercel/blob/client';
let direct:Promise<boolean>|undefined;
export async function uploadBody(path:string,body:FormData,base:string){
 if(!direct)direct=fetch(base+'/storage/config',{credentials:'include'}).then(r=>r.ok?r.json():{direct:false}).then(r=>!!r.direct).catch(()=>{direct=undefined;return false;});
 if(!await direct)return null;
 const selected=[...body.values()].filter((v):v is File=>v instanceof File);
 if(selected.length>50||selected.reduce((sum,file)=>sum+file.size,0)>100*1024*1024)throw new Error('Envie até 50 arquivos, somando até 100 MB por lote.');
 if(selected.some(file=>!file.size||file.size>20*1024*1024))throw new Error('Cada arquivo deve ter entre 1 byte e 20 MB.');
 const fields:Record<string,string>={},uploads:{field:string;filename:string}[]=[];
 for(const [field,value] of body.entries()){
  if(typeof value==='string'){fields[field]=value;continue;}
  if(!value.size||value.size>20*1024*1024)throw new Error('Selecione um arquivo de até 20 MB.');
  const filename=crypto.randomUUID(),target=new URL(base+path,location.origin).pathname;
  await upload('files/'+filename,value,{access:'private',handleUploadUrl:base+'/storage/upload',multipart:value.size>4*1024*1024,
   contentType:value.type||'application/octet-stream',clientPayload:JSON.stringify({target,name:value.name.slice(0,250),mime:value.type||'application/octet-stream',size:value.size})});
  uploads.push({field,filename});
 }
 return uploads.length?{fields,uploads}:null;
}

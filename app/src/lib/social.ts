import {api,apiUrl} from './api';
export type SocialAsset={id:string;clientId:string;name:string;mime:string;size:number;altText:string};
export type SocialTarget={id:string;network:'Instagram'|'Facebook';accountId:string|null;accountName:string;status:string;scheduledAt:string|null;publishedAt:string|null;permalink:string;lastError:string;scheduleSyncState?:'none'|'pending'|'active'|'error'|'delete_pending';caption:string;kind:string;hasExternalId:boolean;unread:number};
export type SocialPost={id:string;title:string;status:string;version:number;clientId:string;clientTitle:string;caption:string;format:string;firstComment:string;collaborators:string[];scheduledAt:string|null;media:SocialAsset[];targets:SocialTarget[]};
export const assetUrl=(id:string)=>apiUrl('/social/assets/'+id+'/file');
export const statusTone=(status:string)=>status==='Publicado'?'ok':['Falhou','Resultado incerto'].includes(status)?'bad':status==='Cancelado'?'off':'wait';
/** O que pode ser editado: nada está saindo agora e ainda falta publicar em alguma conta. */
export const canEditPost=(post:SocialPost)=>!post.targets.some(t=>['Em processamento','Resultado incerto'].includes(t.status))&&post.targets.some(t=>t.status!=='Publicado');

/** O Instagram só aceita JPEG de até 8 MB: converte PNG e WebP e reduz imagens muito grandes no navegador. */
async function toJpeg(file:File):Promise<File>{
 if(file.type==='image/jpeg'&&file.size<=8*1024*1024)return file;
 let bitmap:ImageBitmap;
 try{bitmap=await createImageBitmap(file);}catch{throw new Error(`Não foi possível ler ${file.name}. Use JPEG, PNG ou WebP.`);}
 const scale=Math.min(1,2160/Math.max(bitmap.width,bitmap.height)),canvas=document.createElement('canvas');
 canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
 const ctx=canvas.getContext('2d');if(!ctx)throw new Error('O navegador não conseguiu converter a imagem.');
 ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
 const blob=await new Promise<Blob|null>(done=>canvas.toBlob(done,'image/jpeg',.92));
 if(!blob)throw new Error('O navegador não conseguiu converter a imagem.');
 return new File([blob],file.name.replace(/\.[^.]+$/,'')+'.jpg',{type:'image/jpeg'});
}
export async function uploadSocialAsset(clientId:string,file:File):Promise<SocialAsset>{
 const ready=file.type.startsWith('image/')?await toJpeg(file):file;
 if(!['image/jpeg','video/mp4'].includes(ready.type))throw new Error(`${file.name}: use imagem ou vídeo MP4.`);
 if(ready.size>20*1024*1024)throw new Error(`${file.name}: o arquivo passa de 20 MB.`);
 const form=new FormData();form.append('file',ready);
 return api<SocialAsset>('/social/assets/'+clientId,{method:'POST',body:form});
}

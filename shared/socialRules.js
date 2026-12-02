// Regras de publicação por rede: a tela usa para avisar antes de agendar; o servidor decide.
// Limites do app: 20 MB por arquivo e até 10 mídias por publicação.
export const captionLimits={Instagram:2200,Facebook:5000};
export const maxMedia=10;
/** @param {{network:string,format?:string,caption?:string,media?:{mime:string,size:number}[],collaborators?:string[]}} input @returns {{kind?:string,error?:string}} */
export function planDelivery({network,format='Automático',caption='',media=[],collaborators=[]}){
 const videos=media.filter(m=>m.mime.startsWith('video/')),images=media.filter(m=>m.mime.startsWith('image/'));
 if(media.length>maxMedia)return {error:`use até ${maxMedia} mídias por publicação.`};
 if(videos.length+images.length!==media.length)return {error:'só imagem e vídeo podem ser publicados.'};
 if(videos.some(m=>m.mime!=='video/mp4'))return {error:'o vídeo precisa ser MP4.'};
 const kind=format==='Automático'?'Feed':format,story=kind==='Story'&&network==='Instagram';
 if(!story&&caption.length>(captionLimits[network]||2200))return {error:`a legenda passa de ${captionLimits[network]} caracteres.`};
 if(network==='Instagram'){
  if(!media.length)return {error:'adicione uma imagem ou um vídeo.'};
  if(images.some(m=>m.mime!=='image/jpeg'))return {error:'o Instagram só aceita imagem JPEG.'};
  if(images.some(m=>m.size>8*1024*1024))return {error:'cada imagem pode ter até 8 MB.'};
  if((caption.match(/(^|\s)#[^\s#]+/g)||[]).length>30)return {error:'use até 30 hashtags.'};
  if(collaborators.length>3)return {error:'convide até 3 colaboradores.'};
  if(kind==='Reels')return videos.length===1&&media.length===1?{kind:'REELS'}:{error:'Reels pede exatamente um vídeo.'};
  if(kind==='Story')return media.length===1?{kind:'STORIES'}:{error:'Story pede exatamente uma foto ou um vídeo.'};
  if(media.length>1)return {kind:'CAROUSEL'};
  if(videos.length)return format==='Automático'?{kind:'REELS'}:{error:'vídeo sozinho sai como Reels: escolha Reels ou Automático.'};
  return {kind:'IMAGE'};
 }
 if(network==='Facebook'){
  if(kind==='Reels'||kind==='Story')return {error:`${kind} ainda não está disponível para a Página; use Feed ou Automático.`};
  if(images.some(m=>!['image/jpeg','image/png'].includes(m.mime)))return {error:'use imagem JPEG ou PNG.'};
  if(images.some(m=>m.size>10*1024*1024))return {error:'cada imagem pode ter até 10 MB.'};
  if(videos.length)return media.length===1?{kind:'VIDEO'}:{error:'a Página aceita um vídeo sozinho ou só imagens.'};
  if(!media.length&&!caption.trim())return {error:'escreva a legenda ou adicione uma mídia.'};
  return {kind:media.length?'PHOTOS':'TEXT'};
 }
 return {error:'rede ainda não disponível.'};
}

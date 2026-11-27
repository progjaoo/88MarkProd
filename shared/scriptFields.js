export const sceneFields=[['visual','Imagem'],['shot','Take e plano'],['screenText','Texto na tela'],['speech','Fala'],['audio','Trilha e efeitos'],['notes','Observações']];
export const scriptHeaderFields=[['objective','Objetivo'],['audience','Público'],['tone','Tom'],['cta','CTA'],['hashtags','Hashtags'],['caption','Legenda sugerida']];
export const scriptFormats=['Reels','Vídeo vertical','Vídeo horizontal','Institucional','Stories','Áudio'];
export function scriptSummary(scenes){return {count:scenes.length,seconds:scenes.reduce((n,s)=>n+Number(s.seconds||0),0),speechSeconds:Math.ceil(scenes.map(s=>s.speech||'').join(' ').trim().split(/\s+/).filter(Boolean).length/2.5)};}

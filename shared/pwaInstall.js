/**
 * @param {{standalone:boolean,userAgent:string,maxTouchPoints:number,hasPrompt:boolean}} device
 * @returns {'installed'|'prompt'|'ios'|'unavailable'}
 */
export function installMode({standalone,userAgent,maxTouchPoints,hasPrompt}){
  if(standalone)return 'installed';
  if(hasPrompt)return 'prompt';
  // O iPad se apresenta como Mac; o toque é o que o diferencia.
  const ios=/iPhone|iPad|iPod/.test(userAgent)||(/Macintosh/.test(userAgent)&&maxTouchPoints>1);
  return ios?'ios':'unavailable';
}

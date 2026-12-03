// Instalação como aplicativo: marcas na página só nas telas da equipe, service worker e convite do navegador.
import {useSyncExternalStore} from 'react';
import {isTeamRoute} from '../../../shared/pwaRoutes.js';
import {installMode} from '../../../shared/pwaInstall.js';
import {watchStaleBuild} from '../../../shared/pwaUpdate.js';

type InstallPrompt=Event&{prompt:()=>Promise<unknown>};
let deferred:InstallPrompt|null=null,installed=false;
const listeners=new Set<()=>void>();
const notify=()=>listeners.forEach(listener=>listener());

const TAGS:[string,Record<string,string>][]=[
 ['link',{rel:'manifest',href:'/manifest.webmanifest'}],
 ['link',{rel:'apple-touch-icon',href:'/icons/apple-touch-icon.png'}],
 ['meta',{name:'apple-mobile-web-app-capable',content:'yes'}],
 ['meta',{name:'mobile-web-app-capable',content:'yes'}],
 ['meta',{name:'apple-mobile-web-app-title',content:'88MarkPro'}],
 ['meta',{name:'apple-mobile-web-app-status-bar-style',content:'default'}],
 ['meta',{name:'theme-color',content:'#ffffff'}],
];
// Mesma cor da barra do topo, para a barra do navegador acompanhar o tema.
const syncThemeColor=()=>document.querySelector('meta[name="theme-color"][data-pwa]')?.setAttribute('content',document.documentElement.dataset.theme==='dark'?'#202027':'#ffffff');

/** Chamar antes de renderizar: o navegador pode oferecer a instalação logo no carregamento. */
export function startPwa(){
 watchStaleBuild(window,{online:()=>navigator.onLine,ask:message=>window.confirm(message),reload:()=>window.location.reload()});
 window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();deferred=event as InstallPrompt;notify();});
 window.addEventListener('appinstalled',()=>{deferred=null;installed=true;notify();});
 new MutationObserver(syncThemeColor).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
}

export function applyPwaRoute(pathname:string){
 const current=document.head.querySelectorAll('[data-pwa]');
 if(!isTeamRoute(pathname)){current.forEach(node=>node.remove());return;}
 if(!current.length)for(const [tag,attributes] of TAGS){
  const node=document.createElement(tag);
  for(const [name,value] of Object.entries(attributes))node.setAttribute(name,value);
  node.setAttribute('data-pwa','');
  document.head.append(node);
 }
 syncThemeColor();
 // Sem service worker o app continua funcionando; só não há o aviso de "sem conexão".
 if(import.meta.env.PROD&&'serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
}

const subscribe=(listener:()=>void)=>{listeners.add(listener);return()=>{listeners.delete(listener);};};
const currentMode=()=>installMode({
 standalone:installed||window.matchMedia('(display-mode: standalone)').matches||(navigator as Navigator&{standalone?:boolean}).standalone===true,
 userAgent:navigator.userAgent,maxTouchPoints:navigator.maxTouchPoints,hasPrompt:!!deferred});
export const useInstallMode=()=>useSyncExternalStore(subscribe,currentMode);

/** O convite do navegador só pode ser usado uma vez. */
export async function promptInstall(){
 const event=deferred;
 if(!event)return;
 deferred=null;notify();
 await event.prompt();
}

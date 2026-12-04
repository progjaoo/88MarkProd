import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import vm from 'node:vm';
import {isTeamRoute} from '../shared/pwaRoutes.js';
import {installMode} from '../shared/pwaInstall.js';
import {watchStaleBuild} from '../shared/pwaUpdate.js';

test('só as telas da equipe são instaláveis',()=>{
  for(const path of ['/app','/app/','/app/clientes','/login'])assert.equal(isTeamRoute(path),true,path);
  for(const path of ['/','/application','/portal','/portal/convite/x','/public/proposals/x','/agendar/x','/privacidade','/convite/x'])assert.equal(isTeamRoute(path),false,path);
});

test('modo de instalação por aparelho',()=>{
  const base={standalone:false,userAgent:'Mozilla/5.0 (Linux; Android 14)',maxTouchPoints:5,hasPrompt:false};
  const iphone='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)';
  const mac='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)';
  assert.equal(installMode({...base,hasPrompt:true}),'prompt');
  assert.equal(installMode({...base,userAgent:iphone}),'ios');
  assert.equal(installMode({...base,userAgent:mac}),'ios'); // iPad se apresenta como Mac
  assert.equal(installMode({...base,userAgent:mac,maxTouchPoints:0}),'unavailable');
  assert.equal(installMode(base),'unavailable');
  assert.equal(installMode({...base,userAgent:iphone,standalone:true}),'installed');
});

// O contêiner só tem app/dist; o repositório só tem app/public antes do build.
const asset=name=>{
  const file=['app/public/','app/dist/'].map(dir=>new URL('../'+dir+name,import.meta.url)).find(url=>existsSync(url));
  assert.ok(file,name+' ausente');return readFileSync(file);
};
const pngSize=name=>{const body=asset(name);return [body.readUInt32BE(16),body.readUInt32BE(20)];};

test('manifesto abre o app da equipe em tela cheia',()=>{
  const m=JSON.parse(asset('manifest.webmanifest'));
  assert.deepEqual(
    [m.name,m.short_name,m.id,m.start_url,m.scope,m.display,m.lang,m.background_color,m.theme_color],
    ['88MarkPro','88MarkPro','/app','/app','/','standalone','pt-BR','#111113','#ffffff']);
  assert.deepEqual(m.icons.map(i=>[i.src,i.sizes,i.purpose]),[
    ['/icons/icon-192.png','192x192','any'],
    ['/icons/icon-512.png','512x512','any'],
    ['/icons/icon-maskable-512.png','512x512','maskable']]);
  for(const icon of m.icons){const size=Number(icon.sizes.split('x')[0]);assert.deepEqual(pngSize(icon.src.slice(1)),[size,size]);}
  assert.deepEqual(pngSize('icons/apple-touch-icon.png'),[180,180]);
});

function worker({network}){
  const listeners={},stored=[];
  const context={URL,Promise,
    self:{addEventListener:(type,fn)=>{listeners[type]=fn;},skipWaiting:async()=>{},clients:{claim:async()=>{}}},
    fetch:network,
    caches:{open:async()=>({addAll:async urls=>stored.push(...urls),put:async url=>stored.push(url)}),
      match:async url=>'cache:'+url,keys:async()=>[],delete:async()=>true}};
  vm.runInNewContext(asset('sw.js').toString(),context);
  const request=(mode,path)=>{let response;listeners.fetch({request:{mode,url:'https://exemplo.test'+path},respondWith:value=>{response=value;}});return response;};
  const install=async()=>{let done;listeners.install({waitUntil:value=>{done=value;}});await done;};
  return {request,install,stored};
}

test('sw não intercepta API nem arquivos do app',()=>{
  const sw=worker({network:async()=>'rede'});
  assert.equal(sw.request('cors','/api/me'),undefined);
  assert.equal(sw.request('navigate','/api/google/callback'),undefined);
  assert.equal(sw.request('no-cors','/assets/index.js'),undefined);
});

test('navegação usa a rede e não guarda páginas',async()=>{
  const sw=worker({network:async()=>'rede'});
  assert.equal(await sw.request('navigate','/app/clientes'),'rede');
  assert.deepEqual(sw.stored,[]);
});

test('sem internet mostra o aviso, a única página guardada',async()=>{
  const sw=worker({network:async()=>{throw new TypeError('offline');}});
  await sw.install();
  assert.deepEqual([...sw.stored],['/offline.html']);
  assert.equal(await sw.request('navigate','/app'),'cache:/offline.html');
  const page=asset('offline.html').toString();
  assert.match(page,/Sem conexão/);assert.match(page,/Tentar de novo/);
  assert.doesNotMatch(page,/<script|<img|<link/i); // tem de funcionar sozinha e sob a CSP
});

test('depois de uma publicação, arquivo ausente oferece atualizar sem forçar',()=>{
  const target=new EventTarget(),asked=[];let reloads=0,answer=false,online=true;
  watchStaleBuild(target,{online:()=>online,ask:message=>{asked.push(message);return answer;},reload:()=>{reloads++;}});
  const fail=()=>{const event=new Event('vite:preloadError',{cancelable:true});target.dispatchEvent(event);return event;};
  assert.equal(fail().defaultPrevented,false); // o erro continua chegando a quem pediu o arquivo
  assert.equal(reloads,0);
  assert.match(asked[0],/versão nova/);assert.match(asked[0],/não foi salvo/);
  online=false;answer=true;fail(); // sem internet não é versão nova, e recarregar perderia a tela
  assert.deepEqual([asked.length,reloads],[1,0]);
  online=true;fail();
  assert.equal(reloads,1);
});

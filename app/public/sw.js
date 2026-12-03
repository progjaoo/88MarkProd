// Só trata a abertura de páginas: usa a rede e, sem internet, mostra o aviso.
// Nunca intercepta /api e não guarda telas nem dados no aparelho.
const CACHE='88markpro-offline-v1';
const OFFLINE='/offline.html';

self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll([OFFLINE])).then(()=>self.skipWaiting()));
});

self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys()
    .then(keys=>Promise.all(keys.filter(key=>key.startsWith('88markpro-')&&key!==CACHE).map(key=>caches.delete(key))))
    .then(()=>self.clients.claim()));
});

self.addEventListener('fetch',event=>{
  const {request}=event;
  if(request.mode!=='navigate'||new URL(request.url).pathname.startsWith('/api'))return;
  event.respondWith(fetch(request).catch(()=>caches.match(OFFLINE)));
});

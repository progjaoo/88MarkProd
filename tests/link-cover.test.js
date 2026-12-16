import test from 'node:test';
import assert from 'node:assert/strict';
import {isCanvaLink,extractMetaImage,resolveLinkCover,canvaScreenUrl,resolveCanvaThumbnailUrl} from '../server/linkCover.js';

const png=new Uint8Array([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a,1,2,3]);

test('extrai capa de metatags em ordem variada, entidades e URL relativa',()=>{
 const html='<meta content="https://media.canva.com/a.png?x=1&amp;y=2" property="og:image"><meta name="twitter:image" content="/thumb.png">';
 assert.equal(extractMetaImage(html,'https://www.canva.com/design/abc/view'),'https://media.canva.com/a.png?x=1&y=2');
 assert.equal(extractMetaImage('<meta name="twitter:image" content="thumb.png">','https://www.canva.com/design/abc/view'),'https://www.canva.com/design/abc/thumb.png');
 assert.equal(extractMetaImage('<meta property="og:image" content="https://evil.test/a.png">','https://www.canva.com/x'),'https://evil.test/a.png');
});

test('resolve capa do Canva seguindo redirect e baixando imagem',async()=>{
 const calls=[];
 const fetchImpl=async(url)=>{
  calls.push(url);
  if(url==='https://canva.link/test')return new Response(null,{status:302,headers:{location:'https://www.canva.com/design/abc/view'}});
  if(url==='https://www.canva.com/design/abc/view')return new Response('<meta property="og:image" content="https://media.canva.com/cover.png?x=1&amp;y=2">',{status:200,headers:{'content-type':'text/html'}});
  if(url==='https://media.canva.com/cover.png?x=1&y=2')return new Response(png,{status:200,headers:{'content-type':'image/png'}});
  return new Response(null,{status:404});
 };
 const cover=await resolveLinkCover('https://canva.link/test',{fetchImpl,timeoutMs:3000});
 assert.equal(cover.mime,'image/png');
 assert.equal(cover.buffer.length,png.length);
 assert.deepEqual(calls,['https://canva.link/test','https://www.canva.com/design/abc/view','https://media.canva.com/cover.png?x=1&y=2']);
});

test('nao busca hosts fora do Canva e tolera bloqueio 403',async()=>{
 let calls=0;
 const fetchImpl=async(url)=>{calls++;if(url.includes('blocked'))return new Response('blocked',{status:403,headers:{'content-type':'text/html'}});return new Response(png,{status:200,headers:{'content-type':'image/png'}});};
 assert.equal(isCanvaLink('https://canva.link/test'),true);
 assert.equal(isCanvaLink('https://example.com/arte.png'),false);
 assert.equal(await resolveLinkCover('https://example.com/arte.png',{fetchImpl}),null);
 assert.equal(calls,0);
 assert.equal(await resolveLinkCover('https://www.canva.com/design/blocked/view',{fetchImpl,providerUrl:''}),null);
});

test('provedor opcional de captura devolve imagem quando o fetch direto falha',async()=>{
 const fetchImpl=async(url)=>{
  if(url.startsWith('https://preview.test/'))return new Response(JSON.stringify({url:'https://media.canva.com/fallback.png'}),{status:200,headers:{'content-type':'application/json'}});
  if(url==='https://media.canva.com/fallback.png')return new Response(png,{status:200,headers:{'content-type':'image/png'}});
  return new Response('blocked',{status:403,headers:{'content-type':'text/html'}});
 };
 const cover=await resolveLinkCover('https://www.canva.com/design/abc/view',{fetchImpl,timeoutMs:3000,providerUrl:'https://preview.test/capture'});
 assert.equal(cover.mime,'image/png');
 assert.equal(cover.buffer.length,png.length);
});

test('resolve URL de tela do Canva para miniatura mesmo quando o fetch e bloqueado',async()=>{
 assert.equal(canvaScreenUrl('https://www.canva.com/design/AAA/BBB/edit?x=1'),'https://www.canva.com/design/AAA/BBB/screen');
 assert.equal(canvaScreenUrl('https://canva.link/curto'),'');
 const fetchImpl=async(url)=>{if(url==='https://canva.link/x')return new Response(null,{status:301,headers:{location:'https://www.canva.com/design/ID/TOK/edit?utm=1'}});return new Response('blocked',{status:403,headers:{'content-type':'text/html'}});};
 assert.equal(await resolveCanvaThumbnailUrl('https://canva.link/x',{fetchImpl}),'https://www.canva.com/design/ID/TOK/screen');
});

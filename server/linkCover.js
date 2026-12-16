import {randomUUID} from 'node:crypto';
import {removeStoredFile, storedFilePath, writeStoredFile} from './blobStorage.js';

const MAX_BYTES=8*1024*1024;
const REDIRECTS=new Set([301,302,303,307,308]);

function decodeEntities(value){
 return value.replace(/&amp;|&quot;|&#39;|&lt;|&gt;|&#x([0-9a-f]+);|&#(\d+);/gi,(match,hex,dec)=>{
  if(hex)return String.fromCodePoint(parseInt(hex,16));
  if(dec)return String.fromCodePoint(Number(dec));
  return {'&amp;':'&','&quot;':'"','&#39;':"'",'&lt;':'<','&gt;':'>'}[match]??match;
 });
}

export function isAllowedCanvaHost(host){
 const h=String(host||'').toLowerCase();
 return h==='canva.com'||h.endsWith('.canva.com')||h==='canva.link'||h.endsWith('.canva.link')||h==='canva.ai'||h.endsWith('.canva.ai');
}

export function isCanvaLink(value){
 try{
  const url=new URL(value);
  return ['http:','https:'].includes(url.protocol)&&isAllowedCanvaHost(url.hostname);
 }catch{return false;}
}

export function extractMetaImage(html,baseUrl){
 const source=String(html||'');
 const candidates=[];
 for(const match of source.matchAll(/<meta\b[^>]*>/gi)){
  const attrs={};
  for(const attr of match[0].matchAll(/([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g)){
   attrs[attr[1].toLowerCase()]=decodeEntities(attr[2]??attr[3]??attr[4]??'');
  }
  const key=(attrs.property||attrs.name||attrs.itemprop||'').toLowerCase();
  if(['og:image','og:image:secure_url','twitter:image','twitter:image:src'].includes(key)&&attrs.content)candidates.push(attrs.content);
 }
 for(const match of source.matchAll(/<link\b[^>]*>/gi)){
  if(!/\brel\s*=\s*["']?image_src/i.test(match[0]))continue;
  const href=/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i.exec(match[0]);
  if(href)candidates.push(decodeEntities(href[1]??href[2]??href[3]??''));
 }
 for(const raw of candidates){
  try{
   const resolved=new URL(raw.trim(),baseUrl);
   if(['http:','https:'].includes(resolved.protocol))return resolved.href;
  }catch{}
 }
 return '';
}

function detectImageMime(buffer,declared){
 const type=String(declared||'').split(';')[0].trim().toLowerCase();
 if(buffer.length>=8&&buffer[0]===0x89&&buffer[1]===0x50&&buffer[2]===0x4e&&buffer[3]===0x47)return 'image/png';
 if(buffer.length>=3&&buffer[0]===0xff&&buffer[1]===0xd8&&buffer[2]===0xff)return 'image/jpeg';
 if(buffer.length>=12&&buffer.subarray(0,4).toString('ascii')==='RIFF'&&buffer.subarray(8,12).toString('ascii')==='WEBP')return 'image/webp';
 if(['image/png','image/jpeg','image/webp'].includes(type))return type;
 return '';
}

function responseHeader(res,name){
 return typeof res?.headers?.get==='function'?res.headers.get(name):res?.headers?.[name]||null;
}

async function readImage(res,deadline){
 if(!res||!res.ok)return null;
 const type=String(responseHeader(res,'content-type')||'').toLowerCase();
 if(!type.startsWith('image/'))return null;
 const length=Number(responseHeader(res,'content-length')||0);
 if(length>MAX_BYTES)return null;
 const buffer=Buffer.from(await res.arrayBuffer());
 if(!buffer.length||buffer.length>MAX_BYTES)return null;
 const mime=detectImageMime(buffer,type);
 if(!mime)return null;
 return {buffer,mime};
}

function canFetch(url,deadline){
 return new URL(url).protocol.match(/^https?:$/)&&Date.now()<deadline;
}

async function fetchWithDeadline(fetchImpl,url,options,deadline){
 const signal=AbortSignal.timeout(Math.max(250,deadline-Date.now()));
 return fetchImpl(url,{...options,signal});
}

async function fetchImage(url,{fetchImpl,deadline,fetchHostCheck}){
 if(!canFetch(url,deadline))return null;
 if(fetchHostCheck&&!fetchHostCheck(new URL(url).hostname))return null;
 const res=await fetchWithDeadline(fetchImpl,url,{redirect:'manual',headers:{'user-agent':'Mozilla/5.0 (compatible; 88MarkPro/1.0)','accept':'image/avif,image/webp,image/png,image/jpeg,*/*;q=0.5'}},deadline);
 if(REDIRECTS.has(res.status)){
  const location=responseHeader(res,'location');
  if(!location)return null;
  const next=new URL(location,url).href;
  if(fetchHostCheck&&!fetchHostCheck(new URL(next).hostname))return null;
  return fetchImage(next,{fetchImpl,deadline,fetchHostCheck});
 }
 return readImage(res,deadline);
}

function providerTarget(providerUrl,url){
 const target=new URL(providerUrl);
 target.searchParams.set('url',url);
 return target.href;
}

async function fetchViaProvider(url,{fetchImpl,providerUrl,deadline}){
 if(!providerUrl||!canFetch(url,deadline))return null;
 const res=await fetchWithDeadline(fetchImpl,providerTarget(providerUrl,url),{headers:{accept:'image/webp,image/png,image/jpeg,application/json'}},deadline);
 if(!res||!res.ok)return null;
 const type=String(responseHeader(res,'content-type')||'').toLowerCase();
 if(type.startsWith('image/'))return readImage(res,deadline);
 if(type.includes('json')){
  const data=await res.json();
  const imageUrl=data?.url||data?.image||data?.imageUrl;
  if(!imageUrl)return null;
  const parsed=new URL(imageUrl);
  if(!['http:','https:'].includes(parsed.protocol)||['localhost','127.0.0.1','::1'].includes(parsed.hostname)||/^(10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(parsed.hostname))return null;
  return fetchImage(parsed.href,{fetchImpl,deadline});
 }
 return null;
}

export async function resolveLinkCover(value,{fetchImpl=globalThis.fetch,timeoutMs=8000,providerUrl=process.env.LINK_COVER_ENDPOINT||''}={}){
 if(!isCanvaLink(value)||typeof fetchImpl!=='function')return null;
 const deadline=Date.now()+timeoutMs;
 const startUrl=new URL(value).href;
 try{
  let current=startUrl;
  for(let hop=0;hop<=5;hop++){
   if(!canFetch(current,deadline))return null;
   if(!isAllowedCanvaHost(new URL(current).hostname))return null;
   const res=await fetchWithDeadline(fetchImpl,current,{redirect:'manual',headers:{'user-agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36','accept':'text/html,application/xhtml+xml,image/*;q=0.8,*/*;q=0.5','accept-language':'pt-BR,pt;q=0.9,en;q=0.8'}},deadline);
   if(REDIRECTS.has(res.status)){
    if(hop===5)return null;
    const location=responseHeader(res,'location');
    if(!location)return null;
    current=new URL(location,current).href;
    continue;
   }
   if(!res.ok)break;
   const type=String(responseHeader(res,'content-type')||'').toLowerCase();
   if(type.startsWith('image/'))return await readImage(res,deadline);
   if(type.includes('html')||type.includes('text')){
    const html=await res.text();
    const imageUrl=extractMetaImage(html,current);
    if(imageUrl){
     const image=await fetchImage(imageUrl,{fetchImpl,deadline,fetchHostCheck:isAllowedCanvaHost});
     if(image)return image;
    }
   }
   break;
  }
 }catch{}
 try{
  return await fetchViaProvider(startUrl,{fetchImpl,providerUrl,deadline:Date.now()+Math.max(timeoutMs,4000)});
 }catch{return null;}
}

export function canvaScreenUrl(value){
 try{
  const url=new URL(value);
  if(!isAllowedCanvaHost(url.hostname)||!['http:','https:'].includes(url.protocol))return '';
  const parts=url.pathname.split('/').filter(Boolean);
  const design=parts.indexOf('design');
  if(design>=0&&parts[design+1]&&parts[design+2])return `https://www.canva.com/design/${encodeURIComponent(parts[design+1])}/${encodeURIComponent(parts[design+2])}/screen`;
  return '';
 }catch{return '';}
}

export async function resolveCanvaThumbnailUrl(value,{fetchImpl=globalThis.fetch,timeoutMs=4000}={}){
 if(!isCanvaLink(value)||typeof fetchImpl!=='function')return '';
 const direct=canvaScreenUrl(value);
 if(direct)return direct;
 const deadline=Date.now()+timeoutMs;
 let current=new URL(value).href;
 try{
  for(let hop=0;hop<=5;hop++){
   if(!canFetch(current,deadline))break;
   if(!isAllowedCanvaHost(new URL(current).hostname))return '';
   const res=await fetchWithDeadline(fetchImpl,current,{redirect:'manual',headers:{'user-agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36','accept':'text/html,application/xhtml+xml,*/*;q=0.8'}},deadline);
   if(REDIRECTS.has(res.status)){
    const location=responseHeader(res,'location');
    if(!location)return '';
    current=new URL(location,current).href;
    const screen=canvaScreenUrl(current);
    if(screen)return screen;
    continue;
   }
   break;
  }
  return canvaScreenUrl(current);
 }catch{return '';}
}

export async function ensureLinkCover(db,user,link,{fetchImpl=fetch,providerUrl=process.env.LINK_COVER_ENDPOINT||''}={}){
 if(!link?.id||!link?.record_id||!isCanvaLink(link.url)||!user?.id)return null;
 const existing=await db.query("SELECT id FROM attachments WHERE resource='tasks' AND source_attachment_id=$1 LIMIT 1",[link.id]);
 if(existing.rowCount)return existing.rows[0].id;
 let cover;
 try{cover=await resolveLinkCover(link.url,{fetchImpl,providerUrl});}catch{return null;}
 if(!cover)return null;
 const id=randomUUID(),filename=randomUUID();
 try{
  await writeStoredFile(filename,cover.buffer,cover.mime);
  const role=link.role==='final'?'final':'team';
  await db.query("INSERT INTO attachments(id,resource,record_id,user_id,name,filename,mime,size,role,source_attachment_id) VALUES($1,'tasks',$2,$3,$4,$5,$6,$7,$8,$9)",[id,link.record_id,user.id,`Capa — ${link.name||'Canva'}`.slice(0,250),filename,cover.mime,cover.buffer.length,role,link.id]);
  return id;
 }catch(error){
  await removeStoredFile(storedFilePath(filename)).catch(()=>{});
  console.error('Não foi possível salvar a capa do link:',error.message);
  return null;
 }
}

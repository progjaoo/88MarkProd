import {pool} from './db.js';
import {isCanvaLink,resolveCanvaThumbnailUrl} from './linkCover.js';

const uuidPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const httpPattern=/^https?:\/\//i;

export async function enrichApprovalLinks(rows=[],db=pool,{fetchImpl=globalThis.fetch}={}){
 const ids=new Set(),urls=new Set();
 for(const row of rows)for(const link of row?.snapshot?.links||[]){
  if(!link||link.thumbnail_url)continue;
  if(typeof link==='string'){if(httpPattern.test(link))urls.add(link);continue;}
  if(typeof link.id==='string'&&uuidPattern.test(link.id))ids.add(link.id);
  if(typeof link.url==='string'&&httpPattern.test(link.url))urls.add(link.url);
 }
 if(!ids.size&&!urls.size)return rows;
 const stored=(await db.query('SELECT id,url,thumbnail_url FROM attachments WHERE id=ANY($1::uuid[]) OR url=ANY($2::text[])',[[...ids],[...urls]])).rows;
 const byId=new Map(),byUrl=new Map(),thumbs=new Map();
 for(const file of stored){
  byId.set(file.id,file);
  if(file.url)byUrl.set(file.url,file);
  let thumbnail=file.thumbnail_url||'';
  if(!thumbnail&&file.url&&isCanvaLink(file.url)){
   thumbnail=await resolveCanvaThumbnailUrl(file.url,{fetchImpl,timeoutMs:3500}).catch(()=> '');
   if(thumbnail)await db.query('UPDATE attachments SET thumbnail_url=$2 WHERE id=$1 AND thumbnail_url IS NULL',[file.id,thumbnail]).catch(()=>{});
  }
  if(thumbnail)thumbs.set(file.id,thumbnail);
 }
 return rows.map(row=>{
  const snapshot=row?.snapshot;
  if(!snapshot?.links?.length)return row;
  return {...row,snapshot:{...snapshot,links:snapshot.links.map(link=>{
   if(typeof link==='string'){
    const file=byUrl.get(link);
    const thumbnail=link.thumbnail||(file&&thumbs.get(file.id))||'';
    return {id:file?.id||'',name:file?.url||link,url:link,thumbnail_url:thumbnail};
   }
   const file=(link.id&&byId.get(link.id))||(link.url&&byUrl.get(link.url));
   return {...link,thumbnail_url:link.thumbnail_url||(file&&thumbs.get(file.id))||''};
  })}};
 });
}

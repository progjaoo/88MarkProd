import {resolve} from 'node:path';
import {fail} from './security.js';
export function attachmentResponse(req,res,file,uploadDir=process.env.UPLOAD_DIR||'uploads'){
 const path=resolve(uploadDir,file.filename);
 if(req.query.preview==='1'){
  if(file.url&&file.thumbnail_url&&/^https:\/\//i.test(file.thumbnail_url))return res.redirect(302,file.thumbnail_url);
  if(!['image/png','image/jpeg','image/webp','image/gif','video/mp4','video/webm'].includes(file.mime))fail(422,'Este formato está disponível somente para download.');
  return res.type(file.mime).sendFile(path);
 }
 return res.download(path,file.name);
}

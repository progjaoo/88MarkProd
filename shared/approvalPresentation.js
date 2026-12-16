/** Keep one current round per task without changing the immutable history. */
export function currentApprovalRounds(rows){
 const latest=new Map();
 for(const row of rows){const key=row.taskId||row.id,previous=latest.get(key);if(!previous||Number(row.round)>Number(previous.round)||Number(row.round)===Number(previous.round)&&String(row.createdAt)>String(previous.createdAt))latest.set(key,row);}
 return rows.filter(row=>latest.get(row.taskId||row.id)===row);
}
/** @param {any[]} files */
export function approvalPreviewFile(files=[]){return files.find(file=>/\.(png|jpe?g|webp|gif|mp4|webm|mov)$/i.test(file.name));}
/** @param {any[]} links */
export function approvalLinkThumbnail(links=[]){return links.find(link=>link?.thumbnail_url&&/^https:\/\//i.test(link.thumbnail_url))?.thumbnail_url||'';}
/** @param {any} snapshot */
export function approvalClientDescription(snapshot={}){return (snapshot.kind||'Demanda')==='Post'?'':(snapshot.description||'');}

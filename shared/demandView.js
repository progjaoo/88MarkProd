export const defaultDemandVisual={intensity:14,width:310,gap:18};
export function demandVisual(input={}){return {intensity:[0,8,14,24].includes(input.intensity)?input.intensity:14,width:[270,310,360].includes(input.width)?input.width:310,gap:[10,18,28].includes(input.gap)?input.gap:18};}
/** @param {any[]} tasks @param {any} options */
export function selectDemands(tasks,options={}){
 const {board,view='Quadro',query='',client='',owner='',priority='',kind='',workTypeId='',sort='board',clients=[]}=options;
 const rows=tasks.filter(t=>t.boardId===board&&(view==='Arquivadas'?t.status==='Arquivada':t.status!=='Arquivada')&&(!query||t.title.toLocaleLowerCase('pt-BR').includes(query.toLocaleLowerCase('pt-BR')))&&(!client||t.clientId===client)&&(!owner||t.ownerId===owner||t.assignees?.includes(owner))&&(!priority||t.priority===priority)&&(!kind||t.kind===kind)&&(!workTypeId||t.workTypeId===workTypeId));
 const name=id=>clients.find(c=>c.id===id)?.title||'';
 if(sort==='board')return rows.map((t,i)=>[t,i]).sort((a,b)=>(Number(a[0].boardRank)||0)-(Number(b[0].boardRank)||0)||a[1]-b[1]).map(x=>x[0]);
 return rows.sort((a,b)=>{const left=sort==='client'?name(a.clientId):sort==='title'?a.title:sort==='due'?a.dueDate:a.scheduledAt;const right=sort==='client'?name(b.clientId):sort==='title'?b.title:sort==='due'?b.dueDate:b.scheduledAt;if(!left&&right)return 1;if(left&&!right)return -1;return String(left||'').localeCompare(String(right||''),'pt-BR',{numeric:true})||a.title.localeCompare(b.title,'pt-BR');});
}

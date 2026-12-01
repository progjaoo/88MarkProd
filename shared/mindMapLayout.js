// Mapa mental: árvore de tópicos (parentId + order) com layout radial automático.
// O tópico central fica no meio; os galhos do primeiro nível se dividem entre direita e esquerda
// e cada galho herda uma cor. Tópicos soltos (free) ficam onde a pessoa os colocou.
// Cores por tópico: color = fundo, borderColor = borda, lineColor = linha que chega ao tópico (os de dentro herdam).

export const branchPalette=['#14b8a6','#3b6ef5','#8b5cf6','#ec4899','#f59e0b','#22c55e','#0ea5e9','#ef4444','#a855f7','#84cc16'];
export const topicColors={azul:'#3b6ef5',roxo:'#8b5cf6',rosa:'#ec4899',vermelho:'#ef4444',laranja:'#f59e0b',amarelo:'#facc15',verdeLimao:'#84cc16',verde:'#22c55e',turquesa:'#14b8a6',azulClaro:'#0ea5e9',branco:'#ffffff',cinzaClaro:'#e4e4e7',cinza:'#71717a',preto:'#18181b'};
const sizes={s:12,m:14,l:18};
const GAP_X=56,GAP_Y=14,ROOT_GAP=80;

/** Raiz = primeiro tópico sem pai que não é solto. Mapas antigos (sem parentId) penduram tudo na raiz. */
export function rootOf(nodes){return nodes.find(n=>!n.parentId&&!n.free)||nodes[0]||null;}
export function childrenOf(nodes,id){
 const root=rootOf(nodes);
 return nodes.filter(n=>n.id!==id&&!n.free&&(n.parentId===id||(!n.parentId&&id===root?.id&&n.id!==root.id))).sort((a,b)=>(a.order??0)-(b.order??0));
}
export function descendants(nodes,id){const out=[];const walk=pid=>{for(const c of nodes.filter(n=>n.parentId===pid)){out.push(c.id);walk(c.id);}};walk(id);return out;}
export function depthOf(nodes,id){let d=0,cur=nodes.find(n=>n.id===id);while(cur?.parentId){d++;cur=nodes.find(n=>n.id===cur.parentId);if(d>200)break;}return d;}

/** Tamanho estimado do tópico (o desenho usa o mesmo cálculo, então não há sobreposição). */
export function topicBox(node,depth){
 const font=sizes[node.size]||(depth===0?20:depth===1?16:14);
 const lines=String(node.text||'').split('\n');
 const longest=Math.max(1,...lines.map(l=>l.length));
 const chars=node.width?Math.max(4,Math.floor(node.width/(font*0.56))):Math.min(longest,34);
 const wrapped=lines.reduce((n,l)=>n+Math.max(1,Math.ceil(l.length/chars)),0);
 const padX=depth===0?28:depth===1||['pill','rounded','rect','cloud'].includes(node.shape)?20:4;
 const w=node.width||Math.round(Math.min(longest,chars)*font*0.56+padX*2+(node.icon?font+6:0));
 const h=Math.round(wrapped*font*1.3+(depth<=1||['pill','rounded','rect','cloud'].includes(node.shape)?20:8));
 return {w:Math.max(depth===0?120:40,w),h};
}

/** Calcula posição (centro) de cada tópico visível. Retorna {boxes:Map,links:[...]} com cor e lado de cada galho. */
export function layoutMindMap(nodes){
 const boxes=new Map(),links=[];const root=rootOf(nodes);if(!root)return {boxes,links};
 const rootBox=topicBox(root,0);boxes.set(root.id,{x:0,y:0,...rootBox,depth:0,side:0,color:'#f59e0b'});
 const kids=root.collapsed?[]:childrenOf(nodes,root.id);
 const rightCount=Math.ceil(kids.length/2),right=kids.slice(0,rightCount),left=kids.slice(rightCount);
 const height=(node,depth)=>{const box=topicBox(node,depth);const ch=node.collapsed?[]:childrenOf(nodes,node.id);if(!ch.length)return box.h;const sum=ch.reduce((n,c)=>n+height(c,depth+1),0)+GAP_Y*(ch.length-1);return Math.max(box.h,sum);};
 const place=(node,depth,side,x,top,inherited)=>{
  const color=node.lineColor||inherited;
  const box=topicBox(node,depth),total=height(node,depth),cy=top+total/2,cx=x+side*box.w/2;
  boxes.set(node.id,{x:cx,y:cy,...box,depth,side,color});
  const ch=node.collapsed?[]:childrenOf(nodes,node.id);
  const sum=ch.reduce((n,c)=>n+height(c,depth+1),0)+GAP_Y*Math.max(0,ch.length-1);
  let y=cy-sum/2;
  for(const c of ch){const h=height(c,depth+1);place(c,depth+1,side,x+side*(box.w+GAP_X),y,color);links.push({from:node.id,to:c.id,color:c.lineColor||color});y+=h+GAP_Y;}
 };
 for(const [list,side] of [[right,1],[left,-1]]){
  const total=list.reduce((n,c)=>n+height(c,1),0)+GAP_Y*Math.max(0,list.length-1);let y=-total/2;
  for(const c of list){const color=c.lineColor||branchPalette[kids.indexOf(c)%branchPalette.length];place(c,1,side,side*(rootBox.w/2+ROOT_GAP),y,color);links.push({from:root.id,to:c.id,color});y+=height(c,1)+GAP_Y;}
 }
 for(const n of nodes.filter(n=>n.free)){const box=topicBox(n,1);boxes.set(n.id,{x:n.x??0,y:n.y??0,...box,depth:1,side:1,color:n.lineColor||'#71717a',free:true});}
 return {boxes,links};
}
export function bounds(boxes){
 let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
 for(const b of boxes.values()){minX=Math.min(minX,b.x-b.w/2);maxX=Math.max(maxX,b.x+b.w/2);minY=Math.min(minY,b.y-b.h/2);maxY=Math.max(maxY,b.y+b.h/2);}
 return Number.isFinite(minX)?{minX,minY,maxX,maxY,width:maxX-minX,height:maxY-minY}:{minX:0,minY:0,maxX:0,maxY:0,width:0,height:0};
}
/** Curva do conector (do lado do pai para o lado do filho). */
export function linkPath(a,b){
 const side=b.x>=a.x?1:-1,x1=a.x+side*a.w/2,y1=a.y,x2=b.x-side*b.w/2,y2=b.y,mx=(x1+x2)/2;
 return `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`;
}

// Edição: todas devolvem uma nova lista (sem mutar).
const nextOrder=(nodes,parentId)=>Math.max(-1,...nodes.filter(n=>n.parentId===parentId).map(n=>n.order??0))+1;
export function addChild(nodes,parentId,id,text='Novo tópico'){return [...nodes,{id,text,parentId,order:nextOrder(nodes,parentId)}];}
export function addSibling(nodes,siblingId,id,text='Novo tópico'){
 const sib=nodes.find(n=>n.id===siblingId);if(!sib||!sib.parentId)return addChild(nodes,rootOf(nodes)?.id,id,text);
 const order=(sib.order??0)+1;
 return [...nodes.map(n=>n.parentId===sib.parentId&&(n.order??0)>=order?{...n,order:(n.order??0)+1}:n),{id,text,parentId:sib.parentId,order}];
}
export function removeTopic(nodes,edges,id){
 const root=rootOf(nodes);if(!root||id===root.id)return {nodes,edges};
 const gone=new Set([id,...descendants(nodes,id)]);
 return {nodes:nodes.filter(n=>!gone.has(n.id)),edges:edges.filter(e=>!gone.has(e.from)&&!gone.has(e.to))};
}
/** Arrastar um tópico para dentro de outro. Recusa mover a raiz ou para dentro dos próprios descendentes. */
export function reparent(nodes,id,parentId){
 const root=rootOf(nodes);
 if(!root||id===root.id||id===parentId||descendants(nodes,id).includes(parentId)||!nodes.some(n=>n.id===parentId))return nodes;
 return nodes.map(n=>n.id===id?{...n,parentId,free:false,order:nextOrder(nodes,parentId)}:n);
}
export function patchTopic(nodes,id,patch){return nodes.map(n=>n.id===id?{...n,...patch}:n);}
export const countTopics=nodes=>nodes.length;

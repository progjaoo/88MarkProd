import {layoutMindMap,bounds,linkPath} from '../../../shared/mindMapLayout.js';
import {funnelElement,elementSize} from '../../../shared/funnelElements.js';

type Doc={nodes:any[];edges:any[]};
// Miniatura do desenho nos cards da lista e nos modelos do diálogo "Novo".
export default function CanvasThumb({kind,doc,label}:{kind:'mindMaps'|'funnels';doc:Doc;label:string}){
 if(kind==='mindMaps'){
  const {boxes,links}=layoutMindMap(doc.nodes||[]);const b=bounds(boxes);const pad=30;
  if(!boxes.size)return <svg className="canvas-thumb" viewBox="0 0 320 180" role={label?"img":undefined} aria-label={label||undefined} aria-hidden={label?undefined:true}><rect x="110" y="72" width="100" height="36" rx="18" fill="#f59e0b"/></svg>;
  return <svg className="canvas-thumb" viewBox={`${b.minX-pad} ${b.minY-pad} ${b.width+pad*2} ${b.height+pad*2}`} role={label?"img":undefined} aria-label={label||undefined} aria-hidden={label?undefined:true}>
   {links.map(l=>{const a=boxes.get(l.from),c=boxes.get(l.to);return a&&c?<path key={l.from+l.to} d={linkPath(a,c)} fill="none" stroke={l.color} strokeWidth={3}/>:null;})}
   {[...boxes.entries()].map(([id,box])=>box.depth===0?<rect key={id} x={box.x-box.w/2} y={box.y-box.h/2} width={box.w} height={box.h} rx={box.h/2} fill="#f59e0b"/>:box.depth===1?<rect key={id} x={box.x-box.w/2} y={box.y-box.h/2} width={box.w} height={box.h} rx={box.h/2} fill="#fff" stroke={box.color} strokeWidth={3}/>:<rect key={id} x={box.x-box.w/2+6} y={box.y-4} width={box.w-12} height={8} rx={4} fill="#d4d4d8"/>)}
  </svg>;
 }
 const nodes=doc.nodes||[];
 if(!nodes.length)return <svg className="canvas-thumb" viewBox="0 0 320 180" role={label?"img":undefined} aria-label={label||undefined} aria-hidden={label?undefined:true}><rect x="40" y="40" width="240" height="100" rx="14" fill="none" stroke="#d4d4d8" strokeDasharray="6 6"/></svg>;
 const sized=nodes.map(n=>{const el=funnelElement(n.kind||'');const s=elementSize(el?.kind||'page');return {...n,w:s.w,h:s.h,page:(el?.kind||'page')==='page'};});
 const minX=Math.min(...sized.map(n=>n.x??0))-30,minY=Math.min(...sized.map(n=>n.y??0))-30,maxX=Math.max(...sized.map(n=>(n.x??0)+n.w))+30,maxY=Math.max(...sized.map(n=>(n.y??0)+n.h))+30;
 const center=(id:string)=>{const n=sized.find(x=>x.id===id);return n?{x:(n.x??0)+n.w/2,y:(n.y??0)+n.h/2}:null;};
 return <svg className="canvas-thumb" viewBox={`${minX} ${minY} ${maxX-minX} ${maxY-minY}`} role={label?"img":undefined} aria-label={label||undefined} aria-hidden={label?undefined:true}>
  {(doc.edges||[]).map((e:any,i:number)=>{const a=center(e.from),c=center(e.to);return a&&c?<line key={i} x1={a.x} y1={a.y} x2={c.x} y2={c.y} stroke="#f59e0b" strokeWidth={4}/>:null;})}
  {sized.map(n=>n.page?<g key={n.id}><rect x={n.x} y={n.y} width={n.w} height={n.h} rx={10} fill="#fff" stroke="#e4e4e7" strokeWidth={3}/><rect x={(n.x??0)+20} y={(n.y??0)+n.h-40} width={n.w-40} height={22} rx={6} fill={n.color||'#3b6ef5'}/></g>:<rect key={n.id} x={n.x} y={n.y} width={n.w} height={n.h} rx={n.h/2} fill="#fff" stroke={n.color||'#71717a'} strokeWidth={3}/>)}
 </svg>;
}

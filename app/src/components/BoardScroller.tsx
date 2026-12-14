import {useEffect,useRef,useState} from 'react';
import {ChevronLeft,ChevronRight} from 'lucide-react';

// Quadro como na referência: sem barra de rolagem visível, arrastar o fundo com o mouse
// e setas nas bordas (clique anda uma coluna; segurar corre). Liga-se ao quadro pelo seletor.
export default function BoardScroller({selector,deps=[],columnSelector='.production-column'}:{selector:string;deps?:unknown[];columnSelector?:string}){
 const hold=useRef(0),wrap=useRef<HTMLDivElement>(null),[edges,setEdges]=useState({left:false,right:false,top:0});
 const board=()=>document.querySelector<HTMLElement>(selector);
 useEffect(()=>{const el=board();if(!el)return;el.classList.add('board-pan');
  const update=()=>setEdges({left:el.scrollLeft>4,right:el.scrollLeft+el.clientWidth<el.scrollWidth-4,top:el.offsetTop+90});
  let drag:{x:number;left:number}|null=null;
  const down=(e:PointerEvent)=>{if(e.button!==0||(e.target as HTMLElement).closest('button,a,input,textarea,select,label,[draggable=true],.production-ticket,.crm-lead-card,[role=menu],[role=listbox],dialog,[role=dialog],[contenteditable=true],[popover]'))return;drag={x:e.clientX,left:el.scrollLeft};el.setPointerCapture(e.pointerId);};
  const move=(e:PointerEvent)=>{if(!drag)return;const dx=e.clientX-drag.x;if(Math.abs(dx)>3)el.classList.add('is-panning');el.scrollLeft=drag.left-dx;};
  const up=(e:PointerEvent)=>{if(!drag)return;drag=null;el.classList.remove('is-panning');try{el.releasePointerCapture(e.pointerId);}catch{/* já liberado */}};
  const ro=new ResizeObserver(update);ro.observe(el);update();
  el.addEventListener('scroll',update,{passive:true});el.addEventListener('pointerdown',down);el.addEventListener('pointermove',move);el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);
  return()=>{ro.disconnect();el.removeEventListener('scroll',update);el.removeEventListener('pointerdown',down);el.removeEventListener('pointermove',move);el.removeEventListener('pointerup',up);el.removeEventListener('pointercancel',up);};
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },deps);
 const stop=()=>{clearTimeout(hold.current);cancelAnimationFrame(hold.current);hold.current=0;};
 const start=(dir:number)=>{const el=board();if(!el)return;stop();const step=()=>{el.scrollLeft+=dir*14;hold.current=requestAnimationFrame(step);};hold.current=window.setTimeout(()=>{hold.current=requestAnimationFrame(step);},300);};
 const click=(dir:number)=>{const el=board();if(!el)return;const col=el.querySelector<HTMLElement>(columnSelector);el.scrollBy({left:dir*((col?.offsetWidth||320)+16),behavior:'smooth'});};
 const arrow=(dir:number,label:string,Icon:typeof ChevronLeft)=><button type="button" className={'board-arrow '+(dir<0?'is-left':'is-right')} style={{top:edges.top}} aria-label={label} title={label} onClick={()=>click(dir)} onPointerDown={()=>start(dir)} onPointerUp={stop} onPointerLeave={stop} onBlur={stop}><Icon size={16}/></button>;
 return <div ref={wrap} className="board-arrows">{edges.left&&arrow(-1,'Colunas à esquerda (segure para correr)',ChevronLeft)}{edges.right&&arrow(1,'Colunas à direita (segure para correr)',ChevronRight)}</div>;
}

import {useEffect,useId,useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Search,X} from 'lucide-react';
import type {Item} from '../lib/data';
import {searchDemands} from '../../../shared/demandView.js';

// Busca do quadro como na referência: o texto filtra o quadro aberto e, abaixo do campo, a lista
// "Demandas encontradas" mostra os resultados de todos os quadros (título, quadro · coluna). Enter ou clique abre.
export default function DemandSearch({query,onQuery,tasks,boards,board,onOpen}:{query:string;onQuery:(value:string)=>void;tasks:Item[];boards:Item[];board:string;onOpen:(task:Item)=>void}){
 const [open,setOpen]=useState(false),[index,setIndex]=useState(0),[rect,setRect]=useState<{top:number;left:number;width:number}|null>(null);
 const field=useRef<HTMLLabelElement>(null),input=useRef<HTMLInputElement>(null),id=useId();
 const found=searchDemands(tasks,query,{board}) as Item[];
 const shown=open&&!!query.trim();
 const boardName=(boardId:string)=>boards.find(b=>b.id===boardId)?.title||'Quadro';
 useLayoutEffect(()=>{
  if(!shown)return;
  const place=()=>{const r=field.current?.getBoundingClientRect();if(r)setRect({top:r.bottom+6,left:Math.max(8,Math.min(r.left,window.innerWidth-328)),width:Math.max(r.width,300)});};
  place();const t=window.setTimeout(place,180);
  window.addEventListener('resize',place);window.addEventListener('scroll',place,true);
  return()=>{window.clearTimeout(t);window.removeEventListener('resize',place);window.removeEventListener('scroll',place,true);};
 },[shown,query]);
 // oxlint-disable-next-line react/set-state-in-effect -- volta ao primeiro resultado a cada nova busca.
 useEffect(()=>{setIndex(0);},[query]);
 const choose=(task:Item)=>{setOpen(false);onOpen(task);};
 const onKey=(e:React.KeyboardEvent<HTMLInputElement>)=>{
  if(e.key==='ArrowDown'&&found.length){e.preventDefault();setOpen(true);setIndex(i=>(i+1)%found.length);}
  else if(e.key==='ArrowUp'&&found.length){e.preventDefault();setIndex(i=>(i-1+found.length)%found.length);}
  else if(e.key==='Enter'&&shown&&found[index]){e.preventDefault();choose(found[index]);}
  else if(e.key==='Escape'){if(shown){e.preventDefault();e.stopPropagation();setOpen(false);}else if(query){e.preventDefault();onQuery('');}}
 };
 return <>
  <label ref={field} className="search-input demand-search"><Search size={16} aria-hidden="true"/>
   <input ref={input} role="combobox" aria-label="Buscar demanda" aria-autocomplete="list" aria-expanded={shown} aria-controls={id} aria-activedescendant={shown&&found[index]?id+'-'+index:undefined} placeholder="Buscar" value={query} onChange={e=>{onQuery(e.target.value);setOpen(true);}} onFocus={()=>setOpen(true)} onBlur={()=>setOpen(false)} onKeyDown={onKey}/>
   {query&&<button type="button" className="demand-search-clear" aria-label="Limpar" title="Limpar" onMouseDown={e=>e.preventDefault()} onClick={()=>{onQuery('');input.current?.focus();}}><X size={13}/></button>}
  </label>
  {shown&&rect&&createPortal(<ul id={id} role="listbox" aria-label="Demandas encontradas" className="demand-search-results" style={{top:rect.top,left:rect.left,width:rect.width}}>
   {found.length?found.map((task,i)=><li key={task.id} id={id+'-'+i} role="option" aria-selected={i===index} onMouseDown={e=>e.preventDefault()} onMouseEnter={()=>setIndex(i)} onClick={()=>choose(task)}><strong>{task.title}</strong><small>{boardName(task.boardId)} · {task.column||'Sem coluna'}</small></li>)
   :<li className="is-empty" role="option" aria-disabled="true" aria-selected={false}>Nenhuma demanda com esse nome.</li>}
  </ul>,document.body)}
 </>;
}

import {useState,type DragEvent} from 'react';
import {ArrowUp,ArrowDown,GripVertical,Minus,Plus,Pin} from 'lucide-react';
import {arrangeNav,moveInNav,pinnedNav,NAV_HOME,NAV_VISIBLE_LIMIT,type NavEntry,type NavigationPrefs} from '../lib/navigation';

// Editor do menu lateral como na referência: "À vista no menu" (ordem, limite de 20) e "Em Mais áreas".
// Início fica fixo no topo; Tutoriais não sai do menu porque abre o grupo que pode ser recolhido.
export default function NavigationOrderEditor({byKey,mainKeys,extraKeys,prefs,disabled,onChange}:{byKey:Map<string,NavEntry>;mainKeys:string[];extraKeys:string[];prefs:NavigationPrefs;disabled?:boolean;onChange:(next:NavigationPrefs)=>void}){
 const [dragging,setDragging]=useState(-1);
 const {visible,more}=arrangeNav(prefs,mainKeys,extraKeys),full=visible.length>=NAV_VISIBLE_LIMIT;
 const reorder=(from:number,to:number)=>onChange({...prefs,order:moveInNav(visible,from,to)});
 const sendToMore=(key:string)=>onChange(mainKeys.includes(key)?{...prefs,order:visible.filter(k=>k!==key),hidden:[...new Set([...prefs.hidden,key])]}:{...prefs,order:visible.filter(k=>k!==key),shown:(prefs.shown||[]).filter(k=>k!==key)});
 const bringBack=(key:string)=>{if(full)return;onChange(mainKeys.includes(key)?{...prefs,order:[...visible,key],hidden:prefs.hidden.filter(k=>k!==key)}:{...prefs,order:[...visible,key],shown:[...new Set([...(prefs.shown||[]),key])]});};
 const drop=(index:number)=>({onDragOver:(e:DragEvent)=>{if(dragging>0&&index>0)e.preventDefault();},onDrop:(e:DragEvent)=>{e.preventDefault();if(dragging>0&&index>0)reorder(dragging,index);setDragging(-1);}});
 return <div className="nav-editor">
  <section className="nav-editor-column" aria-label="À vista no menu"><header><span>À vista no menu</span><b className={full?'is-full':''}>{visible.length}/{NAV_VISIBLE_LIMIT}</b></header><ol>{visible.map((key,index)=>{const entry=byKey.get(key);if(!entry)return null;const Icon=entry[2],home=key===NAV_HOME,pinned=pinnedNav.has(key);
   return <li key={key||'inicio'} className={'nav-editor-row'+(dragging===index?' is-dragging':'')} draggable={!disabled&&!home} onDragStart={()=>setDragging(index)} onDragEnd={()=>setDragging(-1)} {...drop(index)}>
    {home?<span className="nav-editor-grip" aria-hidden="true"/>:<span className="nav-editor-grip" title="Arraste para mudar a ordem" aria-hidden="true"><GripVertical size={15}/></span>}<Icon size={16} aria-hidden="true"/><strong>{entry[1]}</strong>
    {!home&&<><button type="button" className="icon-btn" disabled={disabled||index<=1} aria-label={'Subir '+entry[1]} onClick={()=>reorder(index,index-1)}><ArrowUp size={14}/></button><button type="button" className="icon-btn" disabled={disabled||index===visible.length-1} aria-label={'Descer '+entry[1]} onClick={()=>reorder(index,index+1)}><ArrowDown size={14}/></button></>}
    {pinned?<span className="nav-editor-pin" title={home?'Início fica sempre no topo':'Tutoriais fica sempre no menu e abre o grupo que pode ser recolhido'}><Pin size={14} aria-hidden="true"/></span>:<button type="button" className="icon-btn" disabled={disabled} aria-label={'Mandar '+entry[1]+' para Mais áreas'} title="Mandar para Mais áreas" onClick={()=>sendToMore(key)}><Minus size={14}/></button>}
   </li>;})}</ol></section>
  <section className="nav-editor-column" aria-label="Em Mais áreas"><header><span>Em Mais áreas</span></header>{more.length?<ol>{more.map(key=>{const entry=byKey.get(key);if(!entry)return null;const Icon=entry[2];
   return <li key={key} className="nav-editor-row"><Icon size={16} aria-hidden="true"/><strong>{entry[1]}</strong><button type="button" className="icon-btn" disabled={disabled||full} aria-label={'Deixar '+entry[1]+' à vista no menu'} title={full?'O menu já tem '+NAV_VISIBLE_LIMIT+' áreas à vista':'Deixar à vista no menu'} onClick={()=>bringBack(key)}><Plus size={14}/></button></li>;})}</ol>:<p className="small muted">Todas as áreas estão à vista no menu.</p>}</section>
 </div>;
}

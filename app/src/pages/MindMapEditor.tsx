import {useCallback,useEffect,useMemo,useRef,useState,type PointerEvent as RPointerEvent} from 'react';
import {Link,useNavigate,useParams} from 'react-router-dom';
import {AlertTriangle,ArrowLeft,Banknote,Bold,Calendar,ChevronDown,ChevronRight,CheckCircle2,Clock,Download,Flag,Hash,Image as ImageIcon,Info,Italic,Lightbulb,Link2,Megaphone,Minus,MoreHorizontal,Palette,PenLine,Pin,Plus,Redo2,Rocket,Scan,Siren,Smile,Sparkles,Spline,Star,StickyNote,Target,Trash2,Trophy,Type,Undo2,Users,Video} from 'lucide-react';
import {useCanvasDoc,downloadSvgAsPng} from '../lib/useCanvasDoc';
import {useData} from '../lib/data';
import Modal from '../components/Modal';
import ConfirmAction from '../components/ConfirmAction';
import {SelectMenu} from '../components/ReferenceUI';
import {layoutMindMap,bounds,linkPath,rootOf,childrenOf,addChild,addSibling,removeTopic,reparent,patchTopic,descendants,topicColors} from '../../../shared/mindMapLayout.js';
import './CanvasParity.css';

export const topicIcons:[string,string,typeof Star][]=[['idea','Ideia',Lightbulb],['goal','Meta',Target],['highlight','Destaque',Sparkles],['milestone','Marco',Flag],['favorite','Favorito',Star],['done','Feito',CheckCircle2],['warning','Atenção',AlertTriangle],['launch','Lançamento',Rocket],['people','Pessoas',Users],['date','Data',Calendar],['promo','Divulgação',Megaphone],['image','Imagem',ImageIcon],['video','Vídeo',Video],['numbers','Números',Hash],['money','Dinheiro',Banknote],['deadline','Prazo',Clock],['info','Informação',Info],['pinned','Fixo',Pin],['achievement','Conquista',Trophy],['urgent','Urgente',Siren]];
const colorNames:[string,string][]=[['Azul',topicColors.azul],['Roxo',topicColors.roxo],['Rosa',topicColors.rosa],['Vermelho',topicColors.vermelho],['Laranja',topicColors.laranja],['Amarelo',topicColors.amarelo],['Verde-limão',topicColors.verdeLimao],['Verde',topicColors.verde],['Turquesa',topicColors.turquesa],['Azul-claro',topicColors.azulClaro],['Branco',topicColors.branco],['Cinza-claro',topicColors.cinzaClaro],['Cinza',topicColors.cinza],['Preto',topicColors.preto]];
const shapes:[string,string][]=[['text','Só o texto'],['underline','Sublinhado'],['rect','Retângulo'],['rounded','Arredondado'],['pill','Pílula'],['cloud','Nuvem']];
const fontSize={s:12,m:14,l:18} as Record<string,number>;
const ink=(hex:string)=>{const n=parseInt(hex.slice(1),16),r=n>>16,g=n>>8&255,b=n&255;return (r*299+g*587+b*114)/1000>160?'#18181b':'#ffffff';};
const newId=()=>crypto.randomUUID();
type Menu='style'|'text'|'icon'|'link'|'note'|'more'|null;
type StyleTab='forma'|'borda'|'linha';

export default function MindMapEditor(){
 const {id=''}=useParams(),navigate=useNavigate(),data=useData(),canEdit=data.canEditResource('mindMaps');
 const {record,doc,status,error,missing,commit,undo,redo,canUndo,canRedo,saveMeta,flush}=useCanvasDoc('mindMaps',id);
 const [selected,setSelected]=useState(''),[editing,setEditing]=useState<{id:string;text:string}|null>(null),[menu,setMenu]=useState<Menu>(null),[view,setView]=useState({s:1,x:0,y:0}),[connectFrom,setConnectFrom]=useState(''),[meta,setMeta]=useState<{title:string;clientId:string}|null>(null),[removing,setRemoving]=useState(false),[draft,setDraft]=useState('');
 const [styleTab,setStyleTab]=useState<StyleTab>('forma');
 const [drag,setDrag]=useState<{id:string;sx:number;sy:number;x:number;y:number;moved:boolean}|null>(null),[pan,setPan]=useState<{sx:number;sy:number;x:number;y:number}|null>(null);
 const wrap=useRef<HTMLDivElement>(null),svg=useRef<SVGSVGElement>(null),fitted=useRef(false);
 const nodes=doc?.nodes||[],edges=doc?.edges||[];
 const {boxes,links}=useMemo(()=>layoutMindMap(nodes),[nodes]);
 const root=rootOf(nodes),sel=nodes.find(n=>n.id===selected),selBox=selected?boxes.get(selected):null;
 const fit=useCallback(()=>{const el=wrap.current;if(!el||!boxes.size)return;const b=bounds(boxes),r=el.getBoundingClientRect(),pad=80;const s=Math.min(1.4,Math.max(0.2,Math.min((r.width-pad*2)/Math.max(1,b.width),(r.height-pad*2)/Math.max(1,b.height))));setView({s,x:r.width/2-(b.minX+b.width/2)*s,y:r.height/2-(b.minY+b.height/2)*s});},[boxes]);
 useEffect(()=>{if(!fitted.current&&boxes.size&&wrap.current){fitted.current=true;fit();}},[boxes,fit]);
 const change=(next:any[],nextEdges=edges)=>{if(canEdit)commit({nodes:next,edges:nextEdges});};
 const toWorld=(cx:number,cy:number)=>{const r=wrap.current!.getBoundingClientRect();return {x:(cx-r.left-view.x)/view.s,y:(cy-r.top-view.y)/view.s};};
 const hit=(x:number,y:number,skip?:string)=>{for(const [nid,b] of boxes)if(nid!==skip&&Math.abs(x-b.x)<=b.w/2&&Math.abs(y-b.y)<=b.h/2)return nid;return '';};
 const startEdit=(nid:string)=>{const n=nodes.find(x=>x.id===nid);if(n&&canEdit){setSelected(nid);setEditing({id:nid,text:n.text});setMenu(null);}};
 const finishEdit=(save:boolean)=>{if(!editing)return;const text=editing.text.trim();if(save&&text&&text!==nodes.find(n=>n.id===editing.id)?.text)change(patchTopic(nodes,editing.id,{text:text.slice(0,1000)}));setEditing(null);wrap.current?.focus();};
 const newChild=(pid=selected||root?.id)=>{if(!pid||!canEdit)return;const nid=newId();change(addChild(nodes,pid,nid,'Novo tópico').map(n=>n.id===pid&&n.collapsed?{...n,collapsed:false}:n));setSelected(nid);setEditing({id:nid,text:'Novo tópico'});};
 const newSibling=()=>{if(!selected||!canEdit)return;if(selected===root?.id){newChild();return;}const nid=newId();change(addSibling(nodes,selected,nid,'Novo tópico'));setSelected(nid);setEditing({id:nid,text:'Novo tópico'});};
 const remove=()=>{if(!selected||selected===root?.id||!canEdit)return;const parent=sel?.parentId;const res=removeTopic(nodes,edges,selected);commit(res);setSelected(parent||root?.id||'');};
 const set=(patch:Record<string,unknown>)=>{if(selected)change(patchTopic(nodes,selected,patch));};
 // Paleta das abas de Estilo (fundo, borda e linha): a primeira opção volta ao automático.
 const swatches=(key:'color'|'borderColor'|'lineColor',auto:string)=>{const value=sel?.[key];return <div className="mm-swatches" role="radiogroup" aria-label={auto==='Cor do ramo'?'Cor da linha':key==='borderColor'?'Cor da borda':'Cor de fundo'}><button type="button" role="radio" className="is-auto" aria-label={auto} title={auto} aria-checked={!value} onClick={()=>set({[key]:undefined})}>A</button>{colorNames.map(([l,c])=><button key={c} type="button" role="radio" aria-label={l} title={l} aria-checked={value===c} style={{background:c}} onClick={()=>set({[key]:c})}/>)}</div>;};
 // Atalhos como na referência: Tab (dentro), Enter (ao lado), Del (excluir), F2 (editar), Ctrl+Z / Ctrl+Y.
 const onKey=(e:React.KeyboardEvent)=>{
  if(editing||meta)return;const mod=e.ctrlKey||e.metaKey;
  if(mod&&e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?redo():undo();return;}
  if(mod&&e.key.toLowerCase()==='y'){e.preventDefault();redo();return;}
  if(!selected)return;
  if(e.key==='Tab'){e.preventDefault();newChild();}
  else if(e.key==='Enter'){e.preventDefault();newSibling();}
  else if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();remove();}
  else if(e.key==='F2'){e.preventDefault();startEdit(selected);}
  else if(e.key==='Escape'){setSelected('');setMenu(null);setConnectFrom('');}
 };
 const onWheel=(e:React.WheelEvent)=>{const r=wrap.current!.getBoundingClientRect(),px=e.clientX-r.left,py=e.clientY-r.top;const s=Math.min(2.5,Math.max(0.2,view.s*(e.deltaY<0?1.1:0.9)));setView({s,x:px-(px-view.x)*s/view.s,y:py-(py-view.y)*s/view.s});};
 const zoom=(f:number)=>{const r=wrap.current!.getBoundingClientRect(),px=r.width/2,py=r.height/2;const s=Math.min(2.5,Math.max(0.2,view.s*f));setView({s,x:px-(px-view.x)*s/view.s,y:py-(py-view.y)*s/view.s});};
 const nodeDown=(e:RPointerEvent,nid:string)=>{e.stopPropagation();if(connectFrom){if(nid!==connectFrom&&!edges.some(x=>x.from===connectFrom&&x.to===nid))change(nodes,[...edges,{from:connectFrom,to:nid,kind:'link'}]);setConnectFrom('');return;}setSelected(nid);setMenu(null);if(!canEdit||nid===root?.id)return;const b=boxes.get(nid)!;(e.currentTarget as Element).setPointerCapture?.(e.pointerId);setDrag({id:nid,sx:e.clientX,sy:e.clientY,x:b.x,y:b.y,moved:false});};
 const onMove=(e:RPointerEvent)=>{if(drag){const dx=(e.clientX-drag.sx)/view.s,dy=(e.clientY-drag.sy)/view.s;if(!drag.moved&&Math.hypot(dx,dy)<5)return;setDrag({...drag,moved:true,x:boxes.get(drag.id)!.x+dx,y:boxes.get(drag.id)!.y+dy});}else if(pan)setView(v=>({...v,x:pan.x+e.clientX-pan.sx,y:pan.y+e.clientY-pan.sy}));};
 const onUp=(e:RPointerEvent)=>{if(drag?.moved){const w=toWorld(e.clientX,e.clientY),target=hit(w.x,w.y,drag.id),n=nodes.find(x=>x.id===drag.id);if(target&&!descendants(nodes,drag.id).includes(target))change(reparent(nodes,drag.id,target));else if(n?.free)change(patchTopic(nodes,drag.id,{x:Math.round(drag.x),y:Math.round(drag.y)}));}setDrag(null);setPan(null);};
 const dataMeta=()=>setMeta({title:record?.title||'',clientId:record?.clientId||''});
 const exportPng=()=>{if(svg.current&&boxes.size){const b=bounds(boxes),pad=40;void downloadSvgAsPng(svg.current,{x:b.minX-pad,y:b.minY-pad,width:b.width+pad*2,height:b.height+pad*2},record?.title||'mapa-mental');}};
 if(missing)return <section className="canvas-editor-page"><p>Mapa não encontrado. <Link to="/app/mapa-mental">Voltar para Mapa Mental</Link></p></section>;
 if(!doc||!record)return <section className="canvas-editor-page"><p className="muted">Carregando o mapa…</p></section>;
 const statusText=status==='saving'?'Salvando…':status==='pending'?'Alterações não salvas':status==='error'?'Não salvo':'Salvo';
 const toolbarPos=selBox?{left:view.x+selBox.x*view.s,top:view.y+(selBox.y-selBox.h/2)*view.s-52}:null;
 const IconOf=(key?:string)=>topicIcons.find(i=>i[0]===key)?.[2];
 return <section className="canvas-editor-page mind-editor">
  <Link className="canvas-back" to="/app/mapa-mental"><ArrowLeft size={13}/>Mapa Mental</Link>
  <header className="canvas-editor-head"><h1>{record.title}</h1><div className="canvas-editor-tools"><span className={'canvas-save is-'+status} role="status">{statusText}</span>
   <button type="button" className="icon-btn" aria-label="Desfazer" title="Desfazer (Ctrl+Z)" disabled={!canUndo||!canEdit} onClick={undo}><Undo2 size={16}/></button>
   <button type="button" className="icon-btn" aria-label="Refazer" title="Refazer (Ctrl+Y)" disabled={!canRedo||!canEdit} onClick={redo}><Redo2 size={16}/></button>
   {canEdit&&<button type="button" className="icon-btn" aria-label="Título e cliente" title="Título e cliente" onClick={dataMeta}><PenLine size={16}/></button>}
   <button type="button" className="btn" aria-label="Baixar o mapa como imagem PNG" onClick={exportPng}><Download size={15}/>Imagem</button>
   {canEdit&&<button type="button" className="icon-btn" aria-label="Excluir mapa" title="Excluir mapa" onClick={()=>setRemoving(true)}><Trash2 size={16}/></button>}
  </div></header>
  {error&&<p className="error" role="alert">{error}</p>}
  <div ref={wrap} className={'canvas-stage'+(connectFrom?' is-connecting':'')} tabIndex={0} role="application" aria-label={'Mapa mental '+record.title} onKeyDown={onKey} onWheel={onWheel}
   onPointerDown={e=>{if(e.target===e.currentTarget||(e.target as Element).tagName==='svg'){setSelected('');setMenu(null);setPan({sx:e.clientX,sy:e.clientY,x:view.x,y:view.y});}}} onPointerMove={onMove} onPointerUp={onUp}>
   <svg ref={svg} className="canvas-svg" width="100%" height="100%">
    <g data-viewport transform={`translate(${view.x},${view.y}) scale(${view.s})`}>
     {links.map(l=>{const a=boxes.get(l.from),b=boxes.get(l.to);if(!a||!b)return null;const depth=b.depth;return <path key={l.from+'-'+l.to} d={linkPath(a,b)} fill="none" stroke={l.color} strokeWidth={depth===1?3.2:2.2} strokeLinecap="round"/>;})}
     {edges.filter(e=>e.kind==='link').map((e,i)=>{const a=boxes.get(e.from),b=boxes.get(e.to);if(!a||!b)return null;const my=Math.min(a.y,b.y)-80;return <path key={'x'+i} d={`M${a.x},${a.y-a.h/2} C${a.x},${my} ${b.x},${my} ${b.x},${b.y-b.h/2}`} fill="none" stroke="#a1a1aa" strokeWidth={2} strokeDasharray="6 6" markerEnd="url(#mm-arrow)"/>;})}
     <defs><marker id="mm-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#a1a1aa"/></marker></defs>
     {[...boxes.entries()].map(([nid,b])=>{const n=nodes.find(x=>x.id===nid)!;const depth=b.depth,isRoot=depth===0;const shape=n.shape||(isRoot||depth===1||b.free?'pill':'text');const filled=!!n.color&&!['text','underline'].includes(shape)||isRoot;const fill=isRoot&&!n.color?'#f59e0b':filled?n.color:'#ffffff';const text=n.textColor||(filled?ink(fill):'#18181b');const size=fontSize[n.size]||(isRoot?20:depth===1?16:14);const x=b.x-b.w/2,y=b.y-b.h/2;const rx=shape==='pill'?b.h/2:shape==='rounded'?12:shape==='rect'?4:0;const Icon=IconOf(n.icon);const lines=String(n.text).split('\n');const hidden=n.collapsed?childrenOf(nodes,nid).length:0;const dragged=drag?.moved&&drag.id===nid;
      return <g key={nid} className={'mm-topic'+(selected===nid?' is-selected':'')} transform={dragged?`translate(${drag!.x-b.x},${drag!.y-b.y})`:undefined} opacity={dragged?0.7:1} onPointerDown={e=>nodeDown(e,nid)} onDoubleClick={e=>{e.stopPropagation();startEdit(nid);}} role="treeitem" aria-label={n.text} aria-selected={selected===nid}>
       {shape==='cloud'?<ellipse cx={b.x} cy={b.y} rx={b.w/2+8} ry={b.h/2+6} fill={fill} stroke={n.borderColor||b.color} strokeWidth={2}/>:shape==='text'?<rect x={x} y={y} width={b.w} height={b.h} fill="transparent"/>:shape==='underline'?<><rect x={x} y={y} width={b.w} height={b.h} fill="transparent"/><line x1={x} x2={x+b.w} y1={y+b.h} y2={y+b.h} stroke={n.borderColor||b.color} strokeWidth={2.5}/></>:<rect x={x} y={y} width={b.w} height={b.h} rx={rx} fill={fill} stroke={n.borderColor||(isRoot?fill:b.color)} strokeWidth={isRoot&&!n.borderColor?0:2.4}/>}
       {selected===nid&&<rect x={x-5} y={y-5} width={b.w+10} height={b.h+10} rx={rx?rx+5:6} fill="none" stroke="#f59e0b" strokeWidth={2} strokeDasharray={editing?.id===nid?'0':'4 3'}/>}
       {Icon&&<Icon x={x+(shape==='text'?2:14)} y={b.y-size/2} width={size} height={size} color={text}/>}
       <text x={b.x+(Icon?size/2+3:0)} y={b.y-(lines.length-1)*size*0.65} textAnchor="middle" dominantBaseline="central" fontSize={size} fontWeight={n.bold||isRoot?700:depth===1?600:450} fontStyle={n.italic?'italic':'normal'} fill={text}>{lines.map((l,i)=><tspan key={i} x={b.x+(Icon?size/2+3:0)} dy={i?size*1.3:0}>{l}</tspan>)}</text>
       {(n.link||n.note)&&<g transform={`translate(${x+b.w-4},${y-6})`}>{n.link&&<a href={n.link} target="_blank" rel="noopener noreferrer"><circle r={8} fill="#fff" stroke="#d4d4d8"/><Link2 x={-5} y={-5} width={10} height={10} color="#52525b"/></a>}{n.note&&<g transform={`translate(${n.link?-20:0},0)`}><title>{n.note}</title><circle r={8} fill="#fff" stroke="#d4d4d8"/><StickyNote x={-5} y={-5} width={10} height={10} color="#52525b"/></g>}</g>}
       {hidden>0&&<g transform={`translate(${b.x+b.side*(b.w/2+14)},${b.y})`}><circle r={10} fill={b.color}/><text textAnchor="middle" dominantBaseline="central" fontSize={10} fontWeight={700} fill="#fff">{hidden}</text></g>}
      </g>;})}
    </g>
   </svg>
   {editing&&(()=>{const b=boxes.get(editing.id);if(!b)return null;return <textarea className="mm-edit" autoFocus aria-label="Texto do tópico" style={{left:view.x+(b.x-b.w/2)*view.s,top:view.y+(b.y-b.h/2)*view.s,width:Math.max(140,b.w*view.s),minHeight:b.h*view.s}} value={editing.text} maxLength={1000} onFocus={e=>e.currentTarget.select()} onChange={e=>setEditing({...editing,text:e.target.value})} onBlur={()=>finishEdit(true)} onKeyDown={e=>{e.stopPropagation();if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();finishEdit(true);}if(e.key==='Escape'){e.preventDefault();finishEdit(false);}}}/>;})()}
   {canEdit&&sel&&selBox&&!editing&&!drag?.moved&&<>
    <button type="button" className="mm-add is-child" aria-label="Novo tópico dentro (Tab)" title="Novo tópico dentro (Tab)" style={{left:view.x+(selBox.x+(selBox.side||1)*(selBox.w/2+18))*view.s-14,top:view.y+selBox.y*view.s-14}} onClick={()=>newChild()}><Plus size={14}/></button>
    {selected!==root?.id&&<button type="button" className="mm-add is-sibling" aria-label="Novo tópico ao lado (Enter)" title="Novo tópico ao lado (Enter)" style={{left:view.x+selBox.x*view.s-14,top:view.y+(selBox.y+selBox.h/2)*view.s+6}} onClick={newSibling}><Plus size={14}/></button>}
    {toolbarPos&&<div className="mm-toolbar" role="toolbar" aria-label="Tópico" style={{left:toolbarPos.left,top:Math.max(4,toolbarPos.top)}} onPointerDown={e=>e.stopPropagation()}>
     {([['style','Estilo',Palette],['text','Texto',Type],['icon','Ícone',Smile],['link','Link',Link2],['note','Nota',StickyNote]] as const).map(([key,label,Icon])=><button key={key} type="button" aria-label={label} title={label} aria-expanded={menu===key} className={menu===key?'is-on':''} onClick={()=>{if(key==='style')setStyleTab('forma');setMenu(menu===key?null:key);setDraft(key==='link'?sel.link||'':key==='note'?sel.note||'':'');}}><Icon size={15}/></button>)}
     <button type="button" aria-label="Conectar com outro tópico" title="Conectar com outro tópico (clique no destino)" className={connectFrom?'is-on':''} onClick={()=>setConnectFrom(connectFrom?'':selected)}><Spline size={15}/></button>
     <button type="button" aria-label={sel.collapsed?'Mostrar os tópicos de dentro':'Recolher os tópicos de dentro'} title={sel.collapsed?'Mostrar os tópicos de dentro':'Recolher os tópicos de dentro'} disabled={!childrenOf(nodes,selected).length} onClick={()=>set({collapsed:!sel.collapsed})}>{sel.collapsed?<ChevronRight size={15}/>:<ChevronDown size={15}/>}</button>
     <button type="button" aria-label="Mais" title="Mais" aria-expanded={menu==='more'} className={menu==='more'?'is-on':''} onClick={()=>setMenu(menu==='more'?null:'more')}><MoreHorizontal size={15}/></button>
     {menu&&<div className="mm-menu" role="dialog" aria-label={menu==='style'?'Estilo':menu==='text'?'Texto':menu==='icon'?'Ícone do tópico':menu==='link'?'Link do tópico':menu==='note'?'Nota do tópico':'Mais'}>
      {menu==='style'&&<><div className="mm-tabs" role="tablist" aria-label="Estilo do tópico">{([['forma','Forma'],['borda','Borda'],['linha','Linha']] as const).filter(([k])=>k!=='linha'||selected!==root?.id).map(([k,l])=><button key={k} type="button" role="tab" aria-selected={styleTab===k} onClick={()=>setStyleTab(k)}>{l}</button>)}</div>
       {styleTab==='forma'&&<><p>Cor de fundo</p>{swatches('color','Automático')}<p>Formato</p><div className="mm-chips">{shapes.map(([k,l])=><button key={k} type="button" aria-pressed={(sel.shape||'')===k} onClick={()=>set({shape:k})}>{l}</button>)}</div></>}
       {styleTab==='borda'&&<><p>Cor da borda</p>{swatches('borderColor','Automático')}<small className="mm-note">A borda aparece nos formatos com caixa. Para tirar, use o formato Só o texto.</small></>}
       {styleTab==='linha'&&selected!==root?.id&&<><p>Cor da linha que chega aqui</p>{swatches('lineColor','Cor do ramo')}<small className="mm-note">Os tópicos de dentro seguem a mesma cor.</small></>}</>}
      {menu==='text'&&<><div className="mm-chips"><button type="button" aria-label="Negrito" aria-pressed={!!sel.bold} onClick={()=>set({bold:!sel.bold})}><Bold size={14}/></button><button type="button" aria-label="Itálico" aria-pressed={!!sel.italic} onClick={()=>set({italic:!sel.italic})}><Italic size={14}/></button>{([['s','P','Pequeno'],['m','M','Médio'],['l','G','Grande']] as const).map(([k,l,a])=><button key={k} type="button" aria-label={a} aria-pressed={(sel.size||'m')===k} onClick={()=>set({size:k})}>{l}</button>)}</div><p>Cor do texto</p><div className="mm-swatches"><button type="button" className="is-auto" aria-label="Automático" aria-pressed={!sel.textColor} onClick={()=>set({textColor:undefined})}>A</button>{colorNames.map(([l,c])=><button key={c} type="button" aria-label={l} aria-pressed={sel.textColor===c} style={{background:c}} onClick={()=>set({textColor:c})}/>)}</div></>}
      {menu==='icon'&&<div className="mm-icons">{topicIcons.map(([k,l,Icon])=><button key={k} type="button" aria-label={l} title={l} aria-pressed={sel.icon===k} onClick={()=>set({icon:sel.icon===k?undefined:k})}><Icon size={16}/></button>)}</div>}
      {(menu==='link'||menu==='note')&&<form className="mm-field" onSubmit={e=>{e.preventDefault();const v=draft.trim();if(menu==='link'&&v&&!/^https?:\/\/\S+$/i.test(v))return;set(menu==='link'?{link:v||undefined}:{note:v||undefined});setMenu(null);}}>{menu==='link'?<input autoFocus type="url" aria-label="Link do tópico" placeholder="https://" maxLength={2000} value={draft} onChange={e=>setDraft(e.target.value)}/>:<textarea autoFocus aria-label="Nota do tópico" maxLength={2000} rows={4} value={draft} onChange={e=>setDraft(e.target.value)}/>}<button className="btn primary" type="submit" disabled={menu==='link'&&!!draft.trim()&&!/^https?:\/\/\S+$/i.test(draft.trim())}>Salvar</button></form>}
      {menu==='more'&&<div className="mm-more"><button type="button" onClick={()=>{setMenu(null);newChild();}}>Novo tópico dentro<kbd>Tab</kbd></button><button type="button" disabled={selected===root?.id} onClick={()=>{setMenu(null);newSibling();}}>Novo tópico ao lado<kbd>Enter</kbd></button><button type="button" onClick={()=>{setMenu(null);const b=boxes.get(selected)!;const nid=newId();change([...nodes,{id:nid,text:'Tópico solto',free:true,x:Math.round(b.x+40),y:Math.round(b.y+b.h+60),parentId:null}]);setSelected(nid);}}>Tópico solto</button>{edges.some(e=>e.from===selected||e.to===selected)&&<button type="button" onClick={()=>{setMenu(null);change(nodes,edges.filter(e=>e.from!==selected&&e.to!==selected));}}>Remover conexões</button>}<button type="button" className="danger" disabled={selected===root?.id} onClick={()=>{setMenu(null);remove();}}>Excluir tópico<kbd>Del</kbd></button></div>}
     </div>}
    </div>}
   </>}
   <p className="canvas-hint" data-export-skip>{connectFrom?'Clique no tópico que vai receber a conexão. Esc cancela.':'Dois cliques num tópico editam o texto. Arraste um tópico para dentro de outro para mudar de lugar.'}</p>
   <div className="canvas-zoom" data-export-skip><button type="button" aria-label="Ver o mapa inteiro" onClick={fit}><Scan size={14}/>Ver tudo</button><span className="sep"/><button type="button" aria-label="Diminuir o zoom" onClick={()=>zoom(0.85)}><Minus size={14}/></button><output aria-live="polite">{Math.round(view.s*100)}%</output><button type="button" aria-label="Aumentar o zoom" onClick={()=>zoom(1.18)}><Plus size={14}/></button></div>
  </div>
  {meta&&<Modal title="Título e cliente" onClose={()=>setMeta(null)}><div className="ref-modal-body canvas-meta"><label>Título<input data-autofocus required maxLength={500} value={meta.title} onChange={e=>setMeta({...meta,title:e.target.value})}/></label><SelectMenu label="Cliente" value={meta.clientId} onChange={v=>setMeta({...meta,clientId:v})} searchable options={[{value:'',label:'Sem cliente'},...data.records.clients.map(c=>({value:c.id,label:c.title}))]}/></div><footer className="ref-modal-footer"><button type="button" className="btn" onClick={()=>setMeta(null)}>Cancelar</button><button type="button" className="btn primary" disabled={!meta.title.trim()} onClick={async()=>{const root0=rootOf(nodes);if(root0&&root0.text===record.title)commit({nodes:patchTopic(nodes,root0.id,{text:meta.title.trim().slice(0,1000)}),edges},{history:false});await saveMeta({title:meta.title.trim(),clientId:meta.clientId});setMeta(null);}}>Salvar</button></footer></Modal>}
  {removing&&<ConfirmAction title="Excluir mapa?" message={<>Excluir “{record.title}”? Essa ação não pode ser desfeita.</>} confirmLabel="Excluir" onClose={()=>setRemoving(false)} onConfirm={async()=>{await flush();await data.remove('mindMaps',{...record});navigate('/app/mapa-mental');}}/>}
 </section>;
}

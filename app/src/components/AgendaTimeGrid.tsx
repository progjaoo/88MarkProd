import {useEffect,useLayoutEffect,useRef,useState,type PointerEvent as ReactPointerEvent} from 'react';
import {activityIcons} from './activityIcons';
import './AgendaTimeGrid.css';

// Grade de horários de Semana e Dia (prints 08 e 09): coluna GMT-3, faixa de Prazos, hora atual em destaque,
// linha do agora e atividades posicionadas pelo horário. Atividades locais editáveis podem ser arrastadas para
// outro horário ou dia (passo de 15 min, duração mantida); Esc cancela; falha ao salvar volta ao horário salvo.
export type GridEntry={key:string;day:string;time:string;endTime?:string;title:string;kind:string;done:boolean;resource:string;item?:any;external?:any};
const HOUR=96,STEP=15,ZONE='America/Sao_Paulo';
const toMin=(t:string)=>{const [h,m]=t.split(':').map(Number);return h*60+m;};
const fmt=(m:number)=>`${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`;
const nowParts=()=>{const p=new Intl.DateTimeFormat('en-CA',{timeZone:ZONE,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date());const g=(t:string)=>p.find(x=>x.type===t)!.value;return {day:`${g('year')}-${g('month')}-${g('day')}`,min:Number(g('hour'))*60+Number(g('minute'))};};
const weekday=(day:string,style:'short'|'long')=>{const s=new Intl.DateTimeFormat('pt-BR',{weekday:style,timeZone:'UTC'}).format(new Date(day+'T12:00:00Z')).replace('.','');return s[0].toUpperCase()+s.slice(1);};

export default function AgendaTimeGrid({days,entries,canMove,onOpen,onMove}:{days:string[];entries:GridEntry[];canMove:(e:GridEntry)=>boolean;onOpen:(e:GridEntry)=>void;onMove:(e:GridEntry,day:string,startMin:number)=>Promise<void>}){
 const scroller=useRef<HTMLDivElement>(null),cols=useRef<HTMLDivElement>(null);
 const [now,setNow]=useState(nowParts),[drag,setDrag]=useState<{entry:GridEntry;day:string;start:number;dur:number;moved:boolean;dy:number;x0:number;y0:number}|null>(null),[saving,setSaving]=useState('');
 useEffect(()=>{const id=setInterval(()=>setNow(nowParts()),60000);return()=>clearInterval(id);},[]);
 useLayoutEffect(()=>{const el=scroller.current;if(el)el.scrollTop=Math.max(0,(days.includes(now.day)?now.min/60-2:7)*HOUR);},[days.join()]);// eslint-disable-line react-hooks/exhaustive-deps
 const timed=entries.filter(e=>e.time&&e.resource!=='special'),allDay=entries.filter(e=>!e.time);
 const span=(e:GridEntry)=>{const s=toMin(e.time),end=e.endTime?toMin(e.endTime):s+30;return {s,d:Math.max(end>s?end-s:30,20)};};
 const nowHour=Math.floor(now.min/60);
 const pointAt=(x:number,y:number)=>{const box=cols.current!.getBoundingClientRect(),w=box.width/days.length;const i=Math.min(days.length-1,Math.max(0,Math.floor((x-box.left)/w)));return {day:days[i],min:Math.max(0,Math.min(24*60-STEP,Math.round(((y-box.top)/HOUR*60)/STEP)*STEP))};};
 const begin=(e:GridEntry,ev:ReactPointerEvent<HTMLElement>)=>{if(ev.button!==0||!canMove(e)||saving)return;const {s,d}=span(e);const at=pointAt(ev.clientX,ev.clientY);(ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId);setDrag({entry:e,day:e.day,start:s,dur:d,moved:false,dy:at.min-s,x0:ev.clientX,y0:ev.clientY});};
 const move=(ev:ReactPointerEvent<HTMLElement>)=>{if(!drag)return;if(!drag.moved&&Math.hypot(ev.clientX-drag.x0,ev.clientY-drag.y0)<5)return;const at=pointAt(ev.clientX,ev.clientY);setDrag({...drag,moved:true,day:at.day,start:Math.max(0,Math.min(24*60-drag.dur,at.min-drag.dy))});};
 const end=async()=>{if(!drag)return;const d=drag;setDrag(null);if(!d.moved){onOpen(d.entry);return;}if(d.day===d.entry.day&&d.start===toMin(d.entry.time))return;setSaving(d.entry.key);try{await onMove(d.entry,d.day,d.start);}finally{setSaving('');}};
 useEffect(()=>{if(!drag)return;const esc=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();setDrag(null);}};addEventListener('keydown',esc);return()=>removeEventListener('keydown',esc);},[drag]);
 const iconOf=(e:GridEntry)=>{const Icon=e.item?.icon&&(activityIcons as any)[e.item.icon];return Icon?<Icon size={13} aria-hidden="true"/>:null;};
 const block=(e:GridEntry,s:number,d:number,ghost=false)=><div key={e.key+(ghost?':ghost':'')} role="button" tabIndex={ghost?-1:0} aria-label={`${e.title}, ${fmt(s)} a ${fmt(s+d)}${canMove(e)?'. Arraste para mudar o horário':''}`}
  className={`tg-event tg-${e.resource} ${e.done?'is-done':''} ${ghost?'is-ghost':''} ${drag?.entry.key===e.key&&!ghost&&drag.moved?'is-source':''} ${saving===e.key?'is-saving':''} ${canMove(e)?'is-movable':''}`}
  style={{top:s/60*HOUR,height:Math.max(d/60*HOUR-2,22)}} onPointerDown={ghost?undefined:ev=>begin(e,ev)} onPointerMove={ghost?undefined:move} onPointerUp={ghost?undefined:()=>void end()} onPointerCancel={()=>setDrag(null)} onClick={ghost||canMove(e)?undefined:()=>onOpen(e)}
  onKeyDown={ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();onOpen(e);}}}>
  <small>{fmt(s)} a {fmt(s+d)}</small><strong>{iconOf(e)}{e.title}</strong></div>;
 const count=(day:string)=>entries.filter(e=>e.day===day).length;
 const single=days.length===1,current=entries.find(e=>e.day===now.day&&e.time&&span(e).s<=now.min&&span(e).s+span(e).d>now.min);
 return <div className={'tg '+(single?'tg-single':'')} style={{['--tg-cols' as any]:days.length}}>
  <div className="tg-head"><span className="tg-zone">GMT-3</span>{days.map(day=><div key={day} className={'tg-day '+(day===now.day?'is-today':'')}><b>{Number(day.slice(-2))}</b><span><strong>{weekday(day,single?'long':'short')}</strong><small>{count(day)?`${count(day)} ${count(day)===1?'item':'itens'}`:'Livre'}</small></span></div>)}</div>
  {single&&days[0]===now.day&&<div className="tg-now-band"><b>Agora, {fmt(now.min)}</b><strong>Faixa das {fmt(nowHour*60)} às {fmt(Math.min(24*60-1,nowHour*60+60))}</strong><span>{current?`Em andamento: ${current.title}`:'Nada em andamento agora.'}</span></div>}
  <div className="tg-lane"><span>Prazos</span>{days.map(day=><div key={day} className="tg-lane-cell">{allDay.filter(e=>e.day===day).map(e=><button type="button" key={e.key} className={`tg-chip tg-${e.resource} ${e.done?'is-done':''}`} onClick={()=>onOpen(e)}>{e.title}</button>)}</div>)}</div>
  <div className="tg-scroll" ref={scroller}>
   <div className="tg-body" style={{height:24*HOUR}}>
    <div className="tg-hours" aria-hidden="true">{Array.from({length:24},(_,h)=><span key={h} className={days.includes(now.day)&&h===nowHour?'is-now':''} style={{top:h*HOUR}}>{fmt(h*60)}</span>)}{days.includes(now.day)&&<span className="tg-now-label" style={{top:now.min/60*HOUR}}>{fmt(now.min)}</span>}</div>
    <div className="tg-cols" ref={cols}>{days.map(day=><div key={day} className={'tg-col '+(day===now.day?'is-today':'')}>
     {day===now.day&&<i className="tg-now-hour" style={{top:nowHour*HOUR,height:HOUR}}/>}
     {timed.filter(e=>e.day===day).map(e=>{const {s,d}=span(e);return block(e,s,d);})}
     {drag?.moved&&drag.day===day&&block(drag.entry,drag.start,drag.dur,true)}
     {day===now.day&&<i className="tg-now-line" style={{top:now.min/60*HOUR}}/>}
    </div>)}</div>
   </div>
  </div>
 </div>;
}

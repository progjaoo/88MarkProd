const key=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const parseDay=value=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(value||''))return null;const [y,m,d]=value.split('-').map(Number),date=new Date(y,m-1,d,12);return key(date)===value?date:null;};
export function portalPostDay(value){if(!value)return '';const d=new Date(value);return Number.isNaN(d.getTime())?'':d.toLocaleDateString('en-CA',{timeZone:'America/Sao_Paulo'});}
export function portalCalendarPosts(posts,stories=false){
 const latest=new Map();for(const p of posts){const id=p.taskId||p.id;if(!latest.has(id)||Number(latest.get(id).round||0)<Number(p.round||0))latest.set(id,p);}
 return [...latest.values()].filter(p=>p.snapshot?.kind==='Post'&&(stories?['Story','Stories'].includes(p.snapshot.format):!['Story','Stories'].includes(p.snapshot.format))).map(p=>({...p,date:portalPostDay(p.snapshot.scheduledAt)})).sort((a,b)=>a.date.localeCompare(b.date)||a.snapshot.title.localeCompare(b.snapshot.title,'pt-BR'));
}
export function portalCalendarRange({today,month,week,view='mes'}){
 const now=parseDay(today)||new Date(),first=parseDay(`${month}-01`)||new Date(now.getFullYear(),now.getMonth(),1,12),mode=['mes','semana','lista'].includes(view)?view:'mes';
 let start,end,days,previous,next,label;
 if(mode==='semana'){
  const anchor=parseDay(week)||now;start=new Date(anchor.getFullYear(),anchor.getMonth(),anchor.getDate()-anchor.getDay(),12);end=new Date(start.getFullYear(),start.getMonth(),start.getDate()+6,12);days=7;
  previous={semana:key(new Date(start.getFullYear(),start.getMonth(),start.getDate()-7,12))};next={semana:key(new Date(start.getFullYear(),start.getMonth(),start.getDate()+7,12))};
  label=`${start.toLocaleDateString('pt-BR',{day:'numeric',...(start.getMonth()!==end.getMonth()?{month:'short'}:{}),...(start.getFullYear()!==end.getFullYear()?{year:'numeric'}:{})})} a ${end.toLocaleDateString('pt-BR',{day:'numeric',month:'long',year:'numeric'})}`;
 }else{
  start=first;end=new Date(first.getFullYear(),first.getMonth()+1,0,12);days=Math.ceil((first.getDay()+end.getDate())/7)*7;
  previous={mes:key(new Date(first.getFullYear(),first.getMonth()-1,1,12)).slice(0,7)};next={mes:key(new Date(first.getFullYear(),first.getMonth()+1,1,12)).slice(0,7)};label=first.toLocaleDateString('pt-BR',{month:'long',year:'numeric'});
 }
 const gridStart=mode==='semana'?start:new Date(first.getFullYear(),first.getMonth(),1-first.getDay(),12);
 return {view:mode,label,start:key(start),end:key(end),month:key(first).slice(0,7),previous,next,days:Array.from({length:days},(_,i)=>key(new Date(gridStart.getFullYear(),gridStart.getMonth(),gridStart.getDate()+i,12)))};
}

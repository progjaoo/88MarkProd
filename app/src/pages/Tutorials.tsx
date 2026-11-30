import {useEffect,useState} from 'react';
import {Link,useParams} from 'react-router-dom';
import {ArrowLeft,Check,ChevronRight,GraduationCap,Rocket,Calendar,KanbanSquare,BookOpen,CheckCircle2,Share2,Users,LayoutGrid,FileText,ScrollText,Wallet,MonitorPlay,Brain,Filter,Briefcase,MessageSquare,Tag,BarChart3,Clock,FolderOpen,Wrench,Settings} from 'lucide-react';
const Icons:Record<string,typeof GraduationCap>={Rocket,Calendar,KanbanSquare,BookOpen,CheckCircle2,Share2,Users,LayoutGrid,FileText,ScrollText,Wallet,MonitorPlay,Brain,Filter,Briefcase,MessageSquare,Tag,BarChart3,Clock,FolderOpen,Wrench,Settings};
import {courses,courseMinutes} from '../lib/tutorials';
import {useAuth} from '../lib/session';
import './Tutorials.css';

// Tutoriais no desenho da referência: grade de cursos e, dentro do curso, a aula em destaque com a lista ao lado.
const plural=(n:number,one:string,many:string)=>n+' '+(n===1?one:many);
const iconOf=(name:string)=>Icons[name]||GraduationCap;
function useSeen(){
 const {user}=useAuth(),key='88markpro:tutoriais:'+(user?.id||'anon');
 const [seen,setSeen]=useState<string[]>(()=>{try{return JSON.parse(localStorage.getItem(key)||'[]');}catch{return [];}});
 const toggle=(id:string)=>setSeen(s=>{const next=s.includes(id)?s.filter(x=>x!==id):[...s,id];try{localStorage.setItem(key,JSON.stringify(next));}catch{/* sem armazenamento */}return next;});
 return {seen,toggle};
}
export default function Tutorials(){
 const {curso}=useParams();const {seen,toggle}=useSeen();
 const course=courses.find(c=>c.slug===curso);
 const [index,setIndex]=useState(0);
 useEffect(()=>setIndex(0),[curso]);
 if(!course)return <section className="tutorials-page"><header className="tutorials-head"><h1><GraduationCap size={25} aria-hidden="true"/>Tutoriais</h1></header>
  <div className="tutorials-grid">{courses.map(c=>{const Icon=iconOf(c.icon),done=c.lessons.filter((_,i)=>seen.includes(c.slug+':'+i)).length;return <article className="tutorial-card" key={c.slug}>
   <span className="tutorial-card-icon" aria-hidden="true"><Icon size={18}/></span>
   <h2><Link to={'/app/tutoriais/'+c.slug}>{c.title}</Link></h2><p>{c.description}</p>
   <small>{plural(c.lessons.length,'aula','aulas')}, {courseMinutes(c)} min{done>0&&` · ${done} de ${c.lessons.length} vistas`}</small>
   <Link className="tutorial-start" to={'/app/tutoriais/'+c.slug}>{done>0&&done<c.lessons.length?'Continuar':done===c.lessons.length?'Rever':'Começar'}</Link>
  </article>;})}</div></section>;
 const i=Math.min(index,course.lessons.length-1),lesson=course.lessons[i],id=course.slug+':'+i,done=course.lessons.filter((_,n)=>seen.includes(course.slug+':'+n)).length,next=course.lessons[i+1],CourseIcon=iconOf(course.icon);
 return <section className="tutorials-page tutorial-course">
  <Link className="tutorial-back" to="/app/tutoriais"><ArrowLeft size={13}/>Tutoriais</Link>
  <h1>{course.title}</h1>
  <div className="tutorial-layout">
   <div className="tutorial-main">
    <div className="tutorial-screen"><span aria-hidden="true"><CourseIcon size={34}/></span><strong>{lesson.title}</strong><small>{lesson.summary}</small></div>
    <div className="tutorial-lesson-head"><div><small>{course.title}, aula {i+1} de {course.lessons.length}</small><h2>{lesson.title}</h2></div><button type="button" className={'tutorial-seen'+(seen.includes(id)?' is-on':'')} aria-pressed={seen.includes(id)} onClick={()=>toggle(id)}><Check size={14}/>{seen.includes(id)?'Vista':'Marcar como vista'}</button></div>
    <p className="tutorial-summary">{lesson.summary}</p>
    <ol className="tutorial-steps">{lesson.steps.map((s,n)=><li key={n}>{s}</li>)}</ol>
    <div className="tutorial-actions">{lesson.link&&<Link className="btn" to={lesson.link}>Abrir esta tela</Link>}{next&&<button type="button" className="tutorial-next" onClick={()=>{if(!seen.includes(id))toggle(id);setIndex(i+1);window.scrollTo({top:0,behavior:'smooth'});}}><span><small>Próxima</small>{next.title}</span><ChevronRight size={16}/></button>}</div>
   </div>
   <aside className="tutorial-list" aria-label={'Aulas de '+course.title}>
    <h2>{course.title}</h2>
    <div className="tutorial-progress"><i><b style={{width:(done/course.lessons.length*100)+'%'}}/></i><small>{done} de {course.lessons.length}</small></div>
    <ol>{course.lessons.map((x,n)=>{const on=n===i,watched=seen.includes(course.slug+':'+n);return <li key={n}><button type="button" aria-current={on||undefined} className={on?'is-active':''} onClick={()=>setIndex(n)}><span className="tutorial-num">{watched?<Check size={12}/>:n+1}</span><span className="tutorial-li-icon" aria-hidden="true"><CourseIcon size={13}/></span><span className="tutorial-li-title">{x.title}</span><small>{x.minutes} min</small></button></li>;})}</ol>
   </aside>
  </div>
 </section>;
}

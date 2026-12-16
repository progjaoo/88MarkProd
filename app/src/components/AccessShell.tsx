import {useEffect,type ReactNode} from 'react';
import {Link} from 'react-router-dom';
import {AudioLines,BarChart3,Brain,Briefcase,FileText,KanbanSquare,Share2,ThumbsUp,Wallet} from 'lucide-react';
import './AccessShell.css';

// Moldura das telas de acesso (entrar, recuperar, redefinir e preparar a agência).
// Estrutura no padrão da referência; marca, textos e imagem são do 88MarkPro.
const areas=[['Demandas',KanbanSquare],['Aprovação',ThumbsUp],['Social',Share2],['Métricas',BarChart3],['Financeiro',Wallet],['Comercial',Briefcase],['Propostas',FileText],['Mapa Mental',Brain]] as const;

export default function AccessShell({title,subtitle,children,compact=false}:{title:string;subtitle?:string;children:ReactNode;compact?:boolean}){
 useEffect(()=>{try{document.documentElement.dataset.theme=localStorage.getItem('m88_theme')==='dark'?'dark':'light';}catch{/* sem armazenamento: tema claro */}},[]);
 return <div className="auth-page"><div className={'auth-card'+(compact?' is-compact':'')}>
  <main className="auth-column">
   <Link className="auth-logo" to="/login" aria-label="88MarkPro, página de acesso"><AudioLines aria-hidden="true"/><span><b>88</b>MarkPro</span></Link>
   <div className="auth-content">
    <h1>{title}{!/[.?!]$/.test(title)&&<span className="auth-dot" aria-hidden="true">.</span>}</h1>
    {subtitle&&<p className="auth-subtitle">{subtitle}</p>}
    {children}
   </div>
   <nav className="auth-legal" aria-label="Informações legais"><Link to="/privacidade">Política de Privacidade</Link></nav>
  </main>
  <section className="auth-panel" aria-label="O que o 88MarkPro faz">
   <div className="auth-pitch">
    <p className="auth-headline">Sua agência inteira, no mesmo compasso<span className="auth-dot" aria-hidden="true">.</span></p>
    <p className="auth-support">Planeje, produza e publique sem trocar de ferramenta.</p>
    <ul>{areas.map(([name,Icon],i)=><li key={name}><span className={i%2?'is-dark':''}><Icon size={15} aria-hidden="true"/></span>{name}</li>)}<li className="auth-more">e muito mais</li></ul>
   </div>
   <div className="auth-board"><img src="/access/board.webp" alt="Quadro de demandas do 88MarkPro com cartões por etapa" width={600} height={400} loading="lazy"/></div>
  </section>
 </div></div>;
}

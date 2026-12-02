import {useEffect,useState,type CSSProperties} from 'react';
import {Link} from 'react-router-dom';
import {FileText,Film,HardDrive,Image as ImageIcon,KanbanSquare,Users,FolderOpen,Paperclip} from 'lucide-react';
import {api} from '../lib/api';
import {useAuth} from '../lib/session';
import {useData} from '../lib/data';
import './Storage.css';

type Usage={total:number;byType:Record<'video'|'image'|'other',{bytes:number;files:number}>;bySource:Record<'tasks'|'clients'|'drive'|'other',{bytes:number;files:number}>;topClients:{id:string;title:string;bytes:number;files:number}[];largest:{id:string;name:string;size:number;mime:string;source:string;origin:'attachment'|'drive'|'social';recordId:string|null}[]};
export const formatBytes=(size:number)=>size<1024?`${size} B`:size<1024*1024?`${Math.round(size/1024)} KB`:size<1024**3?`${(size/1024/1024).toLocaleString('pt-BR',{maximumFractionDigits:1})} MB`:`${(size/1024**3).toLocaleString('pt-BR',{maximumFractionDigits:2})} GB`;
const sources=[
 {key:'tasks',label:'Demandas',hint:'Artes, vídeos e anexos das demandas e das rodadas de aprovação',icon:KanbanSquare},
 {key:'clients',label:'Arquivos do cliente',hint:'Portal do cliente e pastas do Drive ligadas a um cliente',icon:Users},
 {key:'drive',label:'Drive da agência',hint:'Pastas gerais do Drive, sem cliente',icon:FolderOpen},
 {key:'other',label:'Outros',hint:'PDFs de contrato, áudios de mensagens e demais registros',icon:Paperclip}
] as const;
// Abrir leva à origem: a demanda, a pasta do Drive onde o arquivo está ou o cliente dono do anexo.
const sourceLink=(item:Usage['largest'][number])=>item.origin==='drive'?'/app/arquivos'+(item.recordId?'?pasta='+item.recordId:''):item.source==='tasks'?'/app/demandas?item='+item.recordId:item.source==='clients'?'/app/clientes?item='+item.recordId:'';

// Onde está o espaço da agência, como na tela Armazenamento da referência: total, tipos, origens, clientes e maiores arquivos.
export default function Storage(){
 const {user}=useAuth(),data=useData();
 const [usage,setUsage]=useState<Usage|null>(null),[error,setError]=useState('');
 const admin=user?.role==='admin';
 useEffect(()=>{if(!admin)return;let live=true;api<Usage>('/storage/usage').then(v=>{if(live)setUsage(v);}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;};},[admin]);
 const total=usage?.total??data.storageBytes;
 return <section className="storage-page">
  <header className="storage-head"><h1><HardDrive size={24}/>Armazenamento</h1><p className="muted">Onde está o espaço da sua agência</p></header>
  <div className="storage-hero"><strong>{formatBytes(total)}</strong><span>usados em arquivos enviados</span><small>Links (Google Drive e outros) não ocupam espaço.</small></div>
  {!admin?<p className="muted">O detalhamento por tipo, origem e cliente fica disponível para administradores.</p>:error?<p className="error" role="alert">{error}</p>:!usage?<p className="muted">Carregando…</p>:<>
   <div className="storage-types">{([['video','Vídeos',Film],['image','Imagens',ImageIcon],['other','Arquivos',FileText]] as const).map(([key,label,Icon])=><div key={key} className="storage-type"><Icon size={18} aria-hidden="true"/><span>{label}</span><strong>{formatBytes(usage.byType[key].bytes)}</strong><small>{usage.byType[key].files} {usage.byType[key].files===1?'arquivo':'arquivos'}</small></div>)}</div>
   <div className="storage-grid">
    <section className="storage-card"><h2>Onde está o espaço</h2><p className="small muted">Cada arquivo conta uma vez.</p><ul className="storage-sources">{sources.map(({key,label,hint,icon:Icon})=>{const v=usage.bySource[key],share=total?Math.round(v.bytes/total*100):0;return <li key={key}><Icon size={16} aria-hidden="true"/><span><strong>{label}</strong><small>{hint}</small></span><b>{formatBytes(v.bytes)}</b><i style={{'--share':share+'%'} as CSSProperties} aria-hidden="true"/></li>;})}</ul></section>
    <section className="storage-card"><h2>Clientes que mais usam</h2>{usage.topClients.length?<ol className="storage-clients">{usage.topClients.map(c=><li key={c.id}><span>{c.title}</span><small>{c.files} {c.files===1?'arquivo':'arquivos'}</small><b>{formatBytes(c.bytes)}</b></li>)}</ol>:<p className="small muted">Nenhum arquivo ligado a cliente ainda.</p>}</section>
   </div>
   <section className="storage-card"><h2>Maiores arquivos</h2>{usage.largest.length?<ol className="storage-largest">{usage.largest.map(f=>{const link=sourceLink(f);return <li key={f.source+f.id}><span className="storage-file-name">{f.name}</span><small>{sources.find(s=>s.key===f.source)?.label}</small><b>{formatBytes(f.size)}</b>{link?<Link to={link}>Abrir</Link>:<span/>}</li>;})}</ol>:<p className="small muted">Nenhum arquivo enviado ainda.</p>}</section>
  </>}
  <section className="storage-card storage-tips"><h2>Como liberar espaço</h2><ul>
   <li><strong>Exclua o que não vai mais usar.</strong> Arquivar ou publicar a demanda não apaga os anexos; abra a demanda e remova o arquivo. Arquivos já enviados numa rodada de aprovação ficam no histórico do cliente.</li>
   <li><strong>Prefira vídeos leves.</strong> Para redes sociais, 1080 × 1920 a 30 fps é suficiente; versões em 4K ocupam muito mais.</li>
   <li><strong>Use links para material de consulta.</strong> Briefings, brutos e arquivos grandes podem entrar pelo botão Google Drive ou Link, que não ocupam espaço.</li>
   <li><strong>Comece pelos maiores.</strong> A lista acima mostra onde está o peso.</li>
  </ul></section>
 </section>;
}

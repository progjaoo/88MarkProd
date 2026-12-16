import {useCallback,useEffect,useMemo,useState,type ReactNode} from 'react';
import {Link,useNavigate,useSearchParams} from 'react-router-dom';
import {AlertCircle,AtSign,Camera,CornerDownRight,ExternalLink,Eye,EyeOff,MessageCircle,Plus,Send,Trash2} from 'lucide-react';
import Modal from './Modal';
import ConfirmAction from './ConfirmAction';
import PostingDate from './PostingDate';
import {SocialEmpty} from './SocialParts';
import {api,dateLabel,dayOf,json} from '../lib/api';
import {useData,type Item} from '../lib/data';
import {assetUrl,canEditPost,statusTone,type SocialPost,type SocialTarget} from '../lib/social';
import './SocialSchedule.css';

const networks=['Instagram','Facebook'] as const;
const NetworkIcon=({network}:{network:string})=><span className={'social-connect-icon is-'+network.toLowerCase()}>{network==='Instagram'?<Camera size={13}/>:<AtSign size={13}/>}</span>;
export const StatusChip=({status}:{status:string})=><span className={'social-chip is-'+statusTone(status)}>{status}</span>;
const Thumb=({post}:{post:SocialPost})=>{const m=post.media[0];return <span className="social-thumb">{!m?null:m.mime.startsWith('video/')?<video src={assetUrl(m.id)} muted playsInline preload="metadata"/>:<img src={assetUrl(m.id)} alt="" loading="lazy" width={56} height={56}/>}</span>;};
type Entry={post:SocialPost;target:SocialTarget};

/** Seção Agendados: cada destino (conta) é um cartão, por rede, por dia ou no calendário. */
export default function SocialSchedule({network,format,view,canEdit,calendar}:{network:string;format:string;view:string;canEdit:boolean;calendar:(rows:Item[],open:(item:Item)=>void,create:(day:string)=>void)=>ReactNode}){
 const navigate=useNavigate(),[params,setParams]=useSearchParams();
 const [posts,setPosts]=useState<SocialPost[]|null>(null),[error,setError]=useState('');
 const load=useCallback(async()=>{try{setPosts(await api<SocialPost[]>('/social/posts'));setError('');}catch(e){setError((e as Error).message);setPosts(p=>p||[]);}},[]);
 // oxlint-disable-next-line react/set-state-in-effect -- carga inicial e atualização periódica vêm da API.
 useEffect(()=>{void load();const id=setInterval(()=>{if(document.visibilityState==='visible')void load();},20000);return()=>clearInterval(id);},[load]);
 const openId=params.get('publicacao')||'';
 const open=(id:string)=>setParams(p=>{const n=new URLSearchParams(p);if(id)n.set('publicacao',id);else n.delete('publicacao');return n;});
 const entries=useMemo<Entry[]>(()=>(posts||[]).filter(p=>!format||p.format===format).flatMap(post=>post.targets.filter(t=>t.status!=='Cancelado'&&(!network||t.network===network)).map(target=>({post,target}))),[posts,network,format]);
 const time=(e:Entry)=>e.target.scheduledAt||e.post.scheduledAt||'';
 const create=(extra='')=>navigate('/app/social/novo'+extra);
 const card=(e:Entry)=><button type="button" key={e.target.id} className="social-card" onClick={()=>open(e.post.id)}><Thumb post={e.post}/><span className="social-card-main"><strong>{e.post.title}</strong><small>{e.post.clientTitle} · {e.target.accountName}</small><small>{time(e)?dateLabel(time(e)):'Sem horário'}</small><span className="row"><StatusChip status={e.target.status}/>{e.target.unread>0&&<span className="social-chip is-wait"><MessageCircle size={11}/>{e.target.unread} {e.target.unread===1?'novo comentário':'novos comentários'}</span>}</span></span></button>;
 const days=useMemo(()=>{const map=new Map<string,Entry[]>();for(const e of [...entries].sort((a,b)=>time(b).localeCompare(time(a)))){const key=time(e)?dayOf(time(e)):'';map.set(key,[...(map.get(key)||[]),e]);}return [...map];},[entries]);
 const selected=posts?.find(p=>p.id===openId)||null;
 const replace=(next:SocialPost)=>setPosts(list=>(list||[]).map(p=>p.id===next.id?next:p));
 return <>
  {error&&<p className="error" role="alert">{error}</p>}
  {!posts?<div className="social-empty" role="status"><p>Carregando agendamentos…</p></div>
  :view==='calendar'?calendar(entries.map(e=>({id:e.post.id,title:`${e.target.network} · ${e.post.title}`,startAt:time(e)} as unknown as Item)),item=>open(item.id),day=>create('?data='+day))
  :view==='board'?<div className="social-board">{networks.filter(n=>!network||n===network).map(n=>{const list=entries.filter(e=>e.target.network===n);return <section key={n} className="social-column"><header><NetworkIcon network={n}/><h2>{n}</h2><span className="count">{list.length}</span>{canEdit&&<button type="button" className="icon-btn" aria-label={'Agendar no '+n} onClick={()=>create()}><Plus size={15}/></button>}</header>{list.length?list.map(card):<p className="small muted">Nada agendado.</p>}</section>;})}</div>
  :!entries.length?<SocialEmpty section="Agendados"/>
  :<div className="social-days">{days.map(([day,list])=><section key={day}><h2>{day?new Date(day+'T12:00:00-03:00').toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'long'}):'Sem horário'}</h2>{list.map(card)}</section>)}</div>}
  {selected&&<SocialPostModal key={selected.id} post={selected} canEdit={canEdit} onChange={replace} onClose={()=>open('')}/>}
 </>;
}

type Action={kind:'now'|'cancel'|'all';target?:SocialTarget};
export function SocialPostModal({post,canEdit,onChange,onClose}:{post:SocialPost;canEdit:boolean;onChange:(post:SocialPost)=>void;onClose:()=>void}){
 const data=useData();
 const [action,setAction]=useState<Action|null>(null),[moving,setMoving]=useState<{id:string;value:string}|null>(null),[busy,setBusy]=useState(''),[error,setError]=useState(''),[comments,setComments]=useState('');
 const call=async(target:SocialTarget,path:string,body:object,message:string)=>{setBusy(target.id);setError('');try{const next=await api<SocialPost>(`/social/targets/${target.id}/${path}`,json('POST',body));onChange(next);const now=next.targets.find(t=>t.id===target.id);data.toast(now&&['Falhou','Resultado incerto'].includes(now.status)&&path==='publish-now'?'A Meta não confirmou. Veja o detalhe.':message);await data.refresh();}catch(e){setError((e as Error).message);}finally{setBusy('');}};
 const open=post.targets.filter(t=>['Agendado','Falhou'].includes(t.status));
 const confirm=async()=>{
  if(!action)return;
  if(action.kind==='all'){for(const t of open)await call(t,'cancel',{},'Agendamentos cancelados.');}
  else if(action.target)await call(action.target,action.kind==='now'?'publish-now':'cancel',{},action.kind==='now'?'Enviado à Meta.':'Agendamento cancelado.');
  setAction(null);
 };
 return <Modal title={post.title} className="social-post-modal" onClose={()=>{if(!busy)onClose();}}>
  <div className="ref-modal-body social-post-body">
   <p className="small muted">{post.clientTitle} · {post.format}</p>
   {post.media.length>0&&<div className="social-post-media">{post.media.map(m=>m.mime.startsWith('video/')?<video key={m.id} src={assetUrl(m.id)} controls muted playsInline preload="metadata"/>:<img key={m.id} src={assetUrl(m.id)} alt={m.altText||m.name} width={140} height={140} loading="lazy"/>)}</div>}
   {post.caption&&<p className="social-post-caption">{post.caption}</p>}
   {error&&<p className="error" role="alert">{error}</p>}
   <ul className="social-targets">{post.targets.map(t=><li key={t.id}>
    <div className="social-target-head"><NetworkIcon network={t.network}/><span><strong>{t.accountName}</strong><small>{t.network}{t.scheduledAt?` · planejado para ${dateLabel(t.scheduledAt)}`:''}{t.publishedAt?` · publicado em ${dateLabel(t.publishedAt)}`:''}</small></span><StatusChip status={t.status}/></div>
    {t.lastError&&<p className="social-target-error"><AlertCircle size={13}/>{t.lastError}</p>}
    {t.caption&&t.caption!==post.caption&&<p className="social-post-caption"><small className="muted">Legenda própria: </small>{t.caption}</p>}
    <div className="row">
     {t.permalink&&<a className="btn" href={t.permalink} target="_blank" rel="noreferrer"><ExternalLink size={13}/>Ver publicação</a>}
     {t.status==='Publicado'&&t.hasExternalId&&t.accountId&&<button type="button" className="btn" aria-expanded={comments===t.id} onClick={()=>setComments(c=>c===t.id?'':t.id)}><MessageCircle size={13}/>Comentários{t.unread>0?` (${t.unread} novos)`:''}</button>}
     {canEdit&&['Agendado','Falhou'].includes(t.status)&&<><button type="button" className="btn" disabled={!!busy||!t.accountId} onClick={()=>setAction({kind:'now',target:t})}><Send size={13}/>Publicar agora</button><button type="button" className="btn" disabled={!!busy||!t.accountId} onClick={()=>setMoving(m=>m?.id===t.id?null:{id:t.id,value:t.scheduledAt||''})}>Reagendar</button><button type="button" className="btn danger" disabled={!!busy} onClick={()=>setAction({kind:'cancel',target:t})}>Cancelar nesta rede</button></>}
     {canEdit&&t.status==='Cancelado'&&t.accountId&&<button type="button" className="btn" disabled={!!busy} onClick={()=>setMoving(m=>m?.id===t.id?null:{id:t.id,value:t.scheduledAt||''})}>Reagendar</button>}
     {t.status==='Em processamento'&&<span className="small muted" role="status">A Meta está preparando a mídia.</span>}
    </div>
    {canEdit&&t.status==='Resultado incerto'&&<div className="social-target-resolve"><p className="small">Abra a conta na rede e confira se a publicação saiu. O sistema não repete o envio sozinho, para não duplicar.</p><div className="row"><button type="button" className="btn" disabled={!!busy} onClick={()=>void call(t,'resolve',{outcome:'published'},'Marcado como publicado.')}>Saiu na rede</button><button type="button" className="btn" disabled={!!busy} onClick={()=>void call(t,'resolve',{outcome:'failed'},'Marcado como não publicado.')}>Não saiu</button></div></div>}
    {moving?.id===t.id&&<div className="social-target-move"><PostingDate value={moving.value} onChange={value=>setMoving({id:t.id,value})} disabled={!!busy} dateLabel="Nova data" timeLabel="Horário de Brasília"/><button type="button" className="btn primary" disabled={!!busy||!moving.value||Date.parse(moving.value)<Date.now()+30000} onClick={()=>{void call(t,'reschedule',{scheduledAt:moving.value},'Reagendado.').then(()=>setMoving(null));}}>Salvar horário</button></div>}
    {comments===t.id&&<Comments path={'/social/targets/'+t.id} canEdit={canEdit} onSeen={()=>onChange({...post,targets:post.targets.map(x=>x.id===t.id?{...x,unread:0}:x)})}/>}
   </li>)}</ul>
  </div>
  <footer className="ref-modal-footer">{canEdit&&open.length>1&&<button type="button" className="btn danger" disabled={!!busy} onClick={()=>setAction({kind:'all'})}>Cancelar todos os agendamentos</button>}{canEdit&&canEditPost(post)&&<Link className="btn" to={'/app/social/novo?post='+post.id}>Editar</Link>}<button type="button" className="btn primary" disabled={!!busy} onClick={onClose}>Fechar</button></footer>
  {action&&<ConfirmAction title={action.kind==='now'?'Publicar agora?':action.kind==='all'?'Cancelar todos os agendamentos?':'Cancelar nesta rede?'} danger={action.kind!=='now'} cancelLabel="Voltar" confirmLabel={action.kind==='now'?'Publicar agora':'Cancelar agendamento'} busy={!!busy} message={action.kind==='now'?<>A publicação sai agora em <strong>{action.target?.accountName}</strong>, antes do horário planejado.</>:action.kind==='all'?<>Nenhum destino pendente será publicado no horário marcado. O que já saiu continua na rede.</>:<>A entrega em <strong>{action.target?.accountName}</strong> não vai acontecer no horário marcado.</>} onClose={()=>setAction(null)} onConfirm={confirm}/>}
 </Modal>;
}

type Reply={id:string;text:string;author:string;at:string|null};
type Comment=Reply&{hidden:boolean;likes:number|null;replies:Reply[]};
export function Comments({path,canEdit,onSeen}:{path:string;canEdit:boolean;onSeen:()=>void}){
 const [list,setList]=useState<Comment[]|null>(null),[canManage,setCanManage]=useState(false),[error,setError]=useState(''),[busy,setBusy]=useState(''),[replying,setReplying]=useState<{id:string;text:string}|null>(null),[removing,setRemoving]=useState<Reply|null>(null);
 const load=useCallback(async()=>{try{const out=await api<{canManage:boolean;comments:Comment[]}>(`${path}/comments`);setList(out.comments);setCanManage(out.canManage);setError('');}catch(e){setError((e as Error).message);setList(l=>l||[]);}},[path]);
 // oxlint-disable-next-line react/set-state-in-effect, react/exhaustive-deps -- lê os comentários na Meta ao abrir; onSeen só limpa o contador.
 useEffect(()=>{void load().then(onSeen);},[load]);
 const act=async(id:string,action:string,body:object={})=>{setBusy(id);setError('');try{await api(`${path}/comments/${id}/${action}`,json('POST',body));setReplying(null);await load();}catch(e){setError((e as Error).message);}finally{setBusy('');}};
 const manage=canEdit&&canManage;
 const tools=(c:Reply,hidden?:boolean)=>manage&&<span className="social-comment-tools">{hidden!==undefined&&<><button type="button" className="icon-btn" title="Responder" aria-label={'Responder a '+(c.author||'comentário')} disabled={!!busy} onClick={()=>setReplying(r=>r?.id===c.id?null:{id:c.id,text:''})}><CornerDownRight size={14}/></button><button type="button" className="icon-btn" title={hidden?'Mostrar':'Ocultar'} aria-label={(hidden?'Mostrar':'Ocultar')+' comentário'} disabled={!!busy} onClick={()=>void act(c.id,hidden?'show':'hide')}>{hidden?<Eye size={14}/>:<EyeOff size={14}/>}</button></>}<button type="button" className="icon-btn danger" title="Excluir" aria-label="Excluir comentário" disabled={!!busy} onClick={()=>setRemoving(c)}><Trash2 size={14}/></button></span>;
 return <section className="social-comments" aria-label="Comentários">
  {error&&<p className="error" role="alert">{error}</p>}
  {!list?<p className="small muted" role="status">Lendo os comentários na Meta…</p>:!list.length&&!error?<p className="small muted">Nenhum comentário nesta publicação.</p>:<ul>{list.map(c=><li key={c.id} data-hidden={c.hidden||undefined}><div className="social-comment"><div><strong>{c.author||'Pessoa'}</strong><small className="muted"> {c.at?dateLabel(c.at):''}{c.hidden?' · oculto':''}{c.likes?` · ${c.likes} curtidas`:''}</small><p>{c.text}</p></div>{tools(c,c.hidden)}</div>
   {c.replies.map(r=><div className="social-comment is-reply" key={r.id}><div><strong>{r.author||'Pessoa'}</strong><small className="muted"> {r.at?dateLabel(r.at):''}</small><p>{r.text}</p></div>{tools(r)}</div>)}
   {replying?.id===c.id&&<form className="social-comment-reply" onSubmit={e=>{e.preventDefault();void act(c.id,'reply',{message:replying.text});}}><textarea rows={2} aria-label="Resposta" maxLength={2200} autoFocus value={replying.text} onChange={e=>setReplying({id:c.id,text:e.target.value})}/><button className="btn primary" disabled={!!busy||!replying.text.trim()}>{busy===c.id?'Enviando…':'Responder'}</button></form>}
  </li>)}</ul>}
  {list&&canEdit&&!canManage&&<p className="small muted">A conta não autorizou responder nem moderar. Reconecte com todas as permissões.</p>}
  {removing&&<ConfirmAction title="Excluir comentário?" confirmLabel="Excluir" message={<>O comentário de <strong>{removing.author||'uma pessoa'}</strong> sai da rede e não volta.</>} busy={!!busy} onClose={()=>setRemoving(null)} onConfirm={async()=>{await act(removing.id,'delete');setRemoving(null);}}/>}
 </section>;
}

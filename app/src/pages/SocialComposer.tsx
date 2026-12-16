import {useEffect,useMemo,useRef,useState} from 'react';
import {Link,useNavigate,useSearchParams} from 'react-router-dom';
import {AlertCircle,ArrowLeft,ArrowRight,AtSign,CalendarDays,Camera,ChevronLeft,ChevronRight,FileText,Heart,ImagePlus,MessageCircle,Send,Trash2} from 'lucide-react';
import CaptionEditor from '../components/CaptionEditor';
import ConfirmAction from '../components/ConfirmAction';
import PostingDate from '../components/PostingDate';
import {Popover,SelectMenu} from '../components/ReferenceUI';
import type {SocialAccount} from '../components/SocialAccounts';
import {api,dateLabel,json,localDateTime,today} from '../lib/api';
import {useData} from '../lib/data';
import {plainText} from '../lib/richText';
import {assetUrl,canEditPost,uploadSocialAsset,type SocialAsset,type SocialPost} from '../lib/social';
import {captionLimits,maxMedia,planDelivery} from '../../../shared/socialRules.js';
import '../components/SocialSchedule.css';

const formats:[string,string][]=[['Automático','Uma foto ou carrossel vai para o feed; um vídeo sozinho sai como Reels.'],['Feed','Foto ou carrossel no feed.'],['Reels','Exatamente um vídeo, no Instagram.'],['Story','Uma foto ou um vídeo, no Instagram. Sem legenda, comentário nem colaboradores.']];
const at=(day:string,hour:string)=>new Date(`${day}T${hour}:00-03:00`).toISOString();
const tomorrow=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo'}).format(new Date(Date.now()+86400000));
const inOneHour=()=>new Date(Math.ceil((Date.now()+3600000)/300000)*300000).toISOString();

export default function SocialComposer(){
 const data=useData(),navigate=useNavigate(),[params]=useSearchParams();
 const postId=params.get('post')||'';
 const [post,setPost]=useState<{id:string;version:number;sent:string[]}|null>(null),[loading,setLoading]=useState(!!postId);
 const [accounts,setAccounts]=useState<SocialAccount[]|null>(null),[configured,setConfigured]=useState(true);
 const [client,setClient]=useState(params.get('cliente')||''),[picked,setPicked]=useState<string[]>([]),[title,setTitle]=useState(''),[caption,setCaption]=useState(''),[captions,setCaptions]=useState<Record<string,string>>({});
 const [media,setMedia]=useState<(SocialAsset&{alt:string})[]>([]),[format,setFormat]=useState('Automático'),[firstComment,setFirstComment]=useState(''),[collab,setCollab]=useState(''),[when,setWhen]=useState(()=>{const day=params.get('data');return day&&day>=today()?at(day,'12:00'):inOneHour();});
 const [uploading,setUploading]=useState(0),[dragging,setDragging]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[confirmNow,setConfirmNow]=useState(false),[templates,setTemplates]=useState(false);
 const fileInput=useRef<HTMLInputElement>(null),alive=useRef(true);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{let live=true;Promise.all([api<SocialAccount[]>('/social/accounts'),api<{meta:{configured:boolean};instagram:{configured:boolean}}>('/social/config')]).then(([list,cfg])=>{if(!live)return;setAccounts(list);setConfigured(cfg.meta.configured||cfg.instagram.configured);}).catch(e=>{if(live){setError(e.message);setAccounts([]);}});return()=>{live=false;};},[]);
 const draft=postId?data.records.socialPosts?.find(p=>p.id===postId):undefined;
 // Edição: publicação já agendada (com destinos) ou rascunho do planejamento.
 useEffect(()=>{if(!postId)return;let live=true;
  api<SocialPost>('/social/posts/'+postId).then(p=>{if(!live)return;if(!canEditPost(p)){setError('Esta publicação não pode ser alterada agora.');return;}
   setPost({id:p.id,version:p.version,sent:p.targets.filter(t=>t.status==='Publicado').map(t=>t.accountId||'')});setClient(p.clientId);setTitle(p.title);setCaption(plainText(p.caption));setFormat(p.format);setFirstComment(p.firstComment);setCollab(p.collaborators.join(', '));setMedia(p.media.map(m=>({...m,alt:m.altText})));
   const open=p.targets.filter(t=>t.accountId&&!['Cancelado'].includes(t.status));setPicked(open.map(t=>t.accountId!));setCaptions(Object.fromEntries(open.filter(t=>t.caption&&t.caption!==plainText(p.caption)).map(t=>[t.accountId!,t.caption])));
   const next=p.targets.find(t=>t.status!=='Publicado'&&t.status!=='Cancelado')?.scheduledAt||p.scheduledAt;if(next&&Date.parse(next)>Date.now())setWhen(next);
  }).catch(()=>{if(!live||!draft)return;setPost({id:draft.id,version:draft.version,sent:[]});setClient(draft.clientId||'');setTitle(draft.title);setCaption(plainText(draft.caption||''));setFormat(draft.format||'Automático');setFirstComment(draft.firstComment||'');if(draft.scheduledAt&&Date.parse(draft.scheduledAt)>Date.now())setWhen(draft.scheduledAt);}).finally(()=>{if(live)setLoading(false);});
  return()=>{live=false;};
 // oxlint-disable-next-line react/exhaustive-deps -- carrega uma vez por publicação; o polling não pode apagar a edição.
 },[postId]);
 const options=(accounts||[]).filter(a=>a.clientId===client);
 const chosen=options.filter(a=>picked.includes(a.id));
 const collaborators=useMemo(()=>collab.split(/[\s,;]+/).map(v=>v.replace(/^@/,'')).filter(Boolean),[collab]);
 const story=format==='Story',onlyIg=chosen.length>0&&chosen.every(a=>a.network==='Instagram');
 const label=(a:SocialAccount)=>a.network==='Instagram'&&a.username?'@'+a.username:a.name;
 const pending=chosen.filter(a=>!post?.sent.includes(a.id));
 const problems=pending.map(a=>({a,error:a.status!=='Conectada'?'reconecte a conta antes de publicar.':planDelivery({network:a.network,format,caption:captions[a.id]??caption,media,collaborators:a.network==='Instagram'?collaborators:[]}).error})).filter(p=>p.error);
 const past=!when||Date.parse(when)<Date.now()+30000;
 const dirty=!!(caption.trim()||media.length);
 const changeClient=(id:string)=>{if(id===client)return;setClient(id);setPicked([]);setCaptions({});for(const m of media)void api('/social/assets/'+m.id,json('DELETE')).catch(()=>{});setMedia([]);};
 const add=async(files:File[])=>{
  if(!client){setError('Escolha o cliente antes de enviar a mídia.');return;}
  const room=maxMedia-media.length;if(files.length>room)setError(`Use até ${maxMedia} mídias. ${room>0?`Enviei as ${room} primeiras.`:''}`);else setError('');
  for(const file of files.slice(0,Math.max(0,room))){setUploading(n=>n+1);try{const asset=await uploadSocialAsset(client,file);if(alive.current)setMedia(list=>[...list,{...asset,alt:''}]);}catch(e){if(alive.current)setError((e as Error).message);}finally{if(alive.current)setUploading(n=>n-1);}}
 };
 const remove=(id:string)=>{setMedia(list=>list.filter(m=>m.id!==id));void api('/social/assets/'+id,json('DELETE')).catch(()=>{});};
 const move=(index:number,step:number)=>setMedia(list=>{const next=[...list],[item]=next.splice(index,1);next.splice(index+step,0,item);return next;});
 const submit=async(now:boolean)=>{
  setBusy(true);setError('');
  try{
   const own=Object.fromEntries(Object.entries(captions).filter(([id])=>picked.includes(id)));
   const saved=await api<SocialPost>('/social/posts',json('POST',{clientId:client,...(post?{postId:post.id,version:post.version}:{}),title,accountIds:picked,caption,captions:own,format,media:media.map(m=>({id:m.id,alt:m.alt})),firstComment:story?'':firstComment,collaborators:story?[]:collaborators,scheduledAt:now?null:when}));
   await data.refresh();
   const bad=saved.targets.filter(t=>['Falhou','Resultado incerto'].includes(t.status)).length;
   data.toast(now?(bad?'Alguns destinos não foram confirmados. Veja o detalhe.':saved.targets.some(t=>t.status==='Em processamento')?'A Meta está preparando a mídia.':'Publicado.'):'Publicação agendada.');
   navigate('/app/social?secao=Agendados&publicacao='+saved.id);
  }catch(e){setError((e as Error).message);setBusy(false);}
 };
 const ready=configured&&!!client&&pending.length>0&&!problems.length&&!uploading&&!busy&&!loading;
 const networks=[...new Set(pending.map(a=>a.network))];
 const scheduleLabel=post?'Salvar alterações':networks.length===1?`Agendar no ${networks[0]}`:'Agendar';
 const previewAccount=chosen[0],previewCaption=previewAccount?captions[previewAccount.id]??caption:caption;
 const textBank=(data.records.textBank||[]).filter(item=>item.content?.trim());
 const back='/app/social?secao=Agendados';
 if(!data.canEditResource('socialPosts'))return <div className="empty"><h1>Acesso não liberado</h1><p>Seu perfil não agenda publicações.</p></div>;
 return <section className="production-page social-composer">
  <Link className="text-link" to={back}><ArrowLeft size={12}/>Agendamentos</Link>
  <header className="social-composer-head"><h1>{post?'Editar agendamento':'Novo agendamento'}</h1><div className="row"><Link className="btn" to={back}>Cancelar</Link><button type="button" className="btn" disabled={!ready} onClick={()=>setConfirmNow(true)}><Send size={14}/>Publicar agora</button><button type="button" className="btn primary" disabled={!ready||past} onClick={()=>void submit(false)}><CalendarDays size={14}/>{busy?'Enviando…':scheduleLabel}</button></div></header>
  {!configured&&<p className="social-accounts-notice is-warn" role="status"><AlertCircle size={15}/><span>A conexão com a Meta ainda não foi configurada neste servidor. Dá para montar a publicação, mas não agendar.</span></p>}
  {error&&<p className="error" role="alert">{error}</p>}
  {loading?<p className="muted" role="status">Carregando a publicação…</p>:<div className="social-composer-grid"><div className="social-composer-main">
   <section className="card"><h2>Cliente e rede</h2>
    <label>Cliente<SelectMenu label="Cliente" searchable placeholder="Escolha o cliente" value={client} disabled={busy||!!post?.sent.length} onChange={changeClient} options={data.records.clients.filter(c=>c.status==='Ativo').map(c=>({value:c.id,label:c.title}))}/></label>
    {client&&accounts&&!options.length&&<div className="social-composer-empty"><p>Este cliente ainda não tem conta conectada.</p><Link className="btn" to={`/app/social?aba=contas&conectar=1&cliente=${client}`}>Conectar conta</Link></div>}
    {options.length>0&&<div className="social-composer-accounts" role="group" aria-label="Contas">{options.map(a=>{const sent=post?.sent.includes(a.id);return <label key={a.id} data-checked={picked.includes(a.id)||undefined}><input type="checkbox" checked={picked.includes(a.id)} disabled={busy||sent||a.status!=='Conectada'} onChange={()=>setPicked(p=>p.includes(a.id)?p.filter(x=>x!==a.id):[...p,a.id])}/><span className={'social-connect-icon is-'+a.network.toLowerCase()}>{a.network==='Instagram'?<Camera size={14}/>:<AtSign size={14}/>}</span><span><strong>{label(a)}</strong><small>{a.network}{sent?' · já publicado':a.status!=='Conectada'?' · reconectar':''}</small></span></label>;})}</div>}
   </section>
   <section className="card"><h2>Conteúdo</h2>
    <label>Título interno (opcional)<input value={title} maxLength={200} disabled={busy} placeholder="Se ficar vazio, usa o começo da legenda" onChange={e=>setTitle(e.target.value)}/></label>
    <div className="social-composer-caption"><div className="row between"><span className="small muted">Legenda</span><Popover label="Legendas padrão" open={templates} onOpenChange={setTemplates} width={300} align="end" className="btn" trigger={<><FileText size={13}/>Legendas padrão</>}><div className="post-caption-templates">{textBank.length?textBank.map(item=><button type="button" key={item.id} onClick={()=>{setCaption(item.content);setTemplates(false);}}><strong>{item.title}</strong><span>{item.content.slice(0,110)}</span></button>):<p>Nenhuma legenda padrão cadastrada no Banco de textos.</p>}</div></Popover></div>
     <CaptionEditor value={caption} onChange={setCaption} disabled={busy||story&&onlyIg} rows={6} label="Legenda"/>
     <p className="social-composer-count">{(networks.length?networks:['Instagram' as const]).map(n=><small key={n} className={caption.length>captionLimits[n]?'is-over':''}>{n} {caption.length}/{captionLimits[n]}</small>)}{story&&<small>O Story do Instagram não leva legenda.</small>}</p></div>
    {chosen.length>1&&<details className="social-composer-own"><summary>Legenda própria por conta</summary>{chosen.map(a=><div key={a.id}><label className="check-row"><input type="checkbox" checked={captions[a.id]!==undefined} disabled={busy} onChange={e=>setCaptions(c=>{const next={...c};if(e.target.checked)next[a.id]=caption;else delete next[a.id];return next;})}/>{label(a)} ({a.network})</label>{captions[a.id]!==undefined&&<textarea aria-label={'Legenda de '+label(a)} rows={4} value={captions[a.id]} disabled={busy} onChange={e=>setCaptions(c=>({...c,[a.id]:e.target.value}))}/>}</div>)}</details>}
   </section>
   <section className="card" data-dragging={dragging||undefined} onDragOver={e=>{e.preventDefault();setDragging(true);}} onDragLeave={()=>setDragging(false)} onDrop={e=>{e.preventDefault();setDragging(false);void add([...e.dataTransfer.files]);}}><h2>Mídia</h2>
    <p className="small muted">Imagem ou vídeo MP4 de até 20 MB; até {maxMedia} itens. PNG e WebP são convertidos para JPEG.</p>
    {media.length>0&&<ul className="social-composer-media">{media.map((m,i)=><li key={m.id}><div className="social-composer-thumb">{m.mime.startsWith('video/')?<video src={assetUrl(m.id)} muted playsInline preload="metadata"/>:<img src={assetUrl(m.id)} alt={m.alt||m.name} width={100} height={100} loading="lazy"/>}<span>{i+1}</span></div>{!m.mime.startsWith('video/')&&<input aria-label={'Texto alternativo de '+m.name} placeholder="Texto alternativo" maxLength={1000} value={m.alt} disabled={busy} onChange={e=>setMedia(list=>list.map(x=>x.id===m.id?{...x,alt:e.target.value}:x))}/>}<div className="row"><button type="button" className="icon-btn" aria-label={'Mover '+m.name+' para antes'} disabled={busy||i===0} onClick={()=>move(i,-1)}><ArrowLeft size={14}/></button><button type="button" className="icon-btn" aria-label={'Mover '+m.name+' para depois'} disabled={busy||i===media.length-1} onClick={()=>move(i,1)}><ArrowRight size={14}/></button><button type="button" className="icon-btn danger" aria-label={'Remover '+m.name} disabled={busy} onClick={()=>remove(m.id)}><Trash2 size={14}/></button></div></li>)}</ul>}
    <button type="button" className="social-composer-drop" disabled={busy||!client||media.length>=maxMedia} onClick={()=>fileInput.current?.click()}><ImagePlus size={18}/>{uploading?`Enviando ${uploading}…`:client?'Adicionar imagem ou vídeo, ou arraste do computador':'Escolha o cliente para enviar a mídia'}</button>
    <input ref={fileInput} type="file" hidden multiple accept="image/jpeg,image/png,image/webp,video/mp4" onChange={e=>{void add([...(e.target.files||[])]);e.target.value='';}}/>
   </section>
   <section className="card"><h2>Opções por rede</h2>
    <div className="social-seg" role="group" aria-label="Formato">{formats.map(([name])=><button type="button" key={name} aria-pressed={format===name} disabled={busy} onClick={()=>setFormat(name)}>{name}</button>)}</div>
    <p className="small muted">{formats.find(([name])=>name===format)?.[1]}</p>
    {!story&&<><label>Primeiro comentário<textarea rows={2} maxLength={2200} value={firstComment} disabled={busy} onChange={e=>setFirstComment(e.target.value)}/><small className="social-composer-count"><small>{firstComment.length}/2200</small></small></label>
    {chosen.some(a=>a.network==='Instagram')&&<label>Colaboradores no Instagram (até 3)<input value={collab} disabled={busy} placeholder="@perfil1, @perfil2" onChange={e=>setCollab(e.target.value)}/><small className="post-field-hint">A Meta envia o convite; a pessoa precisa aceitar.</small></label>}</>}
   </section>
   <section className="card"><h2>Quando publicar</h2>
    <PostingDate value={when} onChange={setWhen} disabled={busy} dateLabel="Data" timeLabel="Horário de Brasília"/>
    <div className="social-composer-presets">{([['Daqui a 1 hora',inOneHour()],['Hoje às 18h',at(today(),'18:00')],['Amanhã às 9h',at(tomorrow(),'09:00')],['Amanhã às 18h',at(tomorrow(),'18:00')]] as const).map(([name,value])=><button type="button" className="btn" key={name} disabled={busy||Date.parse(value)<Date.now()+60000} onClick={()=>setWhen(value)}>{name}</button>)}</div>
    <div className="social-composer-presets" role="group" aria-label="Horários rápidos">{['08:00','09:00','12:00','15:00','18:00','20:00'].map(hour=><button type="button" className="btn" key={hour} aria-pressed={localDateTime(when).slice(11,16)===hour} disabled={busy||!when} onClick={()=>setWhen(at(localDateTime(when).slice(0,10),hour))}>{hour}</button>)}</div>
    {past&&<p className="error small">Este horário já passou. Escolha outro ou use Publicar agora.</p>}
   </section>
  </div>
  <aside className="social-composer-side"><Preview name={previewAccount?label(previewAccount):'sua conta'} network={previewAccount?.network||'Instagram'} caption={story&&previewAccount?.network==='Instagram'?'':previewCaption} media={media}/>
   <section className="card social-composer-summary"><h2>Resumo</h2><dl><dt>Cliente</dt><dd>{data.records.clients.find(c=>c.id===client)?.title||'—'}</dd><dt>Contas</dt><dd>{pending.length?pending.map(label).join(', '):'—'}</dd><dt>Formato</dt><dd>{format}</dd><dt>Data</dt><dd>{when?dateLabel(when)+' (Brasília)':'—'}</dd></dl>
    {problems.length>0&&<ul className="social-composer-problems">{problems.map(p=><li key={p.a.id}><AlertCircle size={13}/><span><strong>{label(p.a)}:</strong> {p.error}</span></li>)}</ul>}
    {!client?<p className="small muted">Escolha o cliente para começar.</p>:!picked.length?<p className="small muted">Escolha ao menos uma conta.</p>:!problems.length&&dirty&&<p className="small muted">Pronto para agendar.</p>}</section></aside>
  </div>}
  {confirmNow&&<ConfirmAction title="Publicar agora?" danger={false} confirmLabel="Publicar agora" message={<>A publicação sai imediatamente em <strong>{pending.map(label).join(', ')}</strong> e não dá para desfazer por aqui.</>} onClose={()=>setConfirmNow(false)} onConfirm={async()=>{setConfirmNow(false);await submit(true);}}/>}
 </section>;
}
function Preview({name,network,caption,media}:{name:string;network:string;caption:string;media:SocialAsset[]}){
 const [index,setIndex]=useState(0);const current=media[Math.min(index,media.length-1)];
 return <section className="social-preview" aria-label="Prévia"><header><span className={'social-connect-icon is-'+network.toLowerCase()}>{network==='Instagram'?<Camera size={14}/>:<AtSign size={14}/>}</span><strong>{name}</strong></header>
  <div className="social-preview-media">{!current?<span className="small muted">A mídia aparece aqui</span>:current.mime.startsWith('video/')?<video key={current.id} src={assetUrl(current.id)} controls muted playsInline preload="metadata"/>:<img src={assetUrl(current.id)} alt="Prévia da mídia" width={64} height={80} loading="lazy"/>}{media.length>1&&<><button type="button" className="icon-btn is-prev" aria-label="Mídia anterior" disabled={index<=0} onClick={()=>setIndex(i=>Math.max(0,i-1))}><ChevronLeft size={15}/></button><button type="button" className="icon-btn is-next" aria-label="Próxima mídia" disabled={index>=media.length-1} onClick={()=>setIndex(i=>i+1)}><ChevronRight size={15}/></button></>}</div>
  <div className="social-preview-actions" aria-hidden="true"><Heart size={17}/><MessageCircle size={17}/><Send size={17}/></div>
  <p>{caption?<><strong>{name}</strong> {caption}</>:<span className="muted">A legenda aparece aqui</span>}</p></section>;
}

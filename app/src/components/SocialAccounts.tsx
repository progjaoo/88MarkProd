import {useCallback,useEffect,useMemo,useState} from 'react';
import {useSearchParams} from 'react-router-dom';
import {AlertCircle,AtSign,Bell,BellRing,Camera,CheckCircle2,Link2,PlaySquare,Plus,RefreshCw,ShieldCheck,Trash2,Users} from 'lucide-react';
import Modal from './Modal';
import ConfirmAction from './ConfirmAction';
import {SelectMenu} from './ReferenceUI';
import {api,json,dateLabel} from '../lib/api';
import {useData} from '../lib/data';
import {useAuth} from '../lib/session';
import './SocialAccounts.css';

export type SocialAccount={id:string;clientId:string;network:'Instagram'|'Facebook';providerId:string;name:string;username:string;pictureUrl:string;status:string;login:'meta'|'instagram';ownLogin:boolean;capabilities:Record<string,any>;lastCheckedAt:string|null;lastError:string;createdAt:string;connectedBy:string};
type Config={instagram:{configured:boolean;redirectUri?:string;missing?:string[]};meta:{configured:boolean;version:string;redirectUri?:string;missing?:string[];permissions:Record<string,string[]>}};
type Asset={id:string;kind?:'instagram';name:string;pictureUrl:string;canPublish:boolean;linkedTo:{clientId:string;clientTitle:string}|null;instagram:{id:string;username:string;name:string;followers:number|null;linkedTo:{clientId:string;clientTitle:string}|null}|null};

// O que cada permissão faz, em palavras simples (mostrado antes de ir para a Meta).
const permissionText:Record<string,string>={
 pages_show_list:'Ver a lista de Páginas que você administra, para escolher a do cliente.',
 business_management:'Achar Páginas e Instagram que estão no Gerenciador de Negócios do cliente.',
 instagram_basic:'Ler o perfil do Instagram: nome de usuário, foto e seguidores.',
 pages_read_engagement:'Ler seguidores e interações da Página (a Meta exige para o Instagram ligado a ela).',
 instagram_content_publish:'Publicar no Instagram o que for agendado aqui.',
 pages_manage_posts:'Publicar e agendar posts na Página do Facebook.',
 instagram_manage_insights:'Ler alcance, visualizações e interações do Instagram.',
 read_insights:'Ler o desempenho da Página do Facebook.',
 instagram_manage_comments:'Ler, responder, ocultar e excluir comentários do Instagram.',
 pages_manage_engagement:'Responder, ocultar e excluir comentários da Página.',
 pages_read_user_content:'Ler os comentários que as pessoas deixam na Página.',
 pages_manage_metadata:'Receber avisos de novos comentários.',
};
const results:Record<string,{tone:'ok'|'warn';text:string}>={
 connected:{tone:'ok',text:'Login na Meta concluído. Escolha abaixo as contas deste cliente.'},
 instagram:{tone:'ok',text:'Instagram conectado a este cliente.'},
 taken:{tone:'warn',text:'Este Instagram já está ligado a outro cliente. Desconecte lá antes.'},
 cancelled:{tone:'warn',text:'A conexão foi cancelada. Nada foi ligado.'},
 invalid:{tone:'warn',text:'O link de conexão expirou ou já foi usado. Comece de novo.'},
 failed:{tone:'warn',text:'A Meta não confirmou a conexão. Tente de novo em instantes.'},
 scope:{tone:'warn',text:'Faltaram permissões no login. Conecte de novo e mantenha todas as opções marcadas.'},
};
const NetworkIcon=({network,size=18}:{network:string;size?:number})=>network==='Instagram'?<Camera size={size} aria-hidden="true"/>:<AtSign size={size} aria-hidden="true"/>;

export default function SocialAccounts({canEdit}:{canEdit:boolean}){
 const data=useData();const [params,setParams]=useSearchParams();
 const [accounts,setAccounts]=useState<SocialAccount[]|null>(null),[config,setConfig]=useState<Config|null>(null),[error,setError]=useState(''),[filter,setFilter]=useState(''),[busy,setBusy]=useState(''),[removing,setRemoving]=useState<SocialAccount|null>(null);
 const clients=data.records.clients||[];
 const load=useCallback(async()=>{try{const [list,cfg]=await Promise.all([api<SocialAccount[]>('/social/accounts'),api<Config>('/social/config')]);setAccounts(list);setConfig(cfg);setError('');}catch(e:any){setError(e.message);setAccounts([]);}},[]);
 // oxlint-disable-next-line react/set-state-in-effect -- carrega as contas da API ao abrir a aba.
 useEffect(()=>{void load();},[load]);
 const clearParams=(...keys:string[])=>setParams(p=>{const n=new URLSearchParams(p);for(const k of keys)n.delete(k);return n;},{replace:true});
 const openConnect=(clientId='')=>setParams(p=>{const n=new URLSearchParams(p);n.set('aba','contas');n.set('conectar','1');if(clientId)n.set('cliente',clientId);else n.delete('cliente');return n;});
 const result=results[params.get('meta')||''];
 const connectionId=params.get('conexao');
 const shown=useMemo(()=>(accounts||[]).filter(a=>!filter||a.clientId===filter),[accounts,filter]);
 const groups=useMemo(()=>{const by=new Map<string,SocialAccount[]>();for(const a of shown){by.set(a.clientId,[...(by.get(a.clientId)||[]),a]);}return [...by.entries()].map(([clientId,list])=>({clientId,title:clients.find(c=>c.id===clientId)?.title||'Cliente',list}));},[shown,clients]);
 const check=async(a:SocialAccount)=>{setBusy(a.id);setError('');try{const next=await api<SocialAccount>(`/social/accounts/${a.id}/check`,json('POST',{}));setAccounts(list=>(list||[]).map(x=>x.id===a.id?next:x));data.toast(next.status==='Conectada'?'Conta verificada.':'A Meta não confirmou esta conta.');}catch(e:any){setError(e.message);}finally{setBusy('');}};
 const subscribe=async(a:SocialAccount)=>{setBusy(a.id);setError('');try{const out=await api<{capabilities:Record<string,any>}>(`/social/accounts/${a.id}/subscribe`,json('POST',{}));setAccounts(list=>(list||[]).map(x=>x.id===a.id?{...x,capabilities:out.capabilities}:x));data.toast('Avisos de comentários ativados.');}catch(e:any){setError(e.message);}finally{setBusy('');}};
 const disconnect=async()=>{if(!removing)return;await api(`/social/accounts/${removing.id}`,json('DELETE'));setAccounts(list=>(list||[]).filter(x=>x.id!==removing.id));data.toast('Conta desconectada.');setRemoving(null);};
 const clientCount=(id:string)=>(accounts||[]).filter(a=>a.clientId===id).length;

 return <section className="social-accounts-panel" aria-label="Contas conectadas">
  {result&&<p className={'social-accounts-notice is-'+result.tone} role="status">{result.tone==='ok'?<CheckCircle2 size={15}/>:<AlertCircle size={15}/>}<span>{result.text}</span>{result.tone==='warn'&&<button type="button" className="btn" onClick={()=>clearParams('meta')}>Fechar</button>}</p>}
  {config&&!config.meta.configured&&!config.instagram.configured&&<p className="social-accounts-notice is-warn" role="status"><AlertCircle size={15}/><span>A conexão com Instagram e Facebook ainda não foi configurada neste servidor.{config.meta.missing?.length?` Falta definir: ${config.meta.missing.join(', ')}.`:''}</span></p>}
  {error&&<p className="error" role="alert">{error}</p>}
  {accounts&&accounts.length>0&&<div className="social-accounts-toolbar"><SelectMenu label="Filtrar por cliente" className="social-filter" value={filter} onChange={setFilter} options={[{value:'',label:'Todos os clientes'},...clients.filter(c=>clientCount(c.id)).map(c=>({value:c.id,label:`${c.title} · ${clientCount(c.id)}`}))]}/>{filter&&<button type="button" className="btn" onClick={()=>setFilter('')}>Limpar filtro</button>}</div>}
  {!accounts?<div className="social-empty" role="status"><p>Carregando contas…</p></div>
  :!accounts.length?<div className="social-empty"><span aria-hidden="true"><Link2 size={18}/></span><p>Nenhuma conta conectada ainda</p><small>Ligue o Instagram e a Página do Facebook de cada cliente para agendar e acompanhar as publicações daqui.</small>{canEdit&&<button type="button" className="btn primary social-new" onClick={()=>openConnect()}><Plus size={14}/>Adicionar nova conta</button>}</div>
  :groups.map(g=><section key={g.clientId} className="social-client-group">
   <header><span className="social-client-initial" aria-hidden="true">{g.title.slice(0,1).toLocaleUpperCase()}</span><div><h2>{g.title}</h2><small>{g.list.length} {g.list.length===1?'conta conectada':'contas conectadas'}</small></div>{canEdit&&<button type="button" className="btn" onClick={()=>openConnect(g.clientId)}><Plus size={14}/>Conectar outra</button>}</header>
   <ul>{g.list.map(a=><li key={a.id} className="social-account-card" data-status={a.status}>
    <span className="social-account-avatar">{a.pictureUrl?<img src={a.pictureUrl} alt="" loading="lazy" referrerPolicy="no-referrer" width={44} height={44}/>:<NetworkIcon network={a.network}/>}<i className={'is-'+a.network.toLowerCase()}><NetworkIcon network={a.network} size={11}/></i></span>
    <span className="social-account-main"><strong>{a.network==='Instagram'&&a.username?'@'+a.username:a.name}</strong><small>{a.network==='Instagram'?(a.ownLogin?'Instagram (login próprio)':'Instagram (pela Página)'):'Página do Facebook'}{a.capabilities?.followers!=null?` · ${Number(a.capabilities.followers).toLocaleString('pt-BR')} seguidores`:''}</small><small>{a.lastCheckedAt?'Verificada em '+dateLabel(a.lastCheckedAt):'Conectada em '+dateLabel(a.createdAt)}{a.connectedBy?' · por '+a.connectedBy:''}</small>{a.lastError&&<small className="social-account-error">{a.lastError}</small>}</span>
    <span className={'social-account-status is-'+(a.status==='Conectada'?'ok':a.status==='Reconectar'?'warn':'bad')}>{a.status==='Conectada'?'Ativa':a.status}</span>
    {canEdit&&<span className="social-account-actions">
     {a.status!=='Conectada'?<button type="button" className="btn primary" onClick={()=>openConnect(a.clientId)}>Reconectar</button>:<button type="button" className="btn" disabled={busy===a.id||!config?.[a.login].configured} onClick={()=>void check(a)}><RefreshCw size={14}/>{busy===a.id?'Verificando…':'Verificar'}</button>}
     {a.status==='Conectada'&&<button type="button" className="icon-btn" aria-pressed={!!a.capabilities?.webhooks} aria-label={(a.capabilities?.webhooks?'Avisos de comentários ativos em ':'Ativar avisos de comentários em ')+(a.username||a.name)} title={a.capabilities?.webhooks?'Avisos de comentários ativos':'Ativar avisos de comentários'} disabled={busy===a.id||!config?.[a.login].configured||!!a.capabilities?.webhooks} onClick={()=>void subscribe(a)}>{a.capabilities?.webhooks?<BellRing size={15}/>:<Bell size={15}/>}</button>}
     <button type="button" className="icon-btn danger" aria-label={'Desconectar '+(a.username||a.name)} title="Desconectar" onClick={()=>setRemoving(a)}><Trash2 size={15}/></button>
    </span>}
   </li>)}</ul>
  </section>)}
  {params.get('conectar')==='1'&&canEdit&&<ConnectAccountModal config={config} initialClient={params.get('cliente')||''} onClose={()=>clearParams('conectar','cliente')}/>}
  {connectionId&&canEdit&&<AssetPicker connectionId={connectionId} onClose={()=>clearParams('conexao','meta')} onDone={async n=>{clearParams('conexao','meta');await load();data.toast(n===1?'Conta conectada.':`${n} contas conectadas.`);}}/>}
  {removing&&<ConfirmAction title="Desconectar conta?" confirmLabel="Desconectar" message={<>A conta <strong>{removing.username?'@'+removing.username:removing.name}</strong> sai deste cliente. Publicações já feitas continuam na rede. Para remover o acesso do app na Meta, use as configurações de negócios do Facebook.</>} onClose={()=>setRemoving(null)} onConfirm={disconnect}/>}
 </section>;
}

// Conectar uma conta: escolher o cliente e depois a rede, como na referência. A ida para a Meta só acontece no servidor configurado.
function ConnectAccountModal({config,initialClient,onClose}:{config:Config|null;initialClient:string;onClose:()=>void}){
 const data=useData(),{user}=useAuth();
 const [client,setClient]=useState(initialClient),[busy,setBusy]=useState(''),[error,setError]=useState('');
 const ready=!!config?.meta.configured,igReady=!!config?.instagram.configured;
 const start=async(mode:'meta'|'facebook'|'instagram')=>{setBusy(mode);setError('');try{const {url}=await api<{url:string}>(mode==='instagram'?'/social/oauth/instagram/start':'/social/oauth/meta/start',json('POST',mode==='instagram'?{clientId:client}:{clientId:client,mode}));location.assign(url);}catch(e:any){setError(e.message);setBusy('');}};
 const options:[string,string,string,boolean,(()=>void)|null,string?][]=[
  ['Instagram e Facebook','Você entra com o Facebook, escolhe a Página do cliente e o Instagram ligado a ela vem junto.','meta',ready,()=>void start('meta'),'Recomendado'],
  ['Só o Instagram',igReady?'O cliente entra com o Instagram profissional dele. Não precisa de Página.':'Login do próprio Instagram. Falta configurar no servidor.','instagram',igReady,()=>void start('instagram')],
  ['Só o Facebook','Liga apenas a Página, sem Instagram.','facebook',ready,()=>void start('facebook')],
  ['TikTok','Em avaliação: a TikTok restringe publicação por ferramentas de agência.','tiktok',false,null],
  ['YouTube','Planejado com a conta Google do canal.','youtube',false,null],
  ['LinkedIn','Ainda sem previsão.','linkedin',false,null],
 ];
 return <Modal title="Conectar uma conta" className="social-connect-modal" onClose={()=>{if(!busy)onClose();}}>
  <div className="ref-modal-body social-connect-steps">
   <p className="small muted">Escolha o cliente e a rede. Depois do login na Meta você volta para cá para escolher as contas.</p>
   <section><h3><span>1</span>Cliente</h3><SelectMenu label="Cliente" searchable placeholder="Escolha o cliente" value={client} onChange={setClient} options={(data.records.clients||[]).map(c=>({value:c.id,label:c.title}))}/><small className="post-field-hint">A conta conectada fica ligada a este cliente.</small></section>
   <section><h3><span>2</span>Onde conectar</h3>
    {!client?<p className="small muted">Escolha o cliente para ver as redes.</p>:<div className="social-connect-options">{options.map(([title,desc,key,enabled,onClick,badge])=><button type="button" key={key} disabled={!enabled||!!busy} onClick={onClick||undefined} className="social-connect-option"><span className={'social-connect-icon is-'+key}>{key==='youtube'?<PlaySquare size={16}/>:key==='facebook'?<AtSign size={16}/>:key==='meta'||key==='instagram'?<Camera size={16}/>:<Users size={16}/>}</span><span><strong>{title}{badge&&<em>{badge}</em>}</strong><small>{desc}</small></span>{busy===key&&<small>{key==='instagram'?'Abrindo o Instagram…':'Abrindo a Meta…'}</small>}</button>)}</div>}
    {client&&!igReady&&user?.role==='admin'&&config?.instagram.missing?.length?<p className="social-accounts-notice is-warn"><AlertCircle size={15}/><span>Para o login do Instagram falta definir: {config.instagram.missing.join(', ')}.</span></p>:null}
    {client&&!ready&&<p className="social-accounts-notice is-warn"><AlertCircle size={15}/><span>A conexão com a Meta precisa ser configurada no servidor antes.{user?.role==='admin'&&config?.meta.missing?.length?` Falta: ${config.meta.missing.join(', ')}.`:' Fale com o administrador.'}</span></p>}
    {client&&<details className="social-connect-permissions"><summary><ShieldCheck size={14}/>O que vamos pedir à Meta</summary><ul>{['connect','publish','metrics','comments'].flatMap(k=>config?.meta.permissions[k]||[]).map(p=><li key={p}><code>{p}</code>{permissionText[p]||''}</li>)}</ul><small>Os tokens ficam guardados cifrados no servidor e nunca aparecem na tela.</small></details>}
   </section>
   {error&&<p className="error" role="alert">{error}</p>}
  </div>
  <footer className="ref-modal-footer"><button type="button" className="btn" disabled={!!busy} onClick={onClose}>Cancelar</button></footer>
 </Modal>;
}

// Depois do login: escolher quais Páginas e Instagram deste login ficam com o cliente.
function AssetPicker({connectionId,onClose,onDone}:{connectionId:string;onClose:()=>void;onDone:(count:number)=>void}){
 const [info,setInfo]=useState<{connection:{clientId:string;name:string;missingScopes:string[]};assets:Asset[]}|null>(null),[picked,setPicked]=useState<string[]>([]),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const data=useData();
 useEffect(()=>{let live=true;api<any>(`/social/connections/${connectionId}/assets`).then(v=>{if(!live)return;setInfo(v);const free:string[]=[];for(const a of v.assets as Asset[]){if(a.kind!=='instagram'&&a.canPublish&&!a.linkedTo)free.push('Facebook:'+a.id);if(a.instagram&&!a.instagram.linkedTo)free.push('Instagram:'+a.instagram.id);}setPicked(free);}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;};},[connectionId]);
 const owner=(linked:Asset['linkedTo'])=>linked&&linked.clientId!==info?.connection.clientId?linked.clientTitle:'';
 const toggle=(key:string)=>setPicked(p=>p.includes(key)?p.filter(x=>x!==key):[...p,key]);
 const save=async()=>{setBusy(true);setError('');try{const items=picked.map(k=>{const [network,id]=k.split(':');return {network,id};});const created=await api<any[]>('/social/accounts',json('POST',{connectionId,items}));onDone(created.length);}catch(e:any){setError(e.message);setBusy(false);}};
 const clientTitle=data.records.clients.find(c=>c.id===info?.connection.clientId)?.title||'cliente';
 return <Modal title="Escolher as contas" className="social-connect-modal" onClose={()=>{if(!busy)onClose();}}>
  <div className="ref-modal-body social-asset-picker">
   {!info&&!error&&<p className="small muted" role="status">Buscando as contas autorizadas…</p>}
   {info&&<p className="small muted">Login de <strong>{info.connection.name||'Meta'}</strong>. Marque o que pertence a <strong>{clientTitle}</strong>.</p>}
   {info&&info.connection.missingScopes.length>0&&<p className="social-accounts-notice is-warn"><AlertCircle size={15}/><span>Algumas permissões não foram concedidas ({info.connection.missingScopes.join(', ')}). Dá para conectar, mas o que depende delas pode falhar.</span></p>}
   {info&&!info.assets.length&&<div className="social-connect-empty"><p>Nenhuma Página veio nesta autorização</p><small>Refaça a conexão e, na tela da Meta, marque as Páginas e contas do Instagram deste cliente.</small></div>}
   {info&&info.assets.length>0&&<ul>{info.assets.map(a=><li key={a.id}>
    {a.kind!=='instagram'&&<label className={owner(a.linkedTo)?'is-taken':''}><input type="checkbox" disabled={!!owner(a.linkedTo)||!a.canPublish} checked={picked.includes('Facebook:'+a.id)} onChange={()=>toggle('Facebook:'+a.id)}/><span className="social-connect-icon is-facebook"><AtSign size={14}/></span><span><strong>{a.name}</strong><small>Página do Facebook{!a.canPublish?' · sua função não permite publicar':''}{owner(a.linkedTo)?` · já está em ${owner(a.linkedTo)}`:''}</small></span></label>}
    {a.instagram&&<label className={(a.kind==='instagram'?'':'is-child')+(owner(a.instagram.linkedTo)?' is-taken':'')}><input type="checkbox" disabled={!!owner(a.instagram.linkedTo)} checked={picked.includes('Instagram:'+a.instagram.id)} onChange={()=>toggle('Instagram:'+a.instagram!.id)}/><span className="social-connect-icon is-meta"><Camera size={14}/></span><span><strong>@{a.instagram.username||a.instagram.name}</strong><small>{a.kind==='instagram'?'Instagram profissional':'Instagram ligado à Página'}{a.instagram.followers!=null?` · ${a.instagram.followers.toLocaleString('pt-BR')} seguidores`:''}{owner(a.instagram.linkedTo)?` · já está em ${owner(a.instagram.linkedTo)}`:''}</small></span></label>}
   </li>)}</ul>}
   {error&&<p className="error" role="alert">{error}</p>}
  </div>
  <footer className="ref-modal-footer"><button type="button" className="btn" disabled={busy} onClick={onClose}>Cancelar</button><button type="button" className="btn primary" disabled={busy||!picked.length} onClick={()=>void save()}>{busy?'Conectando…':picked.length>1?`Conectar ${picked.length} contas`:'Conectar conta'}</button></footer>
 </Modal>;
}

import {useEffect,useState} from 'react';
import {useNavigate,useParams} from 'react-router-dom';
import {api,json} from '../lib/api';

export default function InviteAcceptance(){
 const {token=''}=useParams();const navigate=useNavigate();const [invite,setInvite]=useState<any>(null),[password,setPassword]=useState(''),[confirm,setConfirm]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{api(`/auth/invite/${token}`).then(setInvite).catch(e=>setError(e.message));},[token]);
 const submit=async(e:React.FormEvent)=>{e.preventDefault();setError('');if(password!==confirm){setError('As senhas não coincidem.');return;}setBusy(true);try{await api(`/auth/invite/${token}`,json('POST',{password}));navigate('/app',{replace:true});window.location.reload();}catch(e){setError((e as Error).message);}finally{setBusy(false);}};
 return <main className="access-page"><section className="access-card"><div className="access-brand">Marketing<span>88</span>Pro</div><h1>Ativar acesso da equipe</h1>{invite?<><p>Olá, <strong>{invite.name}</strong>. Defina uma senha para acessar a agência.</p><form onSubmit={submit}><label>Nova senha (mínimo 12 caracteres)<input type="password" required minLength={12} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)}/></label><label>Confirme a senha<input type="password" required minLength={12} autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)}/></label>{error&&<p className="error" role="alert">{error}</p>}<button className="btn primary" disabled={busy}>{busy?'Ativando…':'Ativar e entrar'}</button></form></>:error?<p className="error" role="alert">{error}</p>:<p>Carregando convite…</p>}</section></main>;
}

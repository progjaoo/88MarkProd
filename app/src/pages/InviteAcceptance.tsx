import {useEffect,useState} from 'react';
import {Link,useNavigate,useParams} from 'react-router-dom';
import {api,json} from '../lib/api';
import AccessShell from '../components/AccessShell';

export default function InviteAcceptance(){
 const {token=''}=useParams();const navigate=useNavigate();const [invite,setInvite]=useState<any>(null),[password,setPassword]=useState(''),[confirm,setConfirm]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{api(`/auth/invite/${token}`).then(setInvite).catch(e=>setError(e.message));},[token]);
 const submit=async(e:React.FormEvent)=>{e.preventDefault();setError('');if(password!==confirm){setError('As senhas não coincidem.');return;}setBusy(true);try{await api(`/auth/invite/${token}`,json('POST',{password}));navigate('/app',{replace:true});window.location.reload();}catch(e){setError((e as Error).message);}finally{setBusy(false);}};
 return <AccessShell
  title={error&&!invite?'Convite indisponível':'Ativar acesso da equipe'}
  subtitle={invite?`Olá, ${invite.name}. Defina uma senha para acessar a agência.`:undefined}
 >
  {invite?<form className="auth-form" onSubmit={submit}>
   <label><span className="auth-label">Nova senha (mínimo 12 caracteres)</span><input type="password" required minLength={12} maxLength={200} autoComplete="new-password" value={password} disabled={busy} onChange={e=>setPassword(e.target.value)}/></label>
   <label><span className="auth-label">Confirme a senha</span><input type="password" required minLength={12} maxLength={200} autoComplete="new-password" value={confirm} disabled={busy} onChange={e=>setConfirm(e.target.value)}/></label>
   {error&&<p className="error" role="alert">{error}</p>}
   <button className="auth-submit" disabled={busy}>{busy?'Ativando…':'Ativar e entrar'}</button>
  </form>:error?<div className="auth-done" role="alert"><p>{error}</p><Link className="auth-submit" to="/login">Voltar ao login</Link></div>:<p className="auth-note" role="status">Validando seu convite…</p>}
 </AccessShell>;
}

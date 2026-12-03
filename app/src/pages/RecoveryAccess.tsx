import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowLeft,CheckCircle2,Eye,EyeOff,KeyRound,Send} from 'lucide-react';
import AccessShell from '../components/AccessShell';
import {api,json} from '../lib/api';
import './RecoveryAccess.css';

export default function RecoveryAccess({reset=false}:{reset?:boolean}){
 const [token,setToken]=useState(()=>reset?new URLSearchParams(window.location.hash.slice(1)).get('token')||'':'');
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[confirmation,setConfirmation]=useState('');
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[done,setDone]=useState(false),[show,setShow]=useState(false);
 useEffect(()=>{
  if(!reset)return;
  const capture=()=>{
   if(!window.location.hash)return;
   setToken(new URLSearchParams(window.location.hash.slice(1)).get('token')||'');
   setDone(false);setError('');setPassword('');setConfirmation('');
   window.history.replaceState(window.history.state,'',window.location.pathname);
  };
  capture();window.addEventListener('hashchange',capture);
  return()=>window.removeEventListener('hashchange',capture);
 },[reset]);
 const invalid=reset&&!/^[A-Za-z0-9_-]{43}$/.test(token);
 const title=done?(reset?'Senha atualizada':'Confira seu e-mail'):reset?'Crie uma nova senha':'Esqueceu sua senha?';
 const subtitle=done||invalid?undefined:reset?'Use pelo menos 12 caracteres e escolha uma senha que você não use em outros serviços.':'Informe o e-mail da sua conta de equipe para receber o link de recuperação.';
 return <AccessShell title={title} subtitle={subtitle}>
  {done?<div className="auth-done" role="status"><CheckCircle2 aria-hidden="true"/>
   <p>{reset?'Entre com sua nova senha. As sessões anteriores foram encerradas.':'Se houver uma conta ativa com esse e-mail, você receberá um link válido por 30 minutos. Confira também a pasta de spam.'}</p>
   <Link className="auth-submit" to="/login">Voltar ao login</Link>
  </div>:invalid?<div className="auth-done" role="alert"><p>Este link está incompleto. Solicite um novo para redefinir sua senha.</p><Link className="auth-submit" to="/forgot-password">Solicitar novo link</Link></div>:<>
   <form className="auth-form" onSubmit={async event=>{
    event.preventDefault();if(busy)return;setError('');
    if(reset&&password!==confirmation){setError('As senhas precisam ser iguais.');return;}
    setBusy(true);
    try{await api(reset?'/auth/reset-password':'/auth/forgot-password',json('POST',reset?{token,password}:{email:email.trim()}));setPassword('');setConfirmation('');setDone(true);}
    catch(failure){setError((failure as Error).message);}finally{setBusy(false);}
   }}>
    {reset?<><label><span className="auth-label">Nova senha</span><span className="auth-password"><input type={show?'text':'password'} aria-label="Nova senha" required minLength={12} maxLength={200} autoComplete="new-password" value={password} disabled={busy} onChange={event=>setPassword(event.target.value)}/><button type="button" aria-label={show?'Ocultar senha':'Mostrar senha'} aria-pressed={show} onClick={()=>setShow(!show)}>{show?<EyeOff size={17}/>:<Eye size={17}/>}</button></span></label>
     <label><span className="auth-label">Confirme a nova senha</span><input type="password" required minLength={12} maxLength={200} autoComplete="new-password" value={confirmation} disabled={busy} onChange={event=>setConfirmation(event.target.value)}/></label></>:
     <label><span className="auth-label">E-mail da conta</span><input type="email" required maxLength={320} autoComplete="email" value={email} disabled={busy} onChange={event=>setEmail(event.target.value)}/></label>}
    {error&&<div role="alert"><p className="error">{error}</p>{reset&&<Link className="auth-link" to="/forgot-password">Solicitar novo link</Link>}</div>}
    <button className="auth-submit" disabled={busy}>{reset?<KeyRound size={16} aria-hidden="true"/>:<Send size={16} aria-hidden="true"/>}{busy?'Aguarde…':reset?'Salvar nova senha':'Enviar link de recuperação'}</button>
   </form>
   <Link className="auth-link auth-back" to="/login"><ArrowLeft size={14} aria-hidden="true"/>Voltar ao login</Link>
  </>}
 </AccessShell>;
}

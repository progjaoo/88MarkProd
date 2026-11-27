import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowLeft,ArrowRight,AudioLines,CheckCircle2,Eye,EyeOff,LockKeyhole,Mail} from 'lucide-react';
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
 return <div className="access-layout recovery-layout"><main className="access-main">
  <Link className="brand" to="/login"><AudioLines/> 88MarkPro</Link>
  <div className="access-form"><span className="eyebrow">ACESSO À SUA AGÊNCIA</span><h1>{title}</h1>
   {done?<div className="recovery-success" role="status"><CheckCircle2 aria-hidden="true"/>
    <p>{reset?'Entre com sua nova senha. As sessões anteriores foram encerradas.':'Se houver uma conta ativa com esse e-mail, você receberá um link válido por 30 minutos. Confira também a pasta de spam.'}</p>
    <Link className="btn primary access-submit" to="/login">Voltar ao login<ArrowRight size={18}/></Link>
   </div>:invalid?<div role="alert"><p>Este link está incompleto. Solicite um novo para redefinir sua senha.</p><Link className="btn primary" to="/forgot-password">Solicitar novo link</Link></div>:<>
    <p className="muted">{reset?'Use pelo menos 12 caracteres e escolha uma senha que você não use em outros serviços.':'Informe o e-mail da sua conta de equipe para receber as instruções de recuperação.'}</p>
    <form onSubmit={async event=>{
     event.preventDefault();if(busy)return;setError('');
     if(reset&&password!==confirmation){setError('As senhas precisam ser iguais.');return;}
     setBusy(true);
     try{await api(reset?'/auth/reset-password':'/auth/forgot-password',json('POST',reset?{token,password}:{email:email.trim()}));setPassword('');setConfirmation('');setDone(true);}
     catch(failure){setError((failure as Error).message);}finally{setBusy(false);}
    }}>
     {reset?<><label>Nova senha<div className="password-wrap"><input type={show?'text':'password'} required minLength={12} maxLength={200} autoComplete="new-password" value={password} disabled={busy} onChange={event=>setPassword(event.target.value)}/><button type="button" className="icon-btn" aria-label={show?'Ocultar senha':'Mostrar senha'} onClick={()=>setShow(!show)}>{show?<EyeOff size={18}/>:<Eye size={18}/>}</button></div></label>
      <label>Confirme a nova senha<input type="password" required minLength={12} maxLength={200} autoComplete="new-password" value={confirmation} disabled={busy} onChange={event=>setConfirmation(event.target.value)}/></label></>:
      <label>E-mail da conta<input type="email" required maxLength={320} autoComplete="email" value={email} disabled={busy} onChange={event=>setEmail(event.target.value)} placeholder="voce@agencia.com"/></label>}
     {error&&<div role="alert" className="recovery-error"><p className="error">{error}</p>{reset&&<Link to="/forgot-password">Solicitar novo link</Link>}</div>}
     <button className="btn primary access-submit" disabled={busy}>{busy?'Aguarde…':reset?'Salvar nova senha':'Enviar link de recuperação'}<ArrowRight size={18}/></button>
    </form>
    <Link className="recovery-back" to="/login"><ArrowLeft size={15}/>Voltar ao login</Link>
   </>}
  </div><footer className="small muted">88MarkPro · Gestão da sua agência</footer>
 </main><aside className="access-visual"><span className="pill">Acesso protegido</span><div className="recovery-symbol" aria-hidden="true">{reset?<LockKeyhole size={44}/>:<Mail size={44}/>}</div><h2>Seu trabalho continua.<br/>Recupere seu acesso.</h2><p>O link é pessoal e só pode ser usado uma vez. Sua senha atual continua válida até você concluir a redefinição.</p></aside></div>;
}

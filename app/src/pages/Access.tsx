import {useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowLeft,Eye,EyeOff,LogIn} from 'lucide-react';
import AccessShell from '../components/AccessShell';
import {ApiError} from '../lib/api';
import {useAuth} from '../lib/session';

export default function Access(){
 const {login,setup,needsSetup}=useAuth();
 const [form,setForm]=useState({name:'',agency:'88MarkPro',email:'',password:''}),[show,setShow]=useState(false),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [remember,setRemember]=useState(true),[askCode,setAskCode]=useState(false),[otp,setOtp]=useState('');
 const set=(key:string,value:string)=>setForm(current=>({...current,[key]:value}));
 const back=()=>{setAskCode(false);setOtp('');setError('');};
 const submit=async(event:React.FormEvent)=>{
  event.preventDefault();if(busy)return;setBusy(true);setError('');
  try{if(needsSetup)await setup(form);else await login(form.email,form.password,askCode?otp:undefined,remember);}
  catch(failure){
   if(failure instanceof ApiError&&failure.needsCode&&!askCode)setAskCode(true);
   else setError((failure as Error).message);
  }finally{setBusy(false);}
 };
 const title=needsSetup?'Prepare sua agência':askCode?'Confirme que é você':'Bom ter você por aqui';
 const subtitle=needsSetup?'Crie a conta administradora desta instalação para começar.':askCode?'Digite o código do aplicativo autenticador ou um código de recuperação.':'Acesse com o e-mail e a senha da sua equipe.';
 return <AccessShell title={title} subtitle={subtitle} compact={!needsSetup&&!askCode}>
  <form className="auth-form" onSubmit={event=>void submit(event)}>
   {askCode?<label><span className="auth-label">Código do autenticador ou de recuperação</span><input autoFocus required autoComplete="one-time-code" maxLength={50} value={otp} onChange={e=>setOtp(e.target.value.trim())}/></label>:<>
    {needsSetup&&<><label><span className="auth-label">Seu nome</span><input required autoComplete="name" value={form.name} onChange={e=>set('name',e.target.value)}/></label><label><span className="auth-label">Nome da agência</span><input required value={form.agency} onChange={e=>set('agency',e.target.value)}/></label></>}
    <label><span className="auth-label">E-mail</span><input type="email" required autoComplete="username" spellCheck={false} value={form.email} onChange={e=>set('email',e.target.value)}/></label>
    <div className="auth-field"><div className="auth-field-head"><label className="auth-label" htmlFor="auth-password">Senha</label>{!needsSetup&&<Link className="auth-forgot-inline" to="/forgot-password">Esqueci a senha</Link>}</div><span className="auth-password"><input id="auth-password" type={show?'text':'password'} required minLength={needsSetup?12:1} autoComplete={needsSetup?'new-password':'current-password'} value={form.password} onChange={e=>set('password',e.target.value)}/><button type="button" aria-label={show?'Ocultar senha':'Mostrar senha'} aria-pressed={show} onClick={()=>setShow(!show)}>{show?<EyeOff size={17}/>:<Eye size={17}/>}</button></span></div>
    {needsSetup?<p className="auth-note">Use uma senha com pelo menos 12 caracteres. Você poderá cadastrar a equipe nas configurações.</p>:<>
     <label className="auth-check"><input type="checkbox" checked={remember} onChange={e=>setRemember(e.target.checked)}/>Manter-me conectado neste aparelho</label>
     <Link className="auth-link auth-forgot-below" to="/forgot-password">Esqueci minha senha</Link>
    </>}
   </>}
   {error&&<p className="error" role="alert">{error}</p>}
   <button className="auth-submit" disabled={busy}><LogIn size={16} aria-hidden="true"/>{busy?'Entrando…':needsSetup?'Criar agência':'Entrar'}</button>
  </form>
  {askCode&&<button type="button" className="auth-link auth-back" onClick={back}><ArrowLeft size={14} aria-hidden="true"/>Voltar</button>}
 </AccessShell>;
}

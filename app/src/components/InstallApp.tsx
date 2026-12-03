import {useState} from 'react';
import {createPortal} from 'react-dom';
import {Download} from 'lucide-react';
import {promptInstall,useInstallMode} from '../lib/pwa';
import Modal from './Modal';
import './InstallApp.css';

export default function InstallApp(){
 const mode=useInstallMode(),[steps,setSteps]=useState(false);
 if(mode==='installed'||mode==='unavailable')return null;
 return <>
  <button type="button" className="install-app" onClick={()=>{if(mode==='ios')setSteps(true);else void promptInstall().catch(()=>{});}}><Download size={16} aria-hidden="true"/>Instalar aplicativo</button>
  {/* No <body>, para as regras da lateral não alcançarem o modal. */}
  {steps&&createPortal(<Modal title="Instalar no iPhone" onClose={()=>setSteps(false)}>
   <ol className="install-steps"><li>Toque em Compartilhar.</li><li>Escolha Adicionar à Tela de Início.</li><li>Toque em Adicionar.</li></ol>
   <p className="muted">Se a opção não aparecer, abra este endereço no Safari.</p>
  </Modal>,document.body)}
 </>;
}

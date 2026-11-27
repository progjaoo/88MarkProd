import {useState,type ReactNode} from 'react';
import {TriangleAlert} from 'lucide-react';
import Modal from './Modal';
export default function ConfirmAction({title='Confirmar ação',message,onConfirm,onClose,confirmLabel='Confirmar',cancelLabel='Cancelar',danger=true,busy=false}:{title?:string;message:ReactNode;onConfirm:()=>void|Promise<void>;onClose:()=>void;confirmLabel?:string;cancelLabel?:string;danger?:boolean;busy?:boolean}){
 const [pending,setPending]=useState(false),[error,setError]=useState('');const locked=busy||pending;
 async function confirm(){setError('');setPending(true);try{await onConfirm();}catch(e){setError(e instanceof Error?e.message:'Não foi possível concluir.');}finally{setPending(false);}}
 return <Modal role="alertdialog" title={title} className="confirm-action" onClose={()=>{if(!locked)onClose();}}><div className="confirm-action-message"><span className={'confirm-action-icon '+(danger?'danger':'')}><TriangleAlert size={17}/></span><div>{message}</div></div>{error&&<p className="error" role="alert">{error}</p>}<div className="ref-modal-footer"><button type="button" autoFocus className="btn" disabled={locked} onClick={onClose}>{cancelLabel}</button><button type="button" className={'btn '+(danger?'confirm-danger':'primary')} disabled={locked} onClick={confirm}>{locked?'Aguarde…':confirmLabel}</button></div></Modal>;
}

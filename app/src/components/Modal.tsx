import {useLayoutEffect,useRef,type ReactNode} from 'react';
import {X} from 'lucide-react';
import './ReferenceUI.css';
import './ModalLayout.css';
import {lockModalScroll} from '../lib/modalScrollLock';
export default function Modal({title,children,onClose,wide=false,className="",headerAction,ariaLabel,role='dialog'}:{role?:'dialog'|'alertdialog';className?:string;title:ReactNode;children:ReactNode;onClose:()=>void;wide?:boolean;headerAction?:ReactNode;ariaLabel?:string}){
 const ref=useRef<HTMLDialogElement>(null);
 useLayoutEffect(()=>{const dialog=ref.current!,release=lockModalScroll();try{dialog.showModal();}catch(error){release();throw error;}dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus();return()=>{dialog.close();release();};},[]);
 return <dialog role={role} ref={ref} className={'modal '+(wide?'wide':'')+' '+className} aria-label={ariaLabel||(typeof title==='string'?title:undefined)} onCancel={e=>{e.preventDefault();e.stopPropagation();onClose();}} onClick={e=>{if(e.target===ref.current)onClose();}}><div className="modal-head"><h2>{title}</h2><div className="modal-head-actions">{headerAction}<button type="button" className="icon-btn" aria-label="Fechar" onClick={onClose}><X size={16}/></button></div></div>{children}</dialog>;
}

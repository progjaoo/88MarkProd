import {useLayoutEffect,useRef,useState,type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {X} from 'lucide-react';
import './ReferenceUI.css';
import './ModalLayout.css';
import {lockModalScroll} from '../lib/modalScrollLock';
type ModalProps={role?:'dialog'|'alertdialog';className?:string;title:ReactNode;children:ReactNode;onClose:()=>void;wide?:boolean;headerAction?:ReactNode;ariaLabel?:string};
function ModalDialog({title,children,onClose,wide=false,className="",headerAction,ariaLabel,role='dialog'}:ModalProps){
 const ref=useRef<HTMLDialogElement>(null);
 const backdropDown=useRef(false);
 useLayoutEffect(()=>{const dialog=ref.current!,opener=document.activeElement as HTMLElement|null,release=lockModalScroll();try{dialog.showModal();}catch(error){release();throw error;}dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus();const stopNative=(e:Event)=>e.preventDefault();dialog.addEventListener('submit',stopNative);return()=>{dialog.removeEventListener('submit',stopNative);dialog.close();release();if(opener&&opener.isConnected)requestAnimationFrame(()=>opener.focus({preventScroll:true}));};},[]);
 return <dialog role={role} ref={ref} className={'modal '+(wide?'wide':'')+' '+className} aria-label={ariaLabel||(typeof title==='string'?title:undefined)} onCancel={e=>{e.preventDefault();e.stopPropagation();onClose();}} onSubmit={e=>e.stopPropagation()} onReset={e=>e.stopPropagation()} onPointerDown={e=>{backdropDown.current=e.target===e.currentTarget;}} onPointerCancel={()=>{backdropDown.current=false;}} onClick={e=>{const onBackdrop=e.target===ref.current,started=backdropDown.current;backdropDown.current=false;if(onBackdrop&&started)onClose();}}><div className="modal-head"><h2>{title}</h2><div className="modal-head-actions">{headerAction}<button type="button" className="icon-btn" aria-label="Fechar" onClick={onClose}><X size={16}/></button></div></div>{children}</dialog>;
}
// Um modal aberto de dentro de um formulário (ex.: Gerenciar tipos dentro da demanda) é levado para o pai do
// formulário mais externo: o <form> dele deixa de ficar aninhado (o envio nativo recarregava a página e
// perdia o rascunho) e o modal continua dentro da mesma área da página, com o mesmo tema e as mesmas regras.
export default function Modal(props:ModalProps){
 const anchor=useRef<HTMLSpanElement>(null),[host,setHost]=useState<Element|null|undefined>(undefined);
 useLayoutEffect(()=>{let form=anchor.current?.parentElement?.closest('form')||null,outer:HTMLFormElement|null=null;while(form){outer=form;form=form.parentElement?.closest('form')||null;}setHost(outer?.parentElement||null);},[]);
 return <><span ref={anchor} hidden/>{host===undefined?null:host?createPortal(<ModalDialog {...props}/>,host):<ModalDialog {...props}/>}</>;
}

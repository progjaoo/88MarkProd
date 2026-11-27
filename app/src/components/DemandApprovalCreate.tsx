import {useId,useRef,useState,type FormEvent} from 'react';
import {Send} from 'lucide-react';
import {useData} from '../lib/data';
import Modal from './Modal';
import ConfirmAction from './ConfirmAction';
import {SelectMenu} from './ReferenceUI';
import DemandApprovalFields from './DemandApprovalFields';
import {maxFiles,newDraft,submitDemandApproval} from '../lib/demandApproval';

export default function DemandApprovalCreate({initialClientId,boardId,onClose}:{
 initialClientId:string;boardId:string;onClose:()=>void;
}){
 const data=useData(),formId=useId(),form=useRef<HTMLFormElement>(null);
 const pickerDialog=useRef<HTMLDialogElement|null>(null);
 const [draft,setDraft]=useState(newDraft);
 const [requestId]=useState(()=>crypto.randomUUID());
 const [client,setClient]=useState(initialClientId);
 const [linkOpen,setLinkOpen]=useState(false);
 const [discard,setDiscard]=useState(false);
 const [error,setError]=useState('');
 const [busy,setBusy]=useState(false),sending=useRef(false);
 const board=data.records.boards.find(item=>item.id===boardId);
 const clients=data.records.clients.filter(item=>!board?.clientId||item.id===board.clientId);
 const clientId=board?.clientId||client;
 const clientAvailable=clients.some(item=>item.id===clientId);
 const dirty=!!draft.title.trim()||!!draft.description||!!draft.files.length||!!draft.links.length||linkOpen;
 const close=()=>{if(!busy){if(dirty)setDiscard(true);else onClose();}};

 function setPickerActive(open:boolean){
  // Picker is mounted on the document and needs the browser's top layer.
  if(open){
   pickerDialog.current=form.current?.closest('dialog')??null;
   pickerDialog.current?.close();
  }else{
   const dialog=pickerDialog.current;
   pickerDialog.current=null;
   if(dialog?.isConnected&&!dialog.open){
    dialog.showModal();
    requestAnimationFrame(()=>dialog.querySelector<HTMLButtonElement>('[data-drive-picker]')?.focus());
   }
  }
 }
 async function send(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(sending.current||!clientAvailable||!draft.title.trim())return;
  if(linkOpen){setError('Adicione ou feche o link antes de enviar.');return;}
  sending.current=true;setBusy(true);setError('');
  try{
   await submitDemandApproval({requestId,clientId,boardId,mode:'single'},[draft]);
  }catch(failure){
   setError((failure as Error).message);setBusy(false);sending.current=false;return;
  }
  try{await data.refresh();data.toast('Demanda enviada para aprovação.');}
  catch{data.toast('Demanda enviada. Recarregue a página para atualizar a lista.');}
  onClose();
 }
 return <>
  <Modal title="Nova demanda" className="demand-approval-create" onClose={close}>
   <form id={formId} ref={form} className="ref-modal-body demand-create-body" onSubmit={send} aria-busy={busy}>
    <DemandApprovalFields item={draft} busy={busy} fileSlots={maxFiles-draft.files.length}
     linkOpen={linkOpen} onOpenLink={setLinkOpen} onChange={patch=>setDraft(current=>({...current,...patch}))} onPickerActive={setPickerActive}/>
    <div className="demand-create-client">
     <span>Cliente</span>
     <SelectMenu label="Cliente" searchable value={clientId} disabled={busy||!!board?.clientId}
      placeholder="Selecione um cliente" options={clients.map(item=>({value:item.id,label:item.title}))} onChange={setClient}/>
    </div>
    {error&&<p className="error" role="alert">{error}</p>}
   </form>
   <footer className="ref-modal-footer">
    <button type="button" className="btn" disabled={busy} onClick={close}>Cancelar</button>
    <button type="submit" form={formId} className="btn primary" disabled={busy||!clientAvailable||!draft.title.trim()||(!!boardId&&!board)}>
     <Send size={15}/>{busy?'Enviando…':'Enviar para aprovação'}
    </button>
   </footer>
  </Modal>
  {discard&&<ConfirmAction title="Descartar rascunho?" message="As alterações deste formulário serão descartadas."
   confirmLabel="Descartar rascunho" onClose={()=>setDiscard(false)} onConfirm={onClose}/>}
 </>;
}

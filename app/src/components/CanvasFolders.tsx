import {useState} from 'react';
import {FolderPlus,Trash2,RotateCcw,Folder} from 'lucide-react';
import Modal from './Modal';
import ConfirmAction from './ConfirmAction';
import {useData,editable,byKey,type Item} from '../lib/data';
import './CanvasFolders.css';

// Pastas e lixeira de Funil e Mapa Mental, no desenho da referência.
// Pastas: registro próprio (nome, cor e área). Lixeira: o item recebe trashedAt e pode ser restaurado ou excluído de vez.
const swatches=['#3b6ef5','#8b5cf6','#ec4899','#ef4444','#f59e0b','#facc15','#22c55e','#14b8a6','#0ea5e9','#6b7280','#18181b'];
export function NewFolderButton({scope,onCreated}:{scope:string;onCreated?:(name:string)=>void}){
 const data=useData(),[open,setOpen]=useState(false),[name,setName]=useState(''),[color,setColor]=useState(''),[hex,setHex]=useState('#faa422'),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const close=()=>{if(busy)return;setOpen(false);setName('');setColor('');setError('');};
 const save=async()=>{const title=name.trim();if(!title)return;if(data.records.canvasFolders.some(f=>f.scope===scope&&f.title.toLocaleLowerCase()===title.toLocaleLowerCase())){setError('Já existe uma pasta com esse nome.');return;}setBusy(true);setError('');try{await data.save('canvasFolders',{title,color,scope});onCreated?.(title);setOpen(false);setName('');setColor('');}catch(e){setError((e as Error).message);}finally{setBusy(false);}};
 return <><button type="button" className="btn" onClick={()=>setOpen(true)}><FolderPlus size={14}/>Nova pasta</button>
  {open&&<Modal title="Nova pasta" className="canvas-folder-modal" onClose={close}><form id="canvas-folder-form" className="ref-modal-body canvas-folder-form" onSubmit={e=>{e.preventDefault();void save();}}>
   <div className="canvas-folder-name"><span className="canvas-folder-preview" aria-hidden="true" style={{color:color||'var(--accent)'}}><Folder size={28} fill="currentColor"/></span><label>Nome da pasta <span className="ref-required" aria-hidden="true">*</span><input data-autofocus required maxLength={200} placeholder="Clientes de varejo" value={name} onChange={e=>setName(e.target.value)}/></label></div>
   <p className="canvas-folder-label">Cor</p>
   <button type="button" className={'canvas-folder-system'+(!color?' is-on':'')} aria-pressed={!color} onClick={()=>setColor('')}><span aria-hidden="true"/>Cor do sistema</button>
   <div className="canvas-folder-swatches" role="group" aria-label="Cores da pasta">{swatches.map(c=><button type="button" key={c} aria-label={'Usar a cor '+c} aria-pressed={color===c} style={{background:c}} onClick={()=>setColor(c)}/>)}</div>
   <div className="canvas-folder-custom"><input type="color" aria-label="Escolher qualquer cor" value={/^#[0-9a-f]{6}$/i.test(hex)?hex:'#faa422'} onChange={e=>setHex(e.target.value)}/><input aria-label="Código da cor (hexadecimal)" value={hex} maxLength={7} onChange={e=>setHex(e.target.value)}/><button type="button" className="btn" disabled={!/^#[0-9a-f]{6}$/i.test(hex)} onClick={()=>setColor(hex.toLowerCase())}>Salvar cor</button></div>
   {error&&<p className="error" role="alert">{error}</p>}
  </form><footer className="ref-modal-footer"><button type="button" className="btn" disabled={busy} onClick={close}>Cancelar</button><button className="btn primary" form="canvas-folder-form" disabled={busy||!name.trim()}>{busy?'Criando…':'Criar pasta'}</button></footer></Modal>}
 </>;
}
export function TrashButton({resource,label}:{resource:'funnels'|'mindMaps';label:string}){
 const data=useData(),[open,setOpen]=useState(false),[purging,setPurging]=useState<Item|null>(null),[error,setError]=useState('');
 const mod=byKey[resource],items=data.records[resource].filter(x=>x.trashedAt).sort((a,b)=>String(b.trashedAt).localeCompare(String(a.trashedAt)));
 const restore=async(item:Item)=>{setError('');try{await data.save(resource,{...editable(mod,item),trashedAt:''},item.id,item.version);data.toast('Restaurado.');}catch(e){setError((e as Error).message);}};
 return <><button type="button" className="btn" onClick={()=>setOpen(true)}><Trash2 size={14}/>Lixeira</button>
  {open&&<Modal title="Lixeira" className="canvas-trash-modal" onClose={()=>setOpen(false)}><div className="ref-modal-body">
   {items.length?<ul className="canvas-trash-list">{items.map(item=><li key={item.id}><span><strong>{item.title}</strong><small>Na lixeira desde {new Date(item.trashedAt).toLocaleDateString('pt-BR')}</small></span><button type="button" className="btn" disabled={!data.canEditResource(resource)} onClick={()=>void restore(item)}><RotateCcw size={13}/>Restaurar</button><button type="button" className="btn danger" disabled={!data.canEditResource(resource)} onClick={()=>setPurging(item)}><Trash2 size={13}/>Excluir de vez</button></li>)}</ul>
   :<div className="canvas-trash-empty"><p>A lixeira está vazia</p><small>{label} que você manda para a lixeira fica aqui até ser restaurado ou excluído de vez.</small></div>}
   {error&&<p className="error" role="alert">{error}</p>}
  </div><footer className="ref-modal-footer"><button type="button" className="btn" onClick={()=>setOpen(false)}>Fechar</button></footer></Modal>}
  {purging&&<ConfirmAction title="Excluir de vez" message={<>Excluir “{purging.title}” de vez? Essa ação não pode ser desfeita.</>} confirmLabel="Excluir de vez" onClose={()=>setPurging(null)} onConfirm={async()=>{await data.remove(resource,purging);setPurging(null);}}/>}
 </>;
}
export function FolderChips({scope,items,value,onChange}:{scope:string;items:Item[];value:string;onChange:(next:string)=>void}){
 const data=useData(),folders=data.records.canvasFolders.filter(f=>f.scope===scope);
 const names=[...new Set([...folders.map(f=>f.title),...items.map(i=>i.folder).filter(Boolean)])];
 if(!names.length)return null;
 const colorOf=(name:string)=>folders.find(f=>f.title===name)?.color||'';
 return <div className="canvas-folders" role="group" aria-label="Pastas"><button type="button" aria-pressed={!value} onClick={()=>onChange('')}>Todos<small>{items.length}</small></button>{names.map(name=><button type="button" key={name} aria-pressed={value===name} onClick={()=>onChange(value===name?'':name)}><Folder size={13} fill="currentColor" style={{color:colorOf(name)||'var(--accent)'}} aria-hidden="true"/>{name}<small>{items.filter(i=>i.folder===name).length}</small></button>)}</div>;
}

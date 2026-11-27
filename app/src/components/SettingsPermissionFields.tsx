import {capabilityGroups,permissionPresets} from '../../../shared/permissions.js';
import {SelectMenu,MultiSelectMenu} from './ReferenceUI';
type Scope={all:boolean;clientIds:string[]};
type Target={role:string;permissions:string[];clientScope:Scope;[key:string]:any};
export default function SettingsPermissionFields({value,onChange,clients,disabled=false}:{value:Target;onChange:(next:any)=>void;clients:{id:string;title:string}[];disabled?:boolean}){
 const all=capabilityGroups.flatMap(g=>g.capabilities.map(c=>c.key));
 const patch=(permissions:string[])=>onChange({...value,permissions});
 return <div className="settings-permission-fields"><label>Nível de acesso<SelectMenu label="Nível de acesso" disabled={disabled} value={value.role} options={[{value:'admin',label:'Administrador'},{value:'manager',label:'Gestor'},{value:'member',label:'Membro'},{value:'viewer',label:'Leitura'}]} onChange={role=>onChange({...value,role})}/></label>
 <div className="settings-preset-chips" aria-label="Modelos de permissões">{permissionPresets.map(p=><button type="button" key={p.name} disabled={disabled} onClick={()=>onChange({...value,permissions:[...p.permissions],clientScope:{all:p.allClients,clientIds:[]}})}>{p.name}</button>)}<button type="button" disabled={disabled} onClick={()=>patch(all)}>Liberar tudo</button><button type="button" disabled={disabled} onClick={()=>patch([])}>Limpar</button></div>
 <p className="muted small">{value.permissions.length} de {all.length} funções liberadas. As regras são conferidas também no servidor.</p>
 <div className="permission-groups">{capabilityGroups.map(group=>{const keys=group.capabilities.map(c=>c.key),checked=keys.every(k=>value.permissions.includes(k));return <fieldset key={group.label}><legend>{group.label}</legend><button type="button" className="settings-mark-group" disabled={disabled} onClick={()=>patch(checked?value.permissions.filter(k=>!keys.includes(k)):[...new Set([...value.permissions,...keys])])}>{checked?'Limpar grupo':'Marcar grupo'}</button>{group.capabilities.map(cap=><label className="check-label" key={cap.key}><input type="checkbox" disabled={disabled} checked={value.permissions.includes(cap.key)} onChange={()=>patch(value.permissions.includes(cap.key)?value.permissions.filter(k=>k!==cap.key):[...value.permissions,cap.key])}/><span><strong>{cap.label}</strong>{cap.description&&<small className="muted">{cap.description}</small>}</span></label>)}</fieldset>;})}</div>
 <label className="check-label"><input type="checkbox" disabled={disabled} checked={value.clientScope.all} onChange={e=>onChange({...value,clientScope:{...value.clientScope,all:e.target.checked}})}/>Acessa todos os clientes</label>
 {!value.clientScope.all&&<label>Clientes permitidos<MultiSelectMenu label="Clientes permitidos" disabled={disabled} value={value.clientScope.clientIds} options={clients.map(c=>({value:c.id,label:c.title}))} onChange={clientIds=>onChange({...value,clientScope:{all:false,clientIds}})}/></label>}
 </div>;
}


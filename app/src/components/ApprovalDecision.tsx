import {useId} from 'react';
import './TaskComposer.css';
export default function ApprovalDecision({value,onChange,disabled=false}:{value:string;onChange:(value:string)=>void;disabled?:boolean}){
 const name=useId();
 return <div className="approval-decisions" role="radiogroup" aria-label="Decisão da revisão">{[['Aprovado','Aprovar'],['Alterações','Pedir alteração'],['Reprovado','Reprovar']].map(([key,label])=><label key={key}><input type="radio" name={name} value={key} checked={value===key} disabled={disabled} onChange={()=>onChange(key)}/>{label}</label>)}</div>;
}

import ApprovalDecision from './ApprovalDecision';
export type ComponentDecision={decision:'Aprovado'|'Alterações'|'Reprovado';reason:string};
export type ComponentDecisions=Record<string,ComponentDecision>;
export default function ApprovalComponents({names,value,onChange,disabled=false}:{names:string[];value:ComponentDecisions;onChange:(value:ComponentDecisions)=>void;disabled?:boolean}){
 return <div className="approval-components">{names.map(name=>{const current=value[name]||{decision:'Aprovado' as const,reason:''};return <fieldset key={name} disabled={disabled}><legend>{name}</legend><ApprovalDecision value={current.decision} disabled={disabled} onChange={decision=>onChange({...value,[name]:{...current,decision:decision as ComponentDecision['decision']}})}/>{current.decision!=='Aprovado'&&<label>O que precisa mudar?<textarea required value={current.reason} onChange={e=>onChange({...value,[name]:{...current,reason:e.target.value}})}/></label>}</fieldset>;})}</div>;
}

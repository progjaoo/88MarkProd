// Prioridade da demanda: os valores gravados continuam os do catálogo (Baixa, Normal, Alta, Urgente ou vazio).
// "Normal" é apresentado como "Média". "Urgente" só aparece para registros que já o usam,
// porque filtros e regras de recompensa existentes dependem desse valor.
export type PriorityOption={value:string;label:string;tone:'none'|'high'|'medium'|'low'|'urgent'};
export const priorityOptions:PriorityOption[]=[
 {value:'',label:'Sem prioridade',tone:'none'},
 {value:'Alta',label:'Alta',tone:'high'},
 {value:'Normal',label:'Média',tone:'medium'},
 {value:'Baixa',label:'Baixa',tone:'low'}
];
const urgent:PriorityOption={value:'Urgente',label:'Urgente',tone:'urgent'};
export const priorityChoices=(current?:string)=>current==='Urgente'?[priorityOptions[0],urgent,...priorityOptions.slice(1)]:priorityOptions;
export const priorityLabel=(value?:string)=>value==='Urgente'?'Urgente':priorityOptions.find(o=>o.value===(value||''))?.label||value||'Sem prioridade';
export const priorityTone=(value?:string)=>value==='Urgente'?'urgent':priorityOptions.find(o=>o.value===(value||''))?.tone||'none';

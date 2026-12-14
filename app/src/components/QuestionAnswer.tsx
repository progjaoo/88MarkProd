import {SelectMenu} from './ReferenceUI';
export default function QuestionAnswer({question,value,onChange}:{question:any;value:any;onChange:(value:any)=>void}){
 const q=question;
 if(q.type==='textarea')return <textarea required={q.required} maxLength={20000} value={value??''} onChange={e=>onChange(e.target.value)}/>;
 if(q.type==='select'||q.type==='yesno'||q.type==='scale'||q.type==='stars'||q.type==='emoji'){
  const options=q.type==='yesno'?['Sim','Não']:q.type==='scale'?['1','2','3','4','5']:q.type==='stars'?['1','2','3','4','5']:q.type==='emoji'?(q.options.length?q.options:['😞','😐','🙂','😃','🤩']):q.options;
  return <span className="answer-select">{q.required&&<input className="sr-only" tabIndex={-1} required aria-hidden value={value??''} onChange={()=>{}}/>}<SelectMenu label={q.title||'Resposta'} value={value!=null?String(value):''} options={[{value:'',label:'Selecionar…'},...options.map((option:string)=>({value:option,label:q.type==='stars'?'★'.repeat(Number(option))+'☆'.repeat(5-Number(option))+' ('+option+')':option}))]} onChange={v=>onChange(q.type==='scale'||q.type==='stars'?(v===''?v:Number(v)):v)}/></span>;
 }
 if(q.type==='checkbox')return <span className="checkbox-options">{q.options.map((option:string)=><label key={option} className="check-label"><input type="checkbox" checked={(value||[]).includes(option)} onChange={e=>onChange(e.target.checked?[...(value||[]),option]:(value||[]).filter((item:string)=>item!==option))}/>{option}</label>)}</span>;
 if(q.type==='rating'||q.type==='nps'||q.type==='slider')return <><input required={q.required} type="range" min={q.type==='slider'?0:0} max={q.type==='slider'?100:10} step="1" value={value??(q.type==='slider'?50:0)} onChange={e=>onChange(Number(e.target.value))}/><span className="small muted">{value??(q.type==='slider'?50:0)}{q.type==='slider'?'%':''}</span></>;
 return <input required={q.required} type={q.type==='number'?'number':q.type} value={value??''} onChange={e=>onChange(q.type==='number'?(e.target.value===''?'':Number(e.target.value)):e.target.value)}/>;
}

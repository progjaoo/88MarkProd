import TagPicker from '../components/TagPicker';
import {TagChips} from '../components/Fields';
import {useState} from 'react';
import {Building2} from 'lucide-react';
import {TaskChoice} from '../components/TaskFields';
import ApprovalDecision from '../components/ApprovalDecision';
import CaptionEditor from '../components/CaptionEditor';
import SearchField from '../components/SearchField';
import {SelectMenu,ActionMenu} from '../components/ReferenceUI';
import ConfirmAction from '../components/ConfirmAction';
import './CommunicationLayout.css';
import ColorPalette from '../components/ColorPalette';
import {projectIcons} from '../components/projectSquadDesign';
import {projectColors} from '../../../shared/projectAppearance.js';
import '../components/ProjectEditorRefined.css';
import '../components/TaskTypes.css';
export default function ProductionDesign(){
 const [tags,setTags]=useState<any[]>([]);
 const [client,setClient]=useState(''),[decision,setDecision]=useState('Aprovado'),[caption,setCaption]=useState(''),[confirm,setConfirm]=useState(false),[query,setQuery]=useState(''),[sampleType,setSampleType]=useState(''),[sampleColor,setSampleColor]=useState('#2563eb'),[sampleIcon,setSampleIcon]=useState('Quadro');
 return <main className="card" style={{padding:32}}><h1>Componentes de produção</h1><p>Ambiente de conferência visual sem gravação de dados.</p><section className="task-context-bar"><TaskChoice label="Cliente de demonstração" placeholder="Cliente" value={client} onChange={setClient} icon={<Building2 size={14}/>} options={[{value:'',label:'Sem cliente'},{value:'exemplo',label:'Cliente demonstrativo'}]}/></section><ApprovalDecision value={decision} onChange={setDecision}/><CaptionEditor value={caption} onChange={setCaption} disabled={false}/><h2>Busca, seletores e ações</h2><div style={{display:'flex',gap:16,alignItems:'center',flexWrap:'wrap',marginBottom:24}}><div style={{width:320,background:'var(--panel)',borderRadius:24,padding:16}}><SearchField dark label="Busca demonstrativa" placeholder="Buscar conversa" value={query} onChange={setQuery}/></div><div style={{width:220}}><SelectMenu label="Seletor pesquisável" searchable value={client} options={[{value:'',label:'Sem cliente'},{value:'exemplo',label:'Cliente demonstrativo'}]} onChange={setClient}/></div><ActionMenu label="Ações demonstrativas" items={[{label:'Excluir exemplo',danger:true,onClick:()=>setConfirm(true)}]}/></div>{confirm&&<ConfirmAction message="Confirmar esta ação de demonstração? Nenhum registro será alterado." onClose={()=>setConfirm(false)} onConfirm={()=>setConfirm(false)}/>}<h2>Classificação e aparência</h2><p>Exemplos locais sem chamadas de gravação.</p><TaskChoice label="Tipo demonstrativo" icon={<Building2 size={14}/>} value={sampleType} onChange={setSampleType} options={[{value:'',label:'Nenhum'},{value:'editorial',label:'Editorial'},{value:'video',label:'Vídeo'}]}/><div style={{maxWidth:560,marginTop:20}}><ColorPalette value={sampleColor} presets={projectColors} onChange={setSampleColor} label="Cor demonstrativa"/><div className="project-icon-options" role="group" aria-label="Ícones demonstrativos">{Object.entries(projectIcons).map(([name,Icon])=><button type="button" key={name} aria-label={'Ícone demonstrativo '+name} aria-pressed={sampleIcon===name} onClick={()=>setSampleIcon(name)}><Icon size={17}/></button>)}</div></div><h2>Etiquetas</h2><p>Seletor com criação e edição local; nenhum catálogo real é alterado nesta demonstração.</p><TagPicker demo value={tags} onChange={setTags}/><TagChips value={tags}/><h2>Somente leitura</h2><CaptionEditor value="Legenda sem edição" onChange={()=>{}} disabled/><ApprovalDecision value="Aprovado" onChange={()=>{}} disabled/></main>;
}

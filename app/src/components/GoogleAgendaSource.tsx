import {RefreshCw,Settings2} from 'lucide-react';
import type {useGoogleAgenda} from '../lib/useGoogleAgenda';

export function GoogleAgendaControls({source,onCalendar,onManage}:{
 source:ReturnType<typeof useGoogleAgenda>;onCalendar:(id:string)=>void;onManage:()=>void
}){
 const {result,error,refresh}=source;
 if(!result&&!error)return <p className="ag-google-source" role="status">Consultando Google Agenda…</p>;
 return <div className="ag-google-source" aria-label="Agenda do Google">
  {result?.connected?<label>Google Agenda<select aria-label="Calendário Google" value={result.calendar} onChange={event=>onCalendar(event.target.value)}>
   {!result.calendars.length&&<option value="">Nenhum calendário próprio</option>}
   {result.calendars.map(calendar=><option key={calendar.id} value={calendar.id}>{calendar.title}</option>)}
  </select></label>:<button type="button" className="ag-button" onClick={onManage}>{error?'Gerenciar Google Agenda':'Conectar Google Agenda'}</button>}
  {(result?.connected||error)&&<button type="button" className="ag-button" onClick={refresh}><RefreshCw size={15}/>Atualizar Google</button>}
  {result?.connected&&<button type="button" className="ag-button" onClick={onManage}><Settings2 size={15}/>Gerenciar Google Agenda</button>}
  {result?.connected&&result.tasksError&&<p role="status">O Google Tasks está indisponível. Os compromissos continuam visíveis.</p>}
  {error&&<p className="error" role="alert">{error}</p>}
 </div>;
}

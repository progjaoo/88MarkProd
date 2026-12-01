import {RefreshCw,Settings2} from 'lucide-react';
import type {useGoogleAgenda} from '../lib/useGoogleAgenda';
import GoogleCalendarLogo from './GoogleCalendarLogo';

// Pílula do Google Agenda na linha de controles da Agenda, como na referência:
// desconectado mostra "Conectar Google Agenda" com o logotipo; conectado mostra o calendário, Atualizar e Gerenciar.
export function GoogleAgendaControls({source,onCalendar,onManage}:{
 source:ReturnType<typeof useGoogleAgenda>;onCalendar:(id:string)=>void;onManage:()=>void
}){
 const {result,error,refresh}=source;
 if(!result&&!error)return <span className="ag-google-pill is-loading" role="status"><GoogleCalendarLogo/>Consultando Google Agenda…</span>;
 if(!result?.connected)return <button type="button" className="ag-google-pill" onClick={onManage}><GoogleCalendarLogo/>{error?'Reconectar Google Agenda':'Conectar Google Agenda'}</button>;
 return <span className="ag-google-pill is-connected" aria-label="Agenda do Google">
  <GoogleCalendarLogo/>
  <select aria-label="Calendário Google" value={result.calendar} onChange={event=>onCalendar(event.target.value)}>
   {!result.calendars.length&&<option value="">Nenhum calendário próprio</option>}
   {result.calendars.map(calendar=><option key={calendar.id} value={calendar.id}>{calendar.title}</option>)}
  </select>
  <button type="button" className="ag-google-icon" aria-label="Atualizar Google Agenda" title="Atualizar Google Agenda" onClick={refresh}><RefreshCw size={14}/></button>
  <button type="button" className="ag-google-icon" aria-label="Gerenciar Google Agenda" title="Gerenciar Google Agenda" onClick={onManage}><Settings2 size={14}/></button>
 </span>;
}
// Avisos do Google abaixo da linha de controles (Tasks indisponível ou erro de leitura).
export function GoogleAgendaNotices({source}:{source:ReturnType<typeof useGoogleAgenda>}){
 const {result,error}=source;
 if(!error&&!(result?.connected&&result.tasksError))return null;
 return <div className="ag-google-notices">{result?.connected&&result.tasksError&&<p role="status">O Google Tasks está indisponível. Os compromissos continuam visíveis.</p>}{error&&<p className="error" role="alert">{error}</p>}</div>;
}

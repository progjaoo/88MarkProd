import {useId} from 'react';
import {Link} from 'react-router-dom';
import {CalendarHeart, Check, ChevronDown, ChevronLeft, ChevronRight, Plus, Settings2} from 'lucide-react';
import {specialDateOccurrenceKey} from '../../../shared/agenda.js';

type SpecialDate = {date: string; title: string; category: string; record?: {id: string}};
const monthLabel = new Intl.DateTimeFormat('pt-BR',{month:'long',year:'numeric',timeZone:'UTC'});
const weekday = new Intl.DateTimeFormat('pt-BR',{weekday:'short',timeZone:'UTC'});

export default function AgendaSpecialDates({month, dates, canManage, canAdd, open, onToggle, onDay, summaryRef, onShift, added, onAdd, onAddMonth, busy}: {
 month: string;
 dates: SpecialDate[];
 canManage: boolean;
 canAdd: boolean;
 open: boolean;
 onToggle: () => void;
 onDay: (day: string) => void;
 summaryRef: React.Ref<HTMLButtonElement>;
 onShift: (step: number) => void;
 added: Set<string>;
 onAdd: (key: string, add: boolean) => void;
 onAddMonth: () => void;
 busy: boolean;
}) {
 const id = useId();
 return <section className="ag-holidays" id="datas-comemorativas">
  <h2><button type="button" ref={summaryRef} className="ag-holidays-trigger" aria-expanded={open} aria-controls={id} onClick={onToggle}>
   <CalendarHeart size={18} aria-hidden="true"/>
   <span>Datas comemorativas</span>
   <span className="ag-holidays-count" aria-label={dates.length + (dates.length === 1 ? ' data no mês' : ' datas no mês')}>{dates.length}</span>
   <ChevronDown size={17} aria-hidden="true"/>
  </button></h2>
  <div id={id} hidden={!open} className="ag-holidays-content" aria-busy={busy}>
   <header className="ag-holidays-toolbar">
    <div className="ag-holidays-month" role="group" aria-label="Navegar pelas datas comemorativas">
     <button type="button" className="ag-icon" aria-label="Mês anterior das datas" disabled={busy} onClick={() => onShift(-1)}><ChevronLeft size={16}/></button>
     <strong aria-live="polite">{monthLabel.format(new Date(month+'-01T12:00Z'))}</strong>
     <button type="button" className="ag-icon" aria-label="Próximo mês das datas" disabled={busy} onClick={() => onShift(1)}><ChevronRight size={16}/></button>
    </div>
    {canAdd && <button type="button" className="ag-button" disabled={busy || dates.every(item => added.has(specialDateOccurrenceKey(item)))} onClick={onAddMonth}><Plus size={15}/>Adicionar todas do mês</button>}
   </header>
   {dates.length ? <ul>{dates.map(item => {
    const key=specialDateOccurrenceKey(item), active=added.has(key);
    return <li key={key}>
     <button type="button" className="ag-holiday-day-link" onClick={() => onDay(item.date)}>
      <time dateTime={item.date}>{item.date.slice(-2)}<small>{weekday.format(new Date(item.date+'T12:00Z')).replace('.','')}</small></time>
      <span>{item.title}<small>{item.category}</small></span>
     </button>
     {canAdd && <button type="button" className="ag-holiday-add ag-button" aria-pressed={active} disabled={busy}
      aria-label={(active ? 'Retirar ' : 'Adicionar ') + item.title + (active ? ' da agenda' : ' à agenda')}
      onClick={() => onAdd(key,!active)}>{active ? <Check size={14}/> : <Plus size={14}/>}<span>{active?'Na agenda':'Adicionar'}</span></button>}
    </li>;
   })}</ul> : <p>Nenhuma data comemorativa neste mês.</p>}
   {canManage && <footer><Link className="ag-button" to={'/app/datas-comemorativas?mes='+month+'&origem=agenda'}><Settings2 size={15}/>Gerenciar datas comemorativas</Link></footer>}
  </div>
 </section>;
}

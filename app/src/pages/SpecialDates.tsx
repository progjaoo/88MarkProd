import {useId, useState} from 'react';
import {Link, useSearchParams} from 'react-router-dom';
import {ArrowLeft, CalendarDays, ChevronLeft, ChevronRight, Pencil, Plus, Repeat, Trash2} from 'lucide-react';
import {datesForDays, monthDays, occursSpecialDate, specialDateRepeats} from '../../../shared/agenda.js';
import ConfirmAction from '../components/ConfirmAction';
import DatePicker from '../components/DatePicker';
import Modal from '../components/Modal';
import {SelectMenu} from '../components/ReferenceUI';
import {dateLabel, today} from '../lib/api';
import {useData, type Item} from '../lib/data';
import './SpecialDates.css';

const categories = [
 {name: 'Da agência', key: 'agency'},
 {name: 'Nacional', key: 'national'},
 {name: 'Internacional', key: 'international'},
 {name: 'Comercial', key: 'commercial'}
];
const weekdays = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const monthName = new Intl.DateTimeFormat('pt-BR', {month: 'long', timeZone: 'UTC'});
const fullDate = new Intl.DateTimeFormat('pt-BR', {weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC'});
type CalendarDate = {date: string; title: string; category: string; notes?: string; record?: Item};

export default function SpecialDates() {
 const data = useData();
 const [params, setParams] = useSearchParams();
 const [selected, setSelected] = useState('');
 const [editing, setEditing] = useState<{date: string; record?: Item} | null>(null);
 const [removing, setRemoving] = useState<Item | null>(null);
 const current = today();
 const request = params.get('mes') || '';
 const month = /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(request) ? request : current.slice(0, 7);
 const anchor = new Date(month + '-01T12:00Z');
 const days = monthDays(month + '-01');
 const allDates: CalendarDate[] = datesForDays(days.filter(day => day.startsWith(month)), data.records.specialDates);
 const selectedDay = selected.startsWith(month) ? selected : '';
 const visibleDates = selectedDay ? allDates.filter(item => item.date === selectedDay) : allDates;
 const canEdit = data.canEditResource('specialDates');
 const fromAgenda = params.get('origem') === 'agenda';

 function changeMonth(next: string) {
  setSelected('');
  setParams(previous => {
   const query = new URLSearchParams(previous);
   if (next === current.slice(0, 7)) query.delete('mes');
   else query.set('mes', next);
   return query;
  }, {replace: true});
 }

 function shift(step: number) {
  const next = new Date(anchor);
  next.setUTCMonth(next.getUTCMonth() + step);
  if (next.getUTCFullYear() >= 1000 && next.getUTCFullYear() <= 9999) changeMonth(next.toISOString().slice(0, 7));
 }

 return <section className="special-dates production-page">
  <Link className="special-dates-back" to={fromAgenda ? `/app/agenda?data=${month}-01` : '/app/ferramentas'}><ArrowLeft size={15}/>{fromAgenda ? 'Voltar à agenda' : 'Ferramentas'}</Link>
  <header className="production-heading">
   <h1><CalendarDays size={26}/>Datas comemorativas</h1>
   {canEdit && <button type="button" className="btn primary" onClick={() => setEditing({date: selectedDay || (current.startsWith(month) ? current : month + '-01')})}><Plus size={16}/>Nova data</button>}
  </header>
  <div className="special-dates-layout">
   <section className="special-calendar" aria-labelledby="special-month">
    <header className="special-calendar-head">
     <h2 id="special-month"><span>{monthName.format(anchor)}</span> {anchor.getUTCFullYear()}</h2>
     <div className="special-calendar-controls">
      <div className="special-stepper" role="group" aria-label="Alterar mês">
       <button type="button" aria-label="Mês anterior" onClick={() => shift(-1)}><ChevronLeft size={16}/></button>
       <button type="button" aria-label="Próximo mês" onClick={() => shift(1)}><ChevronRight size={16}/></button>
      </div>
      <div className="special-stepper" role="group" aria-label="Alterar ano">
       <button type="button" aria-label="Ano anterior" onClick={() => shift(-12)}><ChevronLeft size={16}/></button>
       <small>Ano</small>
       <button type="button" aria-label="Próximo ano" onClick={() => shift(12)}><ChevronRight size={16}/></button>
      </div>
      {month !== current.slice(0, 7) && <button type="button" className="btn" onClick={() => changeMonth(current.slice(0, 7))}>Mês atual</button>}
     </div>
    </header>
    <div className="special-cal-grid special-cal-week">{weekdays.map(day => <span key={day}>{day}</span>)}</div>
    <div className="special-cal-grid">
     {days.map((day, index) => {
      if (!day.startsWith(month)) return <span key={day} className="special-day-outside" aria-hidden="true"/>;
      const items = allDates.filter(item => item.date === day);
      return <button type="button" key={day} className={'special-calendar-day' + (index % 7 === 0 || index % 7 === 6 ? ' weekend' : '')}
        aria-current={day === current ? 'date' : undefined} aria-pressed={selectedDay === day}
        aria-label={dateLabel(day) + (items.length ? ' · ' + items.map(item => item.title).join(', ') : '')}
        onClick={() => setSelected(selectedDay === day ? '' : day)}>
        <time dateTime={day}>{Number(day.slice(-2))}</time>
        <span className="special-cell-dates">{items.slice(0, 2).map(item => <span className="special-date-pill" data-category={categories.find(c => c.name === item.category)?.key} key={item.record?.id || item.title}>{item.title}</span>)}
        {items.length > 2 && <small>+{items.length - 2}</small>}</span>
      </button>;
     })}
    </div>
   </section>
   <aside className="special-dates-index" aria-labelledby="special-dates-summary">
    <header>
     <h2 id="special-dates-summary">{selectedDay ? fullDate.format(new Date(selectedDay + 'T12:00Z')) : 'Datas do mês'}</h2>
     <strong className="special-dates-count" aria-live="polite" aria-label={`${visibleDates.length} datas`}>{visibleDates.length}</strong>
     {selectedDay && <button type="button" className="btn" onClick={() => setSelected('')}>Mostrar mês inteiro</button>}
    </header>
    <div className="special-dates-groups">
     {categories.map(category => {
      const entries = visibleDates.filter(item => item.category === category.name);
      if (!entries.length) return null;
      return <section key={category.key} data-category={category.key}>
       <h3><i/>{category.name}</h3>
       <ul>{entries.map(item => <li key={item.date + (item.record?.id || item.title)}>
        <time dateTime={item.date}><b>{Number(item.date.slice(-2))}</b><small>{weekdays[new Date(item.date + 'T12:00Z').getUTCDay()]}</small></time>
        <div className="special-date-details"><strong>{item.title}</strong>
         {item.record?.repeat && item.record.repeat !== 'Nenhuma' && <small><Repeat size={12}/>{specialDateRepeats.find(option => option.value === item.record?.repeat)?.label}</small>}
         {item.notes && <p>{item.notes}</p>}
        </div>
        {canEdit && item.record && <div className="special-date-actions">
         <button type="button" className="icon-btn" aria-label={'Editar ' + item.title} onClick={() => setEditing({date: item.date, record: item.record})}><Pencil size={14}/></button>
         <button type="button" className="icon-btn" aria-label={'Excluir ' + item.title} onClick={() => setRemoving(item.record!)}><Trash2 size={14}/></button>
        </div>}
       </li>)}</ul>
      </section>;
     })}
     {!visibleDates.length && <div className="special-dates-empty"><CalendarDays size={24}/><p>{selectedDay ? 'Sem datas neste dia.' : 'Sem datas neste mês.'}</p></div>}
    </div>
   </aside>
  </div>
  {editing && <SpecialDateEditor initial={editing} onClose={() => setEditing(null)} onSave={record => {
   if (record.date !== editing.record?.date && !record.date.startsWith(month)) {
    changeMonth(record.date.slice(0, 7));
   } else if (selectedDay && !occursSpecialDate(record, selectedDay)) {
    setSelected('');
   }
   setEditing(null);
  }}/>}
  {removing && <ConfirmAction title="Excluir data comemorativa?" message={<>A data “{removing.title}” e suas ocorrências serão retiradas do calendário.</>}
    confirmLabel="Excluir data" onClose={() => setRemoving(null)} onConfirm={async () => {
     await data.remove('specialDates', removing);
     setRemoving(null);
    }}/>}
 </section>;
}

function SpecialDateEditor({initial, onClose, onSave}: {
 initial: {date: string; record?: Item};
 onClose: () => void;
 onSave: (record: Item) => void;
}) {
 const data = useData();
 const formId = useId();
 const record = initial.record;
 const [title, setTitle] = useState(record?.title || '');
 const [date, setDate] = useState(record?.date || initial.date);
 const [repeat, setRepeat] = useState(record?.repeat || 'Nenhuma');
 const [end, setEnd] = useState(record?.repeatUntil || '');
 const [notes, setNotes] = useState(record?.notes || '');
 const [busy, setBusy] = useState(false);
 const [error, setError] = useState('');

 async function save(event: React.FormEvent) {
  event.preventDefault();
  if (busy) return;
  if (!title.trim() || !date || (repeat !== 'Nenhuma' && end && end < date)) {
   setError('Informe o nome e a data. O fim da repetição deve ser igual ou posterior ao início.');
   return;
  }
  setBusy(true);
  setError('');
  try {
   const saved = await data.save('specialDates', {title: title.trim(), date, repeat, repeatUntil: repeat === 'Nenhuma' ? '' : end, notes: notes.trim()}, record?.id, record?.version);
   onSave(saved);
  } catch (failure) {
   setError(failure instanceof Error ? failure.message : 'Não foi possível salvar a data.');
  } finally {
   setBusy(false);
  }
 }

 return <Modal title={record ? 'Editar data comemorativa' : 'Nova data comemorativa'} className="special-date-modal" onClose={() => {if (!busy) onClose();}}>
  <form id={formId} className="special-date-modal-body" onSubmit={save}>
   <fieldset className="plain-fieldset ref-form-stack" disabled={busy}>
    <label>Nome da data<input autoFocus required maxLength={160} value={title} onChange={e => setTitle(e.target.value)}/></label>
    <div className="ref-two-fields">
     <label>Data<DatePicker label="Data" required value={date} onChange={setDate} disabled={busy}/></label>
     <label>Repetição<SelectMenu label="Repetição" value={repeat} options={specialDateRepeats} onChange={setRepeat} disabled={busy}/></label>
    </div>
    {repeat !== 'Nenhuma' && <label>Repetir até (opcional)<DatePicker label="Repetir até" value={end} onChange={setEnd} disabled={busy}/></label>}
    <label>Observação (opcional)<textarea rows={3} maxLength={2000} value={notes} onChange={e => setNotes(e.target.value)}/></label>
   </fieldset>
   {error && <p className="error" role="alert">{error}</p>}
  </form>
  <footer className="ref-modal-footer">
   <button type="button" className="btn" disabled={busy} onClick={onClose}>Cancelar</button>
   <button type="submit" form={formId} className="btn primary" disabled={busy}>{busy ? 'Salvando…' : record ? 'Salvar alterações' : 'Cadastrar data'}</button>
  </footer>
 </Modal>;
}

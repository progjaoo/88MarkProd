import {useState} from 'react';
import {Clock} from 'lucide-react';
import {Popover} from './ReferenceUI';

const HOURS = Array.from({length:24}, (_, i) => String(i).padStart(2, '0'));
const MINUTES = Array.from({length:12}, (_, i) => String(i * 5).padStart(2, '0'));

export default function TimePicker({label, value, onChange, disabled = false}:{label:string;value:string;onChange:(value:string)=>void;disabled?:boolean}) {
  const [open, setOpen] = useState(false);
  const [h, m] = value && value.includes(':') ? value.split(':') : ['09', '00'];
  const minutes = MINUTES.includes(m) ? MINUTES : [...MINUTES, m].sort();
  const pick = (nh:string, nm:string) => onChange(nh + ':' + nm);
  return <span className="time-field">
    <input aria-label={label} inputMode="numeric" maxLength={5} placeholder="hh:mm" value={value} disabled={disabled}
      onChange={e => { const d = e.target.value.replace(/\D/g, '').slice(0, 4); onChange(d.length > 2 ? d.slice(0, 2) + ':' + d.slice(2) : d); }}/>
    <Popover label={'Escolher horário: ' + label} width={220} className="time-trigger" disabled={disabled} open={open} onOpenChange={setOpen} trigger={<Clock size={14}/>}>
      <div className="time-picker">
        <div className="time-columns">
          <div><small>Hora</small>{HOURS.map(v => <button type="button" key={v} aria-pressed={v === h} onClick={() => pick(v, m)}>{v}</button>)}</div>
          <div><small>Minuto</small>{minutes.map(v => <button type="button" key={v} aria-pressed={v === m} onClick={() => pick(h, v)}>{v}</button>)}</div>
        </div>
        <footer>
          <button type="button" onClick={() => { onChange(''); setOpen(false); }}>Limpar</button>
          <button type="button" className="primary" onClick={() => setOpen(false)}>Concluir</button>
        </footer>
      </div>
    </Popover>
  </span>;
}

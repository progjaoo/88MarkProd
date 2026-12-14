import DatePicker from './DatePicker';
import TimePicker from './TimePicker';
import {localDateTime} from '../lib/api';
export default function PostingDate({value,onChange,disabled,dateLabel='Data da postagem',timeLabel='Horário'}:{value:string;onChange:(value:string)=>void;disabled:boolean;dateLabel?:string;timeLabel?:string}){
 const local=localDateTime(value||''),date=local.slice(0,10),time=local.slice(11,16)||'12:00';
 const update=(day:string,hour:string)=>onChange(day?new Date(`${day}T${hour||'12:00'}:00-03:00`).toISOString():'');
 return <div className="ref-two-fields"><label>{dateLabel}<DatePicker label={dateLabel} value={date} onChange={day=>update(day,time)} disabled={disabled}/></label><label>{timeLabel}<TimePicker label={timeLabel} value={time} disabled={disabled||!date} onChange={t=>update(date,t)}/></label></div>;
}

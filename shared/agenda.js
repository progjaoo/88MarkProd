// Calendar dates are interpreted in the agency's explicit São Paulo timezone.
export const agendaDay = value => value?.length===10 ? value : new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(value));
export const agendaTime = value => new Intl.DateTimeFormat('en-GB',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(value));
export const dateKey = d => `${d.getUTCFullYear()}-${String(d.getUTCMonth()+1).padStart(2,'0')}-${String(d.getUTCDate()).padStart(2,'0')}`;
export const addDays = (day,n) => dateKey(new Date(Date.parse(day+'T12:00:00Z')+n*86400000));
export function monthDays(day){const d=new Date(day+'T12:00:00Z'),first=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1,12)),last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0,12));const start=addDays(dateKey(first),-first.getUTCDay());return Array.from({length:Math.ceil((last.getUTCDate()+first.getUTCDay())/7)*7},(_,i)=>addDays(start,i));}
export function occurrence(event,day){
 if(!event.startAt||!event.endAt||event.status==='Cancelada')return null;
 const first=agendaDay(event.startAt),end=agendaDay(event.endAt);let instance=first;
 if(['Semanal','Mensal'].includes(event.recurrence)&&day>=first&&event.repeatUntil){
  if(event.recurrence==='Semanal'){const offset=Math.floor((Date.parse(day+'T12:00Z')-Date.parse(first+'T12:00Z'))/604800000);instance=addDays(first,offset*7);}
  else {const a=new Date(first+'T12:00Z'),b=new Date(day+'T12:00Z');const candidate=new Date(Date.UTC(b.getUTCFullYear(),b.getUTCMonth(),a.getUTCDate(),12));instance=candidate.getUTCMonth()===b.getUTCMonth()?dateKey(candidate):'';}
  if(!instance||instance>event.repeatUntil)return null;
 }
 const duration=Date.parse(event.endAt)-Date.parse(event.startAt);const startAt=instance===first?event.startAt:`${instance}T${agendaTime(event.startAt)}:00-03:00`;const endAt=new Date(Date.parse(startAt)+duration).toISOString();
 return day>=instance&&day<=agendaDay(new Date(Date.parse(endAt)-1).toISOString())?{startAt,endAt,day,first,end}:null;
}
const editorialDates = {
 Nacional: [
  ['01-01', 'Ano Novo'], ['04-21', 'Tiradentes'], ['05-01', 'Dia do Trabalho'],
  ['06-24', 'São João'], ['08-22', 'Dia do Folclore'], ['09-07', 'Independência do Brasil'],
  ['09-21', 'Dia da Árvore'], ['10-01', 'Outubro Rosa', 'Campanha de conscientização sobre o câncer de mama.'],
  ['10-15', 'Dia dos Professores'], ['11-01', 'Novembro Azul', 'Campanha de conscientização sobre a saúde do homem.'],
  ['11-02', 'Dia de Finados'], ['11-15', 'Proclamação da República'], ['11-19', 'Dia da Bandeira'],
  ['11-20', 'Dia da Consciência Negra'], ['12-25', 'Natal']
 ],
 Internacional: [
  ['01-24', 'Dia Internacional da Educação'], ['02-04', 'Dia Mundial do Câncer'],
  ['03-08', 'Dia Internacional da Mulher'], ['03-22', 'Dia Mundial da Água'],
  ['04-07', 'Dia Mundial da Saúde'], ['04-22', 'Dia da Terra'], ['05-17', 'Dia Mundial da Internet'],
  ['06-05', 'Dia Mundial do Meio Ambiente'], ['07-17', 'Dia Mundial do Emoji'],
  ['08-12', 'Dia Internacional da Juventude'], ['09-08', 'Dia Internacional da Alfabetização'],
  ['10-10', 'Dia Mundial da Saúde Mental'], ['11-25', 'Dia Internacional pela Eliminação da Violência contra a Mulher'],
  ['12-01', 'Dia Mundial de Luta contra a Aids'], ['12-03', 'Dia Internacional da Pessoa com Deficiência'],
  ['12-10', 'Dia dos Direitos Humanos']
 ],
 Comercial: [
  ['03-15', 'Dia do Consumidor'], ['06-12', 'Dia dos Namorados'], ['09-15', 'Dia do Cliente'],
  ['10-12', 'Dia das Crianças'], ['11-11', 'Dia dos Solteiros (Singles Day)'],
  ['12-24', 'Véspera de Natal'], ['12-31', 'Véspera de Ano Novo']
 ]
};

function nthWeekday(year, month, weekday, nth) {
 const first = new Date(Date.UTC(year, month, 1, 12));
 return dateKey(new Date(Date.UTC(year, month, 1 + (weekday - first.getUTCDay() + 7) % 7 + (nth - 1) * 7, 12)));
}

// Gregorian Easter (Meeus/Jones/Butcher). Relative dates follow the same year.
function easterDate(year) {
 const cycle = year % 19;
 const century = Math.floor(year / 100);
 const remainder = year % 100;
 const correction = Math.floor((century - Math.floor((century + 8) / 25) + 1) / 3);
 const moon = (19 * cycle + century - Math.floor(century / 4) - correction + 15) % 30;
 const weekday = (32 + 2 * (century % 4) + 2 * Math.floor(remainder / 4) - moon - remainder % 4) % 7;
 const adjustment = Math.floor((cycle + 11 * moon + 22 * weekday) / 451);
 const offset = moon + weekday - 7 * adjustment + 114;
 return dateKey(new Date(Date.UTC(year, Math.floor(offset / 31) - 1, offset % 31 + 1, 12)));
}

export function commemorativeDates(year) {
 const thanksgiving = nthWeekday(year, 10, 4, 4);
 const easter = easterDate(year);
 const fixed = Object.entries(editorialDates).flatMap(([category, entries]) =>
  entries.map(([date, title, notes]) => ({date: `${year}-${date}`, title, category, notes})));
 return [...fixed,
  {date: addDays(easter, -47), title: 'Carnaval', category: 'Nacional'},
  {date: addDays(easter, -2), title: 'Sexta-feira Santa', category: 'Nacional'},
  {date: easter, title: 'Páscoa', category: 'Nacional'},
  {date: addDays(easter, 60), title: 'Corpus Christi', category: 'Nacional'},
  {date: nthWeekday(year, 4, 0, 2), title: 'Dia das Mães', category: 'Comercial'},
  {date: nthWeekday(year, 7, 0, 2), title: 'Dia dos Pais', category: 'Comercial'},
  {date: thanksgiving, title: 'Ação de Graças (EUA)', category: 'Internacional'},
  {date: addDays(thanksgiving, 1), title: 'Black Friday', category: 'Comercial'},
  {date: addDays(thanksgiving, 4), title: 'Cyber Monday', category: 'Comercial'}
 ].sort((a, b) => a.date.localeCompare(b.date));
}

export const specialDateRepeats = [
 {value: 'Nenhuma', label: 'Uma vez'},
 {value: 'Semanal', label: 'Toda semana'},
 {value: 'Mensal', label: 'Todo mês'},
 {value: 'Anual', label: 'Todo ano'}
];

export function occursSpecialDate(record, day) {
 if (!record.date || day < record.date || (record.repeatUntil && day > record.repeatUntil)) return false;
 if (day === record.date) return true;
 if (record.repeat === 'Semanal') {
  return (Date.parse(day + 'T12:00Z') - Date.parse(record.date + 'T12:00Z')) % 604800000 === 0;
 }
 if (record.repeat === 'Mensal') return day.slice(-2) === record.date.slice(-2);
 if (record.repeat === 'Anual') return day.slice(5) === record.date.slice(5);
 return false;
}

export function datesForDays(days, records = []) {
 const visible = new Set(days);
 const years = [...new Set(days.map(day => Number(day.slice(0, 4))))];
 const editorial = years.flatMap(commemorativeDates).filter(item => visible.has(item.date));
 const custom = records.flatMap(record => days.filter(day => occursSpecialDate(record, day))
  .map(date => ({date, title: record.title, notes: record.notes, category: 'Da agência', record})));
 return [...editorial, ...custom].sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title, 'pt-BR'));
}

export function specialDateOccurrenceKey(item) {
 return [item.date,item.record?.id||item.category+':'+item.title].join(':');
}

export function agendaScopeFromSearch(params) {
 return params.get('escopo') === 'pessoal' ? 'pessoal' : 'agencia';
}

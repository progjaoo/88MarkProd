export const DATE_INPUT_PATTERN = '[0-9]{2}/[0-9]{2}/[0-9]{4}';

export function formatDateInput(value) {
  const text = String(value ?? '').trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;

  const digits = text.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

export function parseDateInput(value) {
  const text = String(value ?? '').trim();
  if (!text) return '';

  const parts = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  const day = Number(parts?.[1] || iso?.[3]);
  const month = Number(parts?.[2] || iso?.[2]);
  const year = Number(parts?.[3] || iso?.[1]);
  if (!parts && !iso) return null;

  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (year < 1 || year > 9999 || month < 1 || month > 12 || day < 1 || day > daysInMonth[month - 1]) return null;
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function shiftMonth(year, monthIndex, delta) {
  const date = new Date(year, monthIndex + delta, 1, 12);
  return {year: date.getFullYear(), monthIndex: date.getMonth()};
}

export function dateInputCaretPosition(formatted, digitsBeforeCaret) {  if (digitsBeforeCaret <= 0) return 0;
  let digits = 0;
  for (let index = 0; index < formatted.length; index += 1) {
    if (/\d/.test(formatted[index])) digits += 1;
    if (digits >= digitsBeforeCaret) return index + 1;
  }
  return formatted.length;
}

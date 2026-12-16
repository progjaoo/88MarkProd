// Máscara de dinheiro baseada em centavos. O estado guarda número em reais.
export const moneyDigits = (value = '') => String(value).replace(/\D/g, '').slice(0, 11);

export function formatMoneyInput(value = '') {
  const d = moneyDigits(value);
  if (!d) return '';
  const cents = d.padStart(3, '0');
  const int = cents.slice(0, -2).replace(/^0+(?=\d)/, '');
  const dec = cents.slice(-2);
  return int.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + dec;
}

export function parseMoneyInput(value = '') {
  const d = moneyDigits(value);
  if (!d) return undefined;
  return Number(d) / 100;
}

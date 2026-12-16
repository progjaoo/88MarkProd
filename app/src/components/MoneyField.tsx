import {formatMoneyInput, moneyDigits, parseMoneyInput} from '../../../shared/money.js';

export default function MoneyField({label, value, onChange, disabled = false}:{label:string;value:number|undefined;onChange:(value:number|undefined)=>void;disabled?:boolean}) {
  const display = value === undefined ? '' : formatMoneyInput(String(Math.round(value * 100)));
  return <span className="money-field">
    <span aria-hidden="true">R$</span>
    <input aria-label={label} inputMode="numeric" value={display} disabled={disabled} placeholder="0,00"
      onChange={e => onChange(parseMoneyInput(moneyDigits(e.target.value)))}/>
  </span>;
}

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {moneyDigits, formatMoneyInput, parseMoneyInput} from '../shared/money.js';

test('moneyDigits guarda só números', () => {
  assert.equal(moneyDigits('R$ 1.234,56'), '123456');
  assert.equal(moneyDigits(''), '');
});

test('formatMoneyInput formata centavos e limita o inteiro', () => {
  assert.equal(formatMoneyInput('123456'), '1.234,56');
  assert.equal(formatMoneyInput('5'), '0,05');
  assert.equal(formatMoneyInput('0'), '0,00');
  assert.equal(formatMoneyInput('999999999999999'), '999.999.999,99');
});

test('parseMoneyInput devolve número', () => {
  assert.equal(parseMoneyInput('1.234,56'), 1234.56);
  assert.equal(parseMoneyInput(''), undefined);
});

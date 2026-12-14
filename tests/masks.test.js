import {test} from 'node:test';
import assert from 'node:assert/strict';
import {onlyDigits, formatPhoneBR, formatDocument, formatCep} from '../shared/masks.js';

test('onlyDigits remove tudo que não é número', () => {
  assert.equal(onlyDigits('(11) 98765-4321'), '11987654321');
  assert.equal(onlyDigits('12.345.678/0001-99'), '12345678000199');
  assert.equal(onlyDigits(''), '');
});

test('formatPhoneBR cobre fixo e celular e é progressivo', () => {
  assert.equal(formatPhoneBR('11987654321'), '(11) 98765-4321');
  assert.equal(formatPhoneBR('1133334444'), '(11) 3333-4444');
  assert.equal(formatPhoneBR('11'), '(11');
  assert.equal(formatPhoneBR('1198'), '(11) 98');
  assert.equal(formatPhoneBR('(11) 98765-4321'), '(11) 98765-4321');
});

test('formatDocument alterna entre CPF e CNPJ', () => {
  assert.equal(formatDocument('12345678901'), '123.456.789-01');
  assert.equal(formatDocument('12345678000199'), '12.345.678/0001-99');
  assert.equal(formatDocument('1234'), '123.4');
  assert.equal(formatDocument('123456'), '123.456');
});

test('formatCep aplica hífen após o quinto dígito', () => {
  assert.equal(formatCep('01310100'), '01310-100');
  assert.equal(formatCep('01310'), '01310');
  assert.equal(formatCep('013101'), '01310-1');
});

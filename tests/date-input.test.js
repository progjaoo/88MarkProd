import assert from 'node:assert/strict';
import test from 'node:test';

const dateInput = await import('../shared/dateInput.js').catch(() => ({}));

test('formats date digits as dd/mm/yyyy while preserving a pasted ISO date',()=>{
 assert.equal(dateInput.formatDateInput('01012027'),'01/01/2027');
 assert.equal(dateInput.formatDateInput('2027-01-02'),'02/01/2027');
 assert.equal(dateInput.formatDateInput('0101202799'),'01/01/2027');
});

test('converts only valid calendar dates to the API ISO format',()=>{
 assert.equal(dateInput.parseDateInput('29/02/2024'),'2024-02-29');
 assert.equal(dateInput.parseDateInput('31/12/2027'),'2027-12-31');
 assert.equal(dateInput.parseDateInput('29/02/2025'),null);
 assert.equal(dateInput.parseDateInput('31/04/2027'),null);
 assert.equal(dateInput.parseDateInput(''),'');
});

test('exposes an HTML pattern that accepts the complete Brazilian date mask',()=>{
 assert.equal(dateInput.DATE_INPUT_PATTERN,'[0-9]{2}/[0-9]{2}/[0-9]{4}');
});

test('places the caret after the same number of date digits after formatting',()=>{
 const formatted=dateInput.formatDateInput('01012027');
 assert.equal(dateInput.dateInputCaretPosition(formatted,2),2);
 assert.equal(dateInput.dateInputCaretPosition(formatted,4),5);
 assert.equal(dateInput.dateInputCaretPosition(formatted,8),10);
});

test('navega meses e anos sem gerar datas inválidas',()=>{
 assert.deepEqual(dateInput.shiftMonth?.(2026,11,1),{year:2027,monthIndex:0});
 assert.deepEqual(dateInput.shiftMonth?.(2026,0,-1),{year:2025,monthIndex:11});
 assert.deepEqual(dateInput.shiftMonth?.(2026,11,12),{year:2027,monthIndex:11});
 assert.deepEqual(dateInput.shiftMonth?.(2026,0,-12),{year:2025,monthIndex:0});
});

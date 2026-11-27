import {test} from 'node:test';
import assert from 'node:assert/strict';
import {proposalSchedule} from '../shared/proposalPayments.js';
test('gerador preserva centavos, desconta entrada e mantém dia-base entre meses',()=>{
 const rows=proposalSchedule(100,10,3,'2026-01-31');assert.deepEqual(rows.map(x=>x.dueDate),['2026-01-31','2026-02-28','2026-03-31']);assert.equal(rows.reduce((n,x)=>n+Math.round(x.amount*100),1000),10000);
 assert.equal(proposalSchedule(10.01,0,3,'2026-11-11').reduce((n,x)=>n+Math.round(x.amount*100),0),1001);
});
test('gerador rejeita entrada maior que total, quantidade fracionária e data impossível',()=>{
 assert.throws(()=>proposalSchedule(10,11,2,'2026-01-31'));assert.throws(()=>proposalSchedule(10,0,2.5,'2026-01-31'));assert.throws(()=>proposalSchedule(10,0,2,'2026-02-31'));
});

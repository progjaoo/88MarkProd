import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validate} from '../server/validation.js';
const base={title:'Proposta fictícia',status:'Rascunho',items:[{title:'Serviço',quantity:1,price:10.01}]};
test('cronograma comercial preserva soma em centavos e entrada faz parte do total',()=>{
 const out=validate('proposals',{...base,setupFee:.01,installments:2,paymentSchedule:[{dueDate:'2026-12-01',amount:5},{dueDate:'2027-01-01',amount:5}]});
 assert.equal(out.setupFee,.01);assert.equal(out.paymentSchedule.length,2);
 assert.throws(()=>validate('proposals',{...base,setupFee:11}));
 assert.throws(()=>validate('proposals',{...base,installments:1.5}));
 assert.throws(()=>validate('proposals',{...base,installments:2,paymentSchedule:[{dueDate:'2026-12-01',amount:10.01}]}));
 assert.throws(()=>validate('proposals',{...base,paymentSchedule:[{dueDate:'2026-12-01',amount:10}]}));
 assert.throws(()=>validate('proposals',{...base,paymentSchedule:[{dueDate:'2026-13-01',amount:10.01}]}));
});

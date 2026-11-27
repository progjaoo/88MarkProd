import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseCsv} from '../shared/csv.js';
test('CSV preserva delimitador, aspas e quebras dentro de campos',()=>{
 const rows=parseCsv('\uFEFFnome;email;observação\r\n"Agência; teste";teste@example.test;"Linha 1\nLinha ""2"""');
 assert.deepEqual(rows,[{nome:'Agência; teste',email:'teste@example.test',observacao:'Linha 1\nLinha "2"'}]);
});
test('CSV detecta vírgula e rejeita linhas inconsistentes',()=>{
 assert.equal(parseCsv('nome,email\nTeste,a@example.test')[0].nome,'Teste');
 assert.throws(()=>parseCsv('nome;email\nTeste;a@example.test;extra'));
 assert.throws(()=>parseCsv('nome;email\n"Sem fechamento;a@example.test'));
});

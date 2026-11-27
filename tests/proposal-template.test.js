import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fillProposalTemplate} from '../shared/proposalTemplate.js';
test('aplicar modelo nunca copia notas internas para o texto público e escapa conteúdo',()=>{
 const proposal={notes:'NOTA INTERNA SECRETA',observations:'Condição pública <teste>',contact:'Contato'};
 const text=fillProposalTemplate('<h1>{{Cliente}}</h1><p>{{Resumo}}</p>',proposal,{client:'Marca & Filhos'});
 assert.equal(text,'<h1>Marca &amp; Filhos</h1><p>Condição pública &lt;teste&gt;</p>');
 assert.ok(!text.includes(proposal.notes));
 assert.equal(fillProposalTemplate('<p>{{Resumo}}</p>',{notes:'NÃO PUBLICAR'}),'<p></p>');
});

test('variáveis do editor de modelos preenchem título e número sem interpretar HTML do usuário',()=>{
 const result=fillProposalTemplate('<h1>{{Título da proposta}}</h1><p>{{Número da proposta}}</p>',{title:'Oferta <fictícia>',number:'1234 & QA'});
 assert.equal(result,'<h1>Oferta &lt;fictícia&gt;</h1><p>1234 &amp; QA</p>');
 assert.equal(fillProposalTemplate('{{Campo desconhecido}}',{}),'{{Campo desconhecido}}');
});

 test('modelo compõe cabeçalho e rodapé preservando modelos anteriores e omitindo notas internas',async()=>{const {composeProposalTemplate}=await import('../shared/proposalTemplate.js');assert.equal(composeProposalTemplate({content:'Corpo'}),'Corpo');assert.equal(composeProposalTemplate({headerContent:'Topo',content:'Corpo',footerContent:'Fim',notes:'Privado'}),'Topo<hr>Corpo<hr>Fim');});

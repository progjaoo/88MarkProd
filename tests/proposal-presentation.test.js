import {test} from 'node:test';
import assert from 'node:assert/strict';
import {matchesProposalMetric as match} from '../shared/proposalPresentation.js';
test('indicadores de propostas distinguem rascunhos de negociação e envio',()=>{assert.equal(match({status:'Rascunho'},'Em andamento','2026-11-14'),false);assert.equal(match({status:'Em andamento'},'Em andamento','2026-11-14'),true);assert.equal(match({status:'Enviada'},'Enviadas','2026-11-14'),true);});
test('vencimento considera propostas abertas e datas sem horário',()=>{assert.equal(match({status:'Em andamento',expiresAt:'2026-11-13'},'Vencidas','2026-11-14'),true);assert.equal(match({status:'Aceita',expiresAt:'2026-11-13'},'Vencidas','2026-11-14'),false);assert.equal(match({status:'Enviada',expiresAt:'2026-11-21'},'Vencem em 7 dias','2026-11-14'),true);assert.equal(match({status:'Rascunho',expiresAt:'2026-11-20'},'Vencem em 7 dias','2026-11-14'),false);});

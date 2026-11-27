import {test} from 'node:test';
import assert from 'node:assert/strict';
import {onboardingSeed,onboardingStepDeadline} from '../shared/onboardingDefaults.js';
test('jornada padrão distribui prazos por passo através de meses e ano',()=>{
 const list=onboardingSeed(['Atendimento','Configuração no sistema','Social Media']);
 assert.equal(onboardingStepDeadline(list[0],'2026-11-17','2026-12-17'),'2026-11-22');
 assert.equal(onboardingStepDeadline(list[1],'2026-11-17','2026-12-17'),'2026-11-20');
 assert.equal(onboardingStepDeadline(list.find(s=>s.source==='portalAccess'),'2026-11-17','2026-12-17'),'2026-12-01');
 assert.equal(onboardingStepDeadline(list.find(s=>s.source==='postApproval'),'2026-12-20'),'2027-01-09');
});
test('meta curta limita prazo sugerido e passo personalizado mantém meta',()=>{
 const step=onboardingSeed(['Atendimento'])[0];
 assert.equal(onboardingStepDeadline(step,'2026-11-17','2026-11-19'),'2026-11-19');
 assert.equal(onboardingStepDeadline({title:'Passo exclusivo',sector:'Customizado'},'2026-11-17','2026-12-17'),'2026-12-17');
 assert.equal(onboardingStepDeadline({title:'Passo exclusivo',sector:'Customizado'},'2026-11-17'),'');
});

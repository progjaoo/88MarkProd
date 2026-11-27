import {test} from 'node:test';
import assert from 'node:assert/strict';
import {portalPasswordReturn} from '../shared/portalPasswordReturn.js';
test('retorno da confirmação aceita só áreas locais protegidas conhecidas',()=>{
 for(const path of ['/portal/faturas','/portal/servicos','/portal/acessos','/portal/credenciais'])assert.equal(portalPasswordReturn(path),path);
 for(const path of [null,undefined,'https://example.test','//example.test','/app/configuracoes','/portal/../app','/portal/faturas?next=https://example.test','javascript:alert(1)'])assert.equal(portalPasswordReturn(path),'/portal/conta');
});

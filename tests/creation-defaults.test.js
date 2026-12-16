import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeCreationDefaults,resolveCreationPeople,mergeCreationPeople} from '../shared/creationDefaults.js';

test('normaliza configuracao antiga e atual de responsaveis padrao',()=>{
 assert.deepEqual(normalizeCreationDefaults(undefined).ownerIds,['@creator']);
 assert.deepEqual(normalizeCreationDefaults({ownerId:'@creator'}).ownerIds,['@creator']);
 assert.deepEqual(normalizeCreationDefaults({ownerId:'@none'}).ownerIds,[]);
 assert.deepEqual(normalizeCreationDefaults({ownerId:'user-a'}).ownerIds,['user-a']);
 assert.deepEqual(normalizeCreationDefaults({ownerIds:['@creator','user-a','user-a']}).ownerIds,['@creator','user-a']);
});

test('resolve multiplos responsaveis ativos e mescla com os escolhidos no formulario',()=>{
 assert.deepEqual(resolveCreationPeople(['@creator','user-a','inactive'],'creator',['creator','user-a']),['creator','user-a']);
 assert.deepEqual(mergeCreationPeople(['user-b','user-a'],['creator','user-a']),['user-b','user-a','creator']);
});

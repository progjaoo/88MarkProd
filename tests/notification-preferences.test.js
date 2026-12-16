import test from 'node:test';
import assert from 'node:assert/strict';
import {notificationGroups,notificationKeys} from '../shared/notificationPreferences.js';

test('preferencia de responsavel padrao em criacoes existe e vem ligada',()=>{
 const item=notificationGroups.flatMap(group=>group.items).find(item=>item[0]==='create.self_assign');
 assert.ok(item);
 assert.equal(item[2],true);
 assert.ok(notificationKeys.includes('create.self_assign'));
});

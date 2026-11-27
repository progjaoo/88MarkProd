import test from 'node:test';
import assert from 'node:assert/strict';
import {portalCalendarPosts,portalCalendarRange,portalPostDay} from '../shared/portalCalendar.js';
test('portal calendar keeps undated posts, latest revisions and separates stories',()=>{
 const posts=[{id:'old',taskId:'post',round:1,snapshot:{kind:'Post',title:'Peça',scheduledAt:'2026-11-12T10:00:00Z'}},{id:'new',taskId:'post',round:2,snapshot:{kind:'Post',title:'Peça'}},{id:'story',taskId:'story',round:1,snapshot:{kind:'Post',format:'Stories',title:'Sequência'}},{id:'demand',snapshot:{kind:'Demanda',title:'Briefing'}}];
 assert.deepEqual(portalCalendarPosts(posts).map(p=>[p.id,p.date]),[['new','']]);assert.deepEqual(portalCalendarPosts(posts,true).map(p=>p.id),['story']);assert.equal(portalPostDay('2026-11-15T01:30:00Z'),'2026-11-14');assert.equal(portalPostDay('invalid'),'');
});
test('portal month and week navigation handles year transitions and invalid dates',()=>{
 const month=portalCalendarRange({today:'2026-11-14',month:'2026-12'});assert.equal(month.start,'2026-12-01');assert.equal(month.end,'2026-12-31');assert.deepEqual(month.next,{mes:'2027-01'});assert.equal(month.days.length%7,0);
 const week=portalCalendarRange({today:'2026-11-14',week:'2027-01-01',view:'semana'});assert.equal(week.start,'2026-12-27');assert.equal(week.end,'2027-01-02');assert.equal(week.days.length,7);assert.deepEqual(week.next,{semana:'2027-01-03'});
 const invalid=portalCalendarRange({today:'2026-11-14',month:'2026-13',week:'2026-02-30',view:'invalid'});assert.equal(invalid.month,'2026-11');assert.equal(invalid.view,'mes');
});

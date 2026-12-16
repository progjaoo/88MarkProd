import {runTimedPowerUps} from './powerUps.js';
import {saveRecord} from './records.js';
import {pool,transaction} from './db.js';
import {closeRewardDay} from './rewards.js';
import {runAutomations} from './workflows.js';
import {runCadences} from './cadences.js';
import {generateOpenEndedSeries} from './finance.js';
import {cleanAbandonedUploads} from './blobStorage.js';
import {recoverOverdueSocialTargets,syncSocialSchedules} from './socialSchedules.js';
import {refreshInstagramTokens} from './socialInstagram.js';

export async function runDailyMaintenance(){
 const admin=(await pool.query("SELECT * FROM users WHERE active AND role='admin' ORDER BY created_at LIMIT 1")).rows[0];
 if(!admin)return {skipped:true,reason:'no-admin'};
 const result={completed:[],errors:[]};
 const jobs=[
  ['social-schedule-outbox',()=>syncSocialSchedules()],
  ['social-publishing-recovery',()=>recoverOverdueSocialTargets()],
  ['instagram-tokens',()=>refreshInstagramTokens()],
  ['upload-cleanup',()=>cleanAbandonedUploads()],
  ['rewards',()=>closeRewardDay()],
  ['finance-series',()=>generateOpenEndedSeries(admin)],
  ['social-token-cleanup',()=>pool.query('DELETE FROM social_media_tokens WHERE expires_at<=now()')],
  ['social-event-cleanup',()=>pool.query("DELETE FROM social_events WHERE received_at<now()-interval '90 days'")]
 ];
 for(const [name,job] of jobs){try{await job();result.completed.push(name);}catch(error){console.error('Tarefa '+name+':',error.message);result.errors.push(name);}}
 if(result.errors.length)throw new Error(`Falha nas tarefas diárias: ${result.errors.join(', ')}`);
 return result;
}

export async function runRulesCheck(){
 const admin=(await pool.query("SELECT * FROM users WHERE active AND role='admin' ORDER BY created_at LIMIT 1")).rows[0];
 if(!admin)return {skipped:true,reason:'no-admin'};
 const result={completed:[],errors:[]};
 for(const [name,job] of [['automations',()=>runAutomations(admin)],['cadences',()=>runCadences(admin)],['power-ups',()=>transaction(db=>runTimedPowerUps(db,admin,saveRecord))]]){
  try{await job();result.completed.push(name);}catch(error){console.error('Tarefa '+name+':',error.message);result.errors.push(name);}
 }
 if(result.errors.length)throw new Error(`Falha nas regras periódicas: ${result.errors.join(', ')}`);
 return result;
}

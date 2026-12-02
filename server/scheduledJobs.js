import {runTimedPowerUps} from './powerUps.js';
import {saveRecord} from './records.js';
import {transaction} from './db.js';
import {closeRewardDay} from './rewards.js';
import {runAutomations} from './workflows.js';
import {runCadences} from './cadences.js';
import {generateOpenEndedSeries} from './finance.js';
import {cleanAbandonedUploads} from './blobStorage.js';
import {runSocialPublications} from './socialPublishing.js';
import {runSocialMetrics} from './socialInsights.js';
import {refreshInstagramTokens} from './socialInstagram.js';

export async function runScheduledJobs(){
  const result=await runLockedJobs();
  // Fora da transação acima: falam com a Meta, podem demorar e cada destino tem a própria trava.
  for(const [name,job] of [['social-publications',()=>runSocialPublications({budgetMs:25000})],['social-metrics',()=>runSocialMetrics()],['instagram-tokens',()=>refreshInstagramTokens()]]){
    try{await job();result.completed?.push(name);}
    catch(error){console.error('Tarefa '+name+':',error.message);(result.errors||=[]).push(name);}
  }
  return result;
}
async function runLockedJobs(){
  // Transaction-scoped lock works with Neon's transaction pooler too.
  return transaction(async db=>{
    // 884499 belongs to runAutomations; the outer scheduler must use its own lock.
    const {rows}=await db.query('SELECT pg_try_advisory_xact_lock(884498) AS locked');
    if(!rows[0].locked)return {skipped:true,reason:'already-running'};
    const admin=(await db.query("SELECT * FROM users WHERE active AND role='admin' ORDER BY created_at LIMIT 1")).rows[0];
    if(!admin)return {skipped:true,reason:'no-admin'};
    const completed=[],errors=[];
    for(const [name,job] of [
      ['rewards',()=>closeRewardDay()],['automations',()=>runAutomations(admin)],
      ['cadences',()=>runCadences(admin)],['finance-series',()=>generateOpenEndedSeries(admin)],
      ['blob-cleanup',()=>cleanAbandonedUploads()],['power-ups',()=>runTimedPowerUps(db,admin,saveRecord)]
    ]){
      try{await job();completed.push(name);}
      catch(error){console.error('Tarefa '+name+':',error.message);errors.push(name);}
    }
    return {completed,errors};
  });
}

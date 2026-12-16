import {handleCallback} from '@vercel/queue';
import {runRulesCheck} from '../../server/scheduledJobs.js';

export const POST=handleCallback(async()=>{await runRulesCheck();});

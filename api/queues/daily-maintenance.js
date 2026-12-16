import {handleCallback} from '@vercel/queue';
import {runDailyMaintenance} from '../../server/scheduledJobs.js';

export const POST=handleCallback(async()=>{await runDailyMaintenance();});

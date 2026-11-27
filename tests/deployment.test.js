import {test} from 'node:test';
import assert from 'node:assert/strict';
import api from '../api/index.js';
import cron from '../api/cron.js';

function response(){return {headers:{},code:0,body:null,setHeader(k,v){this.headers[k]=v;},status(code){this.code=code;return this;},json(body){this.body=body;return this;}};}
test('Function não inicia sem configuração e não expõe detalhes de infraestrutura',async()=>{
  const previous=process.env.DATABASE_URL;delete process.env.DATABASE_URL;
  try{const res=response();await api({headers:{}},res);assert.equal(res.code,503);assert.equal(res.headers['Cache-Control'],'no-store');assert.deepEqual(res.body,{error:'API indisponível. Confira ambiente e migrações.'});}
  finally{if(previous===undefined)delete process.env.DATABASE_URL;else process.env.DATABASE_URL=previous;}
});
test('cron exige segredo e não acessa banco para chamadas não autorizadas',async()=>{
  const previous=process.env.CRON_SECRET;process.env.CRON_SECRET='scheduler-test-only';
  try{for(const authorization of ['', 'Bearer invalid']){const res=response();await cron({method:'GET',headers:{authorization}},res);assert.equal(res.code,401);}}
  finally{if(previous===undefined)delete process.env.CRON_SECRET;else process.env.CRON_SECRET=previous;}
});
test('cron autenticado recusa método de escrita',async()=>{
  const previous=process.env.CRON_SECRET;process.env.CRON_SECRET='scheduler-test-only';
  try{const res=response();await cron({method:'POST',headers:{authorization:'Bearer scheduler-test-only'}},res);assert.equal(res.code,405);}
  finally{if(previous===undefined)delete process.env.CRON_SECRET;else process.env.CRON_SECRET=previous;}
});

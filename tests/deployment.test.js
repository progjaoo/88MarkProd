import {test} from 'node:test';
import assert from 'node:assert/strict';
import api,{handleVercelRequest} from '../api/index.js';
import cron from '../api/cron.js';

function response(){return {headers:{},code:0,body:null,rawBody:null,setHeader(k,v){this.headers[k]=v;},writeHead(code,headers={}){this.code=code;Object.assign(this.headers,headers);return this;},end(body){this.rawBody=body;return this;},status(code){this.code=code;return this;},json(body){this.body=body;return this;}};}
function dispatch(handler,req,res){return new Promise((resolve,reject)=>{const json=res.json.bind(res),end=res.end.bind(res);res.json=body=>{json(body);resolve();return res;};res.end=body=>{end(body);resolve();return res;};Promise.resolve(handler(req,res)).catch(reject);});}
test('Function não inicia sem configuração e não expõe detalhes de infraestrutura',async()=>{
  const previous=process.env.DATABASE_URL;delete process.env.DATABASE_URL;
  try{const res=response();await dispatch(handleVercelRequest,{headers:{}},res);assert.equal(res.code,503);assert.equal(res.headers['Cache-Control'],'no-store');assert.equal(res.headers['Content-Type'],'application/json; charset=utf-8');assert.deepEqual(JSON.parse(res.rawBody),{error:'API indisponível. Confira ambiente e migrações.'});}
  finally{if(previous===undefined)delete process.env.DATABASE_URL;else process.env.DATABASE_URL=previous;}
});
test('Socket.IO da Function usa a rota da API e exige sessão',async()=>{
  const server=api.listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  try{
    const endpoint=`http://127.0.0.1:${server.address().port}/api/socket.io/?EIO=4&transport=polling`;
    const handshake=await fetch(endpoint);
    assert.equal(handshake.status,200);
    const opening=await handshake.text();
    assert.equal(opening[0],'0');
    const {sid}=JSON.parse(opening.slice(1));
    const connect=await fetch(endpoint+'&sid='+encodeURIComponent(sid),{method:'POST',headers:{'content-type':'text/plain;charset=UTF-8'},body:'40'});
    assert.equal(connect.status,200);
    const denied=await fetch(endpoint+'&sid='+encodeURIComponent(sid));
    assert.match(await denied.text(),/unauthorized/i);
  }finally{await new Promise(resolve=>server.close(resolve));}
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

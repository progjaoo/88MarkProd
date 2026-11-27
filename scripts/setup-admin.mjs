for(const name of ['PUBLIC_ORIGIN','SETUP_TOKEN','BOOTSTRAP_NAME','BOOTSTRAP_AGENCY','BOOTSTRAP_EMAIL','BOOTSTRAP_PASSWORD'])
  if(!process.env[name])throw new Error('Defina '+name+' no ambiente local.');
const origin=new URL(process.env.PUBLIC_ORIGIN);
if(origin.protocol!=='https:'&&!['127.0.0.1','localhost'].includes(origin.hostname))throw new Error('Use HTTPS.');
const response=await fetch(new URL('/api/auth/setup',origin),{
  method:'POST',headers:{'Content-Type':'application/json','x-setup-token':process.env.SETUP_TOKEN},
  body:JSON.stringify({name:process.env.BOOTSTRAP_NAME,agency:process.env.BOOTSTRAP_AGENCY,email:process.env.BOOTSTRAP_EMAIL,password:process.env.BOOTSTRAP_PASSWORD})
});
if(!response.ok){console.error('Configuração recusada. HTTP',response.status);process.exitCode=1;}
else console.log('Administrador criado. Remova SETUP_TOKEN do servidor e as variáveis BOOTSTRAP do ambiente local.');

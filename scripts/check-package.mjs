import {readdir,readFile} from 'node:fs/promises';
import {resolve,relative} from 'node:path';
import {spawnSync} from 'node:child_process';
const root=resolve(import.meta.dirname,'..');
const skip=new Set(['node_modules','.git','dist','.vercel']);
const problems=[];let count=0;
const tracked=spawnSync('git',['ls-files','-z'],{cwd:root,encoding:'utf8'});
if(tracked.status===0)for(const name of tracked.stdout.split('\0'))
  if(/(^|\/)\.env(?:\..+)?$/.test(name)&&!name.endsWith('.env.example'))problems.push(name+': ambiente privado versionado');
async function walk(dir){
  for(const entry of await readdir(dir,{withFileTypes:true})){
    if(skip.has(entry.name))continue;
    if(entry.name.startsWith('.env')&&entry.name!=='.env.example')continue; // Local runtime; tracked env checked above.
    const full=resolve(dir,entry.name),name=relative(root,full).replaceAll('\\','/');
    if(entry.isDirectory()){
      if(['uploads','backups','.tmp','reference','capture'].includes(entry.name))problems.push(name+': pasta local proibida');
      await walk(full);continue;
    }
    if(entry.isSymbolicLink()){problems.push(name+': link simbólico inesperado');continue;}
    count++;
    if((entry.name.startsWith('.env')&&entry.name!=='.env.example')||/\.(dump|backup|pem|key|log)$/.test(entry.name))problems.push(name+': artefato privado');
    if(!/\.(js|mjs|ts|tsx|json|md|ya?ml|sql|ps1)$/.test(entry.name))continue;
    const body=await readFile(full,'utf8');
    if(/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/.test(body)||/gh[pousr]_[A-Za-z0-9]{30,}/.test(body)||/postgres(?:ql)?:\/\/[^\s:]+:(?!ci-local-test-only|\$\{)[^\s@]{12,}@/.test(body))problems.push(name+': possível segredo, revisar sem publicar');
  }
}
await walk(root);
for(const name of ['package.json','app/package.json','vercel.json'])JSON.parse(await readFile(resolve(root,name),'utf8'));
if(problems.length){for(const problem of problems)console.error(problem);process.exitCode=1;}
else console.log('Pacote verificado:',count,'arquivos; nenhum artefato privado ou padrão de segredo detectado. Revisão humana continua necessária.');

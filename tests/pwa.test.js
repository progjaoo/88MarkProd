import {test} from 'node:test';
import assert from 'node:assert/strict';
import {isTeamRoute} from '../shared/pwaRoutes.js';
import {installMode} from '../shared/pwaInstall.js';

test('só as telas da equipe são instaláveis',()=>{
  for(const path of ['/app','/app/','/app/clientes','/login'])assert.equal(isTeamRoute(path),true,path);
  for(const path of ['/','/application','/portal','/portal/convite/x','/public/proposals/x','/agendar/x','/privacidade','/convite/x'])assert.equal(isTeamRoute(path),false,path);
});

test('modo de instalação por aparelho',()=>{
  const base={standalone:false,userAgent:'Mozilla/5.0 (Linux; Android 14)',maxTouchPoints:5,hasPrompt:false};
  const iphone='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)';
  const mac='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)';
  assert.equal(installMode({...base,hasPrompt:true}),'prompt');
  assert.equal(installMode({...base,userAgent:iphone}),'ios');
  assert.equal(installMode({...base,userAgent:mac}),'ios'); // iPad se apresenta como Mac
  assert.equal(installMode({...base,userAgent:mac,maxTouchPoints:0}),'unavailable');
  assert.equal(installMode(base),'unavailable');
  assert.equal(installMode({...base,userAgent:iphone,standalone:true}),'installed');
});

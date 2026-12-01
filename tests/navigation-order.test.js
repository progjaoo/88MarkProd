import test from 'node:test';
import assert from 'node:assert/strict';
import {arrangeNav,splitNav,normalizeNavPrefs,isOriginalNav,moveInNav,emptyNavigationPrefs} from '../shared/navigationOrder.js';

const main=['','meu-dia','agenda','demandas','acervo','aprovacoes','social','clientes','tutoriais','propostas','contratos','financeiro','plano-de-midia','mapa-mental','funil','comercial','comunicacao','configuracoes'];
const extras=['projetos','notas','ferramentas'];

test('menu original separa o grupo recolhível a partir de Tutoriais e deixa Configurações fora da lista',()=>{
 const {visible,more}=arrangeNav(emptyNavigationPrefs,main,extras);
 assert.equal(visible[0],'');assert.ok(!visible.includes('configuracoes'));
 assert.deepEqual(splitNav(visible).top,['','meu-dia','agenda','demandas','acervo','aprovacoes','social','clientes']);
 assert.equal(splitNav(visible).group[0],'tutoriais');assert.deepEqual(more,extras);
 assert.ok(isOriginalNav(emptyNavigationPrefs,main,extras));
});

test('preferência antiga sem Início, Tutoriais e Configurações não joga essas áreas para o fim (print 14)',()=>{
 const legacy={order:['meu-dia','comunicacao','agenda','demandas','acervo','aprovacoes','social','clientes','propostas','contratos','financeiro','plano-de-midia','mapa-mental','funil','comercial'],hidden:[]};
 const {visible}=arrangeNav(legacy,main,extras);
 assert.equal(visible[0],'');
 assert.equal(visible.indexOf('tutoriais'),visible.indexOf('clientes')+1);
 assert.ok(visible.indexOf('comunicacao')<visible.indexOf('tutoriais'),'Comunicação movida para cima fica no grupo fixo');
 assert.equal(new Set(visible).size,visible.length);
});

test('Início e Tutoriais não vão para Mais áreas; áreas extras só aparecem quando trazidas',()=>{
 const {visible,more}=arrangeNav({order:[],hidden:['','tutoriais','social'],shown:['notas']},main,extras);
 assert.ok(visible.includes('')&&visible.includes('tutoriais')&&visible.includes('notas'));
 assert.deepEqual(more,['social','projetos','ferramentas']);
 const saved=normalizeNavPrefs({collapsed:false,order:[],hidden:['','social','https://x'],shown:['notas','desconhecida']},main,extras);
 assert.deepEqual(saved.hidden,['social']);assert.deepEqual(saved.shown,['notas']);
});

test('nada passa à frente de Início e cruzar Tutoriais muda o grupo',()=>{
 const {visible}=arrangeNav(emptyNavigationPrefs,main,extras);
 assert.deepEqual(moveInNav(visible,1,0),visible);
 const com=visible.indexOf('comunicacao'),tut=visible.indexOf('tutoriais');
 const moved=moveInNav(visible,com,tut);
 assert.ok(splitNav(moved).top.includes('comunicacao'));
 assert.ok(!isOriginalNav({...emptyNavigationPrefs,order:moved},main,extras));
});

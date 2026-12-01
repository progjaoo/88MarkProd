import test from 'node:test';
import assert from 'node:assert/strict';
import {layoutMindMap,rootOf,childrenOf,addChild,addSibling,removeTopic,reparent,bounds,descendants} from '../shared/mindMapLayout.js';
import {buildMindMap,buildFunnel,mindMapTemplates,funnelTemplates} from '../shared/canvasTemplates.js';
import {funnelElements,funnelGroups,searchFunnelElements} from '../shared/funnelElements.js';

let n=0;const id=()=>`00000000-0000-4000-8000-${String(++n).padStart(12,'0')}`;
const overlap=(a,b)=>Math.abs(a.x-b.x)<(a.w+b.w)/2&&Math.abs(a.y-b.y)<(a.h+b.h)/2;

test('modelo de mapa gera árvore ligada à raiz e layout radial sem sobreposição',()=>{
 const {nodes}=buildMindMap('Planejamento de campanha','Campanha QA',id);
 assert.equal(nodes.length,20);const root=rootOf(nodes);assert.equal(root.text,'Campanha QA');
 assert.equal(childrenOf(nodes,root.id).length,6);
 const {boxes,links}=layoutMindMap(nodes);assert.equal(boxes.size,20);assert.equal(links.length,19);
 const kids=childrenOf(nodes,root.id).map(k=>boxes.get(k.id));
 assert.equal(kids.filter(k=>k.side===1).length,3);assert.equal(kids.filter(k=>k.side===-1).length,3);
 const list=[...boxes.values()];for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++)assert.ok(!overlap(list[i],list[j]),`tópicos ${i} e ${j} sobrepostos`);
 assert.ok(bounds(boxes).width>300);
 for(const t of mindMapTemplates)assert.ok(buildMindMap(t.name,'X',id).nodes.length>=1);
});

test('adicionar dentro e ao lado, remover com descendentes e reparentar sem ciclo',()=>{
 let {nodes}=buildMindMap('Pilares de conteúdo','Pilares',id);const root=rootOf(nodes);const [educar,inspirar]=childrenOf(nodes,root.id);
 const child=id();nodes=addChild(nodes,educar.id,child,'Novo');assert.equal(childrenOf(nodes,educar.id).at(-1).id,child);
 const sib=id();nodes=addSibling(nodes,educar.id,sib);const order=childrenOf(nodes,root.id).map(c=>c.id);assert.equal(order[1],sib,'irmão entra logo depois');assert.equal(order[2],inspirar.id);
 assert.deepEqual(reparent(nodes,educar.id,child),nodes,'não entra nos próprios descendentes');
 assert.deepEqual(reparent(nodes,root.id,educar.id),nodes,'raiz não muda de lugar');
 const moved=reparent(nodes,inspirar.id,educar.id);assert.equal(moved.find(x=>x.id===inspirar.id).parentId,educar.id);
 const before=descendants(nodes,educar.id).length;const res=removeTopic(nodes,[{from:child,to:inspirar.id}],educar.id);
 assert.equal(res.nodes.length,nodes.length-before-1);assert.equal(res.edges.length,0);
 assert.deepEqual(removeTopic(nodes,[],root.id).nodes,nodes,'raiz não é excluída');
});

test('mapa antigo sem parentId abre com tudo pendurado na raiz',()=>{
 const legacy=[{id:id(),text:'A',x:0,y:0,color:'#e9e8f6'},{id:id(),text:'B',x:10,y:10,color:'#e9e8f6'}];
 assert.equal(childrenOf(legacy,legacy[0].id).length,1);assert.equal(layoutMindMap(legacy).boxes.size,2);
});

test('catálogo do funil tem os seis grupos e modelos usam elementos existentes',()=>{
 const count=g=>funnelElements.filter(e=>e.group===g).length;
 assert.deepEqual(funnelGroups.map(([g])=>count(g)),[26,2,21,6,29,7]);
 assert.equal(new Set(funnelElements.map(e=>e.key)).size,funnelElements.length);
 assert.ok(searchFunnelElements('pagina de vendas').some(e=>e.key==='sales-page'),'busca ignora acento');
 assert.equal(funnelTemplates.length,8);
 for(const t of funnelTemplates){const f=buildFunnel(t.name,id);assert.equal(f.nodes.length,t.steps.length);for(const e of f.edges){assert.ok(f.nodes.some(x=>x.id===e.from)&&f.nodes.some(x=>x.id===e.to));}}
 const web=buildFunnel('Webinar de vendas',id);assert.equal(web.nodes.length,8);assert.equal(web.nodes.find(x=>x.kind==='webinar-page').button,'PARTICIPAR AGORA');
});
test('nomes antigos de modelo de funil viram os novos',async()=>{const {buildFunnel}=await import('../shared/canvasTemplates.js');let i=0;const id=()=>'00000000-0000-4000-8000-'+String(++i).padStart(12,'0');assert.equal(buildFunnel('Captura de leads',id).nodes.length,6);assert.equal(buildFunnel('Jornada completa',id).nodes.length,12);});
test('cor da linha do tópico vale para a ligação que chega nele e para os tópicos de dentro',()=>{
 let n=100;const id=()=>`00000000-0000-4000-8000-${String(++n).padStart(12,'0')}`;
 const {nodes}=buildMindMap('Pilares de conteúdo','Pilares',id);const root=rootOf(nodes);const [educar]=childrenOf(nodes,root.id);
 const styled=nodes.map(x=>x.id===educar.id?{...x,lineColor:'#ef4444',borderColor:'#18181b',color:'#facc15'}:x);
 const {boxes,links}=layoutMindMap(styled);
 assert.equal(boxes.get(educar.id).color,'#ef4444');
 for(const c of childrenOf(styled,educar.id)){assert.equal(boxes.get(c.id).color,'#ef4444');assert.equal(links.find(l=>l.to===c.id).color,'#ef4444');}
 assert.equal(links.find(l=>l.to===educar.id).color,'#ef4444');
 const other=childrenOf(styled,root.id)[1];assert.notEqual(boxes.get(other.id).color,'#ef4444','outros ramos mantêm a própria cor');
});

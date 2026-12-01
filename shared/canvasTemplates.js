import {funnelElement,elementSize} from './funnelElements.js';

// Modelos para começar um mapa mental ou um funil. Cada chamada gera ids novos (newId é injetado para teste).
export const mindMapTemplates=[
 {name:'Em branco',description:'Só o tópico central, para começar do zero.',branches:[]},
 {name:'Planejamento de campanha',description:'Objetivo, público, mensagem, canais, cronograma, verba e métricas.',branches:[['Objetivo',['Meta principal','Prazo']],['Público',['Quem compra','Onde está']],['Mensagem',['Promessa','Prova']],['Canais',['Instagram','TikTok','Google']],['Cronograma',['Aquecimento','Lançamento']],['Verba e métricas',['Orçamento','Custo por resultado']]]},
 {name:'Briefing de cliente',description:'Negócio, público, concorrentes, tom de voz, entregas e prazos.',branches:[['Negócio',['O que vende','Diferencial']],['Público',['Perfil','Dores']],['Concorrentes',['Diretos','Referências']],['Tom de voz',['Como fala','O que evitar']],['Entregas',['Posts','Stories','Anúncios']],['Prazos',['Início','Entrega final']]]},
 {name:'Pilares de conteúdo',description:'Educar, inspirar, vender e bastidores, com ideias em cada um.',branches:[['Educar',['Dicas','Erros comuns']],['Inspirar',['Histórias','Resultados']],['Vender',['Ofertas','Depoimentos']],['Bastidores',['Rotina','Equipe']]]}
];
export function buildMindMap(templateName,title,newId){
 const t=mindMapTemplates.find(x=>x.name===templateName)||mindMapTemplates[0];
 const root={id:newId(),text:String(title||'Tema central').slice(0,1000),parentId:null,order:0};
 const nodes=[root];
 t.branches.forEach(([label,leaves],i)=>{const b={id:newId(),text:label,parentId:root.id,order:i};nodes.push(b);leaves.forEach((leaf,j)=>nodes.push({id:newId(),text:leaf,parentId:b.id,order:j}));});
 return {nodes,edges:[]};
}

// Funis: colunas da esquerda para a direita; cada etapa é [chave do elemento, coluna, linha] e as ligações usam índices.
export const funnelTemplates=[
 {name:'Em branco',description:'Quadro vazio, para montar do zero.',steps:[],links:[]},
 {name:'Lançamento de curso',description:'Lista de espera, vendas com order bump, turma ao vivo e certificado.',steps:[['paid-traffic',0,0],['capture-page',1,0],['whatsapp',2,0],['sales-page',3,0],['order-bump',4,0],['thanks-page',5,0],['community',6,0],['live',7,0],['certificate',8,0]],links:[[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,7],[7,8]]},
 {name:'Webinar de vendas',description:'Inscrição, aula ao vivo com replay e checkout com upsell.',steps:[['meta-ads',0,0],['paid-traffic',0,1],['webinar-page',1,0],['thanks-countdown',2,0],['live',3,0],['webinar-replay',4,0],['order-page',5,0],['upsell',5,1]],links:[[0,2],[1,2],[2,3],[3,4],[4,5],[5,6],[6,7]]},
 {name:'Captura de leads e oferta de entrada',description:'Isca digital, entrega por e-mail e uma oferta de valor baixo.',steps:[['instagram-paid',0,0],['capture-page',1,0],['download-page',2,0],['email-sequence',3,0],['order-page',4,0],['order-bump',5,0]],links:[[0,1],[1,2],[2,3],[3,4],[4,5]]},
 {name:'Loja com order bump',description:'Página de vendas, order bump, upsell e downsell no checkout.',steps:[['paid-traffic',0,0],['sales-page',1,0],['order-bump',2,0],['order-page',3,0],['upsell',4,0],['downsell',4,1],['thanks-page',5,0]],links:[[0,1],[1,2],[2,3],[3,4],[4,5],[4,6],[5,6]]},
 {name:'Mentoria por aplicação',description:'Formulário de qualificação até a reunião de fechamento.',steps:[['instagram',0,0],['capture-page',1,0],['survey',2,0],['condition',3,0],['schedule-meeting',4,0],['email',4,1],['online-meeting',5,0],['proposal',6,0]],links:[[0,1],[1,2],[2,3],[3,4],[3,5],[4,6],[6,7]]},
 {name:'Newsletter para produto digital',description:'Sequência de e-mails que leva até a venda.',steps:[['organic-search',0,0],['capture-page',1,0],['email-sequence',2,0],['wait',3,0],['email-marketing',4,0],['sales-page',5,0],['order-page',6,0]],links:[[0,1],[1,2],[2,3],[3,4],[4,5],[5,6]]},
 {name:'Funil completo',description:'Quatro origens, decisão, duas trilhas de venda e rastreamento.',steps:[['meta-ads',0,0],['google-ads',0,1],['instagram',0,2],['organic-search',0,3],['capture-page',1,1],['condition',2,1],['sales-page',3,0],['schedule-meeting',3,2],['order-page',4,0],['online-meeting',4,2],['thanks-page',5,1],['meta-pixel',5,3]],links:[[0,4],[1,4],[2,4],[3,4],[4,5],[5,6],[5,7],[6,8],[7,9],[8,10],[9,10],[4,11]]}
];
const COL=240,ROW=190;
// Nomes antigos do campo Modelo continuam funcionando.
const legacyFunnel={'Lançamento':'Lançamento de curso','Captura de leads':'Captura de leads e oferta de entrada','Newsletter':'Newsletter para produto digital','Jornada completa':'Funil completo'};
export function buildFunnel(templateName,newId){
 const name=legacyFunnel[templateName]||templateName;
 const t=funnelTemplates.find(x=>x.name===name)||funnelTemplates[0];
 const nodes=t.steps.map(([key,col,row])=>{const el=funnelElement(key);const size=elementSize(el.kind);return {id:newId(),kind:key,text:el.label,description:el.description,...(el.button?{button:el.button}:{}),color:el.color,x:80+col*COL,y:120+row*ROW+(el.kind==='page'?0:(150-size.h)/2)};});
 return {nodes,edges:t.links.map(([a,b])=>({from:nodes[a].id,to:nodes[b].id}))};
}

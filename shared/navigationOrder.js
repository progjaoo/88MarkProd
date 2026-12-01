// Ordem do menu lateral, como na referência:
// - Início fica sempre no topo e não sai do menu;
// - Tutoriais não vai para Mais áreas e abre o grupo que pode ser recolhido (ele e tudo o que vem depois);
// - Configurações fica fora da lista, logo após o grupo;
// - áreas extras (Projetos, Notas…) começam em Mais áreas e só ficam à vista quando trazidas (shown).
export const NAV_HOME='',NAV_GROUP_START='tutoriais',NAV_SETTINGS='configuracoes',NAV_VISIBLE_LIMIT=20;
export const pinnedNav=new Set([NAV_HOME,NAV_GROUP_START]);
export const emptyNavigationPrefs={collapsed:false,order:[],hidden:[]};

// visible: sequência à vista; more: o que fica em Mais áreas.
// Área principal ausente da ordem salva entra na posição original, ao lado da vizinha, e não no fim da lista.
export function arrangeNav(prefs,mainKeys,extraKeys=[]){
 const listable=mainKeys.filter(key=>key!==NAV_SETTINGS);
 const hidden=new Set((prefs.hidden||[]).filter(key=>listable.includes(key)&&!pinnedNav.has(key)));
 const shown=new Set((prefs.shown||[]).filter(key=>extraKeys.includes(key)));
 const isVisible=key=>listable.includes(key)?!hidden.has(key):shown.has(key);
 const visible=[NAV_HOME,...[...new Set(prefs.order||[])].filter(key=>key!==NAV_HOME&&isVisible(key))];
 let previous=NAV_HOME;
 for(const key of listable){if(key===NAV_HOME||!isVisible(key))continue;if(!visible.includes(key))visible.splice(visible.indexOf(previous)+1,0,key);previous=key;}
 for(const key of extraKeys)if(shown.has(key)&&!visible.includes(key))visible.push(key);
 return {visible:listable.includes(NAV_HOME)?visible:visible.filter(key=>key!==NAV_HOME),more:[...listable.filter(key=>hidden.has(key)),...extraKeys.filter(key=>!shown.has(key))]};
}
// Divide a sequência à vista no grupo fixo e no grupo que pode ser recolhido.
export function splitNav(visible){const at=visible.indexOf(NAV_GROUP_START);return at<0?{top:visible,group:[]}:{top:visible.slice(0,at),group:visible.slice(at)};}
// Grava só a forma normalizada, para a preferência não acumular áreas que o usuário não vê mais.
export function normalizeNavPrefs(prefs,mainKeys,extraKeys){
 const {visible}=arrangeNav(prefs,mainKeys,extraKeys);
 return {...prefs,order:visible,hidden:(prefs.hidden||[]).filter(key=>mainKeys.includes(key)&&!pinnedNav.has(key)),shown:(prefs.shown||[]).filter(key=>extraKeys.includes(key)&&visible.includes(key))};
}
export function isOriginalNav(prefs,mainKeys,extraKeys){
 const mine=arrangeNav(prefs,mainKeys,extraKeys),base=arrangeNav(emptyNavigationPrefs,mainKeys,extraKeys);
 return mine.visible.join()===base.visible.join()&&mine.more.join()===base.more.join();
}
// Início (posição 0) não se move e nada passa à frente dele.
export function moveInNav(seq,from,to){const next=[...seq];if(from<1||to<1||from>=next.length||to>=next.length||from===to)return next;next.splice(to,0,...next.splice(from,1));return next;}

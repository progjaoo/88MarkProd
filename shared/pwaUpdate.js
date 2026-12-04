// O app instalado costuma voltar da memória com o código antigo. Depois de uma publicação, os arquivos
// carregados sob demanda deixam de existir e não há botão de recarregar: perguntamos, sem forçar.
const MESSAGE='Não foi possível carregar uma parte do 88MarkPro. Pode haver uma versão nova. Atualizar agora? O que não foi salvo será perdido.';

/**
 * @param {EventTarget} target
 * @param {{online:()=>boolean,ask:(message:string)=>boolean,reload:()=>void}} actions
 */
export function watchStaleBuild(target,{online,ask,reload}){
  target.addEventListener('vite:preloadError',()=>{if(online()&&ask(MESSAGE))reload();});
}

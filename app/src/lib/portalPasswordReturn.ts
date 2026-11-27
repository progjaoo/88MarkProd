export {portalPasswordReturn} from '../../../shared/portalPasswordReturn.js';

const protectedTitles: Record<string,string>={
 '/portal/servicos':'Serviços',
 '/portal/faturas':'Faturas',
 '/portal/acessos':'Acessos',
 '/portal/credenciais':'Credenciais compartilhadas'
};
export function portalRestrictedAreaTitle(path:string){return protectedTitles[path];}

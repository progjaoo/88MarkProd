const destinations=new Set(['/portal/conta','/portal/faturas','/portal/servicos','/portal/acessos','/portal/credenciais']);
export function portalPasswordReturn(path){return destinations.has(path)?path:'/portal/conta';}

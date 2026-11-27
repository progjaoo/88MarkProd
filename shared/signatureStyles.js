export const signatureStyles=['Elegante','Fluida','Manuscrita','Descontraída','Clássica','Inicial e sobrenome'];
export function signatureText(name,style){const parts=String(name||'').trim().split(/\s+/);return style==='Inicial e sobrenome'&&parts.length>1?parts[0].slice(0,1)+'. '+parts.at(-1):String(name||'Sua assinatura');}

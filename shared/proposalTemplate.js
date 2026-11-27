// Templates only receive explicitly public fields; never map an internal note.
export function fillProposalTemplate(template,proposal,context={}){
 const escape=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 const values={Cliente:context.client||'',Agência:context.agency||'',Contato:proposal.contact||'',Resumo:proposal.observations||'',Itens:context.items||'','Título da proposta':proposal.title||'','Número da proposta':proposal.number||'','Valor total':context.total||'',Condições:proposal.terms||'',Validade:context.expires||'','Data de hoje':context.today||''};
 return String(template||'').replace(/\{\{\s*([^}]+?)\s*\}\}/g,(match,key)=>Object.hasOwn(values,key)?escape(values[key]):match);
}

export function composeProposalTemplate(template){return [template.headerContent,template.content,template.footerContent].filter(v=>typeof v==='string'&&v.trim()).join('<hr>');}

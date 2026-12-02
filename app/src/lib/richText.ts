const allowed=new Set(['A','B','BLOCKQUOTE','BR','CODE','DEL','DIV','EM','H1','H2','H3','HR','I','LI','MARK','OL','P','S','STRONG','U','UL']);
function escapeHtml(value:string){return value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');}
export function sanitizeRichHtml(value:string){
 if(typeof DOMParser==='undefined')return escapeHtml(value);
 const document=new DOMParser().parseFromString(value,'text/html');
 const clean=(parent:ParentNode)=>{
  for(const node of [...parent.childNodes]){
   if(node.nodeType===Node.COMMENT_NODE){node.remove();continue;}
   if(node.nodeType!==Node.ELEMENT_NODE)continue;
   const element=node as HTMLElement;
   if(element.tagName==='SPAN'&&/^[0-9a-f-]{36}$/.test(element.getAttribute('data-mention-id')||'')){const id=element.getAttribute('data-mention-id')!;for(const attr of [...element.attributes])element.removeAttribute(attr.name);element.setAttribute('class','mention');element.setAttribute('data-mention-id',id);element.setAttribute('contenteditable','false');element.textContent=element.textContent||'';continue;}
   if(!allowed.has(element.tagName)){if(['SCRIPT','STYLE','IFRAME','OBJECT','SVG','MATH'].includes(element.tagName))element.remove();else{clean(element);element.replaceWith(...element.childNodes);}continue;}
   const href=element.tagName==='A'?element.getAttribute('href'):null;
   for(const attr of [...element.attributes])element.removeAttribute(attr.name);
   if(element.tagName==='A'&&href&&/^(https?:|mailto:)/i.test(href)){element.setAttribute('href',href);element.setAttribute('target','_blank');element.setAttribute('rel','noreferrer noopener');}
   clean(element);
  }
 };
 clean(document.body);
 // Keep editor output identifiable as HTML even when contentEditable produced
 // only a text node. Otherwise richValue treats encoded entities as plain text
 // on the next render and escapes them a second time (notably &nbsp;).
 const html=document.body.innerHTML;
 return html&&!document.body.children.length?`<p>${html}</p>`:html;
}
export function richValue(value:string){
 if(!value)return '';
 if(/<\/?[a-z][\s\S]*>/i.test(value))return sanitizeRichHtml(value);
 return value.split(/\n{2,}/).map(paragraph=>`<p>${escapeHtml(paragraph).replaceAll('\n','<br>')}</p>`).join('');
}
/** Texto puro de um conteúdo que pode ser rico (legendas antigas) ou já simples. */
export function plainText(value:string){if(!/<\/?[a-z][\s\S]*>/i.test(value))return value;const doc=new DOMParser().parseFromString(richValue(value),'text/html');doc.querySelectorAll('br').forEach(e=>e.replaceWith('\n'));doc.querySelectorAll('p,div,li').forEach(e=>e.append('\n'));return (doc.body.textContent||'').trimEnd();}

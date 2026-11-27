const escape=value=>String(value||'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export function noteBlocksToHtml(blocks){
 return blocks.map(block=>{const text=escape(block.text).replaceAll('\n','<br>');if(block.type==='richtext')return block.text;if(block.type==='divider')return '<hr>';if(['h1','h2','h3'].includes(block.type))return `<${block.type}>${text}</${block.type}>`;if(block.type==='bullet')return `<ul><li>${text}</li></ul>`;if(block.type==='ordered')return `<ol><li>${text}</li></ol>`;if(block.type==='quote')return `<blockquote>${text}</blockquote>`;if(block.type==='code')return `<pre>${escape(block.text)}</pre>`;if(block.type==='check')return `<p>${block.done?'☑':'☐'} ${text}</p>`;return `<p>${text}</p>`;}).join('');
}
export function noteBlocksFromRecord(record,idFactory=()=>crypto.randomUUID()){
 if(record.blocks?.length)return record.blocks.map(block=>({...block}));
 return [{id:idFactory(),type:record.content?'richtext':'paragraph',text:record.content||''}];
}

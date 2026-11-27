export function parseCsv(input) {
  const text=input.replace(/^\uFEFF/,'');
  const delimiter=(text.split(/\r?\n/,1)[0].match(/;/g)||[]).length>=(text.split(/\r?\n/,1)[0].match(/,/g)||[]).length?';':',';
  const rows=[];let row=[],cell='',quoted=false;
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(c==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++;}else if(quoted||!cell)quoted=!quoted;else cell+=c;}
    else if(c===delimiter&&!quoted){row.push(cell);cell='';}
    else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);if(row.some(v=>v.trim()))rows.push(row);row=[];cell='';}
    else cell+=c;
  }
  if(quoted)throw new Error('CSV com aspas sem fechamento.');
  row.push(cell);if(row.some(v=>v.trim()))rows.push(row);
  if(rows.length<2)throw new Error('O CSV precisa de cabeçalho e ao menos uma linha.');
  const headers=rows.shift().map(v=>v.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,''));
  if(new Set(headers).size!==headers.length)throw new Error('O CSV tem colunas duplicadas.');
  return rows.map((cells,i)=>{if(cells.length!==headers.length)throw new Error(`A linha ${i+2} tem quantidade incorreta de colunas.`);return Object.fromEntries(headers.map((key,j)=>[key,cells[j].trim()]));});
}

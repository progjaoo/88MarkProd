import {test} from 'node:test';
import assert from 'node:assert/strict';
import {workbookXlsx} from '../shared/xlsx.js';
import {zipFiles} from '../shared/zip.js';
function entries(bytes){const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),out={};let offset=0;while(view.getUint32(offset,true)===0x04034b50){const size=view.getUint32(offset+18,true),nameSize=view.getUint16(offset+26,true),extra=view.getUint16(offset+28,true),name=new TextDecoder().decode(bytes.subarray(offset+30,offset+30+nameSize)),start=offset+30+nameSize+extra;out[name]=new TextDecoder().decode(bytes.subarray(start,start+size));offset=start+size;}return out;}
test('exportação XLSX é um pacote de planilha com números e texto seguro',()=>{
 const zip=entries(workbookXlsx([['Descrição','Valor'],['Produção & revisão',250.50],['=HYPERLINK("https://example.test")',100.01],['<tag>\u0001',0]]));
 assert.ok(zip['[Content_Types].xml']);assert.ok(zip['_rels/.rels']);assert.match(zip['xl/workbook.xml'],/r:id="rId1"/);assert.match(zip['xl/_rels/workbook.xml.rels'],/worksheets\/sheet1.xml/);
 const sheet=zip['xl/worksheets/sheet1.xml'];assert.match(sheet,/<c r="B2" s="1"><v>250.5<\/v>/);assert.match(sheet,/Produção &amp; revisão/);assert.match(sheet,/t="inlineStr"[^>]*><is><t[^>]*>=HYPERLINK/);assert.doesNotMatch(sheet,/<f>|<tag>|\u0001/);assert.match(zip['xl/styles.xml'],/numFmtId="4"/);
 assert.throws(()=>zipFiles([{name:'../[Content_Types].xml',content:'bad'}]),/inválido/);
});

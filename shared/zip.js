// ZIP with stored entries: no compression service or network request is needed.
const encoder=new TextEncoder();
function crc32(bytes){let crc=0xffffffff;for(const byte of bytes){crc^=byte;for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (crc^0xffffffff)>>>0;}
function header(size,values){const bytes=new Uint8Array(size),view=new DataView(bytes.buffer);for(const [offset,value,width] of values)width===4?view.setUint32(offset,value,true):view.setUint16(offset,value,true);return bytes;}
export function zipFiles(files){
 const chunks=[],directory=[];let offset=0,directorySize=0;
 if(files.length>65535)throw Error('Arquivos demais para o pacote ZIP.');
 for(const file of files){if((file.name!=='[Content_Types].xml'&&!/^[a-zA-Z0-9_./-]+$/.test(file.name))||file.name.includes('..')||file.name.startsWith('/'))throw Error('Nome de arquivo inválido.');const name=encoder.encode(file.name),content=typeof file.content==='string'?encoder.encode(file.content):file.content,crc=crc32(content);if(content.length>0xffffffff)throw Error('Arquivo muito grande.');const local=header(30,[[0,0x04034b50,4],[4,20,2],[6,0x0800,2],[12,33,2],[14,crc,4],[18,content.length,4],[22,content.length,4],[26,name.length,2]]);chunks.push(local,name,content);const central=header(46,[[0,0x02014b50,4],[4,20,2],[6,20,2],[8,0x0800,2],[14,33,2],[16,crc,4],[20,content.length,4],[24,content.length,4],[28,name.length,2],[42,offset,4]]);directory.push(central,name);directorySize+=46+name.length;offset+=30+name.length+content.length;}
 const end=header(22,[[0,0x06054b50,4],[8,files.length,2],[10,files.length,2],[12,directorySize,4],[16,offset,4]]),result=new Uint8Array(offset+directorySize+22);let cursor=0;for(const chunk of [...chunks,...directory,end]){result.set(chunk,cursor);cursor+=chunk.length;}return result;
}

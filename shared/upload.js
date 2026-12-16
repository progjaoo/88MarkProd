export const webpSourceTypes=['image/png','image/jpeg','image/webp'];

export function isWebpConvertible(type){
 return webpSourceTypes.includes(String(type||'').toLowerCase());
}

export function webpFileName(name){
 const original=String(name||'imagem').replace(/[\\/]+$/,'')||'imagem';
 const base=original.replace(/\.[^./\\]+$/,'')||'imagem';
 return base+'.webp';
}

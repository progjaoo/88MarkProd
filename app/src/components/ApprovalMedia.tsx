import {useState} from 'react';
import Modal from './Modal';
import {apiUrl} from '../lib/api';
type FileItem={id:string;name:string};
type LinkItem={id:string;name?:string;url:string;thumbnail_url?:string};
export default function ApprovalMedia({files=[],links=[],url}:{files?:FileItem[];links?:LinkItem[];url:(id:string)=>string}){
 const [expanded,setExpanded]=useState<{name:string;src:string}|null>(null);
 const linkImages=links.filter(link=>link?.thumbnail_url&&/^https:\/\//i.test(link.thumbnail_url));
 return <div className="approval-media">{files.map(file=>{const download=apiUrl(url(file.id));const src=download+'?preview=1';return <figure key={file.id}>{/\.(png|jpe?g|webp|gif)$/i.test(file.name)?<button type="button" className="approval-image" aria-label={'Ampliar '+file.name} onClick={()=>setExpanded({name:file.name,src})}><img src={src} alt={file.name} loading="lazy" width={600} height={400}/></button>:/\.(mp4|webm|mov)$/i.test(file.name)?<video controls preload="metadata" src={src} aria-label={file.name}/>:null}<figcaption><a className="attachment" href={download} target="_blank" rel="noreferrer">{file.name}</a></figcaption></figure>;})}{linkImages.map(link=>{const src=link.thumbnail_url!,name=link.name||link.url;return <figure key={'link-'+link.id}><button type="button" className="approval-image" aria-label={'Ampliar '+name} onClick={()=>setExpanded({name,src})}><img src={src} alt={name} loading="lazy" width={600} height={400}/></button><figcaption><a className="attachment" href={link.url} target="_blank" rel="noreferrer">{name}</a></figcaption></figure>;})}{expanded&&<Modal wide title={expanded.name} onClose={()=>setExpanded(null)}><img style={{display:'block',maxWidth:'calc(100% - 56px)',maxHeight:'70vh',objectFit:'contain'}} width={800} height={600} loading="lazy" src={expanded.src} alt={expanded.name}/></Modal>}</div>;
}

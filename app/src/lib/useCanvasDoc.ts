import {useCallback,useEffect,useRef,useState} from 'react';
import {api,json,ApiError} from './api';
import {useData,editable,byKey,type Item} from './data';

export type CanvasDoc={nodes:any[];edges:any[]};
export type SaveState='saved'|'saving'|'pending'|'error';

// Documento do editor (mapa ou funil): autosave com a versão do registro (não sobrescreve edição de outra aba),
// desfazer/refazer de até 50 passos e gravação de título e cliente pelo mesmo caminho.
export function useCanvasDoc(kind:'mindMaps'|'funnels',id:string){
 const data=useData();
 const [record,setRecord]=useState<Item|null>(null),[doc,setDoc]=useState<CanvasDoc|null>(null),[status,setStatus]=useState<SaveState>('saved'),[error,setError]=useState(''),[missing,setMissing]=useState(false);
 const past=useRef<CanvasDoc[]>([]),future=useRef<CanvasDoc[]>([]),timer=useRef(0),latest=useRef<{record:Item|null;doc:CanvasDoc|null}>({record:null,doc:null}),chain=useRef(Promise.resolve());
 const [,force]=useState(0);
 useEffect(()=>{let live=true;api<Item>(`/records/${kind}/${id}`).then(row=>{if(!live)return;setRecord(row);const d={nodes:row.nodes||[],edges:row.edges||[]};setDoc(d);latest.current={record:row,doc:d};}).catch(e=>{if(live){if((e as ApiError).status===404)setMissing(true);else setError((e as Error).message);}});return()=>{live=false;};},[kind,id]);
 const persist=useCallback((patch:Record<string,unknown>={})=>{
  chain.current=chain.current.then(async()=>{
   const {record:row,doc:d}=latest.current;if(!row||!d)return;
   setStatus('saving');
   try{const saved=await api<Item>(`/records/${kind}/${row.id}`,json('PUT',{...editable(byKey[kind],row),...patch,nodes:d.nodes,edges:d.edges,version:row.version}));latest.current={...latest.current,record:saved};setRecord(saved);setStatus('saved');setError('');}
   catch(e){setStatus('error');setError((e as ApiError).status===409?'Este desenho mudou em outra aba ou por outra pessoa. Recarregue a página para ver a versão mais nova.':(e as Error).message);}
  });
  return chain.current;
 },[kind]);
 useEffect(()=>()=>{window.clearTimeout(timer.current);if(latest.current.record)void chain.current.then(()=>data.refresh());},[]);// eslint-disable-line react-hooks/exhaustive-deps
 const commit=useCallback((next:CanvasDoc,{history=true}:{history?:boolean}={})=>{
  const current=latest.current.doc;if(history&&current){past.current=[...past.current.slice(-49),current];future.current=[];}
  latest.current={...latest.current,doc:next};setDoc(next);setStatus('pending');
  window.clearTimeout(timer.current);timer.current=window.setTimeout(()=>void persist(),700);
 },[persist]);
 const undo=useCallback(()=>{const prev=past.current.pop();if(!prev||!latest.current.doc)return;future.current=[latest.current.doc,...future.current];commit(prev,{history:false});force(x=>x+1);},[commit]);
 const redo=useCallback(()=>{const next=future.current.shift();if(!next||!latest.current.doc)return;past.current=[...past.current,latest.current.doc];commit(next,{history:false});force(x=>x+1);},[commit]);
 const saveMeta=useCallback(async(patch:{title:string;clientId:string})=>{window.clearTimeout(timer.current);await persist(patch);},[persist]);
 return {record,doc,status,error,missing,commit,undo,redo,canUndo:past.current.length>0,canRedo:future.current.length>0,saveMeta,flush:()=>{window.clearTimeout(timer.current);return persist();}};
}

// Baixa o SVG do desenho como PNG (feito no navegador, com fundo branco).
export async function downloadSvgAsPng(svg:SVGSVGElement,box:{x:number;y:number;width:number;height:number},name:string){
 const clone=svg.cloneNode(true) as SVGSVGElement;
 clone.setAttribute('viewBox',`${box.x} ${box.y} ${box.width} ${box.height}`);clone.setAttribute('width',String(Math.round(box.width)));clone.setAttribute('height',String(Math.round(box.height)));
 clone.querySelector('[data-export-skip]')?.remove();clone.querySelector('g[data-viewport]')?.removeAttribute('transform');
 const style=document.createElementNS('http://www.w3.org/2000/svg','style');style.textContent='text{font-family:Geist,Inter,Arial,sans-serif}';clone.prepend(style);
 const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)],{type:'image/svg+xml'}));
 try{
  const img=new Image();await new Promise((ok,fail)=>{img.onload=ok;img.onerror=fail;img.src=url;});
  const scale=2,canvas=document.createElement('canvas');canvas.width=Math.round(box.width*scale);canvas.height=Math.round(box.height*scale);
  const ctx=canvas.getContext('2d')!;ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.scale(scale,scale);ctx.drawImage(img,0,0);
  const a=document.createElement('a');a.href=canvas.toDataURL('image/png');a.download=name.replace(/[^\p{L}\p{N} _-]+/gu,'').trim().slice(0,80)+'.png';a.click();
 }finally{URL.revokeObjectURL(url);}
}

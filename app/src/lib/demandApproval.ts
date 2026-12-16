import {CheckCircle2,Clock,MessageSquare,XCircle} from 'lucide-react';
import {api} from './api';

type AttachmentLink={url:string;name?:string};
export type Draft={id:string;title:string;description:string;links:AttachmentLink[];files:File[]};
export type PublishedBatch={id:string;name:string;results:{id:string;title:string;url:string|null}[]};
export const maxFiles=20;
export const maxBytesPerFile=20*1024*1024;
export const newDraft=():Draft=>({id:crypto.randomUUID(),title:'',description:'',links:[],files:[]});

export function submitDemandApproval({requestId,clientId,name='',boardId,mode}:{
 requestId:string;clientId:string;name?:string;boardId?:string;mode?:'single';
},drafts:Draft[]){
 const body=new FormData();
 body.append('batch',JSON.stringify({
  requestId,clientId,name,...(boardId?{boardId}:{}),...(mode?{mode}:{}),
  items:drafts.map(({title,description,links,files})=>({
   title,description,links:links.map(link=>link.name?link:link.url),fileCount:files.length
  }))
 }));
 for(const item of drafts)for(const file of item.files)body.append('files',file);
 return api<PublishedBatch>('/demand-approval-batches',{method:'POST',body});
}

export const approvalSearchText=(value:string)=>value.normalize('NFD').replace(/\p{Diacritic}/gu,'').trim().toLocaleLowerCase('pt-BR');

export const demandStatuses=[
 {value:'Pendente',label:'Aguardando',Icon:Clock,tone:'pending'},
 {value:'Alterações',label:'Ajuste pedido',Icon:MessageSquare,tone:'adjustment'},
 {value:'Aprovado',label:'Aprovadas',Icon:CheckCircle2,tone:'approved'},
 {value:'Reprovado',label:'Reprovadas',Icon:XCircle,tone:'rejected'}
] as const;
export type DemandView='Quadro'|'Lista'|'Calendário'|'Gantt'|'Aprovados';
export type DemandApprovalRow={
 id:string;taskId:string;createdAt:string;round:number;status:string;
 snapshot:{title:string;clientId?:string;workTypeId?:string;dueDate?:string;startDate?:string;files?:{id:string;name:string}[];links?:{id:string;name?:string;url:string;thumbnail_url?:string}[]}
};

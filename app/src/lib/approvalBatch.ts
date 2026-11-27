import {api,json} from './api';
import type {Item} from './data';

export type BatchResult={id:string;title:string;url?:string;error?:string};
export async function submitApprovalBatch(items:Item[],kind:string,boardId?:string):Promise<BatchResult[]>{
 const sent=await api<{results:{taskId:string;url?:string;error?:string}[]}>('/approval-batches',json('POST',{
  taskIds:items.map(item=>item.id),kind,...(boardId?{boardId}:{})
 }));
 const titles=new Map(items.map(item=>[item.id,item.title]));
 return sent.results.map(result=>({
  id:result.taskId,title:titles.get(result.taskId)||'Conteúdo',
  url:result.url?location.origin+result.url:undefined,error:result.error
 }));
}

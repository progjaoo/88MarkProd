import {Minus,Package,Plus,Trash2} from 'lucide-react';
import {useData} from '../lib/data';
import {SelectMenu} from './ReferenceUI';

export type DeliveredItem={id:string;workTypeId:string;quantity:number};

// Soma as peças entregues por tipo de demanda; usada no editor e no relatório Itens por cliente.
export function deliveredTotals(tasks:Record<string,any>[]){
 const totals=new Map<string,number>();
 for(const task of tasks)for(const item of (task.deliveredItems||[]) as DeliveredItem[])totals.set(item.workTypeId,(totals.get(item.workTypeId)||0)+Number(item.quantity||0));
 return totals;
}

// "Itens entregues" da demanda: tipo + quantidade. Concluir item de checklist não soma peça; só o que é lançado aqui.
export default function DeliveredItems({value,onChange,disabled=false}:{value:DeliveredItem[]|undefined;onChange:(next:DeliveredItem[])=>void;disabled?:boolean}){
 const data=useData(),types=data.records.taskTypes||[],items=Array.isArray(value)?value:[];
 const used=new Set(items.map(i=>i.workTypeId));
 const update=(id:string,patch:Partial<DeliveredItem>)=>onChange(items.map(i=>i.id===id?{...i,...patch}:i));
 const add=()=>{const free=types.find(t=>!used.has(t.id));if(free)onChange([...items,{id:crypto.randomUUID(),workTypeId:free.id,quantity:1}]);};
 return <section className="delivered-items" aria-label="Itens entregues">
  <h4><Package size={14} aria-hidden="true"/>Itens entregues</h4>
  <p className="delivered-hint">Conte as peças que esta demanda entregou, por tipo (ex.: 2 posts, 1 Reels). Elas somam no relatório Itens por cliente, no menu de Demandas.</p>
  {!types.length?<p className="delivered-empty">Crie os tipos de demanda (Reels, Post institucional) para lançar itens.</p>:<>
   {items.map(item=><div className="delivered-row" key={item.id}>
    <SelectMenu label="Tipo do item entregue" value={item.workTypeId} disabled={disabled} onChange={v=>update(item.id,{workTypeId:v})}
     options={types.filter(t=>t.id===item.workTypeId||!used.has(t.id)).map(t=>({value:t.id,label:t.title}))}/>
    <div className="delivered-qty" role="group" aria-label="Quantidade">
     <button type="button" aria-label="Diminuir quantidade" disabled={disabled||item.quantity<=1} onClick={()=>update(item.id,{quantity:item.quantity-1})}><Minus size={13}/></button>
     <input type="number" min={1} max={10000} inputMode="numeric" aria-label="Quantidade entregue" value={item.quantity} disabled={disabled} onChange={e=>{const n=Math.max(1,Math.min(10000,Math.round(Number(e.target.value)||1)));update(item.id,{quantity:n});}}/>
     <button type="button" aria-label="Aumentar quantidade" disabled={disabled||item.quantity>=10000} onClick={()=>update(item.id,{quantity:item.quantity+1})}><Plus size={13}/></button>
    </div>
    <button type="button" className="icon-btn" aria-label="Remover item entregue" disabled={disabled} onClick={()=>onChange(items.filter(i=>i.id!==item.id))}><Trash2 size={14}/></button>
   </div>)}
   {types.some(t=>!used.has(t.id))&&<button type="button" className="delivered-add" disabled={disabled} onClick={add}><Plus size={14}/>Lançar item</button>}
  </>}
 </section>;
}

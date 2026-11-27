/** Copy only the persisted checklist contract; source and source IDs stay untouched. */
export function copyTaskChecklist(source, resetDone=true, idFactory=()=>crypto.randomUUID()) {
 return {id:idFactory(),title:source.title,items:(source.items||[]).map(item=>({id:idFactory(),title:item.title,done:resetDone?false:!!item.done}))};
}
/** Reorder by stable IDs so editing and completion remain attached to the same item. */
export function reorderChecklistItems(items,sourceId,targetId) {
 const from=items.findIndex(item=>item.id===sourceId),to=items.findIndex(item=>item.id===targetId);
 if(from<0||to<0||from===to)return items;
 const next=[...items], [item]=next.splice(from,1);next.splice(to,0,item);return next;
}

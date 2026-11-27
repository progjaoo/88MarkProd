export const defaultTagColor='#6958cf';
export function normaliseTags(value){
 const items=typeof value==='string'?value.split(','):Array.isArray(value)?value:[];
 return items.map(item=>typeof item==='string'?{name:item.trim(),color:defaultTagColor}:item&&typeof item.name==='string'?{name:item.name.trim(),color:/^#[\da-f]{6}$/i.test(item.color||'')?item.color:defaultTagColor}:null).filter(item=>item?.name);
}

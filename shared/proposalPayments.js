/** Generate a commercial schedule in integer cents; it does not create charges. */
export function proposalSchedule(total,entry,count,startDate){
 if(!Number.isFinite(total)||!Number.isFinite(entry)||total<0||entry<0||entry>total)throw Error('A entrada deve estar entre zero e o total da proposta.');
 if(!Number.isInteger(count)||count<1||count>120)throw Error('Informe entre 1 e 120 parcelas.');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(startDate))throw Error('Informe a data da primeira parcela.');
 const start=new Date(startDate+'T12:00:00Z');if(!Number.isFinite(start.getTime())||start.toISOString().slice(0,10)!==startDate)throw Error('Data inválida.');
 const cents=Math.round(total*100)-Math.round(entry*100),base=Math.floor(cents/count),remainder=cents%count;
 return Array.from({length:count},(_,i)=>{const date=new Date(start);date.setUTCDate(1);date.setUTCMonth(date.getUTCMonth()+i);const last=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,0)).getUTCDate();date.setUTCDate(Math.min(start.getUTCDate(),last));return {dueDate:date.toISOString().slice(0,10),amount:(base+(i<remainder?1:0))/100};});
}

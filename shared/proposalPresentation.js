export function matchesProposalMetric(proposal,key,day){
 if(key==='Arquivadas')return !!proposal.archived;
 if(proposal.archived)return false;
 const open=['Em andamento','Enviada'].includes(proposal.status),expired=open&&!!proposal.expiresAt&&proposal.expiresAt<day;
 if(key==='Aceitas')return proposal.status==='Aceita';
 if(key==='Em andamento')return proposal.status==='Em andamento'&&!expired;
 if(key==='Enviadas')return proposal.status==='Enviada';
 if(key==='Recusadas')return proposal.status==='Recusada';
 if(key==='Vencidas')return expired;
 if(key==='Vencem em 7 dias')return open&&proposal.expiresAt>=day&&Date.parse(proposal.expiresAt+'T12:00:00Z')<=Date.parse(day+'T12:00:00Z')+604800000;
 return true;
}

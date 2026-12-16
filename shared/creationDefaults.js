export const initialCreationDefaults={ownerIds:['@creator']};

export function normalizeCreationDefaults(value){
 const raw=Array.isArray(value?.ownerIds)?value.ownerIds:typeof value?.ownerId==='string'&&value.ownerId?(value.ownerId==='@none'?[]:[value.ownerId]):initialCreationDefaults.ownerIds;
 return {ownerIds:[...new Set(raw.filter(id=>typeof id==='string'&&id))]};
}

export function resolveCreationPeople(ownerIds,creatorId,activeIds=[]){
 const active=activeIds?new Set(activeIds):null,people=[];
 for(const entry of normalizeCreationDefaults({ownerIds}).ownerIds){
  const id=entry==='@creator'?creatorId:entry;
  if(!id||(entry!=='@creator'&&active&&!active.has(id)))continue;
  if(!people.includes(id))people.push(id);
 }
 return people;
}

export function mergeCreationPeople(chosen=[],defaults=[]){
 return [...new Set([...chosen,...defaults].filter(id=>typeof id==='string'&&id))];
}

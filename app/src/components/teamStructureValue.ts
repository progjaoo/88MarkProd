import {useEffect,useState} from 'react';
import {api} from '../lib/api';
import {useData} from '../lib/data';

// Lê a estrutura de setores e cargos (configuração da agência) para telas que só a consultam.
export function useWorkspaceSettingValue(){
 const data=useData();
 const [value,setValue]=useState<any>(data.settings?.teamStructure||null);
 useEffect(()=>{let live=true;api<{value:any}>('/workspace-settings/teamStructure').then(out=>{if(live)setValue(out.value);}).catch(()=>{});return()=>{live=false;};},[]);
 return value as {departments:{id:string;name:string;color:string}[];jobs:{id:string;name:string;color:string}[]}|null;
}

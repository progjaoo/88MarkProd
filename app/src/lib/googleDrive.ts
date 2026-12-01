import {api} from './api';

// Quais Drives do Google estão disponíveis para esta pessoa: o próprio (conta pessoal) e o da equipe (conta da agência).
export type DriveSources={mine:boolean;agency:boolean;agencyConfigured:boolean};
let cached:Promise<DriveSources>|undefined;
export function driveSources(){
 return cached??=api<{drive:{configured:boolean;connection:{needs_reconnect:boolean}|null};agencyDrive?:{configured:boolean;connected:boolean;expired:boolean}}>('/integrations/google')
  .then(v=>({mine:!!v.drive.connection,agency:!!v.agencyDrive?.connected&&!v.agencyDrive.expired,agencyConfigured:!!v.agencyDrive?.configured}))
  .catch(error=>{cached=undefined;throw error;});
}
export const forgetDriveSources=()=>{cached=undefined;};

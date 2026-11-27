// Completion is derived from persisted facts, never from clicking a tutorial.
/** @param {{agency?: Record<string, any>, clients?: unknown[], boards?: unknown[], portalEnabled?: boolean, socialConnected?: boolean, postScheduled?: boolean}} input */
export function firstSteps({agency={},clients=[],boards=[],portalEnabled=false,socialConnected=false,postScheduled=false}) {
 return {agency:!!(agency.logoDataUrl&&(agency.email||agency.phone)),client:clients.length>0,portal:!!portalEnabled,board:boards.length>0,social:!!socialConnected,post:!!postScheduled};
}

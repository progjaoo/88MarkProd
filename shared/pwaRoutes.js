// Só as telas da equipe oferecem instalação; portal e páginas públicas ficam fora.
/** @param {string} pathname */
export const isTeamRoute=pathname=>pathname==='/app'||pathname.startsWith('/app/')||pathname==='/login';

// Granular capabilities mirrored from the Orkestrya team permission form.
// Third-party connectors are explicit capabilities, but stay inactive until configured.
const capability = (key, label, area, description = '', options = {}) => ({ key, label, area, description, ...options });

export const capabilityGroups = [
  { label: 'Trabalho do dia a dia', capabilities: [
    capability('production', 'Orkestra: quadros, demandas, agenda e agendamento', 'production', '', { resources: ['boards','boardFolders','tasks','taskTypes','events','socialPosts'] }),
    capability('ideas', 'Acervo de Pauta', 'content', '', { resources: ['ideas'] }),
    capability('approval', 'Aprovação de conteúdo pelo cliente', 'production', '', { resources: ['taskTypes'] }),
    capability('notes', 'Notas', 'content', '', { resources: ['notes'] }),
    capability('checklists', 'Checklist', 'production', '', { resources: ['checklists'] }),
    capability('drive', 'Arquivos e pastas', 'files', 'Drive local da agência, com pastas de clientes e links compartilháveis.'),
    capability('mindMaps', 'Mapa Mental', 'planning', '', { resources: ['mindMaps', 'canvasFolders'] }),
    capability('funnels', 'Funil visual', 'planning', '', { resources: ['funnels', 'canvasFolders'] })
  ] },
  { label: 'Comercial', capabilities: [
    capability('crm', 'CRM', 'commercial', '', { resources: ['leads','automations','cadences'] }),
    capability('myra', 'Myra · prospecção ativa', 'integration', 'Aguarda provedor de prospecção.'),
    capability('proposals', 'Propostas e contratos', 'commercial', '', { resources: ['proposals','contracts','proposalTemplates','contractTemplates'] }),
    capability('onboarding', 'Onboarding', 'commercial', '', { resources: ['onboardings','onboardingTemplates'] }),
    capability('mediaPlans', 'Plano de Mídia', 'commercial', '', { resources: ['mediaPlans'] })
  ] },
  { label: 'Comunicação', capabilities: [
    capability('chat', 'Chat interno e com clientes', 'communication', '', { resources: ['conversations'] }),
    capability('chatGroups', 'Criar grupos no chat', 'communication'),
    capability('instagram', 'Comentários e mensagens do Instagram', 'integration', 'Aguarda provedor de rede social.')
  ] },
  { label: 'Social e desempenho', capabilities: [
    capability('connectSocial', 'Conectar redes sociais', 'integration', 'Aguarda configuração dos provedores.'),
    capability('performance', 'Desempenho', 'analytics'),
    capability('contentRanking', 'Ranking de conteúdo', 'analytics')
  ] },
  { label: 'Financeiro', capabilities: [
    capability('finance', 'Financeiro', 'finance', '', { resources: ['transactions','accounts','categories','cards','cardInvoices','payroll','financeContacts'] })
  ] },
  { label: 'Ferramentas', capabilities: [
    capability('forms', 'Formulários', 'tools', '', { resources: ['forms'] }),
    capability('characterCounter', 'Contador de caracteres', 'tools'),
    capability('videoScripts', 'Criação de roteiro', 'tools', '', { resources: ['scripts'] }),
    capability('storyScripts', 'Roteiro para Stories', 'tools', '', { resources: ['scripts'] }),
    capability('scriptTime', 'Tempo de roteiro', 'tools'),
    capability('storyCalendar', 'Calendário de Stories', 'tools', '', { resources: ['editorialPlans'] }),
    capability('monthlyPlanning', 'Planejamento mensal', 'tools', '', { resources: ['editorialPlans'] }),
    capability('internalPlanning', 'Planejamento interno', 'tools', '', { resources: ['editorialPlans'] }),
    capability('editorialLine', 'Linha editorial', 'tools', '', { resources: ['strategies'] }),
    capability('bestTimes', 'Melhores horários', 'tools'),
    capability('engagementRate', 'Taxa de engajamento', 'tools'),
    capability('profileAnalysis', 'Análise de perfil e concorrência', 'tools', '', { resources: ['strategies'] }),
    capability('gridManual', 'Manual de grid e tamanhos', 'tools'),
    capability('socialCrop', 'Recorte para redes', 'tools'),
    capability('feedPreview', 'Prévia do feed', 'tools'),
    capability('captionFormatter', 'Formatador de legenda', 'tools'),
    capability('textBank', 'Banco de textos', 'tools', '', { resources: ['textBank'] }),
    capability('campaignLinks', 'Link de campanha e WhatsApp', 'tools'),
    capability('resultsSummary', 'Resumo de resultados', 'tools'),
    capability('holidays', 'Datas comemorativas', 'tools', '', { resources: ['specialDates'] })
  ] },
  { label: 'Cadastros da agência', capabilities: [
    capability('clients', 'Clientes: lista e ficha resumida', 'clients', '', { resources: ['clients'], readOnly: true }),
    capability('projects', 'Projetos', 'operations', '', { resources: ['projects'] }),
    capability('services', 'Tabela de serviços', 'operations', '', { resources: ['services'] }),
    capability('teamRecords', 'Equipe e valores por hora', 'team'),
    capability('squads', 'Squads', 'team', '', { resources: ['squads'] }),
    capability('timesheet', 'Timesheet', 'operations'),
    capability('clientData', 'Dados sensíveis dos clientes', 'clients', 'Contato, cobrança, contratos, portal e edição do cadastro.'),
    capability('passwords', 'Cofre de senhas dos clientes', 'security', 'Segredos criptografados da agência.'),
    capability('users', 'Usuários e permissões', 'administration')
  ] }
];

export const capabilities = capabilityGroups.flatMap(group => group.capabilities);
export const capabilityMap = Object.fromEntries(capabilities.map(item => [item.key, item]));
export const capabilityKeys = capabilities.map(item => item.key);
// Permission models observed in the Orkestrya team setup. They are starting
// points only: admins can change every capability before saving the user.
export const permissionPresets = [
  { name: 'Atendimento', allClients: true, permissions: ['production','approval','notes','checklists','onboarding','chat','instagram','performance','clients','projects','clientData'] },
  { name: 'Criação e social media', allClients: true, permissions: ['production','approval','notes','checklists','chat','instagram','performance','contentRanking','characterCounter','videoScripts','storyScripts','scriptTime','storyCalendar','monthlyPlanning','internalPlanning','editorialLine','bestTimes','engagementRate','profileAnalysis','gridManual','socialCrop','feedPreview','captionFormatter','textBank','campaignLinks','resultsSummary','holidays','clients','timesheet'] },
  { name: 'Comercial', allClients: true, permissions: ['notes','checklists','crm','myra','proposals','onboarding','chat','forms','clients','clientData'] },
  { name: 'Financeiro', allClients: true, permissions: ['chat','performance','finance','clients','teamRecords','timesheet','clientData'] },
  { name: 'Social: agendamento e métricas', allClients: true, permissions: ['production','performance','clients','clientData'] },
  { name: 'Freelancer básico', allClients: true, permissions: ['production','notes','checklists','chat','timesheet'] }
].map(preset => ({ ...preset, permissions: preset.permissions.filter(key => capabilityMap[key]) }));
export const permissionPresetMap = Object.fromEntries(permissionPresets.map(preset => [preset.name, preset]));
export const joaoMarketingGrants = [
  'production','ideas','approval','notes','checklists','drive','mindMaps','funnels','myra','onboarding','chat',
  'performance','contentRanking','forms','characterCounter','videoScripts','storyScripts','scriptTime',
  'storyCalendar','monthlyPlanning','internalPlanning','editorialLine','engagementRate','profileAnalysis',
  'gridManual','socialCrop','feedPreview','captionFormatter','textBank','campaignLinks','resultsSummary',
  'holidays','clients','projects','services','teamRecords','squads','timesheet'
];

export const roleDefaults = {
  admin: capabilityKeys,
  manager: capabilityKeys.filter(key => !['users','passwords','clientData','connectSocial','instagram'].includes(key)),
  member: capabilityKeys.filter(key => !['finance','proposals','crm','instagram','connectSocial','passwords','users','clientData'].includes(key)),
  viewer: capabilityKeys.filter(key => !['finance','proposals','crm','instagram','connectSocial','passwords','users','clientData','chatGroups'].includes(key))
};

export function userCapabilities(user) {
  if (!user) return [];
  if (user.role === 'admin') return capabilityKeys;
  const stored = user.permissions;
  if (Array.isArray(stored)) return stored.filter(key => capabilityMap[key]);
  if (stored && Array.isArray(stored.grants)) return stored.grants.filter(key => capabilityMap[key]);
  return roleDefaults[user.role] || [];
}

export function hasCapability(user, key) {
  return userCapabilities(user).includes(key);
}

export function capabilityForResource(resource) {
  for (const item of capabilities) if (item.resources?.includes(resource)) return item.key;
  return null;
}
export function capabilitiesForResource(resource) {
  return capabilities.filter(item => item.resources?.includes(resource)).map(item => item.key);
}

export function clientScope(user) {
  if (!user || user.role === 'admin') return { all: true, clientIds: [] };
  const scope = user.client_scope ?? user.clientScope;
  if (!scope || scope.all === true) return { all: true, clientIds: [] };
  return { all: false, clientIds: Array.isArray(scope.clientIds) ? scope.clientIds : [] };
}

// Functional catalog shared by the API validators and the React forms.
import {projectIconNames} from './projectAppearance.js';
import {activityIconNames} from './activityIcons.js';
const f = (key, label, type = 'text', options = {}) => ({ key, label, type, ...options });
const title = f('title', 'Título', 'text', { required: true });
const client = f('clientId', 'Cliente', 'ref', { resource: 'clients' });
const owner = f('ownerId', 'Responsável', 'user');
const description = f('description', 'Descrição', 'textarea');
const due = f('dueDate', 'Prazo', 'date');
const money = f('amount', 'Valor (R$)', 'number', { min: 0 });
const tags = f('tags', 'Etiquetas', 'tagList');
const folder = f('folder', 'Pasta');
// Data em que o item foi para a lixeira (vazio = ativo). Campo de sistema: não aparece no formulário.
const trashedAt = f('trashedAt', 'Na lixeira desde', 'text', { system: true });
const m = (key, path, title, singular, description, fields, statuses = [], extra = {}) =>
  ({ key, path, title, singular, description, fields, statuses, group: 'principal', ...extra });
export const modules = [
  m('clients', 'clientes', 'Clientes', 'cliente', 'Relacionamento, contatos e histórico da sua agência.', [
    f('title', 'Nome do cliente', 'text', { required: true }), f('contact', 'Pessoa de contato'), f('email', 'E-mail', 'email'),
    f('phone', 'Telefone'), f('document', 'CPF/CNPJ'), f('address', 'Endereço'), f('since', 'Cliente desde', 'date'),
    f('monthlyFee', 'Mensalidade (R$)', 'number', { min: 0 }), f('billingDay', 'Dia de cobrança', 'number', { min: 1, max: 31 }),
    f('notes', 'Observações', 'textarea'), f('color', 'Cor', 'color'),
    f('avatarId','Foto do cliente','asset'),f('darkAvatarId','Foto no modo escuro','asset'),f('coverId','Foto de capa','asset'),f('segment','Segmento')
  ], ['Ativo', 'Pausado', 'Inativo', 'Arquivado'], { source: 'F09' }),
  m('specialDates', 'datas-comemorativas', 'Datas comemorativas', 'data especial', 'Marcos que a agência acompanha no calendário editorial.', [
    f('title', 'Nome da data', 'text', {required: true}),
    f('date', 'Data', 'date', {required: true}),
    f('repeat', 'Repetição', 'select', {options: ['Nenhuma', 'Semanal', 'Mensal', 'Anual'], required: true, default: 'Nenhuma'}),
    f('repeatUntil', 'Repetir até', 'date'),
    f('notes', 'Observação', 'textarea')
  ], [], {hidden: true, source: 'F27'}),
  m('strategies', 'estrategia', 'Central Estratégica', 'estratégia', 'Registre o posicionamento e o plano editorial de cada cliente em oito áreas estruturadas.', [
    f('clientId', 'Cliente', 'ref', { resource: 'clients', required: true }),
    f('overview', 'Visão geral', 'richtext'), f('persona', 'Persona', 'richtext'), f('moodboard', 'Moodboard e referências visuais', 'richtext'),
    f('xray', 'Raio-X do negócio', 'richtext'), f('competitors', 'Concorrentes', 'richtext'), f('positioning', 'Posicionamento', 'richtext'),
    f('visualIdentity', 'Identidade visual', 'richtext'), f('editorialLine', 'Linha editorial', 'richtext')
  ], [], { source: 'F09', group: 'mais' }),
  m('boardFolders', 'pastas-de-quadros', 'Pastas de quadros', 'pasta', 'Pastas compartilhadas para organizar a produção.', [title], [], { hidden: true, source: 'F05' }),
  m('boards', 'quadros', 'Quadros', 'quadro', 'Quadros e etapas da produção.', [title, client, folder,
    f('folderId', 'Pasta de quadros', 'ref', { resource: 'boardFolders' }),
    f('template', 'Modelo de quadro', 'select', { options: ['Kanban padrão', 'Produção de conteúdo', 'Aprovação de cliente', 'Comercial'], default: 'Kanban padrão' }), description,
    f('columns', 'Colunas', 'lines', { required: true, default: 'A fazer\nFazendo\nFeito' }), f('powerUps', 'Power-ups', 'powerUps'),
    f('columnColors', 'Cores das colunas', 'columnColors'),
    f('demandOrder', 'Ordem das demandas', 'select', { options: ['board','client','title','due','scheduled'] }),
    f('routeApproved', 'Etapa quando aprovado'), f('routeChanges', 'Etapa quando houver alterações'),
    f('routeRejected', 'Etapa quando reprovado')], [], { hidden: true, source: 'F05' }),
  m('taskTypes', 'tipos-de-demanda', 'Tipos de demanda', 'tipo de demanda', 'Classificações compartilhadas da produção.', [title,f('color','Cor','color')], [], {hidden:true,source:'F05'}),
  m('tasks', 'demandas', 'Demandas', 'demanda', 'Organize a produção, acompanhe prazos e revise entregas.', [
    title, client, f('boardId', 'Quadro', 'ref', { resource: 'boards', required: true }), owner,
    f('kind', 'Tipo do card', 'select', { options: ['Demanda', 'Post'], default: 'Demanda' }),
    f('coverId','Capa da demanda','asset'),f('workTypeId', 'Tipo de demanda', 'ref', {resource:'taskTypes'}),
    f('format', 'Formato do post', 'select', { options: ['Automático', 'Feed', 'Story', 'Reels'], default: 'Feed' }),
    f('priority', 'Prioridade', 'select', { options: ['Baixa', 'Normal', 'Alta', 'Urgente'], default: 'Normal' }),
    f('column', 'Coluna', 'column', { default: 'A fazer' }), f('projectId', 'Projeto', 'ref', { resource: 'projects' }),
    f('assignees', 'Outros responsáveis', 'users'), f('checklists', 'Checklists', 'checklists'), f('deliveredItems', 'Itens entregues', 'deliveredItems'), f('approvalComponents', 'Itens para aprovação individual (um por linha)', 'lines'),
    f('portalVisible', 'Exibir esta demanda no portal do cliente', 'checkbox'), f('requestInfo', 'Pedido de informação ao cliente', 'textarea'),
    f('description', 'Descrição detalhada', 'richtext'), f('caption', 'Legenda', 'richtext'), tags, f('startDate', 'Início', 'date'), due, f('scheduledAt', 'Postagem', 'datetime-local'),
    f('publishMode', 'Modo de programação', 'select', { options: ['Não programado','Programação manual','Programação automática'], default: 'Não programado' }),
    f('networks', 'Redes da publicação', 'lines'), f('approvalMode', 'Forma de aprovação', 'select', { options: ['Rápida','Detalhada'], default: 'Rápida' }),
    f('approvalDestinationApproved', 'Destino após aprovação', 'text'), f('approvalDestinationChanges', 'Destino após pedido de alteração', 'text'),
    f('approvalDestinationRejected', 'Destino após reprovação', 'text'), f('markApprovalTags', 'Marcar etiquetas após aprovação', 'checkbox'),
    f('mediaIds', 'Mídias ativas', 'lines'), f('boardRank', 'Posição na coluna', 'number'), f('estimatedHours', 'Horas estimadas', 'number', { min: 0 }), f('coverColor', 'Cor da capa', 'color'), f('batchQueued', 'No próximo envio em lote', 'checkbox')
  ], ['Aberta', 'Concluída', 'Arquivada'], { source: 'F05', view: 'board', checklist: true }),
  m('events', 'agenda', 'Agenda', 'atividade', 'Compromissos, prazos e a programação da equipe.', [
    title, description, client, owner, f('startAt', 'Início', 'datetime-local', { required: true }),
    f('endAt', 'Fim', 'datetime-local', { required: true }), f('scope', 'Visibilidade', 'select', { options: ['Equipe', 'Pessoal'], default: 'Equipe' }),
    f('recurrence', 'Repetição', 'select', { options: ['Nenhuma', 'Semanal', 'Mensal'], default: 'Nenhuma' }), f('repeatUntil', 'Repetir até', 'date'), f('location', 'Local'),
    f('icon', 'Ícone', 'select', { options: activityIconNames }), f('clientIds', 'Clientes', 'refs', { resource: 'clients' }), f('assignees', 'Equipe', 'users'), f('guests', 'Convidados por e-mail', 'lines')
  ], ['Agendada', 'Concluída', 'Cancelada'], { source: 'F04', view: 'calendar' }),
  m('ideas', 'acervo', 'Acervo de Pauta', 'pauta', 'Capture ideias e transforme boas pautas em produção.', [
    f('title', 'Ideia', 'text', { required: true }), description, client, owner, f('format', 'Formato', 'select', { options: ['Post', 'Vídeo', 'Story', 'Artigo', 'Outro'],default:'Post' }), tags, f('links', 'Links (um por linha)', 'lines'), f('mentions','Pessoas marcadas','users')
  ], ['Nova', 'Na pauta', 'Usada', 'Arquivada'], { source: 'F06' }),
  m('socialPosts', 'social', 'Social', 'publicação', 'Planejamento editorial. Publicação e métricas dependem de conexão com o provedor.', [
    title, client, f('network', 'Rede social', 'select', { options: ['Instagram', 'Facebook', 'LinkedIn', 'YouTube'] }),
    f('caption', 'Legenda', 'richtext'), f('networks', 'Redes selecionadas', 'lines'), f('format', 'Formato', 'select', { options: ['Automático','Feed','Reels','Story'], default: 'Automático' }), f('mediaIds', 'Mídias', 'lines'), f('firstComment', 'Primeiro comentário', 'textarea'), f('scheduledAt', 'Data planejada', 'datetime-local'), f('publishedDate', 'Data da publicação', 'date'),
    f('publishedUrl', 'Link da publicação', 'url'), f('reach', 'Alcance', 'number', { min: 0 }), f('impressions', 'Impressões', 'number', { min: 0 }),
    f('likes', 'Curtidas', 'number', { min: 0 }), f('comments', 'Comentários', 'number', { min: 0 }), f('saves', 'Salvamentos', 'number', { min: 0 }),
    f('shares', 'Compartilhamentos', 'number', { min: 0 }), f('linkClicks', 'Cliques no link', 'number', { min: 0 })
  ], ['Rascunho', 'Pronto para conexão', 'Publicado', 'Cancelado'], { source: 'F08' }),
  m('proposals', 'propostas', 'Propostas', 'proposta', 'Da oferta comercial ao contrato, com itens e valores calculados.', [
    title, f('archived','Arquivada','checkbox'), client, f('leadId', 'Oportunidade', 'ref', { resource: 'leads' }), f('number', 'Número'), f('contact', 'Contato'), f('templateId', 'Modelo de proposta', 'ref', { resource: 'proposalTemplates' }),
    f('expiresAt', 'Validade', 'date'), f('coverId','Capa da proposta','asset'), f('items', 'Itens da proposta', 'items'), f('proposalText', 'Conteúdo da proposta', 'richtext'), f('terms', 'Condições de pagamento', 'textarea'),
    f('paymentCondition','Condição de pagamento','select',{options:['À vista','Parcelado']}),f('setupFee','Entrada','number',{min:0}),f('installments','Parcelas','number',{min:1,max:120}),f('paymentMethods','Formas de pagamento','lines'),f('paymentSchedule','Cronograma de pagamento','paymentSchedule'),f('observations','Observações públicas','richtext'),f('notes', 'Observações internas', 'textarea')
  ], ['Rascunho', 'Em andamento', 'Enviada', 'Pediu alterações', 'Aceita', 'Recusada'], { source: 'F10' }),
  m('proposalTemplates', 'modelos-de-proposta', 'Modelos de proposta', 'modelo', 'Edite estruturas reutilizáveis e aplique o conteúdo a propostas da agência.', [
    f('title', 'Nome do modelo', 'text', { required: true }), f('headerContent','Cabeçalho do modelo','richtext'),f('content', 'Conteúdo do modelo', 'richtext'),f('footerContent','Rodapé do modelo','richtext'),
    f('isDefault', 'Usar como modelo padrão', 'checkbox', { default: false })
  ], [], { source: 'F10', group: 'mais' }),
  m('contracts', 'contratos', 'Contratos', 'contrato', 'Registre acordos e acompanhe vigência e renovação.', [
    title, f('sourceMode','Origem do documento','select',{options:['Modelo','PDF']}),f('sourcePdfId','PDF do contrato','pdfAsset'),f('clientId', 'Cliente', 'ref', { resource: 'clients', required: true }), f('serviceId', 'Serviço', 'ref', { resource: 'services' }),
    f('templateId', 'Modelo de contrato', 'ref', { resource: 'contractTemplates' }), f('scope', 'Escopo', 'textarea'), f('contractText', 'Conteúdo do contrato', 'richtext'), money, f('cadence', 'Período', 'select', { options: ['Mensal', 'Trimestral', 'Semestral', 'Anual', 'Única'] }),
    f('startDate', 'Início', 'date'), f('renewalDate', 'Renovação', 'date'), f('signedDate', 'Data da assinatura já realizada', 'date'),
    f('signedUrl', 'Link do documento assinado', 'url'), f('signedBy','Quem assinou pelo cliente'),
    f('includeManual','Incluir manual do cliente','checkbox'),f('manualTitle','Título do manual'),f('manualContent','Manual do cliente','richtext'),f('signatureParty','Assinatura aguardada','select',{options:['Cliente','Agência']}), f('notes', 'Observações', 'textarea')
  ], ['Rascunho', 'Aguardando assinatura', 'Assinado externamente', 'Assinado no sistema', 'Encerrado'], { source: 'F11' }),
  m('contractTemplates', 'modelos-de-contrato', 'Modelos de contrato', 'modelo', 'Edite estruturas reutilizáveis e aplique o conteúdo a contratos da agência.', [
    f('title', 'Nome do modelo', 'text', { required: true }), f('content', 'Conteúdo do modelo', 'richtext'),
    f('isDefault', 'Usar como modelo padrão', 'checkbox', { default: false })
  ], [], { source: 'F11', group: 'mais' }),
  m('transactions', 'financeiro', 'Financeiro', 'lançamento', 'Receitas, despesas e acompanhamento do caixa.', [
    f('expenseKind','Classificação da despesa','select',{options:['Fixa','Variável','Impostos','Pessoas'],default:'Variável'}), tags,
    f('title', 'Descrição', 'text', { required: true }), f('type', 'Tipo', 'select', { options: ['Receita', 'Despesa'], required: true, default: 'Receita' }),
    f('amount', 'Valor (R$)', 'number', { required: true, min: 0.01 }), f('accountId', 'Conta', 'ref', { resource: 'accounts', required: true }),
    f('supplierId','Fornecedor','ref',{resource:'financeContacts'}), f('categoryId', 'Categoria', 'ref', { resource: 'categories' }), f('serviceId', 'Serviço', 'ref', { resource: 'services' }), client, f('projectId', 'Projeto', 'ref', { resource: 'projects' }),
    f('contact', 'Contato'), f('supplier', 'Fornecedor / equipe'), f('invoiceNumber', 'Nota fiscal / documento'), f('competenceDate', 'Competência', 'date'),
    f('cardId', 'Cartão', 'ref', { resource: 'cards' }), f('cardInvoiceId', 'Fatura do cartão', 'ref', { resource: 'cardInvoices' }),
    f('dueDate', 'Vencimento', 'date', { required: true }), f('paidDate', 'Data do pagamento/recebimento', 'date'), f('notes', 'Observações', 'textarea')
  ], ['Pendente', 'Pago', 'Cancelado'], { source: 'F12' }),
  m('cards', 'cartoes', 'Cartões corporativos', 'cartão', 'Cadastre cartões e acompanhe limites, fechamento e vencimento.', [
    title,f('brand','Bandeira','select',{options:['Visa','Mastercard','Elo','American Express','Hipercard','Outra']}),f('accountId','Conta de pagamento','ref',{resource:'accounts'}),f('color','Cor','color'), f('issuer', 'Emissor / banco'), f('lastFour', 'Últimos quatro dígitos', 'text', { maxLength: 4 }), money,
    f('closingDay', 'Dia de fechamento', 'number', { min: 1, max: 31 }), f('dueDay', 'Dia de vencimento', 'number', { min: 1, max: 31 })
  ], ['Ativo', 'Inativo'], { source: 'F12', group: 'mais' }),
  m('cardInvoices', 'faturas-cartao', 'Faturas de cartão', 'fatura', 'Registre faturas, itens associados e pagamentos pelo caixa da agência.', [
    title, f('cardId', 'Cartão', 'ref', { resource: 'cards', required: true }), f('month', 'Competência', 'date', { required: true }),
    f('dueDate', 'Vencimento', 'date', { required: true }), f('amount', 'Valor (R$)', 'number', { required: true, min: 0.01 }), f('notes', 'Observações', 'textarea')
  ], ['Pendente', 'Paga', 'Cancelada'], { source: 'F12', group: 'mais' }),
  m('payroll', 'folha-de-pagamento', 'Folha de pagamento', 'folha', 'Registre competência e valores da equipe e lance o pagamento no fluxo de caixa.', [
    title, f('employee', 'Pessoa / fornecedor'), f('competenceDate', 'Competência', 'date', { required: true }),
    f('gross', 'Valor bruto (R$)', 'number', { required: true, min: 0 }), f('additions', 'Adicionais (R$)', 'number', { min: 0 }),
    f('deductions', 'Descontos (R$)', 'number', { min: 0 }), f('amount', 'Valor líquido (R$)', 'number', { required: true, min: 0.01 }),
    f('dueDate', 'Vencimento', 'date', { required: true }), f('notes', 'Observações', 'textarea')
  ], ['Pendente', 'Pago', 'Cancelado'], { source: 'F12', group: 'mais' }),
  m('accounts', 'contas', 'Contas financeiras', 'conta', 'Contas de caixa e bancos.', [title,f('type','Tipo','select',{options:['Conta bancária','Caixa']}),f('color','Cor','color'), f('openingBalance', 'Saldo inicial (R$)', 'number'), f('bank', 'Banco')], ['Ativa', 'Inativa'], { hidden: true, source: 'F12' }),
  m('categories', 'categorias', 'Categorias', 'categoria', 'Classificação dos lançamentos.', [title, f('type', 'Tipo', 'select', { options: ['Receita', 'Despesa', 'Ambos'], default: 'Ambos' }), f('expenseKind','Tipo da despesa','select',{options:['Fixa','Variável','Impostos','Pessoas']}),f('dreGroup','Grupo do DRE','select',{options:['Deduções','Custos dos serviços','Despesas operacionais','Resultado financeiro']}),f('monthlyGoal','Meta mensal','number',{min:0}),f('color','Cor','color'),f('icon','Ícone','select',{options:projectIconNames})], [], { hidden: true, source: 'F12' }),
  m('financeContacts','financeiro/contatos','Contatos financeiros','fornecedor','Fornecedores e pessoas vinculadas aos lançamentos.',[f('title','Nome','text',{required:true}),f('type','Tipo','select',{options:['Pagamento','Recebimento','Pagamento e recebimento'],required:true}),f('document','CPF ou CNPJ'),f('category','Categoria'),f('email','E-mail','email'),f('phone','Telefone'),f('address','Endereço'),f('pix','Chave PIX'),f('bankDetails','Dados bancários'),f('monthlyFee','Valor mensal','number',{min:0}),f('paymentDay','Dia do pagamento','number',{min:1,max:31}),f('notes','Observações','textarea')],['Ativo','Inativo'],{hidden:true,source:'F12'}),
  m('mediaPlans', 'plano-de-midia', 'Plano de Mídia', 'pedido', 'Pedidos de inserção e planos de produção.', [
    title, client, f('kind', 'Documento', 'select', { options: ['Pedido de Inserção', 'Plano de Produção'] }), f('campaign', 'Campanha'),
    f('mediaType', 'Tipo de mídia', 'select', { options: ['TV', 'Rádio', 'Jornal', 'Revista', 'OOH', 'Digital', 'Outro'] }),
    f('vehicle', 'Veículo'), f('startDate', 'Início', 'date'), f('endDate', 'Fim', 'date'), money,
    f('commission', 'Comissão (%)', 'number', { min: 0, max: 100 }), f('insertions', 'Grade de inserções (uma por linha)', 'lines'), description
  ], ['Aberto', 'Aprovado', 'Concluído', 'Cancelado'], { source: 'F13' }),
  m('mindMaps', 'mapa-mental', 'Mapa Mental', 'mapa', 'Planeje objetivos e ideias em um mapa visual.', [title, client, folder,
    f('template', 'Modelo', 'select', { options: ['Em branco', 'Planejamento de campanha', 'Briefing de cliente', 'Pilares de conteúdo'] }), description, trashedAt
  ], [], { source: 'F14', canvas: true }),
  m('funnels', 'funil', 'Funil', 'funil', 'Desenhe jornadas com etapas e conexões.', [title, client, folder,
    f('template', 'Modelo', 'select', { options: ['Em branco', 'Lançamento de curso', 'Webinar de vendas', 'Captura de leads e oferta de entrada', 'Loja com order bump', 'Mentoria por aplicação', 'Newsletter para produto digital', 'Funil completo', 'Lançamento', 'Captura de leads', 'Newsletter', 'Jornada completa'] }), description, trashedAt
  ], [], { source: 'F15', canvas: true }),
  m('canvasFolders', 'pastas-de-canvas', 'Pastas', 'pasta', 'Pastas de funis e mapas mentais.', [title, f('color', 'Cor', 'color'), f('scope', 'Área', 'select', { options: ['funnels', 'mindMaps'], required: true })], [], { hidden: true, source: 'F15' }),
  m('leads', 'comercial', 'Comercial', 'oportunidade', 'Acompanhe contatos, próximos passos e negociações.', [
    title, f('company', 'Empresa'), f('contact','Contato'), f('email', 'E-mail', 'email'), f('phone', 'Telefone'), f('document', 'CPF/CNPJ'), f('address','Endereço'), owner, money,
    f('setupFee','Valor de setup (R$)','number',{min:0}),f('expectedClose','Previsão de fechamento','date'),f('source','Origem'),tags,
    f('lossReason','Motivo da perda'),f('segment', 'Segmento'), f('lastContact', 'Último contato', 'date'), f('nextStep', 'Próximo passo'), due, f('notes', 'Histórico e observações', 'textarea')
  ], ['Novo Lead', 'Contato Feito', 'Orçamento', 'Proposta', 'Negociação', 'Fechado', 'Perdido'], { source: 'F16', view: 'board' }),
  m('projects', 'projetos', 'Projetos', 'projeto', 'Entregas, orçamento e prazos agrupados por cliente.', [
    title, f('clientId', 'Cliente', 'ref', { resource: 'clients', required: true }), f('serviceId', 'Serviço', 'ref', { resource: 'services' }), f('squadId', 'Squad', 'ref', { resource: 'squads' }), owner, description, f('startDate', 'Início', 'date'), due, money,
    f('coverGradient','Degradê de capa','select',{options:Array.from({length:14},(_,index)=>'gradiente-'+(index+1)),default:'gradiente-1'}),f('color','Cor de capa','color'),f('icon','Ícone do projeto','select',{options:projectIconNames})
  ], ['Planejado', 'Em andamento', 'Revisão', 'Concluído', 'Cancelado', 'Pausado'], { source: 'F19', group: 'mais' }),
  m('services', 'servicos', 'Serviços', 'serviço', 'Seu catálogo de serviços e condições comerciais.', [
    f('title', 'Nome do serviço', 'text', { required: true }), f('color','Cor do serviço','color'),f('icon','Ícone do serviço','select',{options:projectIconNames}), f('category', 'Categoria'), f('delivery', 'Prazo de entrega'), money,
    f('cadence', 'Cobrança', 'select', { options: ['Mensal', 'Trimestral', 'Semestral', 'Anual', 'Única', 'Por hora'], default: 'Mensal' }),
    f('audience', 'Para quem'), description, f('inclusions', 'O que está incluso (uma linha por item)', 'lines'), f('notes', 'Observações internas', 'textarea'), f('public', 'Visível na tabela pública', 'checkbox')
  ], ['Ativo', 'Inativo'], { source: 'F20', group: 'mais' }),
  m('squads', 'squads', 'Squads', 'squad', 'Equipes com membros e clientes de atendimento.', [title, f('leaderId', 'Líder da equipe', 'user'), f('color', 'Cor da equipe', 'color'), f('avatarId','Foto do squad','asset'), f('icon', 'Ícone da equipe', 'select', { options: projectIconNames }), description,
    f('members', 'Membros', 'users'), f('clientIds', 'Clientes atendidos', 'refs', { resource: 'clients' })
  ], ['Ativo', 'Inativo'], { source: 'F21', group: 'mais' }),
  m('onboardingTemplates','modelos-de-onboarding','Modelos de onboarding','modelo','Etapas reutilizáveis para receber clientes.',[title,f('sectors','Setores','lines'),description],[],{hidden:true,group:'mais',source:'F22',checklist:true}),
  m('onboardings', 'onboarding', 'Onboarding', 'jornada', 'Acompanhe a implantação e os próximos passos de cada cliente.', [
    title, f('clientId', 'Cliente', 'ref', { resource: 'clients', required: true }), owner, due,
    f('templateId','Modelo de onboarding','ref',{resource:'onboardingTemplates'}),f('sectors', 'Setores (um por linha)', 'lines', { default: 'Configuração\nAtendimento\nFinanceiro\nEstratégia\nCriação\nSocial' }), description
  ], ['Em andamento', 'Concluído'], { source: 'F22', group: 'mais', checklist: true }),
  m('notes', 'notas', 'Notas', 'nota', 'Anotações e conhecimento da equipe, por pasta ou cliente.', [title, client, folder,
    f('content', 'Conteúdo', 'richtext'), f('blocks', 'Blocos da nota', 'noteBlocks'), f('scope', 'Visibilidade', 'select', { options: ['Equipe', 'Pessoal'], default: 'Equipe' }), f('sharedWith', 'Compartilhar com', 'users')
  ], [], { source: 'F24', group: 'mais' }),
  m('checklists', 'checklist', 'Checklist', 'checklist', 'Listas de execução para o seu dia e seus projetos.', [title, client, owner, folder, due,
    f('scope', 'Visibilidade', 'select', { options: ['Equipe', 'Pessoal'], default: 'Pessoal' }),
    f('initialItems', 'Itens iniciais (um por linha)', 'lines'), f('sharedWith', 'Compartilhar com', 'users')
  ], ['Em andamento', 'Concluído'], { source: 'F25', group: 'mais', checklist: true }),
  m('forms', 'formularios', 'Formulários', 'formulário', 'Crie perguntas e compartilhe um link para receber respostas.', [title, description, client,
    f('questions', 'Perguntas', 'questions')
  ], ['Ativo', 'Inativo'], { source: 'F27', hidden: true }),
  m('textBank', 'banco-de-textos', 'Banco de textos', 'texto', 'Respostas, legendas e trechos reutilizáveis.', [title, folder, tags, f('content', 'Texto', 'textarea')], [], { source: 'F27', hidden: true }),
  m('scripts', 'roteiros', 'Roteiros', 'roteiro', 'Cenas, locução e planejamento de vídeos e stories.', [title, client,
    f('kind', 'Formato', 'select', { options: ['Vídeo', 'Stories', 'Áudio'] }), f('scriptFormat','Formato do roteiro','select',{options:['Reels','Vídeo vertical','Vídeo horizontal','Institucional','Stories','Áudio']}),f('objective','Objetivo','textarea'),f('audience','Público'),f('tone','Tom'),f('cta','CTA'),f('hashtags','Hashtags'),f('caption','Legenda sugerida','textarea'),f('scenes','Cenas','scriptScenes'),f('showNotes','Mostrar observações no link','checkbox'),f('displayFields','Campos visíveis','scriptDisplay'),f('content', 'Cenas e texto', 'textarea'), due
  ], ['Rascunho', 'Em revisão', 'Concluído'], { source: 'F27', hidden: true }),
  m('editorialPlans', 'planejamento', 'Planejamento editorial', 'planejamento', 'Planeje conteúdos e converta cada pauta em uma demanda.', [title, client, owner,
    f('planning','Planejamento estruturado','planning'),f('planType', 'Tipo de planejamento', 'select', { options: ['Calendário de Stories', 'Planejamento mensal', 'Planejamento interno'], default: 'Planejamento interno' }), f('date', 'Data', 'date'), f('channel', 'Canal'), f('content', 'Conteúdo', 'textarea'), tags
  ], ['Ideia', 'Planejado', 'Em produção', 'Concluído'], { source: 'F27', hidden: true }),
  m('conversations', 'conversas', 'Conversas', 'conversa', 'Conversas internas da equipe.', [title, f('members', 'Participantes', 'users', { required: true }),f('kind','Tipo','select',{options:['Direta','Grupo'],default:'Direta'}),f('color','Cor do grupo','color'),f('icon','Ícone do grupo','select',{options:projectIconNames})], [], { source: 'F17', hidden: true }),
  m('cadences', 'cadencias', 'Cadências de relacionamento', 'cadência', 'Sequências internas de acompanhamento de oportunidades, com tarefas e avisos programados.', [title,
    f('steps', 'Etapas da cadência', 'cadenceSteps', { required: true })
  ], ['Ativa', 'Inativa'], { source: 'F16', hidden: true }),
  m('automations', 'automacoes', 'Automações do CRM', 'regra', 'Regras sobre oportunidades, executadas e registradas no servidor.', [title,
    f('condition', 'Condição', 'select', { options: ['Dias sem contato', 'Dias na etapa'], required: true }),
    f('days', 'Dias', 'number', { min: 1, required: true }), f('stage', 'Etapa (opcional)', 'select', { options: ['Novo Lead', 'Contato Feito', 'Orçamento', 'Proposta', 'Negociação'] }),
    f('action', 'Ação', 'select', { options: ['Criar tarefa', 'Avisar responsável', 'Marcar perdido'], required: true })
  ], ['Ativa', 'Inativa'], { source: 'F16', hidden: true })
];
export const moduleMap = Object.fromEntries(modules.map(m => [m.key, m]));

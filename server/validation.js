import {powerUpTriggerKeys,powerUpActionKeys} from '../shared/powerUps.js';
import {planningSchema} from './planningSchema.js';
import { z } from 'zod';
import { moduleMap } from '../shared/catalog.js';
import {onboardingSources} from '../shared/onboardingDefaults.js';
export const uuid = z.uuid();
const blank = schema => z.union([schema, z.literal('')]).optional();
const tagColors = ['#6958cf','#d98427','#28866b','#2879b8','#cc4356','#8d5da3','#64748b','#bf8f1e'];
const tagListSchema = z.preprocess(value => typeof value === 'string'
  ? value.split(',').map(name => name.trim()).filter(Boolean).map(name => ({name,color:tagColors[0]}))
  : value,
z.array(z.object({name:z.string().trim().min(1).max(80),color:z.string().regex(/^#[\da-fA-F]{6}$/)}).strict()).max(50).optional());
export const questionSchema = z.object({
  id: z.string().min(1).max(80), title: z.string().trim().min(1).max(500),
  type: z.enum(['text','textarea','email','tel','number','date','select','checkbox','rating','yesno','stars','emoji','slider','scale','nps']),
  required: z.boolean().default(false), options: z.array(z.string().max(300)).max(100).default([]),
  minLabel: z.string().trim().max(80).optional(), maxLabel: z.string().trim().max(80).optional()
}).strict();
export function validate(resource, input) {
  const mod = moduleMap[resource];
  const shape = { status: mod.statuses.length ? z.enum(mod.statuses) : z.literal('').optional() };
  for (const field of mod.fields) {
    let value;
    if (field.type === 'number') {
      value = resource === 'socialPosts' && ['reach','impressions','likes','comments','saves','shares','linkClicks'].includes(field.key)
        ? z.number().int().min(0)
        : z.number().finite();
      if (field.min !== undefined) value = value.min(field.min);
      if (field.max !== undefined) value = value.max(field.max);
      value = field.required ? value : value.optional();
    } else if (field.type==='paymentSchedule') value=z.array(z.object({dueDate:z.iso.date(),amount:z.number().finite().min(0)}).strict()).max(120).optional();
    else if (['ref','user','asset','pdfAsset'].includes(field.type)) value = field.required ? uuid : blank(uuid);
    else if (['refs','users'].includes(field.type)) value = z.array(uuid).max(200).optional();
    else if (field.type === 'checkbox') value = z.boolean().optional();
    else if (field.type === 'items') value = z.array(z.object({
      title: z.string().trim().min(1).max(500), serviceId: blank(uuid), quantity: z.number().positive().max(100000),
      price: z.number().min(0).max(100000000), cadence: z.string().max(100).optional(), scope: z.string().max(10000).optional()
    }).strict()).max(200).optional();
    else if (field.type === 'checklists') value = z.array(z.object({id:uuid,title:z.string().trim().min(1).max(200),items:z.array(z.object({id:uuid,title:z.string().trim().min(1).max(1000),done:z.boolean()}).strict()).max(300)}).strict()).max(20).optional();
    else if (field.type === 'noteBlocks') value = z.array(z.object({id:uuid,type:z.enum(['paragraph','h1','h2','h3','bullet','ordered','quote','code','check','divider','richtext']),text:z.string().max(100000),done:z.boolean().optional()}).strict()).max(300).optional();
    else if (field.type === 'questions') value = z.array(questionSchema).min(1).max(100);
    else if(field.type==='scriptScenes')value=z.array(z.object({id:uuid,title:z.string().trim().min(1).max(200),seconds:z.number().finite().min(0).max(86400),visual:z.string().max(20000).optional(),shot:z.string().max(200).optional(),screenText:z.string().max(20000).optional(),speech:z.string().max(20000).optional(),audio:z.string().max(20000).optional(),notes:z.string().max(20000).optional()}).strict()).max(100).optional();
    else if(field.type==='planning')value=planningSchema.optional();
    else if(field.type==='scriptDisplay')value=z.partialRecord(z.enum(['scriptFormat','objective','audience','tone','cta','hashtags','caption','visual','shot','screenText','speech','audio','seconds','notes']),z.boolean()).optional();
    else if (field.type === 'cadenceSteps') value = z.array(z.object({
      id: uuid, afterDays: z.number().int().min(0).max(3650),
      action: z.enum(['Criar tarefa','Avisar responsável','Marcar perdido']),
      title: z.string().trim().min(1).max(500)
    }).strict()).min(1).max(30);
    else if (field.type === 'deliveredItems') value = z.array(z.object({id:uuid,workTypeId:uuid,quantity:z.number().int().min(1).max(10000)}).strict()).max(50).optional();
    else if (field.type === 'powerUps') value = z.array(z.object({id:uuid,column:z.string().trim().min(1).max(2000),taskId:uuid.optional(),trigger:z.enum(powerUpTriggerKeys),triggerValue:z.string().max(200).optional(),action:z.enum(powerUpActionKeys),actionValue:z.union([z.string().max(2000),z.array(uuid).max(50),z.number().min(0).max(10000)]).optional(),enabled:z.boolean()}).strict()).max(100).optional();
    else if (field.type === 'tagList') value = tagListSchema;
    else if (field.type === 'columnColors') value = z.record(z.string().min(1).max(2000),z.string().regex(/^#[\da-fA-F]{6}$/)).refine(colors=>Object.keys(colors).length<=200).optional();
    else if (field.type === 'lines') value = z.array(z.string().trim().min(1).max(2000)).max(200).optional();
    else if (field.type === 'select') value = field.required ? z.enum(field.options) : blank(z.enum(field.options));
    else if (field.type === 'email') value = blank(z.email());
    else if (field.type === 'url') value = blank(z.url().refine(v => /^https?:\/\//.test(v), 'Use um link HTTP ou HTTPS.'));
    else if (field.type === 'date') value = field.required ? z.iso.date() : blank(z.iso.date());
    else if (field.type === 'datetime-local') value = field.required ? z.iso.datetime({ offset: true }) : blank(z.iso.datetime({ offset: true }));
    else value = field.required ? z.string().trim().min(1).max(500) : z.string().max(['textarea','richtext'].includes(field.type) ? 100000 : 2000).optional();
    shape[field.key] = value;
  }
  if(['onboardings','onboardingTemplates'].includes(resource))shape.sectors=resource==='onboardingTemplates'?z.array(z.string().trim().min(1).max(120)).min(1).max(50):z.array(z.string().trim().min(1).max(120)).min(1).max(50).optional();
  if (mod.checklist) {
    const checkItem = { id: uuid, title: z.string().trim().min(1).max(1000), done: z.boolean() };
    if (resource === 'checklists') Object.assign(checkItem,{period:z.enum(['Manhã','Tarde','Noite']).optional()});
    if (['onboardings','onboardingTemplates'].includes(resource)) Object.assign(checkItem,{ownerId:blank(uuid),dueDate:blank(z.iso.date()),sector:z.string().trim().min(1).max(120).optional(),source:z.enum(onboardingSources).optional()});
    shape.checkItems = z.array(z.object(checkItem).strict()).max(300).optional();
  }
  if (resource === 'tasks') {
    shape.approvalComponents = z.array(z.string().trim().min(1).max(200)).max(30).optional();
    shape.mediaIds = z.array(uuid).max(50).optional();
    shape.portalVisible = z.boolean().optional();
    shape.requestInfo = z.string().max(10000).optional();
  }
  if (mod.canvas) {
    // Mapa mental (árvore com estilos) e funil (etapas com tipo, botão, link e anotação). Campos novos são opcionais,
    // então desenhos antigos ({id,text,x,y,color}) continuam válidos.
    const hex = z.string().regex(/^#[a-fA-F0-9]{6}$/);
    const httpLink = z.union([z.literal(''), z.string().trim().max(2000).url().refine(v => /^https?:\/\//i.test(v), 'Use um link que comece com http:// ou https://.')]);
    shape.nodes = z.array(z.object({ id: uuid, text: z.string().min(1).max(1000), x: z.number().min(-20000).max(20000).optional(), y: z.number().min(-20000).max(20000).optional(), color: hex.optional(),
      parentId: z.union([uuid, z.null()]).optional(), order: z.number().int().min(0).max(100000).optional(), kind: z.string().regex(/^[a-z0-9-]{1,60}$/).optional(),
      description: z.string().max(300).optional(), button: z.string().max(60).optional(), link: httpLink.optional(), note: z.string().max(2000).optional(),
      shape: z.enum(['text', 'underline', 'rect', 'rounded', 'pill', 'cloud']).optional(), textColor: hex.optional(), borderColor: hex.optional(), lineColor: hex.optional(), size: z.enum(['s', 'm', 'l']).optional(),
      bold: z.boolean().optional(), italic: z.boolean().optional(), icon: z.string().regex(/^[a-z-]{1,40}$/).optional(), collapsed: z.boolean().optional(), free: z.boolean().optional(),
      width: z.number().min(60).max(800).optional() }).strict()).max(500).optional();
    shape.edges = z.array(z.object({ from: uuid, to: uuid, label: z.string().max(60).optional(), kind: z.enum(['link']).optional() }).strict()).max(1000).optional();
  }
  const data = z.object(shape).strict().parse(input);
  if (resource === 'specialDates' && (data.title.length > 160 || (data.notes || '').length > 2000))
    throw Object.assign(new Error('Use até 160 caracteres no nome e 2.000 na observação.'), { status: 422 });
  if (resource === 'specialDates' && data.repeatUntil && (data.repeat === 'Nenhuma' || data.repeatUntil < data.date))
    throw Object.assign(new Error('O fim da repetição deve ser igual ou posterior à data inicial.'), { status: 422 });
  if(['categories','accounts','cards'].includes(resource)&&data.color&&!/^#[0-9a-f]{6}$/i.test(data.color))
    throw Object.assign(new Error('Selecione uma cor hexadecimal válida.'),{status:422});
  if(resource==='financeContacts'&&data.paymentDay!==undefined&&!Number.isInteger(data.paymentDay))
    throw Object.assign(new Error('Informe um dia inteiro de 1 a 31.'),{status:422});
  if(resource==='cards'&&['closingDay','dueDay'].some(key=>data[key]!==undefined&&!Number.isInteger(data[key])))
    throw Object.assign(new Error('Informe dias inteiros de 1 a 31.'),{status:422});
  if(resource==='taskTypes'&&(data.title.length>80||!/^#[0-9a-f]{6}$/i.test(data.color||'')))
    throw Object.assign(new Error('Informe um nome de até 80 caracteres e uma cor hexadecimal válida.'),{status:422});
  if(resource==='projects'&&data.startDate&&data.dueDate&&data.dueDate<data.startDate)
    throw Object.assign(new Error('O prazo do projeto deve ser igual ou posterior ao início.'),{status:422});
  if(resource==='projects'&&data.color&&!/^#[0-9a-f]{6}$/i.test(data.color))
    throw Object.assign(new Error('Escolha uma cor hexadecimal válida para o projeto.'),{status:422});
  if(resource==='squads'&&data.color&&!/^#[0-9a-f]{6}$/i.test(data.color))
    throw Object.assign(new Error('Escolha uma cor hexadecimal válida para o squad.'),{status:422});
  if(resource==='proposals'){
    const total=Math.round((data.items||[]).reduce((n,item)=>n+item.quantity*item.price,0)*100),entry=Math.round((data.setupFee||0)*100);
    if(data.installments!==undefined&&!Number.isInteger(data.installments))throw Object.assign(new Error('Informe um número inteiro de parcelas.'),{status:422});
    if(data.paymentSchedule?.length&&data.installments!==undefined&&data.installments!==data.paymentSchedule.length)throw Object.assign(new Error('A quantidade de parcelas deve corresponder ao cronograma.'),{status:422});
    if(entry>total)throw Object.assign(new Error('A entrada não pode exceder o valor da proposta.'),{status:422});
    if(data.paymentSchedule?.length&&data.paymentSchedule.reduce((n,item)=>n+Math.round(item.amount*100),entry)!==total)throw Object.assign(new Error('Entrada e parcelas devem somar o valor total da proposta.'),{status:422});
  }
  if(resource==='boards'&&(!data.columns?.length||data.columns.some(column=>!column.trim())||new Set(data.columns).size!==data.columns.length))
    throw Object.assign(new Error('Informe ao menos uma coluna e remova nomes vazios ou repetidos.'),{status:422});
  if (Array.isArray(data.tags) && new Set(data.tags.map(tag=>tag.name.toLocaleLowerCase())).size!==data.tags.length)
    throw Object.assign(new Error('Remova etiquetas repetidas.'), { status: 422 });
  if (resource === 'events' && new Date(data.endAt) <= new Date(data.startAt)) throw Object.assign(new Error('O fim deve ser posterior ao início.'), { status: 422 });
  if (resource === 'events' && data.recurrence && data.recurrence!=='Nenhuma' && (!data.repeatUntil || data.repeatUntil < data.startAt.slice(0,10))) throw Object.assign(new Error('Informe uma data final igual ou posterior ao primeiro evento.'), { status: 422 });
  if (resource === 'cards' && data.lastFour && !/^\d{4}$/.test(data.lastFour)) throw Object.assign(new Error('Informe somente os quatro últimos dígitos do cartão.'), { status: 422 });
  if (resource === 'payroll' && Math.round(((data.gross||0)+(data.additions||0)-(data.deductions||0))*100)!==Math.round(data.amount*100)) throw Object.assign(new Error('O valor líquido deve ser igual ao bruto mais adicionais, menos descontos.'), { status: 422 });
  if (data.startDate && data.dueDate && data.dueDate < data.startDate) throw Object.assign(new Error('O prazo deve ser posterior ao início.'), { status: 422 });
  if (resource === 'transactions' && data.status === 'Pago' && !data.paidDate) throw Object.assign(new Error('Informe a data do pagamento/recebimento.'), { status: 422 });
  if (resource === 'contracts' && data.status === 'Assinado externamente' && (!data.signedDate || !data.signedUrl)) throw Object.assign(new Error('Informe a data e o link do documento já assinado.'), { status: 422 });
  if (resource === 'forms' && new Set(data.questions.map(q => q.id)).size !== data.questions.length) throw Object.assign(new Error('As perguntas precisam de identificadores únicos.'), { status: 422 });
  if (resource === 'forms') for(const question of data.questions){
    if(['select','checkbox'].includes(question.type)&&!question.options.length)throw Object.assign(new Error(`Adicione opções para: ${question.title}`),{status:422});
    if(new Set(question.options.map(option=>option.trim()).filter(Boolean)).size!==question.options.map(option=>option.trim()).filter(Boolean).length)throw Object.assign(new Error(`Remova opções repetidas em: ${question.title}`),{status:422});
  }
  if (resource === 'tasks' && data.approvalComponents && new Set(data.approvalComponents).size !== data.approvalComponents.length) throw Object.assign(new Error('Os itens de aprovação precisam ter nomes únicos.'), { status: 422 });
  if (resource === 'tasks') {
    const allowedNetworks = new Set(['Instagram','Facebook','TikTok','YouTube','LinkedIn','Threads']);
    if (data.networks?.some(network => !allowedNetworks.has(network))) throw Object.assign(new Error('Escolha somente redes sociais disponíveis no seletor.'), { status: 422 });
    if (data.mediaIds && new Set(data.mediaIds).size !== data.mediaIds.length) throw Object.assign(new Error('Remova mídias duplicadas.'), { status: 422 });
    for (const key of ['approvalDestinationApproved','approvalDestinationChanges','approvalDestinationRejected']) {
      const raw = data[key];
      if (!raw || raw === '@none') continue;
      let route;
      try { route = JSON.parse(raw); } catch { throw Object.assign(new Error('Escolha um destino válido para a resposta do cliente.'), { status: 422 }); }
      z.object({boardId:uuid,column:z.string().trim().min(1).max(200)}).strict().parse(route);
    }
  }
  return data;
}
export function editable(resource, record) {
  const keys = new Set(moduleMap[resource].fields.map(f => f.key).concat(['status','checkItems','checklists','nodes','edges']));
  return Object.fromEntries(Object.entries(record).filter(([key]) => keys.has(key)));
}

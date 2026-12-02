// Power-ups da coluna: regras "quando isso acontecer → faça isto" guardadas no quadro (board.powerUps).
// Os gatilhos olham a transição entre o registro salvo e o novo, então repetir o mesmo salvamento não dispara de novo.
// As ações que só mudam campos da demanda são aplicadas antes da gravação, na mesma transação.
export const powerUpTriggers = [
  ['enter', 'Quando o cartão entrar nesta coluna', 'Dispara assim que o cartão é movido (ou criado) direto nesta coluna.'],
  ['created', 'Quando uma demanda for criada', 'Dispara quando uma demanda nova nasce nesta coluna.'],
  ['completed', 'Quando a demanda for concluída', 'Dispara quando a demanda desta coluna é marcada como concluída.'],
  ['type', 'Quando o tipo mudar para...', 'Dispara quando o tipo de demanda muda para o escolhido.'],
  ['priority', 'Quando a prioridade mudar para...', 'Dispara quando a prioridade muda para a escolhida.'],
  ['tag', 'Quando a etiqueta for adicionada', 'Dispara quando a etiqueta escolhida entra no cartão.'],
  ['assigned', 'Quando alguém for adicionado como responsável', 'Dispara quando uma pessoa nova entra nos responsáveis.'],
  ['client', 'Quando o cliente da demanda for definido ou trocado', 'Dispara quando o cliente do cartão muda.'],
  ['checklists', 'Quando todos os itens das checklists forem concluídos', 'Dispara quando o último item pendente das checklists é marcado.'],
  ['comment', 'Quando alguém comentar na demanda', 'Dispara a cada comentário novo no cartão.'],
  ['stale', 'Quando o cartão ficar parado por X dias', 'Verificado uma vez por dia: o cartão está há X dias sem mudança nesta coluna.'],
  ['dueSoon', 'Quando faltar X dias pro prazo', 'Verificado uma vez por dia: o prazo é daqui a X dias.'],
  ['overdue', 'Quando o prazo estiver vencido há X dias', 'Verificado uma vez por dia: o prazo venceu há X dias e a demanda não foi concluída.'],
  ['approval', 'Quando o cliente decidir a aprovação do post', 'Dispara quando chega a decisão do cliente (ou a escolhida).'],
  ['published', 'Quando o post agendado for publicado', 'Verificado pelo agendador: chegou o horário de um post programado.'],
];
export const timedTriggers = ['stale', 'dueSoon', 'overdue', 'published'];
export const eventTriggers = ['comment', 'approval'];
export const powerUpActions = [
  ['addPeople', 'Adicionar membros aos responsáveis', 'Adiciona as pessoas escolhidas aos responsáveis do cartão, sem tirar quem já estava.', 'people'],
  ['removePeople', 'Tirar membros dos responsáveis', 'Tira as pessoas escolhidas dos responsáveis do cartão.', 'people'],
  ['clearPeople', 'Remover todos os responsáveis', 'Deixa o cartão sem responsáveis.', ''],
  ['move', 'Mover cartão para outra coluna', 'Leva o cartão para a coluna escolhida deste quadro.', 'column'],
  ['archive', 'Arquivar a demanda', 'Tira o cartão do quadro e guarda em Arquivadas.', ''],
  ['complete', 'Marcar prazo como concluído', 'Marca a demanda como concluída.', ''],
  ['reopen', 'Reabrir a demanda (tirar a marca de concluída)', 'Volta a demanda para aberta.', ''],
  ['dueDays', 'Definir o prazo para daqui a X dias', 'Coloca o prazo X dias depois do dia em que a regra rodar.', 'days'],
  ['type', 'Atualizar tipo de demanda', 'Troca o tipo de demanda do cartão.', 'type'],
  ['priority', 'Definir a prioridade do cartão', 'Troca a prioridade do cartão.', 'priority'],
  ['urgent', 'Marcar como urgente (prioridade alta)', 'Coloca a prioridade em Urgente.', ''],
  ['clearPriority', 'Limpar urgência (sem prioridade)', 'Deixa o cartão sem prioridade.', ''],
  ['comment', 'Adicionar comentário automático', 'Escreve o texto escolhido nos comentários do cartão.', 'text'],
  ['notifyPerson', 'Notificar uma pessoa', 'Manda um aviso no sino para a pessoa escolhida.', 'person'],
  ['notifyOwners', 'Notificar todos os responsáveis', 'Manda um aviso no sino para todos os responsáveis do cartão.', ''],
  ['moveBoard', 'Mover cartão para outro quadro', 'Leva o cartão para a coluna escolhida de outro quadro.', 'boardColumn'],
  ['top', 'Mover para o topo da coluna', 'Coloca o cartão em primeiro na coluna.', ''],
  ['bottom', 'Mover para o fim da coluna', 'Coloca o cartão em último na coluna.', ''],
  ['sortDue', 'Ordenar a coluna por prazo', 'Ordena os cartões da coluna do prazo mais próximo para o mais distante.', ''],
  ['followUp', 'Criar demanda de acompanhamento em outra coluna', 'Cria uma demanda "Acompanhamento: …" na coluna escolhida.', 'column'],
  ['dueHours', 'Definir o prazo para daqui a X horas', 'Coloca o prazo no dia em que caem X horas a partir de agora.', 'hours'],
  ['estimate', 'Definir as horas estimadas', 'Grava as horas estimadas do cartão.', 'hours'],
  ['timerStart', 'Iniciar o cronômetro de quem moveu', 'Liga o cronômetro de quem fez a mudança, se não houver outro ligado.', ''],
  ['timerStop', 'Pausar o cronômetro', 'Pausa o cronômetro de quem fez a mudança e registra o tempo.', ''],
  ['cover', 'Definir a cor da capa', 'Troca a cor da capa do cartão.', 'color'],
  ['checklist', 'Adicionar checklist automática', 'Primeira linha é o nome da checklist; as outras viram itens.', 'text'],
  ['chat', 'Enviar mensagem num canal do chat', 'Escreve a mensagem na conversa escolhida.', 'chat'],
  ['event', 'Criar um evento na Agenda', 'Cria uma atividade de 30 min no prazo do cartão (ou amanhã) às 09h.', ''],
  ['scheduleManual', 'Abrir agendamento de publicação (rede, data e horário)', 'Deixa o post em Programação manual para escolher rede, data e horário.', ''],
  ['scheduleAuto', 'Programar automaticamente depois da aprovação', 'Deixa o post em Programação automática.', ''],
  ['batch', 'Adicionar ao lote do cliente (envio em lote)', 'Marca o post para entrar no próximo envio em lote do cliente.', ''],
  ['webhook', 'Chamar um webhook (URL externa)', 'Envia um POST com o cartão para o endereço HTTPS informado.', 'url'],
];
export const powerUpTriggerKeys = powerUpTriggers.map(t => t[0]);
export const powerUpActionKeys = powerUpActions.map(a => a[0]);
const people = t => [t.ownerId, ...(Array.isArray(t.assignees) ? t.assignees : [])].filter((id, i, a) => id && a.indexOf(id) === i);
const tagNames = t => (Array.isArray(t.tags) ? t.tags : []).map(x => (typeof x === 'string' ? x : x?.name || '').toLocaleLowerCase());
const allDone = t => { const items = (t.checklists || []).flatMap(c => c.items || []); return items.length > 0 && items.every(i => i.done); };

/** Regra da coluna vale para os cartões daquela coluna; regra do card (taskId) vale só para ele, em qualquer coluna. */
export const ruleApplies = (r, task) => r.enabled !== false && (r.taskId ? r.taskId === task.id : r.column === task.column);
export function eventRules(board, task, trigger, value) {
  return (Array.isArray(board?.powerUps) ? board.powerUps : []).filter(r => ruleApplies(r, task) && r.trigger === trigger && (!r.triggerValue || r.triggerValue === value));
}
export function firedRules(board, before, after, isNew) {
  const rules = (Array.isArray(board?.powerUps) ? board.powerUps : []).filter(r => ruleApplies(r, after));
  return rules.filter(r => {
    const v = r.triggerValue || '';
    switch (r.trigger) {
      case 'enter': return isNew || before.column !== after.column || before.boardId !== after.boardId;
      case 'created': return isNew;
      case 'completed': return after.status === 'Concluída' && before.status !== 'Concluída';
      case 'type': return after.workTypeId === v && before.workTypeId !== v;
      case 'priority': return after.priority === v && before.priority !== v;
      case 'tag': return tagNames(after).includes(v.toLocaleLowerCase()) && !tagNames(before).includes(v.toLocaleLowerCase());
      case 'assigned': return people(after).some(id => !people(before).includes(id));
      case 'client': return !!after.clientId && after.clientId !== before.clientId;
      case 'checklists': return allDone(after) && !allDone(before);
      default: return false;
    }
  });
}

// Aplica as ações de campo e devolve os efeitos que precisam do banco (comentário e avisos).
export function applyPowerUps(rules, data, todayIso) {
  const effects = [];
  for (const r of rules) {
    const v = r.actionValue;
    const list = people(data);
    const setPeople = ids => { data.ownerId = ids[0] || ''; data.assignees = ids.slice(1); };
    switch (r.action) {
      case 'addPeople': setPeople([...list, ...(Array.isArray(v) ? v : []).filter(id => !list.includes(id))]); break;
      case 'removePeople': setPeople(list.filter(id => !(Array.isArray(v) ? v : []).includes(id))); break;
      case 'clearPeople': setPeople([]); break;
      case 'move': if (typeof v === 'string' && v) data.column = v; break;
      case 'archive': data.status = 'Arquivada'; break;
      case 'complete': data.status = 'Concluída'; break;
      case 'reopen': data.status = 'Aberta'; break;
      case 'dueDays': { const d = new Date(todayIso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + Math.max(0, Math.min(365, Number(v) || 0))); data.dueDate = d.toISOString().slice(0, 10); break; }
      case 'type': if (v) data.workTypeId = v; break;
      case 'priority': if (v) data.priority = v; break;
      case 'urgent': data.priority = 'Urgente'; break;
      case 'clearPriority': data.priority = ''; break;
      case 'comment': if (String(v || '').trim()) effects.push({ kind: 'comment', text: String(v).trim() }); break;
      case 'notifyPerson': if (v) effects.push({ kind: 'notify', to: [v] }); break;
      case 'notifyOwners': effects.push({ kind: 'notify', to: null }); break;
      case 'moveBoard': try { const t = typeof v === 'string' ? JSON.parse(v) : v; if (t?.boardId && t?.column) { data.boardId = t.boardId; data.column = t.column; } } catch {} break;
      case 'top': data.boardRank = -Date.now(); break;
      case 'bottom': data.boardRank = Date.now(); break;
      case 'sortDue': effects.push({ kind: 'sortDue' }); break;
      case 'followUp': if (v) effects.push({ kind: 'followUp', column: v }); break;
      case 'dueHours': { const d = new Date(Date.now() + Math.max(0, Math.min(8760, Number(v) || 0)) * 3600000); data.dueDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(d); break; }
      case 'estimate': data.estimatedHours = Math.max(0, Math.min(10000, Number(v) || 0)); break;
      case 'timerStart': effects.push({ kind: 'timerStart' }); break;
      case 'timerStop': effects.push({ kind: 'timerStop' }); break;
      case 'cover': if (/^#[\da-fA-F]{6}$/.test(String(v || ''))) data.coverColor = v; break;
      case 'checklist': { const lines = String(v || '').split(/\r?\n/).map(x => x.trim()).filter(Boolean); if (lines.length) effects.push({ kind: 'checklist', title: lines[0].slice(0, 200), items: lines.slice(1, 300).map(x => x.slice(0, 1000)) }); break; }
      case 'chat': try { const t = typeof v === 'string' ? JSON.parse(v) : v; if (t?.conversationId && String(t.text || '').trim()) effects.push({ kind: 'chat', conversationId: t.conversationId, text: String(t.text).trim() }); } catch {} break;
      case 'event': effects.push({ kind: 'event' }); break;
      case 'scheduleManual': data.publishMode = 'Programação manual'; break;
      case 'scheduleAuto': data.publishMode = 'Programação automática'; break;
      case 'batch': data.batchQueued = true; break;
      case 'webhook': if (/^https:\/\//i.test(String(v || ''))) effects.push({ kind: 'webhook', url: String(v) }); break;
    }
  }
  return effects;
}

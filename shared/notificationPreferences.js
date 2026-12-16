// Capability describes event delivery already implemented, not an external integration.
export const notificationGroups=[
 {label:'Criação',items:[['create.self_assign','Sempre me incluir como responsável em novos posts, demandas e atividades',true]]},
 {label:'Demandas',items:[['task.assigned','Colocaram você como responsável',true],['task.deadline','Prazo da sua demanda acabando'],['task.reminder','Seus lembretes de Não esquecer'],['task.automation','Avisos dos robôs das colunas'],['task.contract','Demandas do mês abertas pelo contrato'],['task.shared','Demanda enviada para uma conversa']]},
 {label:'Menções e compartilhamentos',items:[['comment.task','Comentário em demanda',true],['chat.message','Mensagem no chat da equipe',true],['comment.idea','Comentário no Acervo de Pauta',true],['portal.mention','Cliente marcou você no chat do portal'],['note.shared','Nota compartilhada com você'],['checklist.shared','Checklist compartilhado com você']]},
 {label:'Aprovações do cliente',items:[['approval.approved','Cliente aprovou',true],['approval.rejected','Cliente reprovou',true],['approval.changes','Cliente pediu alteração ou deixou consideração',true],['approval.planning','Decisão no planejamento enviado'],['approval.stories','Decisão nos Stories enviados'],['approval.script','Decisão no roteiro enviado']]},
 {label:'Publicações',items:[['social.unpublished','Post que não foi publicado'],['social.ready','Agendamento pronto'],['social.error','Agendamento que deu erro'],['social.ai','Pedido de agendamento pela IA']]},
 {label:'Portal do cliente',items:[['portal.files','Cliente enviou arquivos'],['portal.request','Pedido novo do cliente',true],['portal.reply','Cliente respondeu uma pendência',true],['portal.message','Mensagem do cliente no chat do portal',true]]},
 {label:'Financeiro',items:[['finance.received','Pagamento recebido'],['finance.due','Contas vencendo hoje'],['finance.overdue','Resumo diário de atrasos'],['finance.review','Estorno, contestação ou pagamento a conferir'],['finance.other','Outros avisos do Financeiro']]},
 {label:'Propostas e contratos',items:[['proposal.accepted','Proposta aceita',true],['proposal.rejected','Proposta recusada ou com pedido de alteração',true],['contract.signed','Contrato assinado'],['contract.issue','Problema em parcelas ou no quadro do contrato'],['proposal.other','Outros avisos de propostas']]},
 {label:'CRM',items:[['crm.due','Tarefa do CRM vencendo'],['crm.automation','Tarefa criada por regra automática',true],['crm.contact','Contato novo pela prospecção'],['crm.other','Outros avisos do CRM']]},
 {label:'Onboarding',items:[['onboarding.started','Onboarding iniciado ou com você de responsável'],['onboarding.assigned','Etapa ou tarefa passada para você',true],['onboarding.due','Tarefa do onboarding vencendo'],['onboarding.completed','Etapa ou onboarding concluído'],['onboarding.other','Outros avisos do onboarding']]},
 {label:'Plano de mídia',items:[['media.expiry','Direitos de uso e CRT vencendo']]},
 {label:'Reuniões',items:[['meeting.booked','Reunião marcada pelo link',true],['meeting.rescheduled','Reunião remarcada'],['meeting.cancelled','Reunião cancelada']]},
 {label:'Instagram',items:[['instagram.direct','Mensagem nova no direct'],['instagram.comment','Comentário novo']]},
 {label:'Recompensas',items:[['reward.daily','Pontos que você ganhou no dia'],['reward.points','Resgates e ajustes de pontos']]}
];
export const notificationKeys=notificationGroups.flatMap(g=>g.items.map(i=>i[0]));
export function notificationEvent(title,href){
 if(title.startsWith('Você é responsável:'))return 'task.assigned';
 if(title.startsWith('Etapa de onboarding'))return 'onboarding.assigned';
 if(/^(Aprovado|Reprovado|Alterações):/.test(title))return title.startsWith('Aprovado')?'approval.approved':title.startsWith('Reprovado')?'approval.rejected':'approval.changes';
 if(title.startsWith('Proposta '))return /aceit/i.test(title)?'proposal.accepted':'proposal.rejected';
 if(title.startsWith('Resposta do cliente:'))return 'portal.reply';
 if(title.startsWith('Novo pedido de '))return 'portal.request';
 if(title.includes('comentou em '))return href.includes('/acervo')?'comment.idea':'comment.task';
 if(href.includes('/comercial'))return 'crm.automation';
 return 'system';
}

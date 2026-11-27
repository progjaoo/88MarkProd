export const onboardingSectors=['Configuração no sistema','Atendimento','Financeiro','Estratégia','Criação','Social Media','Tráfego Pago','Audiovisual','Web & Dev'];
export const onboardingSources=['contract','services','board','vault','portal','portalAccess','invoice','form','formResponse','persona','diagnosis','competitors','positioning','visualIdentity','moodboard','editorialLine','postApproval'];
const steps={
 'Configuração no sistema':[['Confirmar o contrato assinado','contract'],['Registrar os serviços contratados','services'],['Preparar o quadro de produção','board'],['Organizar credenciais no cofre','vault'],['Preparar as conexões sociais'],['Habilitar o portal do cliente','portal'],['Entregar as instruções de acesso'],['Confirmar a primeira entrada no portal','portalAccess'],['Preparar a apresentação dos resultados']],
 Atendimento:[['Realizar reunião de abertura'],['Definir o canal de comunicação'],['Combinar reuniões e relatórios'],['Apresentar o responsável pelo atendimento']],
 Financeiro:[['Revisar os dados de faturamento'],['Combinar a forma de pagamento'],['Registrar a primeira cobrança','invoice']],
 Estratégia:[['Disponibilizar o briefing','form'],['Receber as respostas do briefing','formResponse'],['Definir a persona','persona'],['Registrar o diagnóstico','diagnosis'],['Mapear concorrentes','competitors'],['Definir o posicionamento','positioning']],
 Criação:[['Receber arquivos e referências da marca'],['Registrar a identidade visual','visualIdentity'],['Validar as referências visuais','moodboard'],['Preparar modelos iniciais de peças']],
 'Social Media':[['Organizar os acessos às redes'],['Definir os pilares editoriais','editorialLine'],['Planejar o primeiro calendário'],['Obter aprovação da primeira publicação','postApproval']],
 'Tráfego Pago':[['Organizar as contas de anúncios'],['Conferir os eventos de conversão'],['Definir objetivos e orçamento'],['Planejar a campanha inicial']],
 Audiovisual:[['Alinhar os roteiros iniciais'],['Organizar a captação'],['Validar o padrão de edição']],
 'Web & Dev':[['Reunir os acessos técnicos'],['Preparar o ambiente do projeto'],['Validar a medição do site']]
};
export function onboardingSeed(sectors){return sectors.flatMap(sector=>{const normalized=sector==='Configuração'?'Configuração no sistema':sector==='Social'?'Social Media':sector;return (steps[normalized]||[[sector]]).map(([title,source])=>({title,sector:normalized,...(source?{source}:{})}));});}

// Relative days observed in the standard six-sector journey. Custom/model steps
// retain their explicitly chosen goal instead of receiving an invented offset.
const deadlineDays={
 'Configuração no sistema':[3,3,5,7,10,10,11,14,14],
 Atendimento:[5,3,10,5],Financeiro:[3,5,7],Estratégia:[3,7,12,12,14,18],
 Criação:[5,10,12,15],'Social Media':[5,12,15,20]
};
export function onboardingStepDeadline(step,startDate,goalDate=''){
 const index=steps[step.sector]?.findIndex(([title])=>title===step.title),days=deadlineDays[step.sector]?.[index];
 if(days===undefined)return goalDate;
 const date=new Date(startDate+'T00:00:00Z');date.setUTCDate(date.getUTCDate()+days);
 const suggested=date.toISOString().slice(0,10);return goalDate&&goalDate<suggested?goalDate:suggested;
}

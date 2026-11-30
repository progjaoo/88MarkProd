// Tutoriais do 88MarkPro: mesma organização da tela de Tutoriais da referência (cursos → aulas),
// com textos próprios e só sobre funções que existem aqui (sem Maestro, Ads, Fluxo, Cérebro, MYRA e News).
export type Lesson={title:string;minutes:number;summary:string;steps:string[];link?:string};
export type Course={slug:string;title:string;description:string;icon:string;lessons:Lesson[]};
const l=(title:string,minutes:number,summary:string,steps:string[],link?:string):Lesson=>({title,minutes,summary,steps,link});
export const courses:Course[]=[
 {slug:'primeiros-passos',title:'Primeiros passos',icon:'Rocket',description:'Do primeiro acesso ao dia a dia: onde fica cada coisa, a sua conta, a agência e como pedir ajuda.',lessons:[
  l('Conhecendo o painel',3,'Onde fica cada área e como navegar.',['A barra lateral reúne as áreas do dia a dia (Início, Meu Dia, Agenda, Demandas, Aprovação, Social, Clientes) e, abaixo da linha, as áreas de gestão.','Recolha a barra pela seta ao lado do logo para ganhar espaço; os ícones continuam disponíveis.','O sino no topo mostra as notificações; o avatar abre a sua conta.'],'/app'),
  l('Sua conta e segurança',3,'Nome, foto, senha e verificação em duas etapas.',['Abra Configurações → Minha conta.','Atualize nome e foto e troque a senha quando precisar.','Ative a verificação em duas etapas para proteger o acesso.'],'/app/configuracoes'),
  l('Dados da agência',3,'Os dados que aparecem em contratos, propostas e e-mails.',['Em Configurações → Agência, preencha CNPJ, endereço, e-mail, telefone e chave PIX.','Envie o logo nas versões clara e escura.','Esses dados entram como CONTRATADA nos contratos.'],'/app/configuracoes?aba=Ag%C3%AAncia'),
  l('Convidando a equipe',3,'Pessoas, perfis e permissões.',['Em Configurações → Equipe, adicione cada pessoa com e-mail e perfil.','Defina o que cada perfil pode ver e editar.','Organize as pessoas em squads para dividir os clientes.'],'/app/configuracoes?aba=Equipe'),
  l('Meu Dia',2,'O resumo do que é seu hoje.',['Meu Dia mostra suas demandas, agenda, checklist e ajustes pedidos pelos clientes.','Use Personalizar para esconder os quadros que você não usa.'],'/app/meu-dia'),
  l('Como pedir ajuda',2,'Central de Ajuda e suporte.',['A Central de Ajuda fica no rodapé da barra lateral.','Descreva o que aconteceu e em qual tela; anexe uma captura se puder.'],'/app/ajuda')]},
 {slug:'agenda',title:'Agenda',icon:'Calendar',description:'Compromissos, reuniões com cliente e equipe, repetição e disponibilidade para agendamento.',lessons:[
  l('Criar uma atividade',3,'Título, ícone, horário, clientes e convidados.',['Clique em Nova atividade.','Escolha um ícone que represente a atividade e defina dia, início e fim.','Ligue um ou mais clientes e anote os convidados por e-mail (nenhum convite é enviado daqui).'],'/app/agenda'),
  l('Repetição e visualizações',2,'Atividades que se repetem e os modos Mês, Semana, Dia e Lista.',['Em Repetir, escolha toda semana ou todo mês e a data final.','Alterne entre Mês, Semana, Dia e Lista no topo da agenda.']),
  l('Disponibilidade e link de agendamento',2,'Horários livres para o cliente marcar.',['Abra Disponibilidade e defina os horários de cada dia.','Copie o link de agendamento e envie ao cliente.'])]},
 {slug:'demandas',title:'Demandas',icon:'KanbanSquare',description:'O quadro de produção por dentro: quadros, colunas, demandas, anexos, checklist, ações e filtros.',lessons:[
  l('A aba Demandas, visão geral',3,'Quadros, colunas e cards.',['Cada quadro tem colunas de etapa (A fazer, Fazendo, Aprovação, Feito).','Arraste o fundo do quadro com o mouse ou use as setas das bordas para ver mais colunas.','Arraste um card para outra coluna para mudar a etapa.'],'/app/demandas'),
  l('Quadros e pastas',3,'Criar, organizar e alternar quadros.',['Use o seletor Quadro principal para trocar de quadro.','Em ⋯ você cria quadros, pastas e usa modelos de quadro.']),
  l('Colunas do quadro',3,'Cor, ordenação, recolher e remover.',['Clique na bolinha para mudar a cor da coluna.','Use as setas para ordenar os cards da coluna por cliente, título, prazo ou data de postagem.','Recolha a coluna pela seta; remova pela lixeira.']),
  l('Criar uma demanda',4,'Post ou Demanda, cliente, descrição e legenda.',['Clique no + laranja ou em Nova demanda dentro da coluna.','Escolha Post ou Demanda, o cliente, os responsáveis e as etiquetas.','Em posts, escreva a legenda: os contadores avisam os limites de 5.000 caracteres e de 2.200 no Instagram.']),
  l('Arte pronta e anexos',3,'Separar a arte final dos arquivos da equipe.',['Arte pronta recebe a peça final (arquivo, link ou Google Drive) que vai para aprovação.','Anexos da equipe guardam referências e arquivos de apoio.']),
  l('Checklist e cronômetro',2,'Itens a cumprir e tempo gasto.',['Crie checklists dentro da demanda ou traga da aba Checklist.','Use o cronômetro Tempo na demanda para registrar as horas.']),
  l('Busca, filtros e visualizações',3,'Encontrar e ver as demandas do seu jeito.',['Use a busca, o filtro de cliente e Filtros (prioridade, responsável, tipo e ordem).','No olho, troque entre Quadro, Lista, Calendário e outras visualizações.','Na paleta, ajuste largura, espaçamento e cartões compactos.']),
  l('Enviar para aprovação',2,'Do card para o cliente.',['Na demanda, clique em Enviar para aprovação.','O selo do card mostra Aguardando cliente, Ajuste pedido ou aprovada.'])]},
 {slug:'acervo-de-pauta',title:'Acervo de Pauta',icon:'BookOpen',description:'Guardar as ideias de conteúdo do time, achar cada uma e levar para Demandas.',lessons:[
  l('Guardar uma ideia',3,'Ideia, detalhes, cliente, formato e etiquetas.',['Clique em Nova ideia e descreva a pauta.','Ligue a um cliente e escolha o formato.'],'/app/acervo'),
  l('Da ideia à demanda',2,'Filtrar e transformar em produção.',['Use os filtros para achar ideias novas, na pauta ou usadas.','Abra a ideia e leve para Demandas quando for produzir.'])]},
 {slug:'aprovacao',title:'Aprovação',icon:'CheckCircle2',description:'Mandar posts para o cliente aprovar, acompanhar as respostas e reenviar o que mudou.',lessons:[
  l('Novo post para aprovação',4,'Anexos, legenda, cliente, prioridade e data.',['Em Aprovação, clique em Novo post.','Adicione a mídia ou o link do Google Drive, a legenda e o cliente.','Escolha a forma de aprovação: Rápida ou Detalhada.'],'/app/aprovacoes'),
  l('Acompanhar respostas',3,'Pendentes, ajustes e aprovados.',['Os cards mudam conforme a resposta do cliente.','Abra o card para ver o histórico de cada rodada.']),
  l('Reenviar o que mudou',3,'Nova rodada após ajuste.',['Ajuste o post e clique em Reenviar para o cliente.','Descreva o que foi ajustado; o cliente recebe a versão atual.']),
  l('Envio em lote',2,'Vários posts de uma vez.',['Use Enviar em lote para mandar vários posts do mesmo cliente juntos.'])]},
 {slug:'social',title:'Social',icon:'Share2',description:'Planejar publicações por rede, ver o que está agendado e acompanhar os números.',lessons:[
  l('Planejar publicações',3,'Agendamentos, Agendados e Métricas.',['Use Novo para planejar uma publicação com rede, formato e data.','Alterne entre Lista, Calendário e Quadro.'],'/app/social'),
  l('Contas e métricas',2,'O que depende da conexão com as redes.',['A conexão de contas depende dos provedores configurados no servidor.','Registre os números das publicações para vê-los em Métricas.'])]},
 {slug:'clientes',title:'Clientes',icon:'Users',description:'A carteira de clientes e a ficha de cada um, do resumo às senhas guardadas.',lessons:[
  l('Cadastrar e importar clientes',3,'Novo cliente e importação da planilha.',['Clique em Novo cliente e preencha foto, capa, segmento e dados.','Para muitos clientes, use Importar clientes com o modelo CSV ou colando do Excel.'],'/app/clientes'),
  l('A ficha do cliente',3,'Resumo, conteúdo, financeiro e cofre.',['Abra o cliente para ver o resumo, as demandas e as aprovações.','Guarde acessos no cofre com segurança.']),
  l('Painel do cliente',3,'Liberar o portal para o cliente.',['Ative o Painel do cliente na ficha e escolha como ele recebe o acesso.','Defina o que ele vê: aprovações, arquivos, pedidos e faturas.'])]},
 {slug:'portal-do-cliente',title:'Portal do cliente',icon:'LayoutGrid',description:'O que o cliente vê quando entra: aprovações, arquivos, mensagens, pedidos, faturas e resultados.',lessons:[
  l('O que o cliente vê',3,'As áreas do portal.',['O cliente aprova posts, baixa arquivos, conversa com a agência e acompanha pedidos.','Você escolhe as áreas liberadas na ficha do cliente.']),
  l('Aprovar pelo portal',2,'A experiência de aprovação do cliente.',['O cliente aprova, pede ajuste ou reprova cada item.','A resposta aparece na hora para a agência.'])]},
 {slug:'propostas',title:'Propostas',icon:'FileText',description:'Proposta comercial do zero, os números da aba e os modelos.',lessons:[
  l('Criar uma proposta',3,'Itens, valores e condições.',['Clique em Nova proposta, escolha o cliente e o modelo.','Adicione os serviços da tabela e ajuste valores e prazo.'],'/app/propostas'),
  l('Enviar e acompanhar',3,'Link público e status.',['Copie o link e envie ao cliente.','Acompanhe enviadas, aceitas, recusadas e vencidas.']),
  l('Modelos de proposta',2,'Reaproveitar a estrutura.',['Crie modelos em Configurações → Modelos → Propostas.'])]},
 {slug:'contratos',title:'Contratos',icon:'ScrollText',description:'Contrato com assinatura, os números da aba, os modelos e o PDF da própria agência.',lessons:[
  l('Novo contrato',3,'Do modelo ou do seu PDF.',['Clique em Novo contrato e escolha Modelo do sistema ou Meu próprio PDF.','Preencha cliente, serviço, valor e datas.'],'/app/contratos'),
  l('Contrato já assinado',2,'Registrar o que foi assinado fora.',['Use Contrato já assinado e envie o PDF.','Escolha o que fazer agora: lançar no financeiro, criar projeto ou quadro.']),
  l('Assinatura e renovação',3,'Acompanhar status e renovações.',['Acompanhe assinados, aguardando cliente e renovações próximas.'])]},
 {slug:'financeiro',title:'Financeiro',icon:'Wallet',description:'O mês da agência numa página: receita, despesa, recorrentes, metas, cobranças e relatórios.',lessons:[
  l('Visão geral',3,'Previsão, metas do mês e evolução do saldo.',['A visão geral mostra o que já entrou, o que falta e o resultado previsto.','Metas do mês acompanha o limite de gasto de cada categoria.'],'/app/financeiro'),
  l('Lançamentos',3,'Receitas, despesas e repetição.',['Clique em Recebimento ou Despesa, informe valor, conta e categoria.','Use Repetição para lançamentos recorrentes.']),
  l('Categorias e metas',2,'Organizar e limitar gastos.',['Em Categorias, defina o tipo, o grupo do DRE e a meta mensal.']),
  l('Relatórios',3,'DRE, previsto x realizado e por categoria.',['Abra os relatórios para analisar o mês e exportar.'])]},
 {slug:'plano-de-midia',title:'Plano de Mídia',icon:'MonitorPlay',description:'Pedidos de inserção e planos de produção, com grade, valores e impressão.',lessons:[
  l('Novo pedido de inserção',3,'Título, cliente, campanha, mídia e veículo.',['Clique em Novo pedido e escolha Pedido de Inserção ou Plano de Produção.','Preencha os dados e clique em Criar e abrir.'],'/app/plano-de-midia'),
  l('Grade, valores e PDF',2,'Completar e imprimir.',['Complete período, valor, comissão e grade de inserções.','Use Imprimir / PDF para enviar ao veículo.'])]},
 {slug:'mapa-mental',title:'Mapa Mental',icon:'Brain',description:'Mapa mental do zero, pastas e o mapa de campanha para o cliente.',lessons:[
  l('Criar um mapa',3,'Modelos e blocos.',['Clique em Novo mapa e escolha um modelo.','Adicione blocos e conecte as ideias.'],'/app/mapa-mental'),
  l('Pastas',2,'Organizar os mapas.',['Use Nova pasta com cor e filtre os mapas pela pasta.'])]},
 {slug:'funil',title:'Funil',icon:'Filter',description:'Desenhar o funil de cada cliente com etapas e conexões, organizar em pastas e usar a lixeira.',lessons:[
  l('Desenhar um funil',3,'Etapas, setas e textos.',['Clique em Novo funil, escolha um modelo e monte as etapas.'],'/app/funil'),
  l('Pastas e lixeira',2,'Organizar e recuperar.',['Organize os funis em pastas.','Funis excluídos vão para a Lixeira, de onde podem ser restaurados ou excluídos de vez.'])]},
 {slug:'comercial',title:'Comercial',icon:'Briefcase',description:'CRM com funil de vendas, metas, próximos passos e importação de leads.',lessons:[
  l('Funil de oportunidades',3,'Etapas e cards.',['Clique em Nova oportunidade e preencha contato, valor e previsão.','Arraste entre as etapas conforme a negociação avança.'],'/app/comercial'),
  l('Meta e próximos passos',3,'Acompanhar o mês.',['Defina a meta mensal em Editar meta.','Use os filtros Atrasados e Sem próximo passo para não perder nada.'])]},
 {slug:'comunicacao',title:'Comunicação',icon:'MessageSquare',description:'O chat da equipe, grupos por setor e a conversa com os clientes pelo portal.',lessons:[
  l('Chat interno',3,'Conversas diretas, setores e grupos.',['Em Nova, escolha Conversa (direta ou com um setor) ou Grupo.','Grupos têm cor e ícone próprios.'],'/app/comunicacao'),
  l('Chat com clientes',2,'Mensagens do portal.',['Na aba Chat com clientes, responda as mensagens enviadas pelo portal.'])]},
 {slug:'tabela-de-servicos',title:'Tabela de Serviços',icon:'Tag',description:'O que a agência vende e quanto custa: cadastrar, mudar preço e usar na proposta.',lessons:[
  l('Cadastrar serviços',2,'Nome, preço e descrição.',['Cadastre cada serviço com preço e descrição.','Use os serviços ao montar propostas.'])]},
 {slug:'squads',title:'Squads',icon:'Users',description:'Times da agência com líder, membros e cor: criar, editar e ligar aos clientes.',lessons:[
  l('Criar um squad',2,'Líder, membros, cor e clientes.',['Em Configurações → Equipe, crie o squad com líder, membros e cor.','Ligue os clientes atendidos pelo squad.'],'/app/configuracoes?aba=Equipe')]},
 {slug:'desempenho',title:'Desempenho',icon:'BarChart3',description:'As métricas das redes de cada cliente, a carga da equipe e o relatório para o cliente.',lessons:[
  l('Indicadores da equipe',2,'Carga e entregas.',['Veja as demandas por pessoa e o ritmo de entregas.'],'/app/desempenho'),
  l('Relatório para o cliente',3,'Resultados do período.',['Registre os números e gere o relatório do cliente.'])]},
 {slug:'timesheet',title:'Timesheet',icon:'Clock',description:'As horas de toda a equipe: o cronômetro da demanda, filtros e correções.',lessons:[
  l('Registrar e revisar horas',2,'Cronômetro e lançamentos.',['Use o cronômetro dentro da demanda.','Filtre por pessoa, cliente e período e corrija lançamentos.'],'/app/timesheet')]},
 {slug:'arquivos',title:'Arquivos',icon:'FolderOpen',description:'Os arquivos da agência em pastas, do cliente até a demanda.',lessons:[
  l('Organizar arquivos',2,'Pastas, busca e cores.',['Crie pastas por cliente e envie arquivos.','Use a busca para achar rapidamente.'],'/app/arquivos')]},
 {slug:'ferramentas',title:'Ferramentas',icon:'Wrench',description:'Contador de caracteres, formatador de legenda, link de campanha, banco de textos e mais.',lessons:[
  l('Ferramentas do dia a dia',3,'Atalhos para o conteúdo.',['Conte caracteres, formate legendas e monte links de campanha.','Guarde respostas e legendas no Banco de textos.'],'/app/ferramentas')]},
 {slug:'configuracoes',title:'Configurações',icon:'Settings',description:'Agência, equipe e permissões, marca, e-mails, modelos e integrações.',lessons:[
  l('Agência e marca',2,'Dados, logo e cores.',['Preencha os dados da agência e a identidade visual.'],'/app/configuracoes'),
  l('Modelos',2,'Contratos, propostas e quadros.',['Em Modelos, crie e edite os modelos usados no dia a dia.'],'/app/configuracoes?aba=Modelos'),
  l('Integrações',2,'Google e conexões externas.',['Em Integrações, conecte o Google Agenda e veja o estado das conexões externas.'],'/app/configuracoes?aba=Integra%C3%A7%C3%B5es')]}
];
export const courseMinutes=(c:Course)=>c.lessons.reduce((n,x)=>n+x.minutes,0);

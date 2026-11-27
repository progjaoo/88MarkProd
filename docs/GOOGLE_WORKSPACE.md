# Integração Google: Calendar, Tasks e Drive

## Arquivos e rotas

server/googleIntegration.js implementa OAuth, conexão, desconexão, exportação de evento e Picker. server/googleAgendaRead.js consulta calendários/eventos e tarefas. server/secretStore.js cifra tokens. Dados ficam nas tabelas de integração definidas nas migrations.

| Método/rota | Finalidade |
|---|---|
| GET /api/integrations/google | Situação da conexão e configuração para o usuário |
| POST /api/integrations/google/:service/start | Iniciar autorização de calendar ou drive |
| GET /api/integrations/google/callback | Validar retorno e persistir conexão |
| DELETE /api/integrations/google/:service | Desconectar serviço |
| GET /api/integrations/google/calendar/agenda | Consultar eventos/tarefas no período e calendário |
| POST /api/integrations/google/calendar/events/:id | Exportar atividade local para o Google |
| POST /api/integrations/google/drive/picker | Autorizar abertura do Picker |
| POST /api/integrations/google/drive/file | Conferir arquivo selecionado e criar vínculo |

## Modelo de conexão

O projeto Google Cloud pertence ao operador do 88MarkPro, mas cada usuário autoriza a sua própria conta no OAuth. Não conectar automaticamente todas as pessoas ao e-mail do operador. Conferir o isolamento de usuário/conexão e capacidade no servidor; o portal não herda acesso irrestrito aos arquivos de uma agência.

## Configuração no Google Cloud

1. Configurar consentimento OAuth, domínios, política de privacidade e ambiente de testes/produção.
2. Habilitar Calendar API, Drive API, Google Picker API e Google Tasks API quando tarefas forem solicitadas.
3. Criar credencial OAuth Web e cadastrar o callback exato https://DOMINIO/api/integrations/google/callback e as origens HTTPS pertinentes.
4. Configurar variáveis servidor no guia AMBIENTE_PRODUCAO.md. Chave do Picker deve ter restrições de API e referrer adequadas.
5. Enquanto o app Google estiver em modo de teste, cadastrar os usuários de teste. Confirmar revisão/verificação exigida pelos escopos antes de disponibilizar a clientes externos.

Escopos atuais: drive.file; calendar.calendarlist.readonly; calendar.events.owned. Tasks usa tasks.readonly como opção de leitura e requer novo consentimento quando ausente. Não ampliar escopos sem necessidade e documentação.

## Comportamento da agenda

Leitura externa é sob demanda por período (de 1 a 45 dias), não um espelho completo em background. Calendar expande recorrências pelo período, ignora cancelados e trata dia inteiro e eventos com horário. A implementação atual usa limites de leitura/paginação e a janela de São Paulo (-03:00); outro fuso exige revisão explícita.

Eventos já exportados localmente são filtrados da leitura primária para evitar duplicação. Tasks com data são apresentadas; tarefas removidas ou sem data válida não entram. Concluídas podem aparecer marcadas. A implementação tenta relacionar tarefas agendadas e eventos para não duplicar. Erro em Tasks tem indicador próprio; não afirmar sucesso silencioso. Essa leitura não implementa CRUD bidirecional completo de Tasks.

## Drive e arquivos restritos

drive.file limita o acesso aos arquivos autorizados/selecionados. Picker cria referências; anexar um link não torna o arquivo público e não concede ao cliente permissão no Google. Testar com uma segunda conta sem acesso, conceder acesso no Google e repetir. Google Drive não substitui automaticamente o armazenamento dos uploads locais.

## Aceite e manutenção

Testar conexão de duas contas, cancelamento de consentimento, state inválido/expirado, refresh, reconexão, desconexão e retorno ao domínio final. Validar eventos criados diretamente no Google, recorrências, cancelamento, dia inteiro, exportação sem duplicação e Tasks opcionais. Tokens e client secrets ficam no servidor, cifrados com chave estável; nunca registrar valores no progresso ou logs.

## Configuração de produção — 27/11/2026

Projeto chrome-formula-515113-f2, conta operadora Marketing GTF. Calendar API, Drive API, Picker API e Tasks API habilitadas. Clientes Web Agenda/Drive preservam callback local e incluem https://marketingprod.vercel.app/api/integrations/google/callback; origens incluem https://marketingprod.vercel.app. Picker restrito à API e aos referrers cadastrados.

O primeiro administrador autorizou sua conta e a Agenda mostrou eventos reais na produção. Cada usuário continua fazendo seu próprio OAuth; não há conexão compartilhada automaticamente. Google Console permanece em Testando com duas contas cadastradas. Concluir Branding, URLs públicas de privacidade/termos e a publicação/verificação exigida pelo Google antes de oferecer conexão irrestrita a novos clientes. Não confundir o deploy Vercel com aprovação OAuth. Teste de Drive/Picker com segunda conta e ciclo de refresh em produção continuam pendentes.

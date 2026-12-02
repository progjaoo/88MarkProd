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
| POST /api/integrations/google/agency-drive/start | Administrador inicia a conexão do Drive da agência |
| DELETE /api/integrations/google/agency-drive | Administrador desconecta o Drive da agência (revoga o token) |
| GET /api/agency-drive/files | Lista uma pasta do Drive da equipe (`folderId`, `q`, `pageToken`) com migalhas |
| POST /api/agency-drive/folders | Cria pasta dentro da pasta do app |
| POST /api/agency-drive/upload-session | Abre envio retomável para o navegador mandar o arquivo direto ao Google |
| POST /api/agency-drive/files | Envio pelo servidor (até 20 MB; usado como alternativa para arquivos de até 4 MB) |
| DELETE /api/agency-drive/files/:id | Move o item para a lixeira do Google |
| GET /api/agency-drive/files/:id/thumbnail | Miniatura pelo servidor, sem expor o token |
| POST /api/agency-drive/picker e /file | Seletor com a conta da agência e conferência do arquivo escolhido |
| POST /api/attachments/:id/copy-to-drive | Copia um anexo da demanda para Clientes/<cliente>/<AAAA-MM>/<demanda> |

## Modelo de conexão

O projeto Google Cloud pertence ao operador do 88MarkPro, mas cada usuário autoriza a sua própria conta no OAuth. Não conectar automaticamente todas as pessoas ao e-mail do operador. Conferir o isolamento de usuário/conexão e capacidade no servidor; o portal não herda acesso irrestrito aos arquivos de uma agência.

### Drive da agência (decisão D1, 01/12/2026)

Além das conexões pessoais, existe **uma** conta Google da agência para o Drive da equipe (`server/agencyDrive.js`, tabela `agency_google_drive`, migração 37):

- Só administrador conecta, reconecta e desconecta, em Configurações → Integrações → "Drive da agência". O retorno usa o mesmo callback OAuth; a tentativa fica marcada com `for_agency`.
- Escopo `drive.file`: ao conectar, o app cria a pasta "88MarkPro" e só enxerga o que está dentro dela (todas as rotas conferem a cadeia de pastas até a raiz) e o que for escolhido pelo seletor.
- Quem tem a capacidade `drive` usa a aba "Google Drive da equipe" na tela Drive e o botão Google Drive das demandas ("Meu Drive" ou "Drive da equipe") sem conectar a própria conta. Perfil somente leitura não envia nem apaga. O portal do cliente não tem acesso.
- O token fica cifrado com o contexto `google:agency:drive`. `invalid_grant` marca a conexão como expirada e a tela pede reconexão.
- Envio grande vai do navegador direto ao Google pela sessão retomável aberta no servidor com o `Origin` do app. Se o navegador bloquear, arquivos de até 4 MB passam pelo servidor.
- A migração 37 é aditiva (tabela nova e coluna com padrão). No Neon produtivo, só roda com autorização.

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

## Drive da equipe · o que falta para o teste real (02/12/2026)

- O ambiente local não tem `GOOGLE_DRIVE_CLIENT_ID`, `GOOGLE_DRIVE_CLIENT_SECRET` nem `GOOGLE_OAUTH_REDIRECT_URI`: a conexão aparece como não configurada. O teste com conta Google depende de o titular definir essas variáveis (ou autorizar o teste em produção) e entrar com a conta.
- Corrigido antes do teste: servido pelo Docker, o app bloqueava o envio direto ao Google (a política `connect-src` não incluía `https://www.googleapis.com`), então arquivos acima de 4 MB falhariam. Agora o endereço entra quando o Drive está configurado. Ainda não exercitado com uma conta real.

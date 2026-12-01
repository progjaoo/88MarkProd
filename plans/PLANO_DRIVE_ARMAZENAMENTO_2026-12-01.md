# Plano · Drive, Armazenamento e Drive da equipe

Pedido de 01/12/2026. Base: [Google Workspace](../docs/GOOGLE_WORKSPACE.md), [Arquivos privados](../docs/ARMAZENAMENTO_BLOB.md), [Integrações](../docs/INTEGRACOES.md), [Interface](../docs/GUIDELINES_INTERFACE.md), [Segurança](../docs/SEGURANCA.md), [Qualidade](../docs/QUALIDADE.md) e os perfis em [agents/](../agents/README.md). Resultado, validação e pendências de cada fase vão para o [PROGRESS.MD](../PROGRESS.MD).

## 1. O que foi pedido

1. **Drive (tela `/app/arquivos`):** envio de vários arquivos e arrastar e soltar, miniatura e prévia de imagem e vídeo, e aviso sobre a conexão com o Google Drive.
2. **Defeito:** o envio na tela Drive não funciona porque o seletor de arquivos não abre.
3. **Armazenamento:** tela aberta pelo card da sidebar, com total, tipos, origens, clientes, 10 maiores arquivos e dicas. O detalhe é só para administradores.
4. **Drive da equipe:** o pessoal da agência conecta o Drive do time de marketing, usa na tela Drive e circula arquivos dele nos anexos das demandas.
5. **Design:** revisão visual da tela Drive.
6. **Google Agenda:** símbolo do Google Agenda no botão de conexão, como na referência (decisão D4).

## 2. Situação atual (código e testes de 30/11 e 01/12)

| Item | Estado |
|---|---|
| 1 | **Pronto no local, não publicado.** Envio múltiplo com progresso, arrastar e soltar, miniatura, prévia (`?preview=1` em `/api/drive/files/:id/download`) e aviso do Google estão no código local e foram verificados no Neo em 30/11. A produção roda o PR #2 e ainda tem o envio antigo, de um arquivo por vez. |
| 2 | **Não reproduzido no Neo.** Em 01/12, com clique real, o seletor abriu no local (múltiplos arquivos) e em produção (`marketingprod.vercel.app`, um arquivo por vez). Em produção ele abriu pelo botão do topo, dentro e fora da pasta "Pasta MarketingProd", e pelo botão do estado vazio. Nenhum arquivo foi enviado à produção. Ainda falta saber: o navegador e o dispositivo de quem viu o defeito, e se o problema está no envio depois da escolha. Em produção o envio vai direto ao armazenamento privado (Blob) e nunca foi exercitado por esta tela. Hipóteses: falha no envio direto que parece "não abriu", o campo nativo pequeno no navegador do usuário, ou um usuário sem permissão de escrita. |
| 3 | **Pronto no local, não publicado.** `/app/armazenamento`, `GET /api/storage/usage` (só administradores) e card da sidebar com link. |
| 4 | **Ausente.** Hoje cada pessoa conecta o próprio Google (`drive.file`), e o Picker anexa arquivos escolhidos como link. Não existe conexão da agência nem navegação de pastas do Google dentro do app. |
| 5 | Tela funcional, mas em tabela simples; não segue o padrão visual das telas novas (cards, pílulas, cabeçalho grande). |
| 6 | **Decidido (D4).** O botão é "Conectar Google Agenda" da tela Agenda. Na referência ele fica na linha de filtros, ao lado de "Minha agenda / Agência" e "Disponibilidade", em pílula branca com o logotipo do Google Agenda. Aqui ele aparece sem o símbolo, solto num cartão abaixo dos filtros (`GoogleAgendaControls` em `pages/Agenda.tsx`). |

## 3. Decisões

**Registradas em 01/12/2026 pelo responsável do projeto:**

- **D1 = Opção A.** Uma conta Google da agência conectada por um administrador, com pasta própria do 88MarkPro e subpastas por cliente, mês e demanda. Arquivos existentes entram pelo seletor do Google, com escopo `drive.file`.
- **D4 = botão "Conectar Google Agenda"** da tela Agenda, com o logotipo do Google Agenda e posição igual à da referência:
  - **Linha 1:** título e as abas Mês, Semana, Dia e Lista.
  - **Linha 2:** "Minha agenda / Agência", "Conectar Google Agenda" e "Disponibilidade".
  - **Linha 3:** "Nova atividade".
  - **Quando conectado:** a mesma pílula mostra o calendário escolhido, com Atualizar e Gerenciar.

D2 e D3 seguem as recomendações abaixo, salvo nova orientação.

## 3.1 Tabela original das decisões

| Decisão | Responsável | Recomendação |
|---|---|---|
| **D1.** O que é "Drive da equipe" | [Produto](../agents/produto-requisitos.md) com [Arquitetura](../agents/arquitetura.md) | **Opção A (recomendada, igual à referência):** uma conta Google da agência, conectada por um administrador. O 88MarkPro cria e usa a própria pasta "88MarkPro" nesse Drive, com subpastas por cliente, mês e demanda, e só mexe no que ele mesmo criou. Arquivos que já existem no Drive do time entram pelo seletor do Google, sem precisar de permissão ampla. Escopo `drive.file`, o que já está aprovado no projeto Google. **Opção B:** navegar por todo o Drive ou Drive compartilhado do time dentro do app. Exige escopo restrito (`drive` ou `drive.readonly`); com o app Google publicado para fora do domínio, isso exige verificação e avaliação de segurança. Viável apenas com o app em teste ou interno ao Workspace da agência. |
| **D2.** Cópia automática dos anexos para o Drive da agência | Produto | Começar desligada. Ligar por configuração ("Copiar anexos para o Drive da agência"), como na referência, depois que a Opção A estiver estável. |
| **D3.** Quem usa a conexão da agência | [Segurança](../agents/seguranca.md) | Pessoas com a capacidade `drive`. Só administrador conecta e desconecta. O token nunca vai para o navegador, exceto o token curto do seletor do Google, já no padrão atual. |
| **D4.** Qual "botão de agenda" leva o símbolo | Produto, com o usuário | Confirmar entre a visualização "Calendário" de Demandas e "Agendar post" no modal. |

## 4. Fases, agentes e entregas

### Fase 0 · Reproduzir o envio e alinhar versões

**Agentes:** [QA](../agents/qa-qualidade.md) (principal) e [DevOps](../agents/devops.md).

- Repetir em produção e no local, com conta de equipe e de administrador:
  - abrir Drive, abrir "Enviar arquivo" e clicar no campo;
  - arrastar um arquivo;
  - testar dentro e fora de uma pasta;
  - testar em 1440, 768 e 390 px.
- Registrar: versão publicada (commit), console, rede (`/api/storage/config`, `/api/storage/upload`, `/api/drive/files`) e resultado.
- Com autorização, enviar um arquivo fictício pequeno em produção e observar `/api/storage/upload` e `/api/drive/files`, depois excluir.
- **Aceite:** causa identificada, ou "não reproduz" com evidência. Se a causa for a versão antiga ou o campo nativo, a Fase 2 resolve: o botão passa a abrir o seletor e a fila mostra o erro de cada envio.

### Fase 1 · Especificação visual da tela Drive e do símbolo da Agenda

**Agentes:** [UX/UI](../agents/ux-ui.md) (principal), com [Produto](../agents/produto-requisitos.md) para a D4.

**Tela Drive**, no padrão das telas novas (Mapa Mental, Funil, Armazenamento):
- **Cabeçalho:** título grande, Nova pasta e Enviar arquivos.
- **Abas:** "Arquivos da agência" (local) e "Google Drive da equipe", esta quando conectado.
- **Navegação:** busca em pílula, caminho de pastas e alternância grade ou lista.
- **Pastas e arquivos:**
  - pastas como cards coloridos;
  - arquivos em cards com miniatura ou ícone por tipo;
  - menu Abrir, Baixar, Renomear, Mover, Compartilhar e Excluir.
- **Envio:**
  - área de soltar visível no vazio e realçada ao arrastar;
  - botão "Selecionar arquivos" que abre o seletor pelo próprio botão, sem depender do campo nativo;
  - painel de envios com progresso por arquivo, erro e nova tentativa.
- **Prévia** de imagem e vídeo em tela grande.
- **Estados:** vazio, carregando, erro, sem permissão, Google desconectado ou expirado.
- **Teclado e telas:** foco e Esc nos modais, e 1440, 768 e 390 px.

**Botão Conectar Google Agenda (D4):**
- reorganizar o cabeçalho da Agenda nas três linhas da referência;
- pílula branca de 40 px com o logotipo do Google Agenda (SVG próprio, 18 px), conforme as regras de marca do Google para "conectar com";
- estados conectado (calendário, Atualizar, Gerenciar), expirado e sem configuração;
- 1440, 768 e 390 px.

**Aceite:** especificação por estado, que Frontend reproduz e QA confere.

### Fase 2 · Frontend da tela Drive, do Armazenamento e do símbolo

**Agentes:** [Frontend](../agents/frontend.md) (principal) e [Performance](../agents/performance.md).

- Reescrever `pages/Drive.tsx` conforme a Fase 1:
  - o botão de envio aciona um campo de arquivo escondido (`input.click()`), o que elimina a dependência do campo nativo;
  - fila de envio com progresso e nova tentativa;
  - arrastar e soltar em toda a área;
  - miniaturas com carregamento sob demanda.
- **Armazenamento:** barra de uso por origem, link "Abrir" na origem certa (demanda, Drive, cliente) e acabamento visual.
- **Cabeçalho da Agenda** com o botão "Conectar Google Agenda" e o logotipo (D4), em `pages/Agenda.tsx`, `components/GoogleAgendaSource.tsx` e `agenda.css`.
- **Performance:** miniaturas sem baixar o arquivo inteiro de vídeo e lista paginada acima de 200 itens.
- **Aceite:** build limpo, telas de 1440, 768 e 390 px sem rolagem lateral, envio de 1 e de 10 arquivos, erro de 20 MB e arquivo vazio com mensagem clara.

### Fase 3 · Drive da equipe no Google (Opção A)

**Agentes:**
- [Arquitetura](../agents/arquitetura.md): contrato e modelo de conexão.
- [Integrações](../agents/integracoes.md) (principal): OAuth e API do Drive.
- [Banco de dados](../agents/banco-dados.md): migração.
- [Backend](../agents/backend.md): rotas.
- [Segurança](../agents/seguranca.md): autorização e tokens.

**Conexão da agência.** Novo serviço Google "agencyDrive" ligado à agência, e não a uma pessoa. O token fica cifrado como hoje (`secretStore`). Só administrador conecta, reconecta e desconecta, em Configurações → Integrações, com estados conectado, expirado e desconectado.

**Migração:** a conexão hoje é por usuário. Criar uma tabela ou coluna de dono "agência", com backfill vazio e migração reversível. A migração no Neon produtivo exige autorização.

**Rotas**, com capacidade `drive` e escrita só para quem edita:
- `GET /api/google-drive/folders/:id?`: lista o que o app criou ou recebeu pelo seletor.
- `POST /api/google-drive/upload`: envia para uma pasta do Google.
- `POST /api/google-drive/picker`: token curto da conta da agência para o seletor.
- `POST /api/records/tasks/:id/attachment-links`: reaproveita a rota atual, com origem "Drive da equipe".
- `POST /api/attachments/:id/copy-to-drive`: copia um anexo da demanda para a pasta Cliente / mês / demanda.

**Tela:** aba "Google Drive da equipe" na tela Drive. Nas demandas, o botão Google Drive oferece "Meu Drive" ou "Drive da equipe".

**Opcional (D2):** cópia automática de anexos novos por job, com falha registrada e nova tentativa, sem bloquear o envio.

**Aceite:**
- conectar com conta Google de teste;
- criar a pasta;
- enviar, listar e anexar numa demanda;
- uma segunda pessoa da equipe usa sem conectar a própria conta;
- desconectar bloqueia o uso;
- reconectar volta a funcionar;
- o cliente no portal não vê o Drive da equipe.

### Fase 4 · QA, documentação e publicação

**Agentes:**
- [QA](../agents/qa-qualidade.md): roteiro com contas fictícias autorizadas, nas 3 larguras e nos papéis administrador, equipe e somente leitura.
- [Revisão de código](../agents/revisor-codigo.md): diff antes de integrar.
- [Documentação](../agents/documentacao.md): atualizar GOOGLE_WORKSPACE.md (modelo de conexão da agência), API.md e INTEGRACOES.md.
- [DevOps](../agents/devops.md): variáveis, migração e deploy, só com autorização.
- [Liderança técnica](../agents/orquestrador.md): coordena as fases e as decisões D1 a D4.

**Aceite:** suíte verde, evidências por ambiente no PROGRESS.MD e pendências concretas listadas.

## 5. Ordem sugerida

1. Fase 0, para reproduzir o defeito do envio.
2. Fases 1 e 2, que não dependem do Google e já resolvem o defeito, a revisão de design e o símbolo.
3. D1 a D3 decididas.
4. Fase 3.
5. Fase 4.

A publicação em produção, a migração no Neon e o OAuth de produção ficam para autorização específica, conforme o acordo do projeto.

## 6. Execução (01/12/2026)

| Fase | Resultado |
|---|---|
| 0 | O seletor não reproduziu falha. Mesmo assim, a tela nova abre um campo escondido pelo próprio botão e a fila mostra o erro de cada arquivo. |
| 1 e 2 | **Drive:** `pages/Drive.tsx` + `Drive.css` com abas, grade/lista, busca em pílula, pastas coloridas, menu por item, fila com nova tentativa, arrastar e soltar, estados, prévia e "Mostrar mais" acima de 200 itens. **Agenda:** cabeçalho em três linhas e pílula com o logotipo (`GoogleCalendarLogo.tsx`). **Armazenamento:** "Abrir" vai à pasta do Drive, à demanda ou ao cliente. |
| 3 | `server/agencyDrive.js` e migração 37. Telas: aba "Google Drive da equipe" (`AgencyDrivePanel.tsx`), cartão em Integrações, escolha "Meu Drive"/"Drive da equipe" nas demandas e "Copiar para o Drive da equipe" no anexo. |
| 4 | 242 testes aprovados, incluindo autorização e caminhos sem configuração. Neo: envio de arquivo fictício e de arquivo vazio, prévia, lista, 768 e 390 px sem rolagem lateral; o arquivo de teste foi excluído. Documentação atualizada. |

**Pendências:**
- Teste ponta a ponta com uma conta Google de teste: conectar, criar pasta, enviar, anexar e copiar. Exige credenciais OAuth no ambiente.
- Confirmar que o envio direto do navegador ao Google funciona por CORS no domínio final.
- Cópia automática dos anexos novos (D2).
- Migração 37 no Neon produtivo, que exige autorização.

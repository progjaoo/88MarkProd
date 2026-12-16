# Recon de paridade — 88MarkPro × referência (27/11/2026)

Matriz de trabalho da skill `replica-recon`/`replica-diff`. O relatório navegável está em [docs/PARIDADE_FRONT_API.md](../docs/PARIDADE_FRONT_API.md).

- **Escopo desta rodada:** jornada 1 (demanda → aprovação → link do cliente → retorno à agência) de ponta a ponta, além de uma comparação de cabeçalho e ações de Meu Dia, Agenda, Acervo, Social, Propostas, Contratos, Financeiro e Comercial.
- **Fontes:** a conta autorizada da referência, observada no BrowserOS Neo em ritmo normal e com dados fictícios, e a release local em `127.0.0.1:8089`. Nenhum código, bundle ou chamada de rede da referência foi lido ou copiado.
- **Capturas:** ficaram apenas na sessão do Neo. `replica/screens/`, `replica/clone-screens/` e `replica/diffs/` estão ignorados no Git.
- **Fluxo F01:** cliente → card da demanda → Enviar para aprovação → link → cliente pede ajuste → gestor edita e reenvia com nota → cliente aprova → histórico com duas rodadas. São 7 cliques no caminho feliz do envio na referência e 6 no 88MarkPro após a correção.
- **Jornada 2 (portal):** painel por link direto comparado nos dois sistemas; senha, convite e pessoas adicionais pendentes (POR-08).
- **Jornada 3 (agenda):** visões, atividade, disponibilidade e datas comparadas; reserva pública verificada só no 88MarkPro.
- **Lote visual global:** modal de demanda, prioridade, Empresa, Setores e cargos e Mapa medidos e ajustados.
- **Jornada 4:** Propostas (lista e editor) ajustadas; fluxo local verificado.
- **Lote 3:** modal de demanda, Contratos, Financeiro, Novo cliente, Nova atividade e editor de proposta medidos e ajustados.
- **Lote 4:** Comercial, Início, Meu Dia, quadro de Demandas, Aprovação, páginas de módulo, Plano de Mídia, Comunicação e Perfil medidos e ajustados.
- **Lote 5:** login do portal (referência no navegador embutido), detalhe do cliente e Equipe → Usuários.
- **Lote 6:** proposta pública (proposta fictícia criada na referência), modal de demandas (replica-diff) e sidebar.
- **Lote 7:** Modelos e Integrações nas Configurações.
- **Lote 8:** revisão de todos os modais (casca única, Novo post, Novo pedido, Lançamento, Contrato já assinado, Importar clientes, Personalizar o Meu Dia), Metas do mês, pastas e lixeira, abas do Social.
- **Lote 9:** Comunicação (página, Nova conversa, Novo grupo), QA das Demandas (modal, barra, cards) e Nova atividade.
- **Próximo:** contagem de comentários no card, Selecionar e Power-ups do quadro; modais restantes das Configurações.

Pontuação (`parity.py replica/features.csv`): 60,6/100; 18 de 23 itens obrigatórios. Ainda não pronto para envio.

## Mapa Mental e Funil (leitura de 30/11/2026)

Inventário completo, decisões e fases em [PLANO_PARIDADE_MAPA_FUNIL_2026-11-30.md](../docs/PLANO_PARIDADE_MAPA_FUNIL_2026-11-30.md).

- **Mapa Mental:**
  - lista em cards com miniatura;
  - 4 modelos;
  - editor radial com estilos por tópico (forma, cor, texto, ícone, link, nota), atalhos Tab/Enter/Del e arrastar para reparentar;
  - autosave, desfazer/refazer e PNG.
- **Funil:**
  - lista em cards e lixeira;
  - 8 modelos;
  - editor com paleta de 91 elementos em 6 grupos, páginas como mini telas e conexões com seta;
  - painel Editar etapa, minimapa, Apresentar, PNG e JSON.

## Componentes globais (14/12/2026)

- Recon de calend�rio (dia/m�s), hora, dinheiro, selects, inputs, upload e estados em 1440/768/390.
- Especifica��es em [design-components.md](design-components.md).
- Refer�ncia respondeu em https://orkestrya.com.br/agenda (Orkestrya, Geist, fundo rgb(240,240,242)); sem leitura de c�digo/assets.
- <select>, 	ype=date e 	ype=time j� est�o em 0 no app; resta m�trica/composi��o/estados.

### Fechamento de componentes globais (14/12/2026)

- Calendário com visão de dia e mês, pílula de título, seleção laranja e rodapé Hoje/Limpar.
- Navegação de mês e ano normalizada (sem datas inválidas); corrigido bug de tela em branco ao trocar de ano.
- Campos de modal a 48 px, pílula e foco accent; hora/dinheiro/select alinhados.
- BrowserOS: meses Jan..Dez, ativo Dez, altura 48; select/date/	ime nativos = 0.
- DSG-GLB-01..10 marcados como atendidos em [features.csv](features.csv).

## Reconciliação da matriz e POR-08 (14/12/2026)

- CLI-02 fechado: MoneyField no ClientEditor; telefone/documento com máscara no cadastro de cliente.
- Matriz reconciliada: duplicatas MD-01, AG-04 e DEM-ED-01 marcadas como atendidas; RT-01 corrigido (original yes, clone partial).
- Score: 87,4/100; must-haves 80/83. Restam parciais: PUB-02, SOC-CONN e SOC-PUB.
- POR-08: local implementado e testado (convite, senha, pessoas adicionais e delegação; suíte 291 testes, 273 pass, 0 fail). Observação da referência pendente (exige e-mail/senha real).

### Ajustes visuais e mobile (15/12/2026)

- Perfil: assinatura em linha propria; overlap 2D 0 em 720/1440; 390 sem overflow.
- Calendarios restantes: PortalCalendar em lista no mobile; CalendarView, TaskSchedule e EditorialPlanning com regras <=600px; cabecalhos em pilula.
- Telas de senha/convite e portal: botoes full-width e campos >=48px no mobile.
- Evidencia BrowserOS local; convite de QA e link direto do portal criados apenas no banco local.

### Ajustes do feedback do designer (16/12/2026)

- Deep link de post abre em /app/aprovacoes?post=<id> e fecha sem cair em Demandas; notificacoes de Post reescritas; Demands.close devolve a origem quando ha state.from.
- Agenda: escopo padrao agencia; filtro de clientes sempre visivel.
- Aprovacao de Post no portal/link publico exibe somente legenda; descricao interna nao trafega para Post.
- Capa de link Canva: resolvedor server-side com metatags/allowlist Canva, anexo role=final + source_attachment_id, include no preview/aprovacao; 403 do Canva tratado com LINK_COVER_ENDPOINT opcional e fallback manual.
- Evidencias BrowserOS local e producao (somente leitura); sem deploy.

### Modal: selecao de texto nao fecha mais a edicao (16/12/2026)

- Modal guarda origem do pointerdown; backdrop click so fecha se pointerdown e click ocorreram no backdrop.
- BrowserOS local: arrastar selecao da descricao para fora mantem o modal aberto; clique real no backdrop fecha.

### Miniaturas Canva, WebP, notificacao padrao e retorno da Agenda (16/12/2026)

- Link Canva mostra miniatura da tela inicial na linha do link (capa em Blob ou thumbnail_url remoto /screen) em posts e demandas.
- Imagens enviadas via api/FormData sao convertidas para WebP no navegador antes do upload direto ao Blob; excecao: assets de publicacao Instagram (JPEG/MP4).
- Nova preferencia create.self_assign define usuario atual como responsavel padrao em novos posts/demandas/atividades e dispara notificacao.
- Links da Agenda carregam state.from; Demands.close devolve para a Agenda.

### Responsavel padrao das criacoes no painel admin (16/12/2026)

- Configuracao agency-wide creationDefaults.ownerId no painel Configuracoes -> Agencia -> Empresa, restrita a administradores.
- Aplica criador, ninguem ou usuario especifico como responsavel padrao de novas demandas/posts/atividades, com notificacao ao responsavel.
- Opcao individual create.self_assign removida.

### Multiplos responsaveis padrao (16/12/2026)

- creationDefaults.ownerIds (array) no painel admin com MultiSelectMenu; vazio = ninguem.
- Responsaveis padrao sempre entram junto dos responsaveis escolhidos no formulario e recebem notificacao de criacao; sem duplicidade.

### Correcao do schema de anexos na Vercel (16/12/2026)

- ensureAttachmentLinkSchema rodado na inicializacao da API Vercel para aplicar colunas 40/41 ausentes quando runMigrations=false.
- Erro 500 ao inserir link Canva corrigido; miniatura /screen e capa em Blob seguem funcionando.

### Miniatura Canva nas superficies de publicacao (16/12/2026)

- Aprovacoes (internas, portal, publicas, editor de post e revisao de demanda) enriquecem links com thumbnail_url na leitura, inclusive snapshots antigos com files vazio.
- Kanban/Meu Dia redirecionam a previa do anexo-link para a thumbnail Canva; calendario do portal usa thumbnailUrl minimo sem expor files/description a clientes sem area de aprovacoes.
- Evidencias: UI/build/lint limpos e BrowserOS local com imagem 1024x1280 no Kanban e na revisao de demanda; branch separada para PR.

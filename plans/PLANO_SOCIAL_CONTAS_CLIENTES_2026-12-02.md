# Plano · Gerenciar Instagram e Facebook dos clientes

Data: 02/12/2026. Base: leitura de Vercel, Neon e Meta Developer pelo BrowserOS Neo. Só leitura: nada foi alterado em produção nem no painel. No Neon rodou um `SELECT`.

## 1. Diagnóstico do erro

**Causa: o código novo foi publicado sem as migrações 38 e 39.** A rota `POST /api/social/oauth/meta/start` falha com `relation "social_oauth_states" does not exist`.

| Conferido | Resultado |
|---|---|
| Deploy na Vercel | `6d19e8a` (PR 6), Production, Ready |
| Neon, branch `production` | `schema_migrations` em **37**; existem só `social_accounts`, `social_assets` e `social_targets`; 0 contas |
| Neon, recuperação | `social-pre-migration-2026-12-02` existe e expira em cerca de 23 horas. Não confirmei se a migração rodou nela por engano |
| Logs do cron | Erro a cada minuto em `social-publications` e `social-metrics`, pela mesma causa |
| `/api/health`, `/privacidade` | 200 |
| Webhook com token errado | 403 |
| `/api/social/config` | `configured: true`, redirecionamento correto |

## 2. Estado da configuração

| Item | Situação |
|---|---|
| `META_APP_ID`, `META_CONFIG_ID`, `META_REDIRECT_URI`, `META_APP_SECRET` | Definidas em Production |
| `META_APP_SECRET` em **Preview** | Também definida. O Preview não tem banco nem precisa dela: remover |
| `META_WEBHOOK_VERIFY_TOKEN` | **Não aparece na lista.** Webhooks não funcionam sem ela |
| Valor do segredo | Não conferido (é secreto). Se estiver errado, o login volta com `meta=failed` |
| App da Meta | Não publicado, sem ações necessárias |
| `config_id` `1646591406329715`, redirecionamento, desautorizar, exclusão e privacidade | Conferidos, corretos |
| Permissões vistas na lista | "Pronto para teste", **0 chamadas**. Li parte da lista |
| Funções do app | Só 1 administrador. Ninguém mais consegue testar |
| Provedor de Tecnologia | Ainda não solicitado; a Meta exige para pedir acesso a dados de outras empresas |

## 3. Plano

### Etapa 1 · Corrigir produção (depende da sua autorização)
1. Aplicar as migrações 38 e 39 na branch `production`, por `npm run db:migrate` com a conexão direta digitada pelo titular. Alternativa, como na 37: executar `server/social-schema.sql` e os registros 38 e 39 no SQL Editor, numa transação com a trava `884488`. Só o Social mudou no schema deste lote.
2. Conferir: versão 39, seis tabelas novas, índice `social_targets_post_account_idx` e a restrição antiga ausente.
3. Não precisa de novo deploy. Conferir logs do cron sem erro e o botão levando à Meta.

**Aceite:** "Instagram e Facebook" abre o login da Meta; cron sem erro por 10 minutos.

### Etapa 2 · Conectar a primeira conta de teste
1. Titular entra com a conta administradora do app, numa Página de teste com Instagram profissional ligado.
2. Escolher as contas → **Verificar** → conferir no banco que o token está cifrado.
3. Com o sim do titular: uma publicação com imagem e uma agendada. Depois métricas e comentários.
4. Remover `META_APP_SECRET` de Preview. Criar o token de webhook, cadastrar no painel e usar o botão de teste.

**Aceite:** link real nas duas redes, agendada saindo no horário e webhook com 200.

### Etapa 3 · Endurecer para muitos clientes (código)

| # | Risco | O que fazer |
|---|---|---|
| C1 | Ao conectar o cliente B marcando só a Página dele, a Meta pode retirar o acesso às Páginas do cliente A para a mesma pessoa. **Confirmar na Etapa 2** | Aviso antes do login para manter todas marcadas; no retorno, comparar com as contas ligadas e marcar as perdidas como "Reconectar" |
| C2 | A descoberta usa só `/me/accounts`. Páginas acessadas pelo Gerenciador de Negócios podem não vir | Testar; se faltar, ler também as Páginas do portfólio (`business_management`) |
| C3 | Página recebida pelo Gerenciador pode exigir `ads_read` e `ads_management` | Decisão **D2** |
| C4 | Ninguém é avisado quando um acesso vence ou cai | Verificação diária das contas e notificação ao responsável; aviso em Contas e no compositor |
| C5 | O cliente não consegue conectar sozinho: o login exige sessão da equipe | Link de conexão por cliente, de uso único e com validade, no portal (Decisão **D1**) |
| C6 | Erro de banco vira "Erro interno" | Checar a versão do schema em `/api/health` e mostrar "atualização pendente" |
| C7 | Deploy sem migração pode se repetir | Verificação no CI ou no deploy que compara a versão esperada com a do banco |
| C8 | Trocar de Página ou de Instagram pede desconectar | Ação "Trocar conta", como na referência |

**Aceite:** testes com a Graph API simulada para cada item e conferência no Neo a 1440, 768 e 390 px.

### Etapa 4 · Atender clientes reais (titular e Meta)
1. Portfólio empresarial e verificação da empresa.
2. Solicitar Provedor de Tecnologia.
3. Gravar os vídeos e enviar a análise com [META_REVISAO_APP](../docs/META_REVISAO_APP.md): **acesso avançado** nas 12 permissões.
4. Publicar o app e conectar um cliente piloto antes dos demais.

Até isso, só funcionam contas de quem tem função no app.

### Etapa 5 · Operação
Roteiro para conectar cliente (o que ele precisa ter e quem entra), acompanhamento de "Resultado incerto" e "Reconectar", e atualização de PROGRESS, matriz e documentos com evidência real.

## 4. Decisões

| Decisão | Recomendação |
|---|---|
| **D1.** Quem faz o login: agência ou cliente | Agência com acesso direto à Página agora; link para o cliente (C5) antes de escalar |
| **D2.** Pedir `ads_*` | Não agora. Só se a Etapa 2 mostrar que as Páginas dos clientes chegam pelo Gerenciador |
| **D3.** Domínio definitivo | Confirmar antes da análise: trocar depois muda redirecionamento, webhook e privacidade |

## 5. Ordem

Etapa 1 hoje → 2 no mesmo dia, com o titular → 3, com C1, C6 e C7 primeiro → 4 em paralelo, porque a verificação da empresa depende da Meta → 5.

## Andamento

- **Etapa 1 concluída em 02/12/2026:** migrações aplicadas e conferidas; o botão abre o diálogo da Meta. Falta observar 10 minutos completos de cron; até 11:20 não houve erro novo.
- **Etapa 2 tentada pelo Neo em 02/12:** o diálogo da Meta respondeu "Você não tem Páginas" para a conta administradora do app. Encerrado sem conceder acesso; nenhuma conta ligada. Falta uma Página com Instagram profissional numa conta que tenha função no app. O segredo do app continua sem prova, porque o retorno não foi executado.
- **Login do próprio Instagram implementado localmente em 02/12** ("Só o Instagram"), com renovação de token; 248 testes com a API simulada. Falta o portfólio no app da Meta, o ID e a chave do app do Instagram, o deploy e um login real.
- Por decisão do titular, `META_APP_SECRET` fica também em Preview.

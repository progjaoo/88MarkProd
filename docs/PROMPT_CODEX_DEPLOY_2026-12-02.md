# Tarefa para o Codex · Publicar o lote de 02/12/2026 do 88MarkPro

Você vai publicar o lote que está nesta pasta, ainda sem commit, e verificar o resultado pelo **BrowserOS Neo**. O código está pronto e testado localmente. **Não reescreva nem refatore nada:** se algo quebrar, corrija só a causa, com teste, e registre.

Leia antes: [DEPLOY](DEPLOY.md), [ambiente](AMBIENTE_PRODUCAO.md), [perfil DevOps](../agents/devops.md), [revisão da Meta](META_REVISAO_APP.md) e o fim do [PROGRESS.MD](../PROGRESS.MD).

## 1. O que está sendo publicado

| Área | Conteúdo |
|---|---|
| Social | Conexão com a Meta, novo agendamento, publicação por conta, métricas, comentários e webhooks. Migrações **38 e 39** |
| Demandas | Busca, power-ups do card, filtros de coluna e imagem dos cartões |
| QA | Correções da rodada de 01/12 (tema escuro, alvos de toque, títulos) |
| Páginas | `/privacidade`, pública, exigida pela Meta |
| Operação | `storage` em `/api/health`; `compose.network.yaml`, desligado por padrão |

São 19 arquivos novos (com este) e o restante modificado. O commit local `35861ce` não está na `main`, mas a árvore dele é **idêntica** à de `origin/main` (`5346fc5`), então dá para abrir a branch a partir da `main` sem conflito.

## 2. Regras que valem o tempo todo

- **Segredos:** nunca leia, copie, imprima nem registre valores secretos. Senha, código de dois fatores, `META_APP_SECRET`, `META_WEBHOOK_VERIFY_TOKEN` e a conexão do Neon são digitados pelo titular. No Neo, pare e use `request_human_help`.
- **O repositório é público.** Nada de segredo, e-mail pessoal, dado de cliente ou captura da referência em commit, PR ou comentário.
- **Meta:** não crie outro app. Não envie para revisão, não peça acesso avançado, não publique o app e não mude o painel sem o titular pedir na hora.
- **Publicar de verdade em rede social** só com o titular dizendo sim naquele momento, para uma conta de teste.
- **Dados:** testes usam banco com nome terminado em `_test`. Em produção, nada de dado fictício sem autorização, e o que for criado é apagado.
- **Não apague** a pasta `.tmp/` nem volumes Docker. Não use `down -v`, `push --force` nem `reset --hard`.
- **Não contrate nem altere plano** na Vercel, no Neon ou em outro serviço.

**Pare e peça confirmação em dois pontos:**
- **P1**, antes de aplicar a migração no Neon de produção;
- **P2**, antes de integrar o PR na `main`, porque isso publica sozinho.

## 3. BrowserOS Neo

- MCP em `http://127.0.0.1:9010/mcp`, já configurado no seu `config.toml`; skill `browseros-neo`. Confirme que as ferramentas respondem antes de começar.
- Nomeie a sessão (por exemplo, `deploy social`), abra **suas próprias abas** e não mexa nas do usuário. Prefira `run` e `snapshot`; feche o seu grupo de abas no fim.
- GitHub, Vercel e Neon já têm sessão nesse navegador. Se pedir login, é o titular que entra.
- **Emulação de tela desalinha os cliques:** use só para medir, limpe e confira `innerWidth` antes de clicar.
- `localhost` e `127.0.0.1` não dividem cookie, mas portas do mesmo endereço dividem. O local é `http://127.0.0.1:8089/app`; a 8088 é outro projeto.
- O que o Neo não mostrou fica como **não verificado**, nunca como aprovado.

## 4. Passos

### 4.1 Conferir a pasta

```powershell
git status --short --branch
```

```powershell
git fetch origin
```

```powershell
git diff --stat HEAD origin/main
```

O último não deve mostrar nada. Se mostrar, a `main` andou: pare e avise.

### 4.2 Validar

```powershell
npm --prefix app run build
```

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/test.ps1
```

Esperado: **247 aprovados**, zero falhas.

`npm run check:package` falha nesta máquina com ".tmp: pasta local proibida". São capturas locais do designer, ignoradas pelo Git. **Não apague:** vale o resultado do CI, que roda num clone limpo. Qualquer outra linha nesse verificador é problema real.

### 4.3 Branch, commit e PR

```powershell
git switch -c release/social-2026-12-02 origin/main
```

```powershell
git add -A
```

```powershell
git diff --cached --stat
```

Confira a lista antes do commit: não pode haver `.env`, `.tmp/`, `replica/screens/`, `.log` nem `.dump`. Os avisos de CRLF são esperados. Depois:

```powershell
git commit -m "feat: publish social scheduling, metrics and comments with demand and QA updates"
```

```powershell
git push -u origin release/social-2026-12-02
```

Abra o PR para `main`. Descrição: o que muda, migrações 38 e 39, 247 testes, Graph API simulada e **nenhuma chamada real à Meta**. Espere o check **Validate**. O Preview da Vercel fica sem `DATABASE_URL`: o 503 da API nele é esperado.

### 4.4 Migração no Neon · P1

As migrações rodam **antes** de integrar e só acrescentam tabelas, colunas e índices. A única remoção é a restrição `social_targets_post_id_network_key`, que o código atual não usa. Por isso o código em produção continua funcionando depois da migração.

1. No Neon (pelo Neo), crie uma branch de recuperação a partir de `production`, por exemplo `social-pre-migration-2026-12-02`, com expiração. A do PR 4 venceu hoje.
2. **Peça a confirmação P1.**
3. Com `DATABASE_URL_UNPOOLED` definida pelo titular na sessão do terminal, sem aparecer em log:

```powershell
npm run db:migrate
```

4. Confira no SQL Editor do Neon:

```sql
SELECT max(version) FROM schema_migrations;
SELECT table_name FROM information_schema.tables WHERE table_name IN
 ('social_oauth_states','social_connections','social_deletion_requests','social_media_tokens','social_metrics','social_events');
SELECT indexname FROM pg_indexes WHERE indexname='social_targets_post_account_idx';
SELECT conname FROM pg_constraint WHERE conname='social_targets_post_id_network_key';
```

Esperado: `39`, seis tabelas, um índice e nenhuma restrição. Falhou? A transação volta atrás: pare e avise.

### 4.5 Integrar e publicar · P2

1. Check verde e migração conferida: **peça a confirmação P2**.
2. Integre o PR. A `main` publica sozinha no projeto `marketingprod`.
3. Na Vercel, espere `READY` e anote o ID do deploy e o commit.

### 4.6 Conferir produção sem a Meta ligada

Sem as variáveis `META_*`, o Social aparece como "não configurado". É o esperado.

| Onde | Esperado |
|---|---|
| `https://marketingprod.vercel.app/api/health` | 200, `database: connected`, `storage: ok` |
| `/privacidade` sem login | Página abre |
| `/api/social/accounts` sem login | 401 |
| `/api/social/meta/webhook?hub.mode=subscribe&hub.verify_token=x&hub.challenge=1` | 403 |
| POST em `/api/social/meta/webhook` sem assinatura | 401 |
| `/app` logado pelo titular | Social (Agendamentos, Agendados, Métricas, Contas) e `/app/social/novo` abrem sem erro de console; Demandas, Agenda e Drive continuam iguais |
| Logs de `/api/cron` na Vercel | 200 a cada minuto, sem `Tarefa social-…` em erro |
| 1440 e 390 px | Sem rolagem lateral em Social e Demandas |

Para o POST:

```powershell
try { Invoke-WebRequest -UseBasicParsing -Method Post -ContentType 'application/json' -Body '{}' https://marketingprod.vercel.app/api/social/meta/webhook } catch { $_.Exception.Response.StatusCode.value__ }
```

### 4.7 Ligar a Meta, com o titular presente

Pergunte antes se o domínio `marketingprod.vercel.app` é o definitivo: é ele que está cadastrado no app da Meta.

Na Vercel, só em **Production**:

| Variável | Valor | Quem digita |
|---|---|---|
| `META_APP_ID` | `1177237958218750` | Você |
| `META_CONFIG_ID` | `1646591406329715` | Você |
| `META_REDIRECT_URI` | `https://marketingprod.vercel.app/api/social/oauth/meta/callback` | Você |
| `META_APP_SECRET` | Painel da Meta → Configurações → Básico | **Titular** |
| `META_WEBHOOK_VERIFY_TOKEN` | Valor aleatório criado pelo titular | **Titular** |

`PUBLIC_ORIGIN` já deve ser `https://marketingprod.vercel.app`; confira. Faça novo deploy para as variáveis valerem.

Depois, pelo Neo:
1. Social → Contas: o aviso de "não configurado" some.
2. Adicionar nova conta → cliente de teste → **o titular faz o login** com uma conta que tenha função no app, marcando todas as opções.
3. Escolher Página e Instagram de teste e clicar em **Verificar**.
4. **Só com o sim do titular na hora:** uma publicação de teste com imagem e, depois, uma agendada para poucos minutos à frente, para provar o agendador. Confira o link nas duas redes.
5. Métricas → Atualizar dados. Comentário de teste → responder e ocultar.
6. Webhooks no painel da Meta, se o titular autorizar: valores em [META_REVISAO_APP](META_REVISAO_APP.md). Use o botão de teste do painel e confira 200 nos logs. Depois, o sino da conta em Social → Contas.

**Observe com atenção, porque nada disso foi provado fora da simulação:**
- a Meta baixando imagem e vídeo (até 20 MB) por `/api/public/social/media/…` na Vercel;
- o webhook assinado chegando com o corpo bruto intacto;
- vídeo na Página sem `publish_video`;
- destino em **"Resultado incerto"**: confira na rede antes de qualquer ação. Nunca repita o envio para "ver se vai".

### 4.8 Se der errado

- **Site quebrado:** na Vercel, promova de volta o último deploy `READY` anterior ao seu; anote o ID dele antes do P2 (o do PR 4 foi `dpl_6HAVymcXNFbiw8QHPLed4UhfKMgB`, mas há um commit de documentação depois). O schema novo é compatível com ele.
- **Só o Social com problema:** remova as variáveis `META_*` e faça novo deploy. Os envios param e o resto continua.
- **Banco:** a branch de recuperação é o último recurso e só com autorização, porque perde o que entrou depois dela.

## 5. Registro e entrega

Acrescente uma seção ao [PROGRESS.MD](../PROGRESS.MD), num PR próprio de documentação, como no PR 4: link e commit do PR, ID do deploy, migração conferida, branch de recuperação e expiração, testes, o que o Neo confirmou, o que ficou sem verificar. Atualize `replica/features.csv` (`SOC-01`, `SOC-CONN`, `SOC-PUB`, `SOC-MET`) **só** com resposta real da Meta.

Responda ao titular em português, separando **implementado**, **testado em modo de desenvolvimento da Meta** e **funcionando em produção**.

Fora desta tarefa: teste do Drive da equipe, armazenamento em rede, revisão da Meta e verificação da empresa.

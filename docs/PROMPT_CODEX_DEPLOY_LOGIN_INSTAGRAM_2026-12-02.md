# Tarefa para o Codex · Publicar o login do Instagram

Publique o lote local e verifique pelo **BrowserOS Neo**. Não refatore. Valem todas as regras da [tarefa anterior](PROMPT_CODEX_DEPLOY_2026-12-02.md), seções 2 e 3: segredos só com o titular, repositório público, nada de publicar em rede social nem mexer no painel da Meta sem o sim na hora.

## O que muda

- **"Só o Instagram":** login unificado da Meta quando existe `INSTAGRAM_CONFIG_ID`; login direto como alternativa.
- Publicar, medir, comentar, avisos e exclusão de dados por esse login; renovação do acesso direto.
- Limitador próprio para as rotas da Meta; botões de conta conforme o login usado.
- Planos e documentação.

**Sem migração nova.** A produção já está na 39, aplicada em 02/12 às 11:18. Confira antes: `SELECT max(version) FROM schema_migrations` deve dar 39. Se não der, pare.

## Passos

1. `git status --short --branch` e `git fetch origin`. A `main` deve estar em `6d19e8a`; se andou, avise antes de seguir.
2. Validar: `npm --prefix app run build` e `scripts/test.ps1`. Esperado **249 aprovados**. `check:package` local acusa só `.tmp`; não apague, vale o CI.
3. Branch a partir de `origin/main`:

```powershell
git switch -c release/social-instagram-2026-12-02 origin/main
```

4. `git add -A`, conferir que não há `.env`, `.tmp` nem capturas, e commit: `feat: add Instagram login for client accounts`.
5. Push, PR para `main`, check **Validate** verde. O 503 da API no Preview é esperado.
6. **Peça confirmação** e integre. Espere `READY` e anote o deploy e o anterior (para voltar).

## Variáveis (só Production)

| Variável | Quem digita |
|---|---|
| `INSTAGRAM_CONFIG_ID` | Você, com o ID que o titular informar. Não é segredo |
| `META_WEBHOOK_VERIFY_TOKEN` | **Titular** |
| `INSTAGRAM_APP_ID` e `INSTAGRAM_APP_SECRET` | Só se o painel oferecer o login direto; o segredo é do **titular** |

`META_APP_SECRET` fica em Preview por decisão do titular. Depois de definir variáveis, faça novo deploy.

## Painel da Meta, com o titular

1. **Bloqueio conhecido:** sem portfólio empresarial ligado ao app a configuração do login unificado não abre. Em 02/12 o painel só oferecia criar um novo. **Não crie portfólio nem conta.** Espere o titular ligar o da agência.
2. Em Casos de uso → Instagram → API com login unificado: criar a configuração com `instagram_basic`, `instagram_content_publish`, `instagram_manage_comments` e `instagram_manage_insights`. A padrão traz mensagens e anúncios e **não** traz insights: tire o que a Meta permitir tirar e registre o que ela obrigar.
3. Retorno: `https://marketingprod.vercel.app/api/social/oauth/instagram/callback`.
4. Conferir o selo **Instagram Login Compatible** e copiar o `config_id`.

## Conferir em produção

| Onde | Esperado |
|---|---|
| `/api/health` | 200, banco e armazenamento ok |
| Logs do cron | Sem `Tarefa social-…` nem `instagram-tokens` em erro |
| Social → Adicionar nova conta, sem `INSTAGRAM_CONFIG_ID` | Opção desligada, dizendo o que falta |
| Com `INSTAGRAM_CONFIG_ID` | "Só o Instagram" abre a tela da Meta com Instagram e Facebook |
| `/api/social/oauth/instagram/callback` sem login | 401 |

O teste é em produção, para colher falhas. Com o titular presente:
1. O cliente (ou testador) entra; volta ao seletor; escolhe a conta; **Verificar**.
2. Uma publicação de teste, com o sim do titular na hora.
3. Métricas → Atualizar dados; comentário de teste; sino de avisos.

**Registre cada falha** com hora, tela, mensagem e o trecho do log sem tokens. Não insista em "Resultado incerto".

**Ainda não provado:** troca do código sem `redirect_uri`, como está na documentação; permissões lidas por `debug_token`; publicação com token de sistema; inscrição em `comments`; mais de um Instagram no mesmo portfólio; acesso com validade (o unificado ainda não renova sozinho).

Enquanto não houver acesso avançado e o app não estiver publicado, só entra quem tem função ou convite aceito no app.

## Entrega

Atualize [PROGRESS.MD](../PROGRESS.MD) em PR de documentação. Responda em português: implementado, testado em produção, o que falhou e o que ficou sem verificar.

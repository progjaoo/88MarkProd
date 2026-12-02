# Tarefa para o Codex · Publicar as métricas por postagem

Publique o lote local pelo BrowserOS Neo. Valem as regras da [primeira tarefa](PROMPT_CODEX_DEPLOY_2026-12-02.md), seções 2 e 3. Não refatore, não mexa no painel da Meta e não publique em rede social.

**Tem migração (40). Ela vem antes do merge.** Em 02/12 o código foi ao ar sem a migração e quebrou a conexão: não repita.

1. `git status --short --branch`, `git fetch origin`. O lote da Agenda (`fix/agenda-social-modal`) precisa estar na `main` antes; se não estiver, termine aquele PR primeiro.
2. Branch `feat/social-metrics` a partir de `origin/main`, levando só as alterações locais. Se o `git switch` acusar conflito, pare e avise.
3. `npm --prefix app run build` e `scripts/test.ps1`: **249 aprovados**.
4. Commit `feat: add post-level social metrics and content library`, push, PR, check **Validate** verde.
5. **Migração, com confirmação do titular:** crie uma branch de recuperação no Neon. Depois, na branch `production`, com o mesmo procedimento da 38 e 39 (transação e trava `884488`), execute só o trecho `-- 40` de `server/social-schema.sql` e `INSERT INTO schema_migrations(version) VALUES(40) ON CONFLICT DO NOTHING`. Só acrescenta tabelas e uma coluna; o código atual continua funcionando. Confira versão 40 e as tabelas `social_media_items`, `social_item_metrics`, `social_audience` e `social_sync_runs`.
6. **Confirmação do titular** e merge. Espere `READY`; anote o deploy e o anterior.
7. Conferir em produção: `/api/health`; cron sem `Tarefa social-…` em erro por 10 minutos; Social → Métricas → @conta conectada → **Atualizar dados**.
   - Postagens e Reels trazem as publicações antigas da conta, cada uma uma vez só.
   - Compare 5 números com o app do Instagram, no mesmo período, e registre a diferença.
   - Stories só aparecem se houver um no ar. Público pode vir vazio.
   - Erro aparece na tela como "Última coleta com erro": registre a mensagem.
8. Atualize [PROGRESS.MD](../PROGRESS.MD).

Não provado: nomes e recortes de métrica aceitos hoje pela Meta, histórico de 14 dias, miniaturas (a rede pode bloquear), Página do Facebook.

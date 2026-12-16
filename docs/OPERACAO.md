# Operação e recuperação

## Instalação local de homologação deste pacote

Stack Compose: markpro88-release. Nesta máquina, .env local usa APP_PORT=8089 e PUBLIC_ORIGIN=http://127.0.0.1:8089; o sistema original permanece na porta 8088. Execute docker compose up -d --build na raiz do pacote e confira docker compose ps. Banco e arquivos persistem nos volumes próprios da stack. Não use down -v para uma parada comum: isso remove os dados persistidos.

O administrador local foi criado pelo proprietário. Credenciais não pertencem a este guia; use o acesso de teste combinado na sessão. Não reutilizar automaticamente credenciais locais em produção.

## Saúde

GET /api/health consulta PostgreSQL e retorna estado de conexão. Na Vercel, revisar logs das Functions, consumidores de Queue e HTTP 5xx, tempo de conexão Neon, uso de pool e falhas OAuth. Não registrar cookies, tokens, senhas ou payload do cofre.

## Agendamento

Vercel usa Vercel Schedules e Queues: cada destino social agendado cria uma ocorrência única; manutenção roda diariamente e regras residuais a cada 15 minutos. Métricas sociais são sob demanda. O runtime Docker não inicia loop de polling; para testar schedules localmente, use `vercel dev` e o scheduler local da CLI. Dynamic schedules são idempotentes por target e o consumidor reclama o post com status + scheduled_at antes de chamar a Meta. A manutenção diária recupera schedules/outbox pendentes e publicações vencidas. Consulte `plans/PLANO_VERCEL_SCHEDULES_SOCIAL_2026-12-16.md` para operação, limits e rollback.

## Backup e restore

Docker: scripts/backup.ps1 e scripts/restore.ps1 trabalham com o ambiente local. Não são uma política de backup gerenciado da Vercel/Neon. Neon: definir retenção/restore do plano contratado e ensaiar recuperação numa branch separada. Exportações devem usar conexão direta. Storage externo, quando integrado, precisa de política e inventário próprios.

Chaves VAULT_MASTER_KEY/LINK_MASTER_KEY são guardadas fora do Git, separadas dos dumps. Ao migrar da instalação antiga, conferir também a chave gerada no volume. Sem as chaves corretas, restaurar SQL não recupera segredos cifrados.

## Rollback

Reverter o deploy não desfaz uma migration. Validar compatibilidade de schema antes do rollback e manter backup anterior. Nunca aplicar restore sobre produção por tentativa. Confirmar ambiente/branch, executar em cópia, verificar integridade e promover de forma controlada.

## Incidentes frequentes

- API 503 no início: conferir variáveis obrigatórias, chaves, migrations e conexão Neon.
- 409 ao salvar: versão do registro mudou; recarregar sem sobrescrever silenciosamente.
- Upload 503: conferir BLOB_READ_WRITE_TOKEN/conexão do store e usar a versão atual do frontend com upload direto. Multipart bruto não deve atravessar a Function.
- Convite indisponível: confirmar Resend/remetente e domínio final.
- Agenda sem Tasks: verificar consentimento tasks.readonly e indicador de falha separado.
- OAuth falha após troca de domínio: conferir callback/origem no Google e PUBLIC_ORIGIN.

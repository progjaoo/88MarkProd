# Publicação do 88MarkPro — 27/11/2026

## Ambiente entregue

| Item | Configuração confirmada |
|---|---|
| Sistema | https://marketingprod.vercel.app |
| Código | https://github.com/progjaoo/88MarkProd — main |
| Pasta versionada | release/88markpro no workspace de origem; raiz no GitHub |
| Vercel | marketingprod, equipe mosaicolabs-4518s-projects |
| Neon | late-term-37177367, branch production / br-icy-wind-bcqtb0ra |
| Banco | Runtime pooled e migração direta; schema migrations até 36 |
| Storage | marketingprod-blob, privado, store_0DntqnCAuVu3EkpK, IAD1, somente Production |
| Rotinas | /api/cron ativo a cada minuto, com CRON_SECRET |
| Google | chrome-formula-515113-f2; Calendar, Drive, Tasks e Picker APIs habilitadas |
| E-mail | RESEND_API_KEY e MAIL_FROM configurados no servidor |

A conta Vercel já estava no Pro; nenhum plano foi contratado ou alterado. Neon permaneceu no Free. Blob segue as franquias e o consumo da conta existente; não é armazenamento ilimitado gratuito.

Produção começou com schema e primeiro administrador. Dados e uploads do Docker anterior **não foram migrados**. A instalação original foi preservada. A senha do administrador não pertence à documentação. SETUP_TOKEN foi removido após o bootstrap.

## Implementação

- Frontend e API no mesmo domínio, com cookies HTTP-only, Secure e SameSite=Lax.
- Variáveis somente no servidor/Production; conexão direta Neon mantida fora do runtime. Nenhum .env privado, backup ou binário versionado.
- Build instala ferramentas do frontend com --include=dev, mesmo com NODE_ENV=production.
- Blob privado com upload direto, tickets por dono/destino/expiração e conferência de tamanho. Downloads preservam a autorização dos módulos/portal; PDFs, imagens, lotes e Drive interno usam o adaptador. Limites: 20 MB por arquivo e 100 MB / 50 arquivos por lote. Ver [armazenamento](ARMAZENAMENTO_BLOB.md).
- Cron remove objetos abandonados após conferir referências. Corrigida colisão de locks: scheduler usa 884498, automações usa 884499.
- Estado real do Resend exibido por endpoint autenticado, sem expor credenciais nem afirmar entrega.
- Override compatível corrige Zod transitivo do SDK Blob, com ambos os lockfiles atualizados.

## Validação executada

- [x] Push GitHub e deployment de Production com estado Ready.
- [x] Migrações na branch Neon indicada; nenhuma suíte de testes apontou para ela.
- [x] Build TypeScript/Vite aprovado; aviso de bundle grande permanece.
- [x] 215 testes aprovados, zero falhas, em PostgreSQL Docker exclusivo terminado em _test.
- [x] Instalação dos dois pacotes após correção reportou zero vulnerabilidades conhecidas no npm audit daquele momento.
- [x] Health do domínio final: banco conectado. Login pelo BrowserOS Neo e recarga de rotas internas funcionaram.
- [x] Smoke de API: cookie seguro, autenticação e logout.
- [x] Upload de 20 MB pelo navegador; download após outro deploy confirmou o mesmo tamanho e SHA-256. O binário sobreviveu à troca de Function.
- [x] Download sem sessão recebeu 401. Arquivo fictício removido; consulta posterior confirmou zero arquivos com o nome de QA.
- [x] Cron concluiu rewards, automations, cadences, finance-series e blob-cleanup sem erros após a correção.
- [x] Callbacks/origens de produção cadastrados em Calendar/Drive, preservando localhost; referrer de produção adicionado ao Picker.
- [x] Interface mostrou conexões pessoais Agenda e Drive; Agenda exibiu eventos reais da conta autorizada pelo proprietário.
- [x] Resend configurado confirmado por API/interface. Nenhum convite/recuperação foi disparado nesta auditoria.

Esses aceites certificam a publicação e os cenários acima. Não substituem auditoria de paridade de todas as telas nem QA integral de negócio com clientes reais.

## Pendências

1. **Google para novos clientes:** Console continua em Testando com duas contas de teste. Concluir Branding, páginas públicas reais de privacidade/termos, domínio e publicação/verificação exigida pelos escopos. Publicar app estava desabilitado com orientação para concluir Branding. Não anunciar OAuth liberado para qualquer conta enquanto esse estado permanecer.
2. **Drive/Picker:** repetir seleção/leitura com segunda conta e arquivo restrito, refresh/reconexão e expiração em produção. A conexão pessoal observada não certifica compartilhamento com qualquer cliente.
3. **Resend:** envio controlado autorizado de convite e recuperação, confirmando recebimento, uso único e invalidação. Configuração não prova entrega em caixa de entrada.
4. **Dados locais:** decidir separadamente sobre importar dados/anexos antigos, com backup e ensaio em branch isolada.
5. **Operação:** definir retenção/restore Neon, backup dos objetos/chaves, controles de gasto e responsáveis. Preview precisa de banco/store próprios; não compartilhar Production.
6. **QA no domínio final:** jornadas completas de gestor/cliente, portal, reservas, propostas/contratos, PDFs, áudio e lotes não foram todas repetidas na hospedagem nesta publicação.
7. **Escala:** rate limiting em memória por instância e bundle principal grande continuam pontos de melhoria.

Consultar [DEPLOY.md](DEPLOY.md), [OPERACAO.md](OPERACAO.md), [GOOGLE_WORKSPACE.md](GOOGLE_WORKSPACE.md) e [PROGRESS.MD](../PROGRESS.MD).

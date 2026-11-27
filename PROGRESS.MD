# Progresso obrigatório — 88MarkPro

## 2026-11-27 · AUTH-04 · Login e recuperação de senha

**Estado: implementado e validado localmente; recebimento real ainda não testado.** Perfil principal: Segurança; padrões de Backend, Frontend, Integrações e QA aplicados sequencialmente. Plano em docs/PLANO_LOGIN_RECUPERACAO_SENHA.md.

Login recebeu acesso a /forgot-password; /reset-password recebe token por fragmento, limpa o endereço, valida confirmação e mostra conclusão sem login automático. API adicionou solicitação genérica e redefinição por token de uso único/30 minutos, consumo de links anteriores, fingerprint de senha e revogação transacional de sessões; 2FA preservado. Migration 35 cria tabela/índices. Transporte Resend confirma aceitação do provedor; testes usam mock e banco isolado.

Chave markt-prod localizada por metadados na conta Resend; seu segredo não é recuperável pela API. Ao final, o .env local contém uma chave com prefixo esperado, cujo valor foi preservado sem exibição. MAIL_FROM configurado como 88MarkPro <nao-responda@resend.grupogtf.com.br>; o domínio foi confirmado verificado/com envio habilitado. Contêiner confirmou presença das duas variáveis. Nenhuma credencial inserida no frontend, criada/substituída, enviada no chat ou versionada. Não houve e-mail real enviado; permissões da chave/entrega precisam de teste real autorizado.

Validação: build TypeScript/Vite aprovado; suíte isolada completa 212 aprovados, zero falhas, com credenciais externas removidas do processo de teste e mocks no transporte. Sintaxe e pacote verificados. BrowserOS Neo confirmou link no login, formulário de pedido, estado sem provedor durante configuração, link incompleto, confirmação divergente e token inválido. Tela de redefinição conferida em 390×760; leitura de novo fragmento no mesmo documento corrigida. A senha real de teste não foi redefinida.

Scripts de teste agora limpam credenciais externas no processo que roda contra marketing88_test. Dockerfile inclui api/ para que os testes dos adaptadores Vercel também rodem no contêiner. Nenhum schema do banco local de uso foi apagado. Documentação/manifesto atualizados; .env continua ignorado. Próximo passo: teste real autorizado de recebimento/redefinição e configuração equivalente das variáveis na Vercel; identidade de recuperação do portal permanece uma etapa separada.

## 2026-11-27 · LOCAL-03 · Ambiente Docker da nova pasta

**Estado: validado localmente.** Stack Compose markpro88-release com volumes próprios, banco PostgreSQL e aplicação em http://127.0.0.1:8089. Stack anterior permanece em 8088. O nome padrão do Compose foi alterado para evitar colisão com o projeto original.

Docker Desktop iniciado; imagem construída a partir desta pasta e ambos os serviços confirmados healthy. Migrações rodaram no banco novo. Administrador local criado pelo fluxo inicial, sem flexibilizar a regra de senha. E-mail solicitado pelo proprietário configurado; senha fornecida somente ao formulário do navegador e nunca registrada em arquivos versionados. Foram criados os registros iniciais de agência, quadro e caixa.

Validação: /api/health retornou status ok/database connected; sessão inicial, saída e novo login conferidos no BrowserOS Neo, com painel autenticado. Variáveis locais geradas em .env ignorado pelo Git. Não houve push, deploy remoto ou gravação no Neon. Integrações externas ainda dependem das configurações do ambiente novo.

## 2026-11-27 · DOC-02 · Contexto de Social Media

Incluído docs/SOCIAL_MEDIA_CONTEXTO_IMPLEMENTACAO.md no pacote, com links no índice e no guia de integrações. Preservado o levantamento original e acrescentada nota sobre a data, o caráter de planejamento e a diferença entre publicação observada na referência e integração efetiva do 88MarkPro. Capturas e mídia citadas continuam fora do pacote público. Validar links locais e atualizar manifesto da entrega; nenhuma integração nova foi implementada nesta alteração documental.

## Regra de manutenção

**Toda funcionalidade implementada a partir de um planejamento deve ser documentada neste arquivo no mesmo conjunto de alterações.** Atualizar também os guias pertinentes em docs/. Uma tarefa só pode ser marcada como concluída com evidência de implementação e validação correspondente. Registro de planejamento, código existente e funcionamento validado são estados distintos.

Nunca incluir senhas, chaves, tokens, URLs privadas ou dados reais de clientes. Registrar limitações sem convertê-las em conclusão automática.

## Modelo de entrada

- Data e ID/planejamento de origem:
- Objetivo e escopo:
- Estado: planejado / em andamento / implementado / validado / bloqueado.
- Mudanças de frontend, backend, banco e infraestrutura:
- Integrações e variáveis afetadas (somente nomes):
- Validação executada e resultado:
- Pendências e próximo passo:
- Responsável:

## 2026-11-27 · REL-01 · Preparação GitHub / Neon / Vercel

**Estado: implementado no pacote; homologação remota pendente.**

- Criada cópia de código app/server/shared, SQL/migrations, testes, locks e operação local em release/88markpro no workspace de origem.
- Excluídos arquivos privados, backups, uploads, dependências, builds e capturas de referência.
- Criados adaptadores Vercel de API e cron; migrations fora de cold start, pool ajustado por ambiente e setup protegido na Vercel.
- Documentados stack, padrões, interface, banco, Google Agenda/Tasks/Drive, provedores, operação, deploy e bloqueadores.
- BrowserOS Neo respondeu via MCP; abas GitHub, Vercel e Neon disponíveis. Repositório remoto consultado: progjaoo/88MarkProd, público e vazio. Nenhum push/deploy/migration remota executado.
- Variáveis e infraestrutura detalhadas em docs/AMBIENTE_PRODUCAO.md.
- **Pendente:** storage privado durável, scheduler/frequência, homologação Vercel + Neon, definição de migração dos dados locais, domínio/Google e Resend por último.
- Validação: consultar complemento REL-01-V abaixo após execução dos checks. Não assumir resultado apenas pela existência do workflow CI.
- Responsável: Codex, sob instrução do proprietário do projeto.

### REL-01-V · Validação executada em 27/11/2026

- npm ci nos dois lockfiles: concluído após liberar acesso ao registro npm.
- npm run build: passou TypeScript e Vite. Aviso de bundle acima de 500 kB permanece para otimização.
- node --check: API/cron, servidor, pool, jobs e comandos administrativos passaram.
- Testes sem banco: 66 aprovados, zero falhas, incluindo negação de acesso ao cron e falha segura da API sem configuração. A suíte api.test.js não foi executada nesta rodada.
- npm run check:package: passou; comparação dos arquivos selecionados contra valores secretos do .env de origem não encontrou correspondências. Isso não substitui revisão de segurança.
- Links locais da documentação: todos os destinos conferidos existentes.
- Integração PostgreSQL bloqueada: daemon Docker indisponível; não houve fallback para o banco local nem conexão ao Neon de produção.
- Git iniciado na raiz do pacote com branch main e remote origin; sem commit/push. Não foram criados recursos Neon/Vercel nem cobrança.
- Dependências e artefatos gerados são removidos da entrega após a validação; reinstalar por npm ci. Manifesto em infra/PACKAGE_MANIFEST.json lista hashes dos arquivos entregues.

## 2026-11-27 · REL-02 · Publicação GitHub + Vercel + Neon + Blob

**Estado: publicado; pendências externas e QA complementar documentados.**

- progjaoo/88MarkProd na branch main integrado à Vercel marketingprod. URL: https://marketingprod.vercel.app.
- Neon indicado pelo proprietário: late-term-37177367 / br-icy-wind-bcqtb0ra. Banco novo, migrações até 36, administrador criado; instalação local preservada.
- Segredos somente no servidor/Production, fora do Git; SETUP_TOKEN removido após bootstrap.
- Blob privado: upload direto, tickets autorizados, downloads, PDFs, exclusão e limpeza de abandonados. Store restrito a Production; nenhum plano contratado/alterado.
- Cron a cada minuto na conta Pro preexistente; corrigido deadlock entre scheduler e automações por locks distintos.
- Google: callbacks/Picker do domínio final configurados; quatro APIs habilitadas. Conexões pessoais Agenda/Drive observadas e eventos lidos. OAuth continua Testando; publicação/verificação para novos clientes pendente.
- Resend/remetente configurados e estado real na interface. Envio/recebimento real não testado nesta rodada.
- Build aprovado, 215 testes Docker isolados passaram; auditoria npm após override compatível reportou zero vulnerabilidades.
- Produção: health, login/cookie seguro/logout, cron e upload/download de 20 MB com SHA-256 após outro deploy passaram; download anônimo negado. Arquivo fictício removido.
- Evidências e limites em [PUBLICACAO_2026-11-27.md](docs/PUBLICACAO_2026-11-27.md). Toda implementação planejada continua obrigatoriamente registrada aqui.
- Próximos passos: publicação OAuth, segunda conta/Picker, envio autorizado de e-mail, backup/restore e QA integral de negócio no domínio final.
- Responsável: Codex, com perfis DevOps, Segurança, Integrações e QA do workspace, sem subagentes.

# Integrações e provedores

| Integração | Estado do código e configuração |
|---|---|
| Google Agenda | OAuth por usuário, calendários/eventos e exportação de atividade local; não é sync bidirecional completo |
| Google Tasks | Leitura opcional de tarefas com data/conclusão; tasks.readonly precisa de consentimento |
| Google Drive/Picker | drive.file e seleção de referências; permissão do cliente é controlada no Google |
| Drive da agência | Conta Google única da agência (administrador conecta); pasta "88MarkPro" com drive.file; envio, pastas, lixeira e cópia de anexos por cliente/mês/demanda |
| Meta (Instagram e Facebook) | Fase 1: OAuth do Facebook Login para Empresas, Páginas e Instagram por cliente, tokens cifrados, cancelar autorização e exclusão de dados. Fases 2 a 4 (agendar e publicar por conta, métricas, comentários e webhooks) implementadas e testadas com a Graph API simulada; falta a primeira resposta real da Meta. Revisão do app: [material](META_REVISAO_APP.md). Ver [plano](../plans/PLANO_SOCIAL_META_2026-12-01.md) |
| Anexos/Drive interno | Disco no Docker; upload direto e downloads autorizados no Blob privado na Vercel |
| Resend | Chave/remetente configurados no servidor; status dinâmico na interface. Entrega em caixa de entrada ainda precisa de teste controlado |
| WhatsApp | Link para ação manual, não API automática |
| Meta/Instagram/Facebook | Implementado localmente; não certificado sem deploy, variáveis e uma publicação real confirmada pela Meta |
| YouTube/TikTok | Não presumir OAuth ou publicação disponíveis |
| Métricas externas | Métricas locais/manuais não equivalem a coleta do provedor |
| Pagamentos externos | Registro local não equivale a cobrança externa |

Leia [Google Workspace](GOOGLE_WORKSPACE.md) para rotas, OAuth, leitura da Agenda/Tasks e Picker. Variáveis no [guia de ambiente](AMBIENTE_PRODUCAO.md). A presença de código não prova configuração no ambiente hospedado.

O [contexto de Social Media](SOCIAL_MEDIA_CONTEXTO_IMPLEMENTACAO.md) preserva o levantamento e planejamento de Instagram, Facebook, YouTube e TikTok. A publicação real descrita foi realizada na referência; não significa que o 88MarkPro já publique nessas redes. Revalidar escopos e exigências dos provedores antes da implementação.

## Padrão

Credenciais no servidor, controle de usuário/capacidade/vínculo, state OAuth, expiração/revogação e redirect permitido. Tokens cifrados com chave estável. A interface distingue pendente, conectado, reconectar e erro conforme retorno real. Nunca simular envio/publicação como sucesso.

Webhooks futuros precisam validar autenticidade e impedir duplicação. Retries usam idempotência e limites. Documentar escopos, dados coletados, desconexão, exclusão e efeitos; registrar toda entrega em PROGRESS.MD.

## Resend

Além dos convites do portal, server/passwordRecovery.js envia links de recuperação da equipe. Requer a mesma configuração servidor RESEND_API_KEY e MAIL_FROM. O nome da credencial confirmado é markt-prod; a chave secreta não pode ser recuperada pela listagem. Sem configuração, o endpoint de recuperação informa indisponibilidade; com falha de entrega, mantém a resposta pública genérica e inutiliza o token da tentativa. Consultar PLANO_LOGIN_RECUPERACAO_SENHA.md para contratos e aceite.

Verificar domínio de envio, configurar remetente completo (nome e e-mail), RESEND_API_KEY, MAIL_FROM e PUBLIC_ORIGIN final. Fazer envio controlado autorizado, conferir recebimento e uso único do convite. Não enviar chave ou URL com token ao Git. Configurar por último, conforme decisão do usuário.

Estado do ambiente hospedado: [publicação de 27/11/2026](PUBLICACAO_2026-11-27.md). Configuração presente não equivale a um e-mail efetivamente recebido.

# Integrações e provedores

| Integração | Estado do código e configuração |
|---|---|
| Google Agenda | OAuth por usuário, calendários/eventos e exportação de atividade local; não é sync bidirecional completo |
| Google Tasks | Leitura opcional de tarefas com data/conclusão; tasks.readonly precisa de consentimento |
| Google Drive/Picker | drive.file e seleção de referências; permissão do cliente é controlada no Google |
| Uploads locais | Disco/volume no Docker; storage permanente pendente na Vercel |
| Resend | Transporte existente; chave e remetente verificado configurados por último |
| WhatsApp | Link para ação manual, não API automática |
| Meta/Instagram/Facebook | Não há gestão/publicação real certificada sem implementação e conexão do provedor |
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

# Prontidão de produção

Publicado em https://marketingprod.vercel.app em 27/11/2026. Aceites e limites no [registro de publicação](PUBLICACAO_2026-11-27.md).

## Concluído

- Código no GitHub e Vercel; frontend e API no mesmo domínio.
- Neon correto com migrações até 36; conexões pooled/direta separadas.
- Administrador, login e sessão segura conferidos; token de setup removido.
- Blob privado integrado. Upload/download de 20 MB validado após outro deploy; acesso anônimo negado.
- Cron ativo por minuto; colisão de locks corrigida, cinco rotinas sem erros.
- Credenciais Google configuradas; conexões pessoais Agenda/Drive observadas e eventos lidos.
- Resend configurado no servidor; situação real na interface.
- Build e 215 testes passaram com banco de teste isolado.

## Ainda exige aceite

- Publicação/verificação OAuth Google além dos usuários de teste, Branding e páginas públicas exigidas.
- Drive/Picker com segunda conta, refresh e reconexão na hospedagem.
- Envio real de convite/recuperação Resend e confirmação de recebimento/uso único.
- Decisão sobre migração local; a produção começou com banco novo.
- Backup/restore de banco, objetos e chaves; ambiente próprio para Preview.
- QA integral no domínio final de portal, reservas, propostas/contratos, PDFs, áudio e lotes.
- Evolução de escala: rate limiting distribuído e redução do bundle.

Não declarar paridade total de todos os módulos só pelo deploy. Não contratar ou alterar plano automaticamente.

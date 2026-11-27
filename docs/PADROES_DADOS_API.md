# Dados e API

## Modelo e catálogo

`shared/catalog.js` declara recursos e campos; `server/validation.js` constrói validações Zod. Recursos de negócio usam tabelas próprias, UUID, metadados relacionais e campos específicos em JSONB. Consulte [Arquitetura](ARQUITETURA.md) e [API](API.md).

Adicionar campo exige avaliar formulário, validação, persistência, projeção, exportação e snapshot. Relações precisam ser válidas no servidor e protegidas pelas FKs aplicáveis.

## Consistência

Edições e exclusões versionadas exigem a versão lida; conflito recebe 409. Não sobrescrever silenciosamente uma edição concorrente. Operações que criam registros relacionados devem usar transação, locks e prevenção de duplicatas conforme o fluxo existente.

Aprovações preservam snapshots por rodada; editar a demanda não modifica a peça já enviada. Decisões anteriores e autores permanecem no histórico. Valores financeiros devem preservar centavos e soma das parcelas.

Datas de exibição e agrupamento usam America/Sao_Paulo, pelos utilitários de API. Distinguir data sem horário de instante com offset; não transformar prazo em outro dia por conversão implícita de fuso.

## Contratos

Respostas normais da API são JSON; erros usam mensagem em `error`. Tratar 401 como sessão inválida, 403 como falta de acesso, 404 como recurso indisponível e 409 como conflito conforme o endpoint. Não interpretar HTML da SPA como retorno válido de API.

SQL deve usar parâmetros para valores. Não aceitar nome arbitrário de tabela/recurso do cliente sem seleção em catálogo permitido. Validar entrada e relações mesmo quando o formulário já limita opções.

Projeções públicas e do portal devem listar os campos permitidos, nunca devolver a ficha interna inteira. Upload/download e áudio exigem autorização do recurso correspondente.

## Evolução do banco

As rotinas de inicialização executam evolução do schema sob lock; inspecionar `server/db.js`, `server/schema.sql` e schemas das áreas antes de alterar. Mudanças precisam ser reaplicáveis no mecanismo existente e preservar instalações já preenchidas. Não apagar tabelas nem recriar o banco de produção para introduzir um campo.


# DevOps e confiabilidade

**Quando usar** — A tarefa afeta CI, ambientes, deploy, jobs, saúde, armazenamento, backup ou recuperação.

Prepare uma operação reproduzível para Docker local e Vercel com Neon e Blob privado em produção.

## Procedimento

1. Identifique o alvo e o impacto. Confira os scripts, o workflow de CI, vercel.json e o guia de publicação. Mantenha ambientes e credenciais distintos e confira as variáveis pelo nome.
2. Para uma publicação autorizada, verifique build, versão do schema, compatibilidade e cron. Na Vercel, aplique migração pelo procedimento de deploy com conexão direta. Valide a saúde da aplicação e o fluxo atingido.
3. Para restauração, ensaie em destino isolado. Verifique linhas, anexos correspondentes e uso das chaves de cifragem mantidas em local seguro. Avalie o efeito de um rollback de código sobre o schema já migrado.

## Critério de entrega

Entregue ambiente, versão, operações executadas, resultado dos testes de saúde e condições de recuperação. Informe ao responsável por Integrações qualquer pendência externa observada.

## Referências

- [Deploy](../docs/DEPLOY.md)
- [Ambiente de produção](../docs/AMBIENTE_PRODUCAO.md)
- [Operação](../docs/OPERACAO.md)
- [Arquivos privados](../docs/ARMAZENAMENTO_BLOB.md)
- [Registro de publicação](../docs/PUBLICACAO_2026-11-27.md)
- [Acordos de trabalho do time](README.md#acordos-de-trabalho)

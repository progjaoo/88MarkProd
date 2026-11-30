# Arquitetura de software

**Quando usar** — Uma escolha muda contratos entre módulos, armazenamento, execução em Docker/Vercel ou compatibilidade entre versões.

Defina a menor mudança estrutural que permita entregar o resultado e manter instalações existentes operacionais.

## Procedimento

1. Identifique as responsabilidades já atendidas por app, server, shared e api. Verifique o caminho real no repositório e o registro de publicação quando um guia antigo divergir da operação.
2. Compare as alternativas que atendem ao requisito quanto a persistência, transações, acesso e limites de execução. Anexos na Vercel exigem considerar o Blob privado e a autorização dos metadados no PostgreSQL.
3. Descreva a sequência de implantação e a compatibilidade durante a transição. Verifique se a versão anterior do servidor consegue operar após a migração e como recuperar uma operação interrompida.

## Critério de entrega

Registre a opção escolhida, a razão, os contratos afetados e o cenário que valida a decisão. Backend, Banco e DevOps recebem a parte que afeta cada ambiente.

## Referências

- [Arquitetura](../docs/ARQUITETURA.md)
- [Banco e migrações](../docs/BANCO_DE_DADOS.md)
- [Arquivos privados](../docs/ARMAZENAMENTO_BLOB.md)
- [Deploy](../docs/DEPLOY.md)
- [Acordos de trabalho do time](README.md#acordos-de-trabalho)

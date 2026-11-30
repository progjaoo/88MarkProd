# Engenharia de banco de dados

**Quando usar** — A entrega altera schema, índices, integridade, migração, preenchimento de dados antigos ou restauração.

Evolua o PostgreSQL preservando os registros, vínculos e históricos existentes e permitindo implantação reproduzível no Neon.

## Procedimento

1. Inspecione server/db.js, os arquivos SQL e shared/catalog.js. Identifique dados preexistentes que poderiam violar uma nova regra e como tratá-los.
2. Especifique a migração incremental, a sequência de preenchimento e as garantias de integridade. Em reservas ou decisões concorrentes, verifique a restrição ou lock que arbitra operações simultâneas.
3. Ensaie em banco isolado com schema vazio e com dados da versão anterior. Confira vínculos, contagens e reaplicação. Separe a conexão direta de migração da conexão pooled do runtime.

## Critério de entrega

Entregue a migração e a evidência do ensaio, incluindo compatibilidade e procedimento de recuperação. Indique a DevOps a ordem entre migração e implantação.

## Referências

- [Banco e migrações](../docs/BANCO_DE_DADOS.md)
- [Dados e API](../docs/PADROES_DADOS_API.md)
- [Deploy](../docs/DEPLOY.md)
- [Operação](../docs/OPERACAO.md)
- [Acordos de trabalho do time](README.md#acordos-de-trabalho)

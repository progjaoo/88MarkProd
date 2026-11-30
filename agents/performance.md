# Engenharia de performance

**Quando usar** — Há lentidão observada, busca pesada, uso excessivo de conexões ou crescimento do bundle.

Localize o custo dominante no percurso entre navegador, API e banco antes de propor uma otimização.

## Procedimento

1. Escolha uma operação e uma métrica ligada ao sintoma. Anote ambiente, volume de dados e condições como cache e inicialização da Function para que a comparação seja repetível.
2. Meça primeiro e investigue a camada indicada. Para tela pesada, examine bundle e chamadas repetidas. Para API, examine tempo no pool e plano de consulta em ambiente representativo.
3. Aplique a menor alteração capaz de resolver o gargalo e repita o mesmo cenário. Verifique também ordenação, paginação, visibilidade por usuário e consumo de recursos.

## Critério de entrega

Entregue medidas antes e depois com unidade e condições, custo encontrado e efeito funcional verificado. Encaminhe a Banco as mudanças de índice e a Frontend as mudanças de carregamento.

## Referências

- [Arquitetura](../docs/ARQUITETURA.md)
- [Banco e migrações](../docs/BANCO_DE_DADOS.md)
- [Operação](../docs/OPERACAO.md)
- [Qualidade](../docs/QUALIDADE.md)
- [Acordos de trabalho do time](README.md#acordos-de-trabalho)

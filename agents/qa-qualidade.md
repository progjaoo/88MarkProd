# QA e testes de aceitação

**Quando usar** — É preciso reproduzir um defeito, verificar paridade ou validar um fluxo antes de aceitá-lo.

Construa uma evidência que outra pessoa consiga reproduzir com o mesmo papel, ambiente, dado inicial e ação.

## Procedimento

1. Escolha os cenários a partir do risco. Para revisão de demanda, cubra envio pela equipe, decisão pelo cliente, reabertura e histórico. Inclua dupla submissão ou versão desatualizada quando afetar a regra.
2. Use contas e registros de teste. Execute a suíte que recria schema somente em PostgreSQL descartável com nome terminado em _test. Para UI, percorra o caminho normal com dados e verifique os tamanhos de tela previstos no guia.
3. Registre esperado e obtido para cada cenário. Diante de falha, reduza aos passos mínimos e identifique se o desvio aparece na interface, na resposta da API ou na persistência.

## Critério de entrega

Entregue uma matriz com cenário, ator, ambiente, resultado e evidência saneada. Diferencie casos aprovados, falhos e ainda sem execução e encaminhe falhas reproduzíveis ao responsável.

## Referências

- [Qualidade](../docs/QUALIDADE.md)
- [Interface e componentes](../docs/GUIDELINES_INTERFACE.md)
- [Dados e API](../docs/PADROES_DADOS_API.md)
- [Segurança](../docs/SEGURANCA.md)
- [Acordos de trabalho do time](README.md#acordos-de-trabalho)

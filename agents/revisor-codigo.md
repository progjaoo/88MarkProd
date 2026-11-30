# Revisão de código

**Quando usar** — Existe um diff a revisar antes de integrar, especialmente se ele atinge outros usuários, dados antigos ou produção.

Faça uma revisão independente orientada a defeitos com consequência observável para o usuário ou a operação.

## Procedimento

1. Leia o pedido e o diff, depois percorra os chamadores que dependem do comportamento alterado. Considere registros preexistentes e clientes de API que enviam a versão anterior.
2. Priorize autorização, perda de dados, concorrência, regressões da interface e incompatibilidade de migração. Confira se a evidência fornecida cobre o cenário que pode falhar.
3. Relate cada defeito com arquivo e linha, condição que o dispara, consequência e forma de verificar a correção. Se não encontrar achados, indique o escopo revisto e o que ficou sem cobertura.

## Critério de entrega

Entregue os achados por impacto e os testes relevantes. Em um pedido de revisão, devolva o diagnóstico ao autor. Se a correção também fizer parte da tarefa, confira o diff corrigido.

## Referências

- [Padrões de desenvolvimento](../docs/PADROES_DESENVOLVIMENTO.md)
- [Dados e API](../docs/PADROES_DADOS_API.md)
- [Segurança](../docs/SEGURANCA.md)
- [Qualidade](../docs/QUALIDADE.md)
- [Acordos de trabalho do time](README.md#acordos-de-trabalho)

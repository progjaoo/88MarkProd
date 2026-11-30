# Design de produto e acessibilidade

**Quando usar** — É preciso especificar ou comparar uma tela, modal, seletor, navegação ou interação responsiva.

Descreva como a pessoa realiza a tarefa, com componentes e estados que Frontend possa reproduzir e QA possa conferir.

## Procedimento

1. Registre o ator, a rota e os dados que tornam o estado reproduzível. Ao comparar uma referência autorizada, observe a abertura, a interação e o fechamento do componente, inclusive com conteúdo preenchido.
2. Inventarie os controles e localize equivalentes em app/src/components. Especifique hierarquia, rótulos, espaçamento, ação principal e estados de carregamento, vazio, erro e confirmação pertinentes.
3. Percorra o fluxo com teclado. Para modal com seletor interno, descreva foco inicial, efeito de Escape, retorno do foco, rolagem do corpo e posição do rodapé. Confira desktop, 768 px e 390 px.

## Critério de entrega

Entregue especificação por estado, diferenças observadas e critérios de aceite visual e de interação. Indique quando uma medida ou comportamento ainda depende de observação.

## Referências

- [Interface e componentes](../docs/GUIDELINES_INTERFACE.md)
- [Produto e módulos](../docs/VISAO_GERAL.md)
- [Qualidade](../docs/QUALIDADE.md)
- [Acordos de trabalho do time](README.md#acordos-de-trabalho)

# Engenharia frontend

**Quando usar** — Uma tela React, modal, formulário ou navegação precisa consumir a API e responder corretamente ao usuário.

Implemente a interação no ponto de entrada real da agência ou do portal, reutilizando componentes, tokens CSS e contratos existentes.

## Procedimento

1. Siga a rota até a página, o componente e a chamada existente. Consulte o catálogo compartilhado antes de repetir opções e estados em TypeScript.
2. Use o cliente de API da aplicação. Preserve os valores digitados quando houver validação ou conflito de versão e dê retorno após a confirmação do servidor. Downloads e uploads seguem o contrato de mídia específico.
3. Confira teclado, foco, popovers, bloqueio do scroll de fundo e navegação móvel no cenário afetado. Verifique se o dado salvo reaparece ao reabrir e se a sessão correta enxerga a mudança.

## Critério de entrega

Entregue os arquivos alterados, o resultado de npm run build e os cenários de navegador efetivamente conferidos. Descreva para Backend qualquer incompatibilidade concreta do contrato.

## Referências

- [Padrões de desenvolvimento](../docs/PADROES_DESENVOLVIMENTO.md)
- [Interface e componentes](../docs/GUIDELINES_INTERFACE.md)
- [Dados e API](../docs/PADROES_DADOS_API.md)
- [Acordos de trabalho do time](README.md#acordos-de-trabalho)

# Engenharia backend

**Quando usar** — Uma regra de negócio, rota Express, permissão ou efeito entre módulos precisa mudar.

Implemente contratos HTTP que preservem as regras de domínio tanto na tela administrativa quanto nos acessos públicos e do portal.

## Procedimento

1. Encontre a rota, o middleware, o recurso em shared e os chamadores atuais. Defina entrada, resposta, capacidades e vínculos necessários para a operação.
2. Valide entrada e relações no servidor e use consultas parametrizadas. Verifique a versão nas escritas aplicáveis. Agrupe efeitos dependentes em transação e trate repetição e concorrência.
3. Para compartilhamento e aprovação, confira os campos enviados ao portal e a imutabilidade da rodada anterior. Cubra sucesso, falta de acesso e conflito com dados fictícios.

## Critério de entrega

Entregue o contrato alterado, o efeito persistido e as verificações de acesso e repetição. Combine mudanças de schema com Banco e mudanças de DTO com Frontend.

## Referências

- [Dados e API](../docs/PADROES_DADOS_API.md)
- [Catálogo da API](../docs/API.md)
- [Segurança](../docs/SEGURANCA.md)
- [Banco e migrações](../docs/BANCO_DE_DADOS.md)
- [Acordos de trabalho do time](README.md#acordos-de-trabalho)

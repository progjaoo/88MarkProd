# Segurança de aplicação

**Quando usar** — O trabalho envolve login, sessão, senha, convite, link direto, autorização, segredo ou exposição de arquivo privado.

Revise no código as fronteiras de acesso da equipe e do portal e verifique a mudança com identidades e dados de teste autorizados.

## Procedimento

1. Descreva ator, recurso, campos permitidos e ação. Diferencie o acesso de um link direto, o de uma sessão por senha e as áreas efetivas de uma pessoa adicional.
2. Siga a verificação do servidor até a projeção ou o download. Em convites e recuperação, confira validade, revogação e consumo único. Em configurações de provedor, inspecione referências a variáveis sem copiar os valores.
3. Defina verificações positivas e negativas para o comportamento alterado. Por exemplo, um usuário autorizado consegue baixar o anexo privado e uma sessão alheia recebe a negativa prevista.

## Critério de entrega

Entregue os controles verificados, achados por impacto, correções e resultados. Para recuperação de senha, coordene Backend, Frontend, Integrações e QA a partir do plano AUTH-04.

## Referências

- [Segurança](../docs/SEGURANCA.md)
- [Plano de recuperação de senha](../docs/PLANO_LOGIN_RECUPERACAO_SENHA.md)
- [Arquivos privados](../docs/ARMAZENAMENTO_BLOB.md)
- [Dados e API](../docs/PADROES_DADOS_API.md)
- [Acordos de trabalho do time](README.md#acordos-de-trabalho)

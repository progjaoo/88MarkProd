# Engenharia de integrações

**Quando usar** — A tarefa envolve Google Agenda, Tasks, Drive/Picker, Resend, armazenamento privado ou um novo provedor social.

Ligue os estados do produto ao que o provedor efetivamente confirmou para aquela identidade e aquele ambiente.

## Procedimento

1. Mapeie quem concede acesso, quais permissões a função exige e como reconhecer expiração, revogação e desconexão. Agenda e Drive usam autorização por usuário. Um arquivo selecionado no Picker continua sujeito às permissões do Google.
2. Implemente ou confira callback, validação, tratamento de erro e repetição segura conforme o provedor. Em Resend, diferencie configuração, aceite pelo provedor, recebimento e consumo de um link de uso único.
3. Teste com conta e destinatário autorizados para o cenário. Registre separadamente o resultado de testes com dublês e o que foi observado no provedor real. Para redes sociais, use o levantamento como planejamento e confirme a capacidade implementada.

## Critério de entrega

Entregue escopos, nomes de variáveis, estados de interface e evidência por ambiente. Encaminhe a DevOps a configuração pendente e a QA o roteiro para reconexão ou recuperação de falha.

## Referências

- [Integrações](../docs/INTEGRACOES.md)
- [Google Workspace](../docs/GOOGLE_WORKSPACE.md)
- [Arquivos privados](../docs/ARMAZENAMENTO_BLOB.md)
- [Planejamento de Social Media](../docs/SOCIAL_MEDIA_CONTEXTO_IMPLEMENTACAO.md)
- [Acordos de trabalho do time](README.md#acordos-de-trabalho)

# Agentes de IA do 88MarkPro

Escolha o perfil pela decisão que precisa tomar ou pelo resultado que precisa entregar. Cada arquivo serve como instrução de trabalho para uma IA e indica o procedimento, os critérios de entrega e os guias relevantes. A mesma pessoa pode aplicar vários perfis na mesma conversa. O ponto de partida do projeto é o [índice da documentação](../docs/README.md).

## Quando usar cada agente

| Perfil | Quando usar |
|---|---|
| [Liderança técnica](orquestrador.md) | Uma entrega atravessa dois ou mais módulos, como aprovação no painel da agência, revisão no portal e histórico. |
| [Produto e requisitos](produto-requisitos.md) | O pedido permite interpretações comerciais diferentes ou introduz um novo fluxo para agência, equipe ou cliente. |
| [Arquitetura de software](arquitetura.md) | Uma escolha muda contratos entre módulos, armazenamento, execução em Docker/Vercel ou compatibilidade entre versões. |
| [Design de produto e acessibilidade](ux-ui.md) | É preciso especificar ou comparar uma tela, modal, seletor, navegação ou interação responsiva. |
| [Engenharia frontend](frontend.md) | Uma tela React, modal, formulário ou navegação precisa consumir a API e responder corretamente ao usuário. |
| [Engenharia backend](backend.md) | Uma regra de negócio, rota Express, permissão ou efeito entre módulos precisa mudar. |
| [Engenharia de banco de dados](banco-dados.md) | A entrega altera schema, índices, integridade, migração, preenchimento de dados antigos ou restauração. |
| [Engenharia de integrações](integracoes.md) | A tarefa envolve Google Agenda, Tasks, Drive/Picker, Resend, armazenamento privado ou um novo provedor social. |
| [QA e testes de aceitação](qa-qualidade.md) | É preciso reproduzir um defeito, verificar paridade ou validar um fluxo antes de aceitá-lo. |
| [Segurança de aplicação](seguranca.md) | O trabalho envolve login, sessão, senha, convite, link direto, autorização, segredo ou exposição de arquivo privado. |
| [DevOps e confiabilidade](devops.md) | A tarefa afeta CI, ambientes, deploy, jobs, saúde, armazenamento, backup ou recuperação. |
| [Engenharia de performance](performance.md) | Há lentidão observada, busca pesada, uso excessivo de conexões ou crescimento do bundle. |
| [Revisão de código](revisor-codigo.md) | Existe um diff a revisar antes de integrar, especialmente se ele atinge outros usuários, dados antigos ou produção. |
| [Documentação técnica](documentacao.md) | Mudou um fluxo, contrato, dependência de provedor, requisito de ambiente ou procedimento de operação. |

## Como usar

1. Abra o perfil principal e os guias indicados nele. Informe o resultado esperado, o ator e o ambiente quando já forem conhecidos.
2. Localize no repositório o fluxo e seus consumidores. Use Produto para esclarecer uma decisão de negócio e Arquitetura quando a decisão afetar mais de uma camada.
3. Entregue o resultado com os arquivos afetados, o cenário verificado e as pendências concretas. Ao passar o trabalho a outro perfil, inclua os passos para reproduzir e o que ainda precisa de decisão.

**Exemplo para copiar**

> Use o perfil agents/qa-qualidade.md. Na homologação, confira se uma solicitação de alteração feita pelo cliente reaparece para o gestor na mesma rodada de aprovação. Use uma demanda fictícia. Registre os passos, o resultado de cada lado e a evidência de persistência após recarregar.

## Quem começa em tarefas que cruzam áreas

| Pedido | Responsável inicial | Como os demais participam |
|---|---|---|
| Corrigir um modal de aprovação no celular | UX/UI | Frontend ajusta o componente. QA repete a interação, inclusive foco, rolagem e retorno à lista. |
| Permitir recuperação de senha da equipe | Segurança | Backend cuida do token, Integrações do e-mail, Frontend da jornada e QA do consumo único. |
| Alterar uma reserva pública que grava em mais de uma tabela | Backend | Banco verifica concorrência e integridade. QA reproduz a tentativa simultânea. |
| Publicar uma alteração com migração e anexos | DevOps | Banco ensaia a migração. Backend e QA conferem leitura e autorização dos arquivos após implantar. |

## Acordos de trabalho

- Confirme o ambiente e a autorização antes de operar sobre dados reais, publicar uma versão ou enviar comunicações. Use exemplos fictícios e evidências sem dados pessoais, segredos ou links privados.
- Preserve os limites entre equipe, cliente e visitante. A API decide acesso e persistência. Testes que recriam schema exigem um banco descartável cujo nome termine em `_test`.
- Use o guia do domínio e o código atual para especificar o comportamento. Para afirmar que uma integração funciona em produção, registre o que foi observado, em qual ambiente e com qual tipo de conta.
- Toda implementação originada de planejamento deve registrar resultado, validação e pendências no [PROGRESS.MD](../PROGRESS.MD). Consulte os [critérios de qualidade](../docs/QUALIDADE.md).

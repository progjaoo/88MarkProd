# Plano de testes: 88MarkPro

Build: `35861ce` + alterações locais não commitadas · Data: 01/12/2026 · Ambiente: Docker local (`127.0.0.1:8089`), dados fictícios · Navegador: BrowserOS Neo (Chromium), 1440, 768 e 390 px, temas claro e escuro.

A referência (Orkestrya) foi usada só à mão, uma tela por vez, sem script nem carga nos servidores dela. Nenhum dado foi criado lá.

## Como foi automatizado

Não há Playwright no repositório. A varredura rodou como scripts no Neo, salvos como helpers para `127.0.0.1` e reaproveitáveis:

| Helper | O que faz |
|---|---|
| `qa_install_hooks` | Registra `console.error/warn`, erros não tratados, promessas rejeitadas e respostas da API com status 400 ou mais |
| `qa_collect` | Por tela: rolagem lateral (e quem a causa), imagem quebrada, texto `undefined`/`NaN`/`null`/`Invalid Date`, botão sem nome, campo sem rótulo, alerta visível, alvo de toque menor que 24 px em 390 px |
| `qa_modal_probe` | Por modal: cabe na tela, rolagem interna, foco dentro, botão sem nome, campo sem rótulo |
| `qa_contrast` | Texto com contraste abaixo de 3:1 contra o fundo real |

**Cuidado para as próximas rodadas:** a emulação de tamanho pela CDP (`Emulation.setDeviceMetricsOverride`) desalinha os cliques do Neo. O clique cai fora do alvo, o que parece foco roubado ou botão sem efeito. Use a emulação só para medir; para clicar, use a janela no tamanho real.

## Casos

| caso | fluxo | tipo | passos | esperado | auto | resultado |
|---|---|---|---|---|---|---|
| F00-H1 | Todas as telas | varredura | 76 rotas de `/app` (módulos, detalhes, financeiro, configurações) a 1440 px | sem erro de console, sem falha da API, sem rolagem lateral, sem imagem quebrada nem texto `undefined` | Neo | passou |
| F00-E1 | | 390 px | as mesmas 76 rotas | sem rolagem lateral | Neo | passou (alvos pequenos: BUG-009) |
| F00-E2 | | 768 px | 16 telas principais | sem rolagem lateral | Neo | passou |
| F00-E3 | | tema escuro | 34 telas e 4 modais | texto legível (contraste ≥ 3:1) | Neo | **falhou**: BUG-001 a BUG-005 |
| F00-E4 | | tema claro | 12 telas | texto legível | Neo | parcial: BUG-006 |
| F00-E5 | Configurações | abas | Perfil, Agência, Assinatura, Equipe, Modelos, Integrações, Histórico | sem erro | Neo | passou |
| F01-H1 | Demanda | feliz | Nova demanda → título com acento e emoji, cliente, prioridade Alta, prazo, descrição → Salvar | card no quadro com cliente, prazo e prioridade | Neo | passou |
| F01-H2 | | feliz | reabrir o card | título e descrição preservados | Neo | passou |
| F01-H3 | | feliz | anexo da equipe (PNG), comentário, nova checklist com itens | arquivo, comentário e itens aparecem; salvar grava | Neo | passou |
| F01-H4 | | feliz | concluir pelo card, desmarcar, arrastar para Feito | estado e coluna mudam | Neo | passou |
| F01-H5 | | feliz | menu do card → Excluir → confirmar | card some, toast "Registro excluído" | Neo | passou |
| F01-E1 | | teclado | Esc fecha o modal; foco começa no título | | Neo | passou |
| F01-E2 | | teclado | Enter no campo de item da checklist | adiciona o item sem fechar o modal | Neo | passou com teclado real; ver "a conferir" em bugs.md |
| F01-E3 | | 390 px | Nova demanda | modal cabe na tela | Neo | passou |
| F02-H1 | Modais de criação | feliz | Nova atividade, Novo cliente, Novo contrato, Nova oportunidade, Conectar conta (Social) | abrem, foco dentro, Esc fecha, cabem na tela | Neo | passou |
| F02-E1 | | 390 px | Nova demanda, Novo cliente, Nova atividade | cabem na tela, sem rolagem lateral | Neo | passou |
| F03-H1 | Quadro | feliz | Filtros, Visualizações, Personalizar visual, Ordenar e filtrar da coluna, Power-ups, Selecionar | abrem e fecham sem erro | Neo | passou; diferenças de função PAR-01 a PAR-05 |
| F04-H1 | Drive | feliz | (rodada anterior, 01/12) enviar PNG fictício e arquivo vazio, lista, 768/390 | envio com miniatura, vazio recusado na fila | Neo | passou |
| F05-N1 | Permissões | negativo | API: 403/409/422/503 do Drive da agência, papéis membro e leitura | recusa correta | node:test | passou (242/242) |
| F06-P1 | Paridade /kanban | comparação | barra, menu do quadro, Filtros, Visualizações, Personalizar, coluna, card, busca, Selecionar | mesmas funções da referência | manual | diferenças em PAR-01 a PAR-05 |
| F06-P2 | Paridade de telas | comparação | Agenda, Clientes, Aprovação e menu lateral da referência | mesmas funções | manual | diferenças em PAR-06 a PAR-08 |

## Não coberto nesta rodada

- Fluxos com provedor real: e-mail, OAuth Google, pagamentos e publicação no Social.
- Portal do cliente e links públicos (cobertos em rodadas anteriores).
- Leitor de tela de verdade (só os rótulos foram conferidos).
- Duas abas ao mesmo tempo e sessão expirada no meio do fluxo.

## Acesso · 03/12/2026

| Caso | Resultado |
|---|---|
| Senha errada | passou |
| Conta com autenticador: pede o código | passou |
| Código errado; Voltar | passou |
| Código de recuperação | passou |
| Recuperar senha; link incompleto | passou |
| Preparar agência em banco vazio | passou |
| Sem rolagem lateral em 390, 768, 1092 e 1440 px | passou |
| Sessão curta sem manter conectado | coberto por teste de API |

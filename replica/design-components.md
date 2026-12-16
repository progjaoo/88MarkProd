# Design de componentes — paridade global (14/12/2026)

Fonte: observação de `https://orkestrya.com.br` (conta autorizada) no BrowserOS Neo + screenshots da Agenda.
Nenhum código, bundle ou asset da referência foi copiado.

## Tokens observados

| Item | Referência | 88MarkPro (token) |
|---|---|---|
| Fundo da página | `rgb(240,240,242)` | `--bg` |
| Cartão/popover | branco, raio 24 | `--bg2` + `--radius` |
| Campo | pílula 999, fundo cinza claro, sem borda aparente | `--bg3` + `--line` |
| Foco | anel/borda laranja | `--accent` |
| Texto principal | quase preto | `--text` |
| Texto secundário | cinza | `--muted` |
| Seleção | laranja com texto escuro | `--accent` / `--accentText` |
| Fonte | Geist | Geist (já igual) |

## Calendário

- Cabeçalho: seta esquerda, **pílula central** com “Dezembro 2026”, seta direita.
- Dias: grade 7 colunas; célula ~44–48 px; fora do mês em `--muted`; selecionado em círculo `--accent` com texto `--accentText`.
- Modo mês: ano no topo; grade 3×4 de abreviações; mês ativo em pílula `--accent`.
- Rodapé: borda tracejada; “Hoje” em `--accent`; “Limpar” em `--muted`.
- Sem `select` nativo; navegação por teclado mantida.

## Hora

- Popover próprio, duas colunas (hora/minuto) com rolagem, seleção em `--accent`.
- Rodapé “Limpar” / “Concluir”.

## Campos

- Altura 48 px em modais, 42 px em barras.
- Raio 999 para input/select/data/hora/dinheiro; 14 para textarea.
- Label 13 px/500 `--muted`; ajuda 11–12 `--muted-2`; erro em bloco suave.
- Estados: default, hover, foco (accent), erro, desabilitado (opacidade .55).
- Upload: botão `.file-label` escondendo o input nativo.

## Matriz de verificação

1440 / 768 / 390 em: Início, Meu Dia, Demandas, Agenda, Clientes, Comercial, Propostas, Contratos, Financeiro, Social, Aprovações, Configurações, Portal, Plano de Mídia.

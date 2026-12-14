# Kanban comercial arrastável + componente de disclosure — plano

**Data:** 2026-12-14
**Objetivo:** (1) dar ao funil comercial o mesmo comportamento do quadro de demandas (arrastar cards entre etapas e arrastar o fundo para rolar), sem a barra horizontal vazando para a página; (2) melhorar de forma global o componente de divulgação `<details>/<summary>` (ex.: "Observações internas"), preservando a identidade visual.

## Entendimento (Understanding Lock)

- **O que:** o funil de `/app/comercial` (`.crm-pipeline`) hoje só rola na horizontal; o quadro de demandas (`.production-board` + `BoardScroller`) permite arrastar cards e arrastar o fundo (pan). Igualar o comercial ao de demandas.
- **Por que:** a barra horizontal do print 4 é a da página (o overflow vaza porque o board não está contido) e não há pan; os cards já têm `draggable`, mas o drop abre confirmação e o gesto não é percebido como arrasto.
- **Quem:** equipe interna de vendas no desktop e no celular.
- **Componente 2:** `<details>/<summary>` nativo aparece em ~20 pontos com aparência padrão do navegador (borda/indicador pretos, ex. foto 5). Precisa de uma base única e consistente.
- **Não-objetivos:** não redesenhar o board, não mudar tokens/cores/ícones/Lucide, não virtualizar listas, não alterar a lógica de negócio de etapas, não publicar em produção.

## Decisões (Decision Log)

1. **Reutilizar `BoardScroller`** em vez de criar um novo pan. Aceita `columnSelector` opcional (padrão `.production-column`) para o comercial usar `.crm-stage`. Alternativa descartada: duplicar a lógica no CRM (manutenção).
2. **Conter o overflow** com wrapper `.crm-board-wrap { position:relative; min-width:0; max-width:100% }`. Alternativa descartada: mexer no `.workspace-content` global (risco em todas as telas).
3. **Drop imediato** para etapas normais (paridade com demandas); mantém a confirmação com motivo apenas para **Perdido** (regra de negócio existente). Alternativa descartada: confirmação em tudo (fricção e comportamento divergente).
4. **Base global de `details/summary`** em `workspace.css` (marcador, cursor, chevron, foco, cor). Regras por classe continuam vencendo por especificidade. Alternativa descartada: criar componente React e editar 20 chamadas (custo alto, mesmo resultado visual).
5. Remover o `::after` duplicado em `.approval-history-batch` para não somar com o chevron global.

## Tarefas

1. `tests/ui-guidelines.test.js` — testes vermelhos: `BoardScroller` no CRM, `text/plain` no drag, `.crm-pipeline.board-pan` no CSS, base global de `summary`.
2. `app/src/components/BoardScroller.tsx` — prop `columnSelector` (padrão `.production-column`).
3. `app/src/pages/CommercialCRM.tsx` — importar `BoardScroller`, wrapper `.crm-board-wrap`, `text/plain` no `onDragStart`, drop imediato exceto Perdido.
4. `app/src/pages/CommercialCRM.css` — `.crm-board-wrap`, `.crm-pipeline{max-width:100%;min-width:0}`, regras `.board-pan`.
5. `app/src/workspace.css` — base global `summary`/`details` (marcador, chevron, foco, cursor).
6. `app/src/pages/ApprovalsParity.css` — remover `::after` duplicado.
7. `app/src/components/CommercialParity.css` — polir `.proposal-internal` (borda/raio/padding com tokens).
8. Verificação: `node --test tests/ui-guidelines.test.js`, build, lint, BrowserOS (Comercial em 1440/390 e modal "Observações internas"). Commit.

## Pronto quando

- Funil comercial arrasta cards entre etapas e arrasta o fundo para rolar, sem barra horizontal na página.
- `<details>` consistente em todo o app; foco visível; sem borda/indicador preto padrão.
- Testes, build e lint passam; identidade visual preservada; nada publicado.

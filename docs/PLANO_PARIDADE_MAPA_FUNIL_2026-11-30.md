# Plano de paridade · Mapa Mental e Funil

Leitura feita em 30/11/2026 no BrowserOS Neo, a 1440 px, na conta de teste da agência. Para abrir os editores foram criados um mapa ("QA mapa fictício", modelo Planejamento de campanha) e um funil ("QA funil fictício", modelo Webinar de vendas); os dois foram excluídos em seguida e a lixeira de funis ficou vazia. Nenhuma captura da referência entra no repositório.

## 1. O que a referência faz

### Mapa Mental

**Lista (`/mapa-mental`)**

- Cabeçalho com ícone e título, **Nova pasta** e **Novo mapa** (laranja).
- Busca "Buscar mapa ou cliente" e **Ordenar**: Ordem da lista, Editados por último, Nome (A a Z).
- Seção "Todos os mapas" com contador. Card com miniatura do próprio mapa, título e "cliente · N tópicos · editado há X".
- Cada card tem favoritar, menu Mover para pasta / Duplicar / Excluir e alça para arrastar a ordem.
- Vazio: "Nenhum mapa ainda" e "Criar o primeiro mapa".

**Novo mapa**

- Título obrigatório e Cliente.
- "Começar com": Em branco, Planejamento de campanha, Briefing de cliente e Pilares de conteúdo, cada um com descrição e uma miniatura dos tópicos.
- Botão "Criar e abrir", que leva direto ao editor.

**Editor (`/mapa-mental/:id`, tela cheia dentro do app)**

- Voltar "Mapa Mental" e título grande.
- Barra: estado "Salvo", Desfazer, Refazer, Título e cliente, Imagem (PNG), Excluir mapa.
- Fundo pontilhado. Mapa **radial com layout automático**:
  - tópico central em pílula laranja;
  - primeiro nível em pílula com borda da cor do galho;
  - segundo nível só texto;
  - conexões curvas na cor do galho, equilibradas à esquerda e à direita.
- Rodapé: "Ver tudo", −, zoom em %, +. Dica: "dois cliques editam o texto; arraste um tópico para dentro de outro para mudar de lugar".
- **Tópico selecionado:**
  - botões "Novo tópico dentro (Tab)" e "Novo tópico ao lado (Enter)";
  - alça de largura;
  - barra Estilo, Texto, Ícone, Link, Nota, Conectar com outro tópico, Recolher e Mais.
- **Menus do tópico:**
  - **Estilo:** forma (Só o texto, Sublinhado, Retângulo, Arredondado, Pílula, Nuvem), borda, linha e cor de fundo (Automático + 14 cores);
  - **Texto:** negrito, itálico, P/M/G e cor;
  - **Ícone:** 20 ícones;
  - **Link** e **Nota** em campo próprio;
  - **Mais:** novo dentro, novo ao lado, tópico solto e excluir (Del).

### Funil

**Lista (`/funil`)**

- Mesmo padrão do mapa, com **Lixeira** no topo: Restaurar, Excluir de vez e Esvaziar lixeira.
- Card "cliente · N etapas · editado há X".
- Menu do card: Abrir, Mover para pasta, Duplicar, Mover para a lixeira.

**Novo funil**

- Nome, Cliente e oito modelos com miniatura:
  - Em branco, Lançamento de curso, Webinar de vendas;
  - Captura de leads e oferta de entrada, Loja com order bump;
  - Mentoria por aplicação, Newsletter para produto digital, Funil completo.

**Editor (`/funil/:id`)**

- Barra: Salvo, Desfazer, Refazer, Nome e cliente, Apresentar, Imagem e Mais (baixar JSON, mover para a lixeira).
- Painel **Elementos do funil**: "Arraste para o quadro ou clique para pôr no meio", busca e seis grupos:
  - Páginas 26, Lógica 2, Ações 21;
  - Comunicação 6, Tráfego e integrações 29, Formas 7.
- **Quadro pontilhado:**
  - páginas desenhadas como mini telas (título, linhas e botão de ação colorido);
  - origens e ações como pílulas com ícone;
  - conexões laranja com seta;
  - minimapa e zoom com "Ver tudo".
- **Etapa selecionada:** painel "Editar etapa" com título (até 40), descrição, texto do botão, link, anotação, cor (11), Duplicar etapa, Excluir etapa e Pronto.

## 2. O que o 88MarkPro tem hoje

- **Lista:** as duas telas usam a lista genérica de módulos (tabela com título, cliente, status e prazo). Pastas, lixeira e exportação já existem.
- **Editor (`Canvas.tsx`):** um único editor dentro do modal do registro, com caixas da mesma cor arrastáveis, "Adicionar etapa" e conexão escolhida numa lista. Não tem layout de mapa, estilos, modelos com conteúdo, desfazer, zoom, imagem nem paleta de elementos.
- **Dados:** registros `mindMaps` e `funnels` com `nodes` ({id,text,x,y,color}) e `edges` ({from,to}). O campo `template` existe, mas não gera conteúdo.

## 3. Decisões

1. **Duas telas próprias com rotas de editor** (`/app/mapa-mental/:id` e `/app/funil/:id`), como na referência. A lista sai da tabela genérica e passa a usar cards com miniatura. Pastas e lixeira continuam com o que já existe (`CanvasFolders`, `trashedAt`).
2. **Mesmo registro, schema ampliado e compatível.** `nodes` ganha campos opcionais:
   - comuns: `parentId`, `order`, `kind`, `description`, `button`, `link`, `note`;
   - estilo: `shape`, `textColor`, `size`, `bold`, `italic`, `icon`, `collapsed`, `free`.
   - `edges` ganha `label` e `kind` (`link` para "Conectar com outro tópico"). Mapas antigos sem `parentId` abrem como tópicos soltos ligados ao central, sem perder nada. Não há migração de banco: tudo fica no JSON do registro.
3. **Lógica pura em `shared/`, com testes:**
   - `mindMapLayout.js`: layout radial, cores por galho e reparentar sem criar ciclo;
   - `canvasTemplates.js`: os 4 modelos de mapa e os 8 de funil, com textos próprios;
   - `funnelElements.js`: catálogo dos elementos por grupo.
4. **Autosave** com "Salvando…"/"Salvo" (envio com versão, para não sobrescrever edição de outra pessoa), e desfazer/refazer local de até 50 passos.
5. **Favoritos e ordem manual** ficam por pessoa no navegador, como os favoritos de quadro das Demandas.
6. **Imagem PNG** gerada no navegador a partir do SVG do desenho, sem serviço externo.

## 4. Fases

| Fase | Entrega | Aceite |
|---|---|---|
| **A · Base** | Schema ampliado; `mindMapLayout`, `canvasTemplates` e `funnelElements` com testes | Registro antigo continua válido; modelos geram tópicos/etapas ligados; layout sem sobreposição |
| **B · Listas** | Cards com miniatura, contagem e "editado há"; busca, ordenar, favoritar e ordem; menu (Abrir, Mover para pasta, Duplicar, Excluir/Lixeira); pastas; vazio | Igual nas duas telas; 390 px sem rolagem lateral |
| **C · Novo** | Diálogo com título, cliente e modelos com miniatura; "Criar e abrir" | Cria, abre o editor e grava os tópicos do modelo |
| **D · Editor do mapa** | Layout radial; selecionar; dois cliques para editar; Tab/Enter/Del; arrastar para reparentar; Estilo, Texto, Ícone, Link, Nota, Recolher, tópico solto e conectar; zoom/arrastar quadro/Ver tudo; desfazer/refazer; autosave; Título e cliente; Imagem; Excluir | Recarregar preserva tudo; atalhos por teclado funcionam; leitura sem permissão de edição |
| **E · Editor do funil** | Paleta com busca e grupos; clicar ou arrastar para o quadro; páginas como mini telas; pílulas; conectar pela alça; seta; painel Editar etapa; duplicar/excluir; minimapa; zoom/Ver tudo; desfazer/refazer; autosave; Apresentar; Imagem; JSON; lixeira | Montar um funil do zero, recarregar e manter etapas, cores e conexões |
| **F · QA** | Testes de API e de lógica; Neo a 1440/768/390 contra a leitura desta página; matriz e PROGRESS | Suíte verde; diferenças conhecidas documentadas |

## 5. Fora deste plano

- Ícones e marcas de terceiros na paleta: as integrações (Hotmart, Stripe, Meta e outras) aparecem com ícones genéricos e o nome em texto.
- Colaboração em tempo real no mesmo mapa: o autosave com versão evita sobrescrita, mas quem estiver junto vê a mudança só ao recarregar.

## 6. Execução (01/12/2026)

As fases A a F foram implementadas e verificadas no 88MarkPro local.

| Fase | Resultado |
|---|---|
| A | Schema ampliado e compatível. `shared/mindMapLayout.js`, `shared/canvasTemplates.js` e `shared/funnelElements.js` com testes (`tests/canvas-maps.test.js`). O servidor passou a usar os mesmos modelos e preserva o desenho enviado na criação. |
| B | `pages/CanvasLibrary.tsx`: cards com miniatura, busca, ordenar, favoritos e ordem por pessoa, pastas, menu e vazio. Funil com lixeira. Links `?item=` abrem o editor. |
| C | `components/CanvasNewDialog.tsx`: título, cliente e modelos com prévia; "Criar e abrir". |
| D | `pages/MindMapEditor.tsx`, com recursos verificados no Neo: modelo com 20 tópicos, Tab, Enter, Del, desfazer, recarregar, arrastar para reparentar, estilo e ícone. |
| E | `pages/FunnelEditor.tsx`, com recursos verificados no Neo: modelo Webinar com 8 etapas, busca e clique na paleta, painel Editar etapa, conexão pela alça, mover, excluir e recarregar. |
| F | 240 testes aprovados; 390 px sem rolagem lateral nas quatro telas. |

Pendências resolvidas em 01/12/2026:

- **Estilo do tópico:** o menu ganhou as abas da referência, lidas de novo no Neo:
  - **Forma:** cor de fundo e formato;
  - **Borda:** cor da borda, que só aparece nos formatos com caixa;
  - **Linha:** cor da linha que chega ao tópico, que os de dentro herdam; o tópico central não tem essa aba.

  Campos novos `borderColor` e `lineColor`, validados na API.
- **Apresentar:** testado no Neo nos dois cenários:
  - com tela cheia concedida, a apresentação ocupa a tela, sem paleta, alças nem painel de edição;
  - com tela cheia recusada (aba em segundo plano), cobre a janela inteira.

  Esc e o botão "Sair da apresentação" saem e reajustam o quadro.

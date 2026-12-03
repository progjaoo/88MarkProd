# PWA da equipe e barra fixa no celular

Aprovado em 03/12/2026. Mudança pequena, sem migração de banco e sem dependência nova.

## Intenção

A equipe da agência instala o 88MarkPro no celular (iPhone e Android) e o abre como aplicativo. Ao rolar uma página no celular, a barra do topo, com o menu hambúrguer, continua visível.

## Objetivos

- Instalar a partir das telas da equipe (`/login` e `/app…`). O app instalado abre em `/app`, em tela cheia, com ícone do símbolo laranja sobre fundo escuro.
- Item "Instalar aplicativo" no menu: no Android abre o convite do navegador; no iPhone mostra os passos (Compartilhar → Adicionar à Tela de Início).
- Sem internet, mostrar um aviso com botão para tentar de novo.
- Até 767 px de largura, a barra do topo fica fixa na rolagem, sem ficar sob o recorte do iPhone.

## Fora do escopo

- Instalação pelo portal do cliente e páginas públicas.
- Uso sem internet e dados de clientes guardados no aparelho.
- Notificações push (exigem mudança no banco; etapa posterior).
- Publicação em loja de aplicativos.
- As melhorias de responsividade do ramo `feat/responsive`.

## Abordagens

| Abordagem | Troca | Decisão |
|---|---|---|
| Manifesto e service worker pequeno escrito no projeto | Código nosso para manter; controle total do que é guardado | **Escolhida** |
| `vite-plugin-pwa` | Dependência nova e risco de o app instalado ficar numa versão antiga | Recusada |
| Só o manifesto | Instala, mas sem internet aparece o erro do navegador | Recusada |

## Como funciona

- `manifest.webmanifest` e as marcas de iPhone entram na página somente nas telas da equipe e saem nas demais.
- O service worker trata apenas a abertura de páginas: tenta a rede e, se ela falhar, mostra `offline.html`. Nunca intercepta `/api`. Guarda somente `offline.html`, portanto uma nova publicação vale na abertura seguinte.
- iPhone: barra de status no modo padrão e sem `viewport-fit=cover`, para o conteúdo começar abaixo do recorte.
- A cor da barra do navegador acompanha o tema claro (`#ffffff`) ou escuro (`#202027`).

## Limites a testar em aparelho real

- No iPhone o app instalado pede login de novo, separado do Safari.
- Conectar contas Meta ou Google de dentro do app instalado pode falhar; testar antes de recomendar.

## A critério de quem implementa

Nomes internos, estilo do botão de instalação e desenho do aviso sem internet, dentro das cores atuais.

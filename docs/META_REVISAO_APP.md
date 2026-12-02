# Revisão do app da Meta · material de apoio

Preparado em 02/12/2026 para o app **Marketing88Pro** (ID `1177237958218750`). Nada foi enviado à Meta: enviar, pedir acesso avançado ou publicar o app depende do titular.

## O que precisa estar pronto antes de enviar

| # | Item | Quem | Situação em 02/12/2026 |
|---|---|---|---|
| 1 | Código do Social publicado em produção, com as migrações 38 e 39 | Agência autoriza | Só local |
| 2 | Variáveis `META_*` e `PUBLIC_ORIGIN` na Vercel ([ambiente](AMBIENTE_PRODUCAO.md)) | Titular digita o segredo | Pendente |
| 3 | Confirmar o domínio `marketingprod.vercel.app` ou trocar por um próprio | Titular | Pendente |
| 4 | Política de privacidade revisada e com contato em Configurações → Agência | Agência | Texto-base em `/privacidade` |
| 5 | Teste real em modo de desenvolvimento, com uma Página de teste e um Instagram profissional de quem tem função no app | Titular e agência | Pendente |
| 6 | Portfólio empresarial e verificação da empresa | Titular | A conta não tem portfólio |
| 7 | Webhooks no painel (abaixo) | Titular | Pendente |
| 8 | Usuário de demonstração no 88MarkPro para o revisor | Agência | Criar só para a revisão |
| 9 | Vídeo por permissão (roteiro abaixo) | Agência | Depende do item 5 |

Sem o item 5 não há o que gravar: a Meta espera ver a chamada real de cada permissão.

## Webhooks no painel

| Campo | Valor |
|---|---|
| URL de retorno | `https://DOMINIO/api/social/meta/webhook` |
| Token de verificação | O mesmo valor de `META_WEBHOOK_VERIFY_TOKEN`, criado pelo titular |
| Objeto Página | campo `feed` |
| Objeto Instagram | campo `comments` |

Depois, em Social → Contas, o sino de cada conta inscreve a Página nos avisos.

## Justificativa por permissão

Os textos descrevem só o que o sistema faz. A Meta costuma pedir em inglês; traduza na hora do envio.

| Permissão | Uso no 88MarkPro | Onde aparece na tela |
|---|---|---|
| `pages_show_list` | Lista as Páginas que a pessoa administra para ela escolher qual pertence ao cliente | Social → Contas → Conectar → Escolher as contas |
| `business_management` | Encontra Páginas e contas do Instagram que estão num portfólio empresarial | Mesma tela |
| `pages_read_engagement` | Mostra nome e seguidores da Página e é exigida para ler o Instagram ligado a ela | Social → Contas e Métricas |
| `instagram_basic` | Mostra usuário, foto e seguidores do Instagram | Social → Contas |
| `pages_manage_posts` | Publica na Página o conteúdo que a agência agendou | Social → Novo |
| `instagram_content_publish` | Publica foto, carrossel, Reels e Story no Instagram do cliente | Social → Novo |
| `read_insights` | Mostra o desempenho da Página por período | Social → Métricas |
| `instagram_manage_insights` | Mostra o desempenho do Instagram e das publicações | Social → Métricas |
| `pages_read_user_content` | Lê os comentários das publicações feitas pelo sistema na Página | Social → Agendados → publicação → Comentários |
| `pages_manage_engagement` | Responde, oculta e exclui comentários da Página | Mesma tela |
| `instagram_manage_comments` | Lê, responde, oculta e exclui comentários do Instagram | Mesma tela |
| `pages_manage_metadata` | Inscreve a Página nos avisos de novos comentários | Social → Contas → sino |

Não pedidas: `publish_video` e `ads_*`. Se a Meta recusar vídeo na Página por falta de `publish_video`, o destino aparece como "Falhou" com a mensagem dela; a decisão de pedir volta para o titular.

## Roteiro dos vídeos

Um vídeo por grupo, com a tela inteira, sem cortes no login e usando só contas de teste.

1. **Conectar** (`pages_show_list`, `business_management`, `pages_read_engagement`, `instagram_basic`): entrar no 88MarkPro; Social → Adicionar nova conta; escolher cliente; login da Meta com todas as opções marcadas; escolher Página e Instagram; mostrar os cartões e **Verificar**.
2. **Publicar** (`pages_manage_posts`, `instagram_content_publish`): Social → Novo; cliente e duas contas; legenda, imagem e texto alternativo; **Publicar agora**; abrir **Ver publicação** nas duas redes. Depois agendar outra e mostrar o cartão agendado.
3. **Métricas** (`read_insights`, `instagram_manage_insights`): Social → Métricas; trocar conta e período; **Atualizar dados**; abrir a tabela.
4. **Comentários** (`pages_read_user_content`, `pages_manage_engagement`, `instagram_manage_comments`): comentar com outra conta de teste; abrir a publicação → Comentários; responder; ocultar; mostrar; excluir.
5. **Avisos** (`pages_manage_metadata`): Contas → sino; novo comentário; mostrar o marcador na publicação.
6. **Desconectar e excluir dados**: desconectar a conta; mostrar `/privacidade`.

## Instruções para o revisor

```
1. Abra https://DOMINIO/login e entre com o usuário de demonstração informado no formulário.
2. Abra Social > Adicionar nova conta, escolha o cliente "Demonstração" e entre com a conta de teste da Meta.
3. Marque a Página e o Instagram de teste e confirme.
4. Em Social > Novo, publique uma imagem nas duas contas e abra "Ver publicação".
5. Em Social > Métricas, clique em "Atualizar dados".
6. Em Social > Agendados, abra a publicação > Comentários, responda e oculte um comentário.
```

O usuário e a senha vão só no formulário da Meta, nunca neste repositório.

## Respostas prováveis do formulário de dados

- **Tokens:** cifrados no servidor (AES-256-GCM), nunca no navegador.
- **Comentários:** lidos na hora em que alguém abre a tela. O webhook guarda só identificadores, por até 90 dias.
- **Métricas:** números por dia e por publicação, apagados com a conta.
- **Exclusão:** desconectar apaga tokens e métricas. O pedido pela Meta usa `/api/social/meta/data-deletion` e devolve um código de acompanhamento.
- **Compartilhamento:** nenhum com terceiros além da hospedagem e do banco.

## Instagram sem Página: login unificado (02/12/2026)

Para apps novos a Meta recomenda o **login unificado**: o cliente entra com o Instagram ou o Facebook e não precisa de Página. Usa o mesmo app e segredo da Meta e um `config_id` próprio (`INSTAGRAM_CONFIG_ID`).

1. Ligar o app a um portfólio empresarial. Sem isso a tela não abre.
2. Criar a configuração com `instagram_basic`, `instagram_content_publish`, `instagram_manage_comments` e `instagram_manage_insights`. A configuração padrão pede mensagens e anúncios e não pede insights.
3. Retorno: `https://DOMINIO/api/social/oauth/instagram/callback`.
4. O cliente precisa de conta profissional e de acesso a um portfólio que contenha o Instagram.
5. Acesso avançado e app publicado para clientes sem função no app.

O login direto do Instagram (`INSTAGRAM_APP_ID` e `INSTAGRAM_APP_SECRET`) continua no código como alternativa, mas não apareceu no painel deste app.

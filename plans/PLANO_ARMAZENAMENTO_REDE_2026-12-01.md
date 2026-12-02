# Plano · Envio de arquivos e armazenamento na rede da agência

Pedido de 01/12/2026:
- o envio de arquivos nas Demandas não funciona;
- é preciso uma saída de armazenamento própria, de preferência no servidor da rede `192.168.70.2/marketing`, numa pasta compartilhada;
- indicar se é possível e quais bibliotecas usar.

Base: [Arquitetura](../docs/ARQUITETURA.md), [Arquivos privados](../docs/ARMAZENAMENTO_BLOB.md), [Ambiente de produção](../docs/AMBIENTE_PRODUCAO.md), [Deploy](../docs/DEPLOY.md), [Operação](../docs/OPERACAO.md), [Segurança](../docs/SEGURANCA.md), [Banco de dados](../docs/BANCO_DE_DADOS.md) e os perfis em [agents/](../agents/README.md). Ligação com o [plano do Drive](PLANO_DRIVE_ARMAZENAMENTO_2026-12-01.md).

## 1. Resposta curta: dá para usar o servidor 192.168.70.2?

**Dá, com uma condição de rede.** `192.168.70.2` é um endereço privado da rede do escritório. A produção atual roda na Vercel, na nuvem, e não alcança esse endereço. Existem dois caminhos.

| Caminho | Como funciona | Mudança no código | Quando escolher |
|---|---|---|---|
| **A · 88MarkPro dentro da rede** | O app roda em Docker numa máquina da rede, como já roda hoje no ambiente local. A pasta compartilhada é montada como o volume de arquivos (`/app/uploads`). Quem está fora do escritório acessa por um túnel seguro (Cloudflare Tunnel ou Tailscale). | Quase nenhuma: o app já grava em disco quando não há Blob. A mudança é de configuração do `compose.yaml`. | Se a agência aceita hospedar o sistema no escritório e tem uma máquina ligada o tempo todo. É o caminho mais curto até a pasta da rede. |
| **B · Continua na Vercel, com um portão de arquivos na rede** | Um serviço pequeno no servidor da rede expõe a pasta compartilhada como armazenamento compatível com S3. Ele é publicado com HTTPS por túnel. O app na Vercel envia e lê arquivos por ele, com links assinados e curtos. | Um "driver" de armazenamento S3 no servidor do app, ao lado do Blob atual, mais uma coluna que diz onde cada arquivo está. | Se a produção deve continuar na Vercel. Depende da internet do escritório, principalmente da velocidade de envio. |

**Recomendação:**
1. Corrigir já o envio atual (Fase 0).
2. Criar a camada de armazenamento com drivers (Fase 2), que serve aos dois caminhos.
3. Decidir A ou B com os dados de infraestrutura da seção 6.

## 2. Bibliotecas e ferramentas

| Necessidade | Ferramenta | Licença | Observação |
|---|---|---|---|
| Montar a pasta SMB no servidor do app (caminho A) | `cifs-utils` e volume Docker `driver: local`, `type: cifs` | GPL (sistema) | Mais robusto que falar SMB pelo Node. Usar SMB 3, conta de serviço e uma subpasta dedicada (`marketing/88markpro`). |
| Falar SMB direto do Node | `@marsaud/smb2`, `v9u-smb2` | MIT | **Não recomendado:** manutenção irregular, só SMB2 e autenticação limitada. Usar apenas se não for possível montar. |
| Portão S3 sobre a pasta (caminho B) | `rclone serve s3` | MIT | Um binário, aponta para a pasta compartilhada, tem chave de acesso própria e roda como serviço do Windows ou Linux. |
| Portão S3 com servidor dedicado | SeaweedFS (Apache-2.0), MinIO (AGPL-3.0), Garage (AGPL-3.0) | — | Opções se o volume de arquivos crescer muito. Atenção à licença AGPL antes de adotar. |
| Cliente S3 no app | `@aws-sdk/client-s3` e `@aws-sdk/s3-request-presigner` | Apache-2.0 | Links assinados de envio e leitura, iguais ao fluxo atual do Blob. Serve também para Cloudflare R2 ou Backblaze B2, se um dia preferirem nuvem. |
| Pasta via WebDAV (se o servidor já oferece) | `webdav` (npm) ou `rclone serve webdav` | MIT | Alternativa ao S3 quando o servidor é NAS (Synology, QNAP) com WebDAV ligado. |
| Túnel HTTPS do escritório para a Vercel ou para quem está fora | Cloudflare Tunnel (`cloudflared`) ou Tailscale (Funnel) | Gratuito nos planos básicos | Não abre portas no roteador. Exige um domínio, no caso do Cloudflare. |

## 3. Decisões

| Decisão | Responsável | Recomendação |
|---|---|---|
| **R1.** Caminho A ou B | [Produto](../agents/produto-requisitos.md) com [Arquitetura](../agents/arquitetura.md) e [DevOps](../agents/devops.md) | Depende da seção 6. Se há máquina 24h e a equipe trabalha quase toda no escritório, A. Se a equipe trabalha remota e o escritório tem pouca banda de envio, B ou nuvem (R2 ou B2). |
| **R2.** Pasta usada | DevOps com o responsável do servidor | Subpasta exclusiva `\\192.168.70.2\marketing\88markpro`. Nomes de arquivo são UUID e ninguém mexe nela à mão; os metadados ficam no banco. |
| **R3.** Ver arquivos que já existem na pasta "marketing" | Produto com [Segurança](../agents/seguranca.md) | Fase própria, a 4: uma aba "Rede da agência" no Drive, **somente leitura** a princípio, limitada a uma raiz configurada e com bloqueio de `..` e atalhos. |
| **R4.** Arquivos que já estão no Blob | [Banco](../agents/banco-dados.md) com DevOps | Manter onde estão (coluna `storage` por arquivo) e migrar por script quando o novo destino estiver estável. |

## 4. Fases, agentes e entregas

### Fase 0 · Envio em Demandas: reproduzir e corrigir

**Agentes:** [QA](../agents/qa-qualidade.md) (principal), [Frontend](../agents/frontend.md), [Backend](../agents/backend.md) e [DevOps](../agents/devops.md).

**O que já se sabe:**
- Em produção, o seletor de arquivos abriu nos testes do Neo em 01/12.
- Os logs de execução dos últimos 3 dias não mostram erro em `/api/storage/*` nem em `/api/records/:resource/:id/attachments`; só há avisos de SSL do banco. Esses logs registram erros, mas não pedidos bem-sucedidos.
- O envio em produção vai direto do navegador para o Blob privado (`@vercel/blob/client`). Se esse envio falhar no navegador (rede, CSP, token, arquivo acima de 20 MB), o servidor nunca registra nada.

**Passos, com autorização para enviar um arquivo fictício em produção e excluí-lo depois:**
- **Ferramentas do navegador:** abrir uma demanda e anexar em Arte pronta e em Anexos da equipe. Registrar console e rede: `/api/storage/config`, `/api/storage/upload`, o PUT para `*.blob.vercel-storage.com` e a chamada final com `X-Direct-Upload`.
- **Variações:** demanda nova e salva, 1 e vários arquivos, imagem e PDF, arrastar e soltar.
- **No mesmo navegador, para comparar:** repetir na tela Drive e no portal.

**Correções prováveis, conforme a evidência:**
- mensagem de erro em português quando o envio direto falha;
- nova tentativa;
- ajuste de CSP ou de token;
- publicar o lote local, que já tem fila de envio, progresso e erros por arquivo.

**Aceite:** envio funcionando em produção com evidência, ou causa documentada fora do app.

### Fase 1 · Levantamento da infraestrutura

**Agentes:** [DevOps](../agents/devops.md) (principal) e [Segurança](../agents/seguranca.md).

Responder às perguntas da seção 6. Testar, a partir de uma máquina da rede:
- `smbclient -L //192.168.70.2` ou montagem de teste;
- velocidade de leitura e gravação;
- velocidade de envio da internet do escritório;
- se há máquina para rodar o Docker 24h.

**Aceite:** escolha documentada entre A e B (R1) e dados de capacidade.

### Fase 2 · Camada de armazenamento com drivers

**Agentes:** [Arquitetura](../agents/arquitetura.md) (principal), [Backend](../agents/backend.md), [Banco](../agents/banco-dados.md) e [Segurança](../agents/seguranca.md).

**Hoje:** a gravação é em disco (`UPLOAD_DIR`) com um "hidratador" do Blob (`server/blobStorage.js`). Proposta: uma interface única `storage.put/get/stream/remove/head/presignUpload`, com três drivers:
- `local`: disco ou pasta montada;
- `blob`: o atual;
- `s3`: `@aws-sdk/client-s3`.

**Escolha:** `STORAGE_DRIVER` define o driver dos arquivos novos. A coluna `storage` em `attachments` e `drive_files` registra onde cada arquivo antigo está. A migração é reversível e o backfill usa `blob` ou `local`, conforme o ambiente.

**Rotas preservadas:** autorização, limites de 20 MB e de 50 arquivos e 100 MB por lote, tickets de envio, limpeza de abandonados e prévia de imagem e vídeo continuam iguais. Toda leitura passa pelas rotas atuais, sem expor URL do servidor de arquivos.

**Testes:** os três drivers no CI. O driver `s3` roda contra `rclone serve s3` ou SeaweedFS num contêiner de teste.

**Aceite:** suíte verde com cada driver e nenhum arquivo antigo perdido.

### Fase 3 · Ligar a pasta da rede

**Agentes:** [DevOps](../agents/devops.md) (principal), [Segurança](../agents/seguranca.md) e [QA](../agents/qa-qualidade.md).

**Caminho A:**
- volume `cifs` no `compose.yaml` apontando para `//192.168.70.2/marketing/88markpro`;
- conta de serviço só com acesso a essa subpasta e SMB 3, com assinatura ou criptografia;
- credenciais num arquivo de segredos fora do Git;
- túnel para acesso externo e saúde (`/api/health`) checando a montagem;
- banco: manter o Neon ou usar o PostgreSQL local com backup.

**Caminho B:**
- `rclone serve s3` como serviço no servidor, com chave própria;
- Cloudflare Tunnel com HTTPS;
- `STORAGE_DRIVER=s3` na Vercel, com variáveis só no servidor;
- CORS limitado ao domínio do app.

**Riscos e cuidados:**
- queda do escritório ou da internet: o app mostra "armazenamento indisponível" sem perder metadados;
- backup da pasta continua com a rotina do servidor, e o banco segue com a dele;
- antivírus da rede pode travar arquivos recém-gravados;
- ninguém mexe na subpasta à mão; um job de conferência compara banco e arquivos.

**Aceite:**
- enviar, ver a prévia, baixar e excluir em Demandas, Drive e portal;
- reiniciar o servidor e conferir que tudo continua;
- desligar a pasta e ver a mensagem clara;
- religar e conferir que volta.

### Fase 4 · Aba "Rede da agência" no Drive (opcional, R3)

**Agentes:** [Produto](../agents/produto-requisitos.md), [UX/UI](../agents/ux-ui.md), [Frontend](../agents/frontend.md), [Backend](../agents/backend.md) e [Segurança](../agents/seguranca.md).

- **Navegação:** listar pastas e arquivos de uma raiz configurada da pasta "marketing", com prévia e download.
- **Anexar:** levar o arquivo para uma demanda como cópia, para a demanda não depender do original.
- **Escrita:** fora no início.
- **Segurança:** normalização de caminho, bloqueio de links simbólicos e de `..`, limite de itens por página e auditoria de downloads.
- **Aceite:** testes de caminho malicioso e conferência de que o portal do cliente não alcança essa aba.

### Fase 5 · Migração, documentação e publicação

**Agentes:**
- [Banco](../agents/banco-dados.md): script de cópia Blob → novo destino, com verificação de hash.
- [Documentação](../agents/documentacao.md): atualizar ARMAZENAMENTO_BLOB.md (vira guia de armazenamento), AMBIENTE_PRODUCAO.md e OPERACAO.md.
- [Revisão de código](../agents/revisor-codigo.md): revisar o diff antes de integrar.
- [DevOps](../agents/devops.md): publicação, só com autorização.
- [Liderança técnica](../agents/orquestrador.md): coordena.

**Aceite:** PROGRESS.MD com evidência por ambiente e plano de volta (voltar o driver para `blob`).

## 5. Ordem sugerida

1. Fase 0, que resolve o problema de hoje.
2. Fases 1 e 2, que podem andar juntas.
3. Fase 3 no caminho escolhido.
4. Fases 4 e 5.

Publicação, migração no Neon produtivo e mudanças no servidor da agência ficam para autorização específica.

## 6. Perguntas para a infraestrutura (Fase 1)

1. O `192.168.70.2` é Windows Server ou NAS (qual marca)? O compartilhamento `marketing` é SMB? Há WebDAV ligado?
2. Existe uma máquina na rede que pode ficar ligada 24h para rodar Docker? Com qual sistema?
3. A equipe trabalha mais no escritório ou remota? E o cliente, no portal, precisa baixar arquivos de fora?
4. Qual a velocidade de envio (upload) da internet do escritório?
5. Existe backup da pasta `marketing`? Com que frequência?
6. A agência tem um domínio onde podemos criar um endereço (ex.: `arquivos.suaagencia.com.br`) para o túnel?

## Andamento (02/12/2026)

- Caminho A preparado e desligado: `compose.network.yaml`, estado do armazenamento em `/api/health` e mensagem clara quando a pasta cai. Passos em [ARMAZENAMENTO_BLOB](../docs/ARMAZENAMENTO_BLOB.md).
- O servidor de arquivos respondeu na rede local. Nenhum login foi tentado.
- Continuam com a agência: R1 (A ou B), as perguntas da seção 6 e a conta de serviço. A camada de drivers (Fase 2) e o caminho B não foram iniciados.

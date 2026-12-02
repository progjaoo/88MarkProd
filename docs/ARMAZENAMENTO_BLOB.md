# Arquivos privados em produção

O 88MarkPro usa Vercel Blob com acesso **private** em produção e mantém disco/volume no Docker local. Configurar `BLOB_READ_WRITE_TOKEN` apenas no servidor. Não criar variável `VITE_*` com esse valor.

## Fluxo e autorização

1. O frontend consulta `/api/storage/config` e, quando habilitado, solicita um token de upload em `/api/storage/upload` usando sua sessão.
2. O backend valida usuário, permissão do módulo/registro ou conta e área do portal. Gera um ticket com dono, destino, nome, MIME, tamanho e prazo. O SDK assina uma autorização curta para apenas `files/<UUID>`.
3. O navegador envia o arquivo diretamente ao Blob privado. O limite é 20 MB por arquivo; um lote admite até 50 arquivos e 100 MB no total. O conteúdo binário não atravessa o limite de corpo das Functions.
4. A chamada normal da API recebe os tickets em JSON com `X-Direct-Upload: 1`. Confere novamente a sessão, consome tickets válidos atomicamente e verifica o objeto antes de reutilizar as regras de metadados e autorização existentes.
5. Downloads passam pelas rotas autorizadas atuais. A URL privada do objeto não é distribuída aos clientes. A Function hidrata um cache efêmero em `/tmp`, com resposta `private, no-store`; esse cache não é a fonte permanente dos arquivos. PDFs e hash de contratos usam a mesma leitura privada.
6. Exclusões removem o objeto e o arquivo temporário. O cron limpa uploads abandonados após um dia, verificando antes se existem referências em anexos ou Drive.

Cobertura: anexos dos módulos, imagens de clientes/propostas, PDFs de contratos, lotes de aprovação, arquivos do Drive interno e arquivos/áudios do portal. Arquivos vinculados ao Google Drive continuam seguindo as permissões do Google.

## Provisionamento e operação

- Criar um store privado na conta Vercel autorizada e vinculá-lo somente a Production. Não contratar plano ou ativar cobrança adicional automaticamente.
- Conferir as franquias e controles de gasto da conta real antes de liberar uso amplo. A integração não promete uso ilimitado gratuito.
- Não expor token de leitura/escrita em logs, documentação, repositório ou frontend.
- Backups de PostgreSQL guardam metadados, não os binários. Planejar também cópia dos objetos e guardar as chaves separadamente.
- Esta publicação usa banco novo. Arquivos e dados da instalação Docker anterior não são migrados implicitamente.
- Deploys de Preview precisam de banco/store próprios e credenciais próprias. Não distribuir os segredos de produção para Preview.

Referência: [SDK oficial do Vercel Blob](https://vercel.com/docs/vercel-blob/using-blob-sdk), consultada em 27/11/2026. Validação da aplicação e provisionamento efetivo estão registrados em `PROGRESS.MD`.

## Pasta da rede (caminho A) · preparado em 02/12/2026, não ligado

`compose.network.yaml` troca o volume de arquivos por uma pasta SMB (SMB 3 com criptografia). Fica desligado até ser citado no comando e usa outro volume: o atual (`uploads`) não é tocado.

1. No `.env` (fora do Git): `NETWORK_STORAGE_SHARE` (por exemplo `//servidor/marketing/88markpro`), `NETWORK_STORAGE_HOST`, `NETWORK_STORAGE_USER` e `NETWORK_STORAGE_PASSWORD`, com uma conta de serviço restrita à subpasta. A senha não pode ter vírgula.
2. Copiar os arquivos atuais **e** a chave `.link-master-key` (sem ela os tokens e links cifrados não abrem), se `LINK_MASTER_KEY` não estiver no ambiente.
3. `docker compose -f compose.yaml -f compose.network.yaml up -d --build`.
4. Conferir `/api/health` (`storage: ok`), enviar, abrir e excluir um arquivo. Para voltar, subir sem o segundo arquivo.

As credenciais ficam visíveis em `docker volume inspect` para quem administra a máquina. Com a pasta fora do ar, o app responde "O armazenamento de arquivos está indisponível" (503) e o health mostra `unavailable`.

Só a configuração foi validada (`docker compose config`). A montagem real depende das credenciais e da escolha entre os caminhos A e B (R1 do plano).

# Prontidão e pendências concretas

## Preparado no pacote

- Código frontend/backend/shared e locks, SQL completo via migrador, testes e Docker local.
- Adaptador de API Vercel cacheado por instância, sem listen/setInterval no runtime serverless.
- Pool PostgreSQL menor na Vercel e migração por conexão direta separada do runtime.
- Rota de cron com autenticação, lock transacional contra duas execuções simultâneas e resultado por tarefa. Não equivale a fila durável ou garantia exactly-once.
- Setup inicial protegido por token na Vercel; arquivos privados fora do pacote.
- CI, instruções de recuperação, variáveis e lista de aceites.

## Bloqueadores para liberação completa

1. **Arquivos permanentes.** Hoje upload/download usa disco: multer.diskStorage, sendFile/download, leitura de PDF e assinatura, lote de aprovação, Drive e áudios do portal. A Function usa /tmp e recusa novos multipart com erro explícito 503. Esse bloqueio também atinge importações CSV multipart. Nada disso deve ser anunciado como funcional em produção ainda.
2. **Adaptador de objetos.** Escolher storage privado (por exemplo Vercel Blob privado ou S3 compatível), implementar upload direto autorizado, concluir metadados após confirmar objeto, download autorizado, remoção, hash de contratos, limites e migração dos arquivos existentes. Blob não está integrado nesta entrega. Anexos de 20 MB não podem simplesmente atravessar uma Function padrão com limite menor de corpo. A documentação atual informa 4,5 MB padrão e opt-in beta maior em planos específicos; preferir upload direto.
3. **Tarefas.** O Docker executa regras a cada minuto. Serverless não mantém esse temporizador. Ativar scheduler para /api/cron com frequência adequada e testar recompensas, cadências, automações e lançamentos recorrentes. Nenhum cron foi ativado nesta entrega; jobs que excedam o tempo da Function devem ir para worker/fila.
4. **Homologação real.** Rotas, cookies, headers, proxy, pool e limites precisam de aceite no deploy Preview com Neon. Build local não certifica a plataforma remota. Ratelimit atual usa memória por instância: configurar política distribuída/WAF antes de exposição relevante.
5. **Migração de dados.** Definir instalação nova versus levar banco e arquivos locais. O pacote contém apenas código/schema. Preservar as chaves corretas do ambiente antigo ao migrar dados cifrados.
6. **Integrações.** Cadastrar domínio/callback OAuth no Google, validar contas adicionais, e configurar Resend por último. Não há assinatura de plano/cobrança de terceiros contratada por esta preparação.

## Aceite antes de colocar no ar

- [ ] Migrador executado na branch Neon correta; backup/restore ensaiados.
- [ ] Deploy Preview, saúde da API, login, logout e setup testados.
- [ ] Deep links /app, /portal, /public e /agendar funcionam sem 404 do CDN.
- [ ] Armazenamento privado integrado, arquivos de outra conta negados, reinício preserva anexos.
- [ ] Upload máximo, PDF/assinatura, imagens e áudio validados na plataforma.
- [ ] Cron configurado, autorizado e repetição concorrente testada.
- [ ] Chaves, HTTPS, domínio, Google e depois Resend configurados.
- [ ] QA de gestor/cliente, link/senha, aprovação e proposta/contrato no domínio final.

Não há URL de produção criada por esta entrega. O próximo passo é enviar o código revisado, criar homologação e concluir os bloqueadores acima.

## Validação desta preparação — 27/11/2026

Build TypeScript/Vite aprovado; 66 testes sem banco aprovados; sintaxe dos adaptadores e comandos verificada; verificação de pacote e links MD aprovada. A suíte de integração PostgreSQL e o deploy Preview não foram executados. Docker estava indisponível; não foi usado banco real como substituto. CI está preparada para o banco descartável quando o código for enviado.

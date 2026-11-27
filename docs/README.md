# Documentação do 88MarkPro

**Tipo:** WEB responsiva com API HTTP. **Stack:** React 19 + TypeScript + Vite 8; CSS próprio e Lucide; Node.js 24 + Express 5 + Zod + pg; PostgreSQL 16 local/Neon hospedado; Docker Compose local e Vercel para hospedagem. As versões exatas estão nos dois lockfiles.

Produção: **https://marketingprod.vercel.app**. Veja [publicação e pendências](PUBLICACAO_2026-11-27.md).

Comece por este índice e pelo [PROGRESS.MD](../PROGRESS.MD). Nenhuma funcionalidade planejada deve ser considerada entregue só porque sua tela existe.

| Guia | Quando ler |
|---|---|
| [Visão geral e módulos](VISAO_GERAL.md) | Entender o produto, seus atores e limites |
| [Arquitetura](ARQUITETURA.md) | Entender front/API/shared/banco e execução |
| [Desenvolvimento](PADROES_DESENVOLVIMENTO.md) | Implementar sem quebrar contratos |
| [Guidelines de interface](GUIDELINES_INTERFACE.md) | Componentes, modais, responsividade e acessibilidade |
| [Banco e migrações](BANCO_DE_DADOS.md) | Estrutura PostgreSQL, Neon, dados e restore |
| [Dados e API](PADROES_DADOS_API.md) | Validação, autorização, versões e erros |
| [Referência de API](API.md) | Consultar rotas existentes; confirmar detalhes no código |
| [Integrações](INTEGRACOES.md) | Provedores implementados, pendências e regras |
| [Google Agenda, Tasks e Drive](GOOGLE_WORKSPACE.md) | OAuth, escopos, importação/exportação e Picker |
| [Social Media: contexto de implementação](SOCIAL_MEDIA_CONTEXTO_IMPLEMENTACAO.md) | Levantamento de Instagram/Facebook, YouTube/TikTok, telas, APIs e planejamento |
| [Arquivos privados em produção](ARMAZENAMENTO_BLOB.md) | Upload direto, permissões, limites e operação do Blob |
| [Segurança](SEGURANCA.md) | Sessões, permissões, tokens, cofre e segredos |
| [Login e recuperação de senha](PLANO_LOGIN_RECUPERACAO_SENHA.md) | AUTH-04: perfil responsável, fluxo, contratos, Resend e critérios de aceite |
| [Qualidade e contribuição](QUALIDADE.md) | Build, testes isolados, revisão e documentação |
| [Ambiente de produção](AMBIENTE_PRODUCAO.md) | Variáveis e contas necessárias |
| [Deploy Vercel + Neon](DEPLOY.md) | Publicar com isolamento e homologação |
| [Operação](OPERACAO.md) | Backup, recuperação, cron e diagnóstico |
| [Prontidão de produção](PRONTIDAO_PRODUCAO.md) | Ver os bloqueadores concretos antes do ar |
| [Progresso obrigatório](../PROGRESS.MD) | Registrar toda implementação originada de planejamento |

Guias com data descrevem o estado daquela revisão. Em divergência, conferir o código atual, executar o caso e atualizar guia e PROGRESS.MD. Chaves, tokens, dados de cliente e URLs de acesso privado nunca entram na documentação.

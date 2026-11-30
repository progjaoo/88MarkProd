# 88MarkPro

Aplicação web de gestão de agência: React/TypeScript/Vite, API Express/Node.js 24 e PostgreSQL.

Repositório de destino: https://github.com/progjaoo/88MarkProd.git

## Estado desta entrega

Publicado em **https://marketingprod.vercel.app** em 27/11/2026. Código versionado em progjaoo/88MarkProd, PostgreSQL Neon e anexos no Vercel Blob privado. Consulte o [registro de publicação e pendências](docs/PUBLICACAO_2026-11-27.md) e o [progresso](PROGRESS.MD). OAuth Google permanece em modo de teste; a liberação para novos clientes exige concluir publicação/verificação no Google.

## Estrutura

| Pasta | Responsabilidade |
|---|---|
| app/ | Frontend, fontes, estilos, arquivos públicos e lockfile |
| server/ | API, permissões, integrações, workflows, migrations e SQL |
| shared/ | Catálogo, regras e contratos usados pelo front e back |
| api/ | Adaptadores Node Functions para Vercel e tarefas agendadas |
| infra/ | Exemplo de configuração de cron |
| scripts/ | Migração, configuração inicial, verificações, backup e operação Docker |
| tests/ | Testes de regras e integração, sem dados reais |
| docs/ | Guias de deploy, ambiente, arquitetura e operação |
| [agents/](agents/README.md) | Perfis de IA por função, com critérios de escolha e exemplos de uso |
| .github/workflows/ | CI com PostgreSQL de teste isolado |

Sem .env real, uploads, backups, node_modules, build, logs, capturas de referência ou históricos de auditoria. Não copie essas pastas do projeto original para o GitHub.

## Desenvolvimento

```sh
npm ci
npm ci --prefix app
npm run build
npm run check:package
```

Para Docker local: execute scripts/configure.ps1 e depois docker compose up -d --build. A API local migra o banco ao iniciar; a Function Vercel exige migração prévia.

Consulte [Deploy Vercel + Neon](docs/DEPLOY.md), [variáveis](docs/AMBIENTE_PRODUCAO.md) e [pendências de produção](docs/PRONTIDAO_PRODUCAO.md).

## GitHub

O Git local já aponta origin para o repositório de destino. A raiz do repositório é esta pasta; não a pasta original do projeto.

```sh
git status
git add .
git diff --cached --stat
git commit -m "Prepare 88MarkPro for Vercel and Neon"
git push -u origin main
```

Revise o conteúdo antes do commit. O repositório está público; credenciais nunca pertencem a ele.

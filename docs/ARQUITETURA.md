# Arquitetura

Frontend React 19/TypeScript/Vite 8 em app/. API Node 24/Express 5 ESM em server/. shared/ contém catálogo, capacidades e regras puras. PostgreSQL via pg; validação por Zod. A instalação não certifica SaaS multiempresa no mesmo banco.

## Execução

Docker local: compose.yaml cria PostgreSQL 16 e Node servindo API e SPA na mesma origem. Volumes preservam banco e arquivos; Dockerfile compila em estágio separado e usa usuário não root.

Vercel: CDN serve app/dist; api/index.js inicializa Express sem listen nem migration. Vercel Schedules aciona os tópicos de manutenção e regras; Vercel Queues recebe publicações sociais únicas e entrega aos consumidores em api/queues/. Neon pooled atende runtime; conexão direta é reservada a migrations. A migration 42 precisa estar aplicada antes do primeiro deploy que use esse código. Ver DEPLOY.md.

```mermaid
flowchart LR
 U[Equipe e cliente] --> V[Vercel frontend]
 V --> A[Vercel API Express]
 A --> N[Neon PostgreSQL]
 A --> G[Google APIs]
 A --> E[Resend configurado]
 S[Vercel Schedules] --> Q[Vercel Queues]
 Q --> W[Consumers]
 W --> N
 A -. pendente .-> O[Storage privado]
```

## Consistência

Recursos usam tabelas m_*: UUID, título, status, cliente/responsável, criador, versão e datas. Campos específicos ficam em JSONB validado; relações usam FKs aplicáveis. Sessões, aprovações, convites, auditoria e integrações possuem tabelas auxiliares.

PATCH/DELETE versionados exigem versão lida; 409 não sobrescreve edição concorrente. Aprovações mantêm snapshot por rodada. Locks/constraints protegem reserva, conversão, timer e efeitos financeiros. Operações relacionadas usam transação.

## Limites

Arquivos ainda usam disco; Vercel candidata recusa multipart até integrar storage permanente. Cron exige scheduler; o temporizador Docker não é serviço contínuo na Function. Rate limit em memória não é distribuído. A homologação da plataforma hospedada é obrigatória.

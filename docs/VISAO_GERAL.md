# Produto e módulos

88MarkPro gerencia operação de agência e o relacionamento com clientes. Administrador, gestor, membro e leitor possuem capacidades distintas. O cliente acessa um portal separado, com áreas explicitamente liberadas e credenciais próprias; pessoas adicionais podem ter acesso limitado.

## Fluxo principal

Cliente/projeto → ideia no acervo → demanda ou Post → execução por responsáveis/checklists → envio de rodada para aprovação → link ou portal → ajuste/aprovação → reenvio com histórico. Snapshots preservam o material que foi enviado em cada rodada.

## Áreas

- Início, primeiros passos, Meu Dia, Agenda, disponibilidade e reserva por link.
- Demandas/quadros, acervo, aprovação de Post/Demanda e lotes.
- Clientes, gestão de portal, identidades adicionais, mensagens e resultados.
- Propostas/modelos/aceite; contratos/modelos/assinatura e ativação seletiva.
- Financeiro, CRM/comercial, plano de mídia e comunicação interna.
- Projetos, serviços, squads, onboarding, desempenho, notas, checklists e timesheet.
- Recompensas, ferramentas, planejamento, Stories, formulários e datas comemorativas.
- Arquivos locais/Drive, configuração da equipe, permissões, integrações e histórico.

## Limites

Código de uma integração não significa provedor configurado. Meta/Instagram/Facebook, YouTube/TikTok e métricas externas não são publicação real sem implementação e credenciais correspondentes. Google possui fluxo próprio, documentado em GOOGLE_WORKSPACE.md. E-mail externo requer Resend e remetente verificado. Na hospedagem Vercel candidata, anexos dependem da migração de storage, conforme PRONTIDAO_PRODUCAO.md.

Este pacote é código e estrutura; não leva o banco local nem seus anexos. Não há migração automática de clientes/usuários nem plataforma SaaS multiempresa certificada. Para várias agências no mesmo banco, revisar o isolamento de todos os domínios antes de oferecer essa capacidade comercialmente.

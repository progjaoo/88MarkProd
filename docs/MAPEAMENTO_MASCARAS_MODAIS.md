# Mapeamento de máscaras e formatos nos formulários CRUD

Escopo: campos editáveis dos diálogos e editores CRUD de `app/src`, com a fonte de campos compartilhada em `shared/catalog.js`. O documento registra o comportamento encontrado e distingue máscara visual de validação semântica. A máscara de data foi corrigida nesta entrega; os demais formatos ficam mapeados, não alterados.

## Formatos compartilhados

| Tipo de dado | Componente/implementação atual | Formato persistido | Máscara encontrada |
|---|---|---|---|
| Data civil | `DatePicker` em `components/Fields.tsx` e em editores próprios | `AAAA-MM-DD` | Agora formata a digitação como `DD/MM/AAAA`, aceita colar ISO, valida dias do mês/ano bissexto e oferece seletores diretos de mês e ano. |
| Data e hora | `input type="datetime-local"` em `components/Fields.tsx` | ISO 8601 com offset `-03:00` | Controle nativo do navegador; não há máscara textual adicional. |
| Horário | `input type="time"` nos formulários de atividade | `HH:mm` | Controle nativo. `AgendaAvailability.tsx` também usa texto com `pattern` `HH:mm` e limite de 5 caracteres. |
| E-mail | `type="email"` onde declarado | Texto normalizado/validado no servidor | Validação HTML; sem máscara visual. |
| Telefone | `type="tel"` em alguns editores; outros usam `text` | Texto | Sem máscara uniforme. Placeholders aparecem em alguns campos; a importação valida DDD e quantidade de dígitos, mas não aplica máscara à edição manual. |
| CPF/CNPJ/documento | `input type="text"` ou entrada sem tipo específico | Texto | Sem máscara uniforme. A importação de clientes aceita pontuação e verifica se o documento tem 11 ou 14 dígitos. |
| Valor em reais | `type="number"` com `step=".01"`; alguns componentes exibem prefixo `R$` | Número decimal | Sem máscara de moeda durante a edição. `Intl.NumberFormat` é usado em exibição e alguns resumos. |
| Inteiros e contagens | `type="number"` com `min`, `max` e `step` por campo | Número | Restrições HTML; sem máscara textual adicional. |
| URL | `type="url"` em alguns campos | URL | Validação nativa do navegador; sem máscara. |
| Últimos quatro dígitos do cartão | `FinanceAccounts.tsx` | Texto | `inputMode="numeric"` + `pattern="[0-9]{4}"` + limite de 4 caracteres. |

## Campos tipados no catálogo compartilhado

`ModulePage.tsx` e `components/Fields.tsx` constroem vários CRUDs a partir do catálogo. Todos os campos `date` abaixo usam o `DatePicker`; `datetime-local` usa o controle nativo.

| Recurso/modal CRUD | Datas e horários | Outros campos com máscara/validação relevante |
|---|---|---|
| Clientes | `since` | E-mail validado; telefone e CPF/CNPJ sem máscara; mensalidade decimal e dia de cobrança 1–31. |
| Datas comemorativas | `date`, `repeatUntil` | — |
| Demandas e posts do quadro | `startDate`, `dueDate`, `scheduledAt` | `estimatedHours` e `boardRank` são numéricos; `scheduledAt` é `datetime-local`. |
| Agenda (recurso genérico) | `startAt`, `endAt`, `repeatUntil` | Os dois instantes usam `datetime-local`. |
| Social — planejamento manual | `scheduledAt`, `publishedDate` | `publishedUrl` usa validação URL; `reach`, `impressions`, `likes`, `comments`, `saves`, `shares` e `linkClicks` são números não negativos. |
| Propostas | `expiresAt` | `setupFee`, `installments` e itens `quantity`/`price` são numéricos; valores em reais não têm máscara textual. |
| Contratos | `startDate`, `renewalDate`, `signedDate` | `signedUrl` usa validação URL; `amount` é decimal. |
| Financeiro — lançamentos | `competenceDate`, `dueDate`, `paidDate` | `amount` é decimal positivo. |
| Cartões e faturas | `month`, `dueDate` | Valores/limites decimais; fechamento e vencimento entre 1 e 31; últimos quatro dígitos têm padrão de quatro números. |
| Folha de pagamento | `competenceDate`, `dueDate` | `gross`, `additions`, `deductions` e `amount` são numéricos. |
| Categorias financeiras | — | `monthlyGoal` é numérico; sem máscara textual. |
| Contatos financeiros | — | E-mail validado; telefone/documento sem máscara; `monthlyFee` e `paymentDay` numéricos. |
| Plano de mídia | `startDate`, `endDate` | Valor e comissão numéricos; comissão limitada a 0–100. |
| Leads | `expectedClose`, `lastContact`, `dueDate` | E-mail validado; telefone/documento sem máscara uniforme; `amount` e `setupFee` numéricos. |
| Projetos | `startDate`, `dueDate` | `amount` numérico. |
| Onboarding e checklists | `dueDate` | Datas das etapas customizadas usam atualmente `input type="date"`. |
| Roteiros | `dueDate` | — |
| Planejamento editorial | `date` | — |
| Contas e serviços | — | `openingBalance` e `amount` numéricos; sem máscara textual. |
| Automações e cadências | — | Dias e intervalos numéricos com limites; sem máscara textual. |

## CRUDs próprios fora do formulário genérico

| Tela/modal | Campos editáveis relevantes | Comportamento encontrado |
|---|---|---|
| `Agenda.tsx` — atividade | Dia; início/fim; repetição até; dia final | Dia principal usa `DatePicker`. Fim da repetição e dia final ainda usam `type="date"`; horas usam `type="time"`. Convidados são validados como e-mail, sem máscara. |
| `FinanceWorkspace.tsx` — lançamento rápido | Data e valor | Data usa `type="date"`; valor usa `type="number"`. O lançamento completo usa `DatePicker`. |
| `ModulePage.tsx` — pagamento e etapas | Data do pagamento; prazo de etapa | `type="date"` nativo; o formulário CRUD genérico do recurso usa `DatePicker`. |
| `MediaPlans.tsx` — edição de plano | Início e término | `type="date"` nativo; valor e comissão numéricos. |
| `Operations.tsx` — corrigir horas | Início e fim | `datetime-local` com segundos; não há máscara textual adicional. |
| `ClientDetail.tsx` — editar “Cliente desde” | Data civil | Edição inline usa `type="date"` nativo, embora o modal `ClientEditor` use `DatePicker`. |
| `Demands.tsx` — filtro de período | Primeiro e último dia | `type="date"` nativo; filtros, não cadastro CRUD. |
| `Overview.tsx` — filtro de data | Data civil | `type="date"` nativo; filtro, não cadastro CRUD. |
| Portal — checklist | Prazo opcional | `type="date"` nativo; fora dos modais CRUD da agência. |
| `ClientEditor.tsx` | Telefone, CPF/CNPJ, e-mail, mensalidade, dia de cobrança | E-mail valida formato; telefone/documento sem máscara; valor e dia com controles numéricos. |
| `FinanceContacts.tsx` | Documento, telefone, e-mail, PIX/chave bancária | E-mail valida formato; telefone/documento e dados bancários sem máscara uniforme. |
| `LeadDetail.tsx` | Telefone, e-mail, documento, valores | Telefone usa `type="tel"` e placeholder; documento sem máscara; valores numéricos. |
| `Settings.tsx` — perfil/agência | Celular, CPF/CNPJ, e-mail | E-mail validado; celular/documento sem máscara. |
| `AgendaBooking.tsx` | Telefone de visitante | `type="tel"` com limite; sem formatação durante a digitação. |
| `ContractSigning.tsx` | Documento de identificação | Texto com tamanho mínimo/máximo; sem máscara específica. |
| `QuestionAnswer.tsx` — respostas de formulário | Campos configurados como data, número, telefone ou e-mail | Resposta `date` usa `input type="date"` nativo; os demais usam tipos HTML nativos; sem máscaras adicionais. |

## Resultado e próximos ajustes

- **Padronizado nesta entrega:** todos os `DatePicker` que recebem uma data civil exibem e aceitam `DD/MM/AAAA`, mantendo `AAAA-MM-DD` para a API. Calendários permitem escolher mês e ano diretamente.
- **Exceções registradas:** alguns CRUDs, edições inline, filtros e respostas de formulário ainda usam `input type="date"` nativo. A interface desses campos depende do navegador e não compartilha o seletor/máscara descritos acima.
- **Não alterado nesta entrega:** máscara de CPF/CNPJ, telefone, CEP, moeda ou documento de assinatura. Esses campos precisam de decisão de produto sobre país/DDD, valores internacionais e compatibilidade com dados existentes antes de unificar o formato.
- **Sem formato aplicável:** senhas, textos, anexos, cores, enumerações, UUIDs e campos de busca não recebem máscara de entrada neste inventário.

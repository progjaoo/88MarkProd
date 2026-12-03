# Paridade da tela de login · plano de implementação

> Para quem executar: siga as tarefas em ordem, com teste antes do código. Use `superpowers:executing-plans` ou `superpowers:subagent-driven-development`.

**Objetivo:** login do 88MarkPro com a mesma estrutura, componentes e comportamento do Orkestrya, com marca e textos próprios.

**Arquitetura:** uma moldura de acesso (`AccessShell`) usada por login, recuperação, redefinição e preparação da agência. O servidor ganha sessão curta ("manter conectado" desmarcado) e o pedido de código em segundo passo.

**Stack:** React 19 + TypeScript + Vite (`app/`), Express 5 + Zod + PostgreSQL (`server/`), testes `node:test` em banco `_test` via `scripts/test.ps1`, verificação visual no BrowserOS Neo.

**Base:** [GUIDELINES_INTERFACE](../docs/GUIDELINES_INTERFACE.md), [SEGURANCA](../docs/SEGURANCA.md), [PLANO_LOGIN_RECUPERACAO_SENHA](../docs/PLANO_LOGIN_RECUPERACAO_SENHA.md), [QUALIDADE](../docs/QUALIDADE.md).

**Perfis de `agents/`:**
- [UX/UI](../agents/ux-ui.md) especifica e confere;
- [Frontend](../agents/frontend.md) faz as tarefas 3 a 6;
- [Backend](../agents/backend.md) e [Segurança](../agents/seguranca.md) fazem 1 e 2;
- [QA](../agents/qa-qualidade.md) faz 7;
- [Documentação](../agents/documentacao.md) faz 8.

---

## 1. Entendimento (confirmado em 02 e 03/12/2026)

- Login da equipe igual ao do Orkestrya em layout, componentes, estados e comportamento, a 1440, 768 e 390 px, claro e escuro.
- **Marca própria:** logo, frases e imagem do 88MarkPro. Não copiar textos, logo nem captura do Orkestrya.
- Inclui "Manter-me conectado neste aparelho" real e código do autenticador em segundo passo.
- Recuperação, redefinição e preparação da agência usam a mesma moldura.
- **Fora:** criar conta, "Ver os planos", páginas Sobre e Termos, portal do cliente (já em paridade), mudar regras de senha.

## 2. Referência medida (Neo, 03/12/2026, viewport 1102 px; só leitura)

| Elemento | Medida |
|---|---|
| Fundo da página | `rgb(240,240,242)`; fonte Geist |
| Cartão | branco, cantos 24 px, margem 24 px da janela |
| Coluna do formulário | 486 px, respiro `48px 56px 16px`, conteúdo de 374 px |
| Título | 40 px, peso 600, `letter-spacing:-1px`, `line-height:1.06`, duas linhas, ponto final laranja |
| Subtítulo | 15 px, `line-height:1.5`, cor `--muted` |
| Rótulo | 13 px, peso 500, recuo de 6 px, cor `--muted` |
| Campo | 41 px de altura, pílula, borda de 1 px `--line`, `padding:10px 20px` (senha: 44 px à direita para o olho) |
| Manter conectado | caixa redonda de 18 px, texto de 13 px peso 500 |
| Esqueci minha senha | 13 px peso 500, cor `--muted`, acima do botão |
| Botão Entrar | laranja, pílula, largura total, ícone à esquerda do texto |
| Links legais | 12 px, cor `--muted`, no pé da coluna |
| Painel | `#111113`, cantos 24 px, texto branco |
| Frase do painel | 46 px, peso 600, `letter-spacing:-1.15px`, `line-height:1.05`, ponto final laranja |
| Atalhos | pílula branca de 36 px, `padding:4px 14px 4px 4px`, 13,5 px peso 600, ícone num círculo de 28 px (laranja e escuro alternados) |
| Imagem | captura do quadro, larga, saindo pela borda direita e inferior |

## 3. Decisões

| Decisão | Alternativas | Motivo |
|---|---|---|
| Moldura única `AccessShell` | Ajustar só o CSS | Paridade completa, um lugar para manter |
| Código do autenticador em segundo passo | Campo sempre visível | Igual à referência e menos confuso |
| Desmarcado: cookie de sessão do navegador e 12 h no servidor | Só cookie de navegador | O servidor também expira a sessão |
| Captura do nosso quadro com dados fictícios | Desenho atual, imagem deles | Mesma função, sem trade dress alheio |
| Só a Privacidade no rodapé | Criar Sobre e Termos | Não inventar páginas jurídicas |

**Riscos:**
- O segundo passo revela que a senha está certa. É inerente ao fluxo e o limite de tentativas continua.
- Não esquecer o tema escuro.
- A captura precisa de dados fictícios: nada de cliente real.

---

## Tarefa 1 · Sessão curta (Backend + Segurança)

**Arquivos:**
- alterar `server/index.js` (`credentials` linha 58, `issueCookie` linha 71, `session` linha 72, `/api/auth/login` linha 147);
- alterar `tests/api.test.js`, perto do teste "senha incorreta e e-mail arbitrário não autenticam".

**1. Teste que falha:**

```js
await t.test('login: manter conectado define validade da sessão e do cookie',async()=>{
 const login=async remember=>fetch(base+'/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'admin@example.test',password:'Teste-Local-12345',remember})});
 const long=await login(true),short=await login(false);
 assert.match(long.headers.get('set-cookie'),/Max-Age=604800/);
 assert.doesNotMatch(short.headers.get('set-cookie'),/Max-Age|Expires/);
 const hours=(await pool.query("SELECT round(extract(epoch FROM expires_at-now())/3600) AS h FROM sessions ORDER BY expires_at ASC LIMIT 1")).rows[0].h;
 assert.ok(Number(hours)<=12);
 assert.equal((await fetch(base+'/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'admin@example.test',password:'Teste-Local-12345',remember:'sim'})})).status,422);
});
```

**2.** Rodar `powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/test.ps1`. Esperado: falha (`remember` recusado pelo `.strict()`).

**3. Implementar:**
- `credentials`: acrescentar `remember:z.boolean().default(true)`.
- `issueCookie(res,raw,remember=true)`: incluir `maxAge:7*86400000` só quando `remember`.
- `session(res,user,remember=true)`: `expires_at` de `interval '7 days'` ou `interval '12 hours'`.
- No login: `await session(res,user,data.remember)`.
- Não mudar `/auth/setup` nem o convite: continuam com 7 dias.

**4.** Rodar a suíte. Esperado: todos aprovados.

**5.** Commit: `feat(auth): respect keep-me-signed-in on login`.

## Tarefa 2 · Código em segundo passo (Backend + Segurança)

**Arquivos:**
- alterar `server/twoFactor.js` (`consumeFactor`, linha 13; a falta de código está na linha 15);
- alterar `server/index.js` (tratamento de erro, `const status=err.status||500`, perto da linha 612);
- alterar `tests/api.test.js`.

**1. Teste que falha:** com um usuário de teste que tenha o autenticador ativado (use o teste de dois fatores que já existe como base):
- login sem `otp` → status 401 e `body.needsCode===true`;
- senha errada → 401 **sem** `needsCode`;
- código errado → 401 sem `needsCode` e com a mensagem atual.

**2.** Rodar e ver falhar.

**3. Implementar:**
- Em `consumeFactor`, quando não há código, lançar `Object.assign(new Error('Informe o código do autenticador ou um código de recuperação.'),{status:401,needsCode:true})`.
- No tratamento de erro, incluir `needsCode:true` na resposta quando existir.
- `fail()` atual não carrega campo extra: não mudar `fail`.

**4.** Rodar a suíte. **5.** Commit: `feat(auth): ask for authenticator code as a second step`.

## Tarefa 3 · Captura do nosso quadro (UX/UI + Frontend)

**Arquivos:** criar `app/public/access/board.webp` (sem dados reais) e `app/public/access/README.md` (origem, data e dados fictícios usados).

1. Num banco `_test`, ou no contêiner de QA com banco descartável, criar um quadro "Social Media" com 4 colunas e 8 cartões fictícios (sem nome de cliente real).
2. No Neo, capturar `/app/demandas` a 1440 px, só a área do quadro, no tema claro.
3. Converter para WebP, 1400 px de largura, até 150 KB, e conferir que não aparece e-mail, nome real nem token.
4. Apagar o banco descartável.
5. Commit: `chore(access): add own board capture for login panel`.

## Tarefa 4 · Moldura `AccessShell` (Frontend)

**Arquivos:**
- criar `app/src/components/AccessShell.tsx` e `app/src/components/AccessShell.css`;
- alterar `app/src/pages/Access.tsx`, `app/src/pages/RecoveryAccess.tsx` e `app/src/pages/RecoveryAccess.css` (retirar o que a moldura passa a fazer);
- remover a regra `.access-layout` de `app/src/workspace.css` (linha 8) quando a moldura estiver no lugar.

**Contrato:**

```tsx
export default function AccessShell({title,subtitle,children,footer}:{title:string;subtitle?:string;children:React.ReactNode;footer?:React.ReactNode}){
 // <div class="access-page"><div class="access-card">
 //  <main class="access-column"> logo (link para /login) · <h1>{title}<span class="access-dot">.</span></h1> · subtítulo · children · rodapé (Privacidade)
 //  <section class="access-panel" aria-label="O que o 88MarkPro faz"> frase com ponto, linha de apoio, <ul> de atalhos, imagem /access/board.webp
}
```

- **Atalhos:** Demandas, Aprovação, Social, Métricas, Financeiro, Comercial, Propostas e Mapa Mental, com os ícones do menu, mais "e muito mais".
- **Frase:** nossa, por exemplo "Sua agência inteira, no mesmo compasso." Não usar a frase do Orkestrya.
- **CSS:** só variáveis do tema; laranja em `--accent`; painel com token novo `--access-panel` (`#111113` no claro, `#1b1b21` no escuro, distinto do fundo).

**Larguras:**
- **≤ 1100 px:** colunas `1fr 1fr`, imagem menor;
- **≤ 767 px:** painel oculto; cartão sem margem e cantos;
- **todas:** campos e botões com pelo menos 44 px de altura em toque.

**Teste:** não há teste de componente no projeto; a verificação é a tarefa 7. Rodar `npm --prefix app run build` sem erro.

Commit: `feat(access): shared access shell with own branding`.

## Tarefa 5 · Formulário de login (Frontend)

**Arquivos:** alterar `app/src/pages/Access.tsx` e `app/src/lib/session.tsx` (`login` linha 11).

- **`login(email,password,otp?,remember?)`:** enviar `remember`. Em 401 com `needsCode`, a página mostra o passo do código.
- **Passo 1:**
  - Email e Senha, com olho de mostrar e ocultar;
  - caixa "Manter-me conectado neste aparelho", **marcada por padrão** para manter o comportamento atual;
  - "Esqueci minha senha";
  - botão Entrar com ícone `LogIn` à esquerda.
- **Passo 2:** título "Confirme que é você", campo "Código do autenticador ou de recuperação" (`autoComplete="one-time-code"`, foco automático), Entrar e "Voltar". Voltar limpa só o código.
- **Erro:** `role="alert"` acima do botão; o foco vai para o primeiro campo inválido.
- **Preparação da agência:** a mesma moldura; título "Prepare sua agência"; campos atuais.
- **Retirar:** o sobretítulo "SUA AGÊNCIA, EM SINTONIA" e o campo de código sempre visível.

Rodar o build. Commit: `feat(access): login form parity with two-step code`.

## Tarefa 6 · Recuperar e redefinir senha (Frontend)

**Arquivo:** alterar `app/src/pages/RecoveryAccess.tsx`.

Usar `AccessShell` com os mesmos campos e botões em pílula; "Voltar para o login" no lugar do sobretítulo; estados de sucesso e erro iguais aos de hoje.

Rodar o build. Commit: `feat(access): recovery screens on shared shell`.

## Tarefa 7 · Verificação (QA, Neo)

1. Testes: `scripts/test.ps1`, esperado tudo aprovado. Build sem erro.
2. Local `http://localhost:8089/login`, outro host para não dividir cookie com `127.0.0.1`, ao lado de `https://orkestrya.com.br/login`, **só olhando a referência**.
3. **Medir** com a mesma rotina da seção 2: cada diferença maior que 2 px ou de cor entra numa tabela. Viewports a 1440, 1102, 768 e 390 px. Emulação desalinha cliques no Neo: use só para medir, e limpe antes de clicar.
4. **Fluxos:**
   - login certo;
   - senha errada;
   - manter conectado desmarcado (cookie sem validade);
   - conta com autenticador: passo 2, código errado, código de recuperação, Voltar;
   - recuperar senha;
   - preparar agência, em banco `_test` vazio.
5. **Acessibilidade:** só teclado (ordem, Enter, Escape); rótulos; contraste ≥ 4,5:1 nos textos e ≥ 3:1 nos campos, claro e escuro.
6. Registrar em `replica/bugs.md` e `replica/test-plan.md`; capturas da referência fora do Git.

## Tarefa 8 · Registro (Documentação)

- Atualizar [PLANO_LOGIN_RECUPERACAO_SENHA](../docs/PLANO_LOGIN_RECUPERACAO_SENHA.md) (segundo passo e sessão curta) e [SEGURANCA](../docs/SEGURANCA.md).
- Em `replica/features.csv`, uma linha `AUTH-VIS-01` com o resultado.
- Em [PROGRESS.MD](../PROGRESS.MD): o que mudou, os testes e a tabela de diferenças restantes.
- Commit: `docs: record login parity`.

## Pronto quando

- As diferenças da tabela da tarefa 7 estão todas resolvidas ou justificadas pela marca própria.
- Os fluxos passam nas quatro larguras, claro e escuro.
- A sessão curta e o segundo passo estão cobertos por teste.
- A suíte inteira passa.
- Nenhum texto, logo ou imagem do Orkestrya no repositório.

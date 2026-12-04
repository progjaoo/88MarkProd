# Tarefa para o Codex · Publicar o PWA e a barra fixa no celular

Publique **somente** o ramo `feat/pwa` pelo BrowserOS Neo. Valem as regras da [primeira tarefa](PROMPT_CODEX_DEPLOY_2026-12-02.md), seções 2 e 3. Não refatore: se algo quebrar, corrija só a causa, com teste, e registre.

**Não publique nada de responsividade.** O ramo local `feat/responsive` e o `git stash` foram deixados de lado a pedido do titular: não faça merge, cherry-pick, `stash pop` nem push deles.

**Não há migração, variável de ambiente nova, mudança em `vercel.json` nem nada no painel da Meta ou do Google.**

## 1. O que sobe

| Área | Conteúdo |
|---|---|
| Instalação | `manifest.webmanifest`, `sw.js`, `offline.html`, ícones e o botão "Instalar aplicativo", só nas telas da equipe |
| Celular | Barra do topo fixa na rolagem até 767 px |

Referências: [desenho](superpowers/specs/2026-12-03-pwa-design.md), [plano](../plans/PLANO_PWA_2026-12-03.md) e o fim do [PROGRESS.MD](../PROGRESS.MD).

## 2. Antes de publicar

```powershell
git status --short --branch
```

```powershell
git fetch origin
```

```powershell
git log --oneline origin/main..feat/pwa
```

```powershell
git diff --stat origin/main...feat/pwa
```

- A árvore precisa estar limpa e no ramo `feat/pwa`.
- Se a `main` tiver commits que o ramo não tem (`git log --oneline feat/pwa..origin/main`), pare e avise.
- O diff só pode ter: documentos do PWA, `PROGRESS.MD`, `docs/SEGURANCA.md`, `scripts/pwa-icons.py`, `shared/pwaRoutes.js`, `shared/pwaInstall.js`, `shared/pwaUpdate.js`, `tests/pwa.test.js`, `app/public/` (manifesto, `sw.js`, `offline.html`, `icons/`) e, em `app/src/`, `App.tsx`, `main.tsx`, `lib/pwa.ts`, `components/InstallApp.*`, `components/ProductionSidebar.tsx`, `components/WorkspaceLayout.css` e `components/WorkspaceShell.tsx`. Qualquer outro arquivo: pare.

```powershell
npm --prefix app run build
```

```powershell
node --test tests/pwa.test.js
```

Esperado: 7 aprovados. A suíte completa (**257**) já passou localmente e roda de novo no check **Validate**. O disco C: está quase cheio: **não** reconstrua a imagem Docker.

## 3. Publicar

1. Push de `feat/pwa`, PR para `main`, check **Validate** verde.
2. **Pare e peça a confirmação do titular** antes do merge, porque ele publica sozinho.
3. Merge. Espere `READY` na Vercel; anote o deploy novo e o anterior.

## 4. Conferir em produção

| Endereço | Esperado |
|---|---|
| `/manifest.webmanifest` | 200, `application/manifest+json`, `start_url` igual a `/app` |
| `/sw.js` | 200, tipo JavaScript, `Cache-Control` sem prazo longo |
| `/offline.html` | 200 com o texto "Sem conexão" (se vier a página do app, a rota está errada) |
| `/icons/icon-512.png` e `/icons/apple-touch-icon.png` | 200, `image/png` |
| `/api/health` | 200, como antes |

No Neo, em abas próprias:

- Em `/login` há `link[rel=manifest]`; em `/privacidade` e `/portal` não há.
- Em `/app`, o service worker aparece como ativo e o console não mostra erro de CSP.
- Barra fixa: só medir (janela estreita), sem clicar com emulação ligada.

Não instale o app no Neo.

## 5. Teste do titular em aparelho real

Peça que o titular faça e registre o que ele disser; sem a resposta, marque **não verificado**.

**iPhone (Safari):** abrir o site em `/login` → Compartilhar → Adicionar à Tela de Início → abrir pelo ícone → entrar (o app instalado pede login de novo) → rolar uma tela longa e conferir a barra do topo abaixo do recorte → abrir e fechar o menu.

**Android (Chrome):** entrar → menu → "Instalar aplicativo" → abrir pelo ícone → mesmas conferências.

**Depois de cada publicação:** o app instalado que ficou aberto continua na versão antiga; fechar por completo e abrir de novo. Se aparecer a pergunta "Atualizar agora?", é o app avisando disso.

**Nos dois:** ligar o modo avião e abrir o app (aparece "Sem conexão"), desligar e tocar em "Tentar de novo". Depois, tentar conectar uma conta Meta ou Google de dentro do app instalado e dizer se voltou para o app. Não publicar nada em rede social.

## 6. Reversão

Voltar o deploy na Vercel **não** remove o service worker dos aparelhos. Para removê-lo, publique um `app/public/sw.js` com este conteúdo, mantendo o arquivo por algumas semanas, e tire o registro em `app/src/lib/pwa.ts`:

```js
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil(caches.keys()
  .then(keys=>Promise.all(keys.filter(key=>key.startsWith('88markpro-')).map(key=>caches.delete(key))))
  .then(()=>self.registration.unregister())));
```

Os testes de `tests/pwa.test.js` sobre o service worker precisam ser ajustados na mesma mudança.

## 7. Ao terminar

Registre no `PROGRESS.MD` o PR, o deploy, o anterior, o que foi conferido e o que ficou não verificado. Feche o seu grupo de abas.

Não provado: instalação em iPhone e Android reais, aparência sob o recorte do iPhone e conexão Meta/Google de dentro do app instalado.

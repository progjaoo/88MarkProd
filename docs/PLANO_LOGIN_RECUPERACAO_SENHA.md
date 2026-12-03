# AUTH-04 — Login e recuperação de senha

O plano de 27/11/2026 cobre a recuperação de senha da equipe e do administrador. Segurança conduz a entrega com Backend, Frontend, Integrações e QA. O portal possui identidade e sessão próprias e requer uma etapa específica. [Perfil de Segurança](../agents/seguranca.md)

## Jornada

1. Login exibe link Esqueceu sua senha? e permite abrir formulário dedicado.
2. Pessoa informa e-mail; a resposta usa mensagem genérica para cadastro existente/ausente/inativo. Sem Resend configurado, indisponibilidade é a mesma para qualquer endereço.
3. Conta ativa recebe e-mail transacional com link de uso único, validade de 30 minutos, gerado da PUBLIC_ORIGIN permitida. Sem senha no e-mail.
4. Página recebe token no fragmento da URL para reduzir exposição em logs HTTP; limpa-o do endereço após leitura e pede nova senha + confirmação.
5. Servidor valida token, expiração, uso e conta ativa; atualiza hash, consome solicitações anteriores, revoga sessões da equipe e registra auditoria na mesma transação. 2FA permanece habilitado.
6. Pessoa volta ao login; redefinir não cria sessão automaticamente.

## Contratos

- POST /api/auth/forgot-password {email}; 202 genérico, 422 entrada inválida, 503 provedor globalmente não configurado, 429 excesso por IP.
- POST /api/auth/reset-password {token,password}; 200, 422 para link inválido/expirado/usado ou senha fora de 12–200 caracteres, 429 excesso por IP.
- Tabela staff_password_resets: hash SHA-256, user_id, expires_at, created_at e used_at; nenhum token bruto persistido.
- Renovação: no máximo uma nova solicitação por minuto por conta, serializada pelo usuário; novo token aceito invalida anteriores. Token anterior à mudança posterior da senha é rejeitado.

## Resend e segredos

A chave chamada markt-prod foi localizada na conta do Resend. A listagem não fornece seu segredo: ele só é mostrado na criação. Configurar seu valor em RESEND_API_KEY dentro de .env local ignorado; na Vercel usar Environment Variables. Não criar substituta ou revogar a atual sem instrução. MAIL_FROM deve ser endereço verificado e PUBLIC_ORIGIN deve ser domínio final HTTPS.

Não inserir a chave na interface de login, em VITE_*, no repositório ou neste documento. Preparar .env com os nomes e valores vazios quando não houver segredo disponível. Aceitação pela API do Resend não comprova entrega na caixa de entrada.

## Aceite

- Interface de solicitar/redefinir, sucesso, erro, carregamento e voltar; tela estreita e teclado.
- Token não retornado pela API, não persistido bruto; link baseado em origem configurada, nunca no Host arbitrário.
- Testar expirado, usado, conta inativa, duas solicitações, senha curta, transação e sessões revogadas.
- Testar transporte com mock; envio real só após chave/remetente configurados e destinatário autorizado.
- Registrar implementação, testes, estado do provedor e pendências em PROGRESS.MD.

## Antes da produção

Configurar Resend, remetente e origem HTTPS; validar recebimento real; confirmar antiabuso distribuído/WAF. A resposta pública tem corpo uniforme e piso de latência, mas entrega síncrona pode produzir diferenças de tempo em falhas do provedor; uma fila durável é evolução recomendada para maior escala.

Referências consultadas em 27/11/2026: [OWASP Forgot Password](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html) e [Resend Send Email](https://resend.com/docs/api-reference/emails/send-email).

## Resultado da execução — 27/11/2026

Plano implementado no pacote. Build aprovado; 212 testes isolados passaram, incluindo expiração, invalidação, concorrência, fingerprint, revogação de sessões e transporte com mock. Credenciais externas são removidas do processo de testes. Banco local recebeu migration 35 pelo startup; testes usaram somente marketing88_test.

BrowserOS Neo confirmou o link no login e as telas de pedido/redefinição, inclusive em 390×760; correção de navegação para novo fragmento no mesmo documento aplicada. Ao final, contêiner local confirmou chave e remetente presentes. O domínio resend.grupogtf.com.br foi consultado no Resend e estava verificado/com envio ativo; MAIL_FROM definido como 88MarkPro <nao-responda@resend.grupogtf.com.br>. Segredo não foi recuperado, exibido ou versionado. Nenhum e-mail real foi enviado; recebimento e redefinição reais continuam pendentes de teste autorizado.

## Atualização 03/12/2026

- Login com `remember` (padrão verdadeiro): falso gera cookie de sessão do navegador e sessão de 12 h.
- Autenticador em segundo passo: sem código, a API responde 401 com `needsCode: true` somente depois de a senha conferir.
- As telas de pedido e redefinição usam a mesma moldura do login. As regras de token não mudaram.

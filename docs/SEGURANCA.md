# Segurança e acesso

## Recuperação de senha da equipe — AUTH-04

Login oferece Esqueceu sua senha?; recuperação usa Resend e identidade da equipe, não altera a senha do portal. Tokens aleatórios de 32 bytes têm validade de 30 minutos; apenas hash e fingerprint da senha atual ficam no banco. Token no fragmento da URL é removido do endereço após leitura. Trocar a senha consome os links da conta e revoga sessões; TOTP não é desativado.

Respostas de pedido são genéricas para conta ativa/inativa/ausente; indisponibilidade de configuração é global. Rate limit por IP e intervalo por conta reduzem abuso. Envio síncrono pode variar a latência em falhas do provedor; usar fila durável e limitador distribuído quando necessário. Não registrar token, e-mail de recuperação ou corpo do provedor nos logs. Ver PLANO_LOGIN_RECUPERACAO_SENHA.md.

## Sessões e permissões

Equipe e portal usam sessões separadas no servidor. Senhas usam scrypt com salt; cookies são HttpOnly e SameSite=Lax. Em publicação HTTPS, configurar COOKIE_SECURE=true.

Autorização precisa verificar perfil/capacidade, acesso ao registro e estado ativo. Ocultar botão ou rota React não constitui controle de acesso. Conversas exigem participação; registros pessoais possuem restrições próprias. O portal só recebe as áreas habilitadas e projeções específicas.

## Controles adicionados em 12/11

Sessões e histórico de acessos pertencem somente à identidade autenticada. Revogar outras sessões exige senha atual; respostas não expõem tokens/hashes. Imagem de perfil tem limite de 250 KB e assinatura PNG/JPEG/WebP validada no servidor.

Compartilhar Notas/Checklists internamente não concede acesso ao portal nem remove restrições de cliente/módulo. Participante edita conteúdo autorizado; criador/administrador controlam propriedade, compartilhamento e exclusão. Pastas são próprias por usuário/recurso, com isolamento e versão otimista.

## Links de acesso

Tokens aleatórios são armazenados como hash, não em texto puro. Convite do portal é de uso único e tem validade de sete dias. Link direto sem senha é revogável e dura 30 dias; áreas sensíveis exigem sessão com senha. Não registrar URLs com tokens em logs, capturas públicas ou documentação.

## Segredos e arquivos

Guardar segredos apenas no ambiente do servidor. Nunca expor chaves em variáveis VITE, que são públicas no bundle. Preservar VAULT_MASTER_KEY em backup seguro separado: perdê-la impede recuperar valores cifrados do cofre.

Downloads devem conferir autorização e vínculo com o registro ou snapshot. Não confiar em nome ou MIME fornecido pelo navegador como única regra de proteção. Seguir limites e validações do endpoint.

Não registrar senha, token ou valor do cofre na auditoria. Dados de teste e demonstração devem ser identificados e evitar destinatários reais. Se um segredo for exposto, revogar/rotacionar e avaliar sessões e links afetados.

Origem das operações com cookie, CORS e limites de frequência são controles do servidor; não removê-los para contornar erro de desenvolvimento.



## Senha provisória — continuação de 14/11

Definição pela agência força troca por senha diferente. Enquanto pendente, identidade mínima e áreas vazias são projetadas; rotas de conteúdo/mutação recebem428. Confirmar senha atual continua obrigatório. Encerrar sessões pelo gestor não revoga links diretos: há ação distinta para isso e a confirmação explica o efeito. Opção remember=false gera cookie de sessão e validade de servidor de um dia; true usa sete dias.

## Identidades adicionais e documentos — 14/11

Cada pessoa adicional tem sessão, senha, áreas e anotações privadas próprias. Áreas efetivas são intersectadas com as do painel principal; desativar a raiz bloqueia todas. Editar/desativar pessoa revoga suas sessões e convites pendentes. A gestão exige clientData, acesso ao cliente, escrita e versão. Histórico identifica a pessoa sem registrar senha/token. Notas antigas são vinculadas ao principal na migração.

PDF de contrato exige vínculo do anexo ao próprio registro, MIME PDF e assinatura inicial `%PDF-`; essas verificações não substituem análise antivírus. Download do portal exige sessão autorizada, área serviços, mesmo cliente e status elegível. Rascunhos são ocultos. Assinatura externa não é simulada. Detalhes em pessoas/onboarding/comercial (histórico no workspace de origem; conferir código atual).

## Assinaturas e documentos imutáveis

Uma solicitação de assinatura congela o conteúdo apresentado; o servidor recusa edições concorrentes do documento e verifica o hash recebido no aceite. Assinaturas são únicas por solicitação/parte, com requestId para repetição de envio. Agência exige sessão do signatário indicado; cliente usa token bearer e dados declarados. Essa modalidade não comprova a identidade por e-mail/código e não deve ser descrita como certificada. A interface informa essa característica antes do aceite. Solicitação com exigência de código configurada é recusada até integração disponível, sem downgrade silencioso. Cancelamento invalida o link e preserva evidências. Conteúdo assinado deve ser alterado por novo documento, não sobrescrito.
# Delegação de acesso do portal

Gestão de pessoas exige sessão por senha e área Acessos efetiva (interseção entre titular e pessoa). O cliente não pode elevar privilégios, alterar o titular, a si mesmo, outra organização ou pessoa de escopo superior. Mutação bloqueia a conta titular durante a transação e verifica versão do alvo.

Remoção lógica conserva IDs de autoria para não transformar notas privadas em conteúdo sem dono. Conta fica desativada, senha removida, e-mail liberado por anonimização técnica e convites/links/sessões revogados. Convite expira em sete dias, é de uso único e só seu hash permanece no banco. Não incluir URL/token em logs ou relatórios.

## Sessão e segundo fator (03/12/2026)

O segundo passo informa que a senha está correta, como em qualquer login em duas etapas; o limite de tentativas do login continua valendo. Sem "manter conectado", a sessão vence em 12 h no servidor.

## Aplicativo instalado (03/12/2026)

O service worker trata apenas a abertura de páginas, não intercepta `/api` e guarda somente `offline.html`: telas, respostas e dados de clientes não ficam no aparelho. A instalação não é oferecida no portal do cliente nem em páginas públicas. A sessão segue as regras do login.


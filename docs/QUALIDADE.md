# Qualidade e contribuição

## Antes da alteração

Localizar o fluxo, contratos, capacidades e componente existente. Definir o aceite e o efeito sobre banco, portal e integrações. Planejamento e implementação devem ter entrada no PROGRESS.MD.

## Verificação

npm run check:package confere artefatos privados e alguns padrões de segredo; não substitui revisão. npm run build compila TypeScript e Vite. npm test roda a suíte Node; integração exige PostgreSQL separado com nome terminado em _test e pode apagar seu schema. CI já provisiona esse banco descartável.

Para alteração de regra, criar regressão significativa. Para interface, conferir fluxo preenchido, erro, permissão, teclado e mobile. Para API, verificar leitura/escrita sem permissão, versão antiga, dupla submissão e efeitos cruzados. Para Google, usar teste controlado em conta autorizada; não simular retorno como sucesso real.

## Pull requests

Descrever problema, comportamento resultante, arquivos de domínio e como foi validado. Informar limites e pendências materiais. Incluir migrations e documentação na mesma entrega. Evitar diffs de formatação geral, credenciais, arquivos de build e dados de clientes.

Ao concluir, registrar data, item de planejamento, mudança, validação efetivamente executada, resultado, pendências e responsável no PROGRESS.MD. Não copiar resultados de testes de uma versão anterior como se fossem atuais.

# Padrões de desenvolvimento

## Organização

| Caminho | Responsabilidade |
|---|---|
| app/src/pages | Telas e composição de fluxos |
| app/src/components | Componentes e interações reutilizáveis |
| app/src/lib | Cliente de API e utilitários |
| app/src/*.css | Tokens e estilos globais ou de áreas |
| server | Rotas, autorização, validação e regras de negócio |
| shared | Catálogo, permissões e utilitários compartilhados |
| tests | Testes automatizados do servidor |
| scripts | Configuração, backup, restauração e testes |
| docs/GUIDELINES_INTERFACE.md | Componentes e interação |
| docs | Guias, contratos e evidências |

Frontend usa TypeScript/TSX; backend e shared usam JavaScript ESM. Manter imports ESM e as convenções do arquivo alterado. Não há formatador único definido no pacote: evitar reformatação ampla sem necessidade.

## Como implementar

1. Identificar recurso, campos, relações e permissões no catálogo e servidor.
2. Reutilizar o componente existente para o mesmo comportamento.
3. Implementar validação e autorização no servidor antes de depender da interface.
4. Tratar carregamento, vazio, erro, sucesso e conflito de edição.
5. Verificar o fluxo completo e atualizar documentação pertinente.

Usar o cliente `api()` e `json()` de `app/src/lib/api.ts` para chamadas usuais; ele inclui cookies e rejeita respostas que não sejam JSON. Downloads e mídia seguem seus contratos próprios.

Não guardar registros de negócio apenas em estado local ou localStorage quando o fluxo exige persistência compartilhada. O estado React controla a interação; o servidor confirma a gravação. Efeitos precisam limpar timers, listeners e recursos de mídia.

Evitar duplicar enums de status e regras do catálogo em vários componentes. Não introduzir dependências ou estruturas novas sem benefício concreto. Preservar dados existentes e contratos durante mudanças.



Toda implementação originada de planejamento deve atualizar PROGRESS.MD e o guia pertinente no mesmo conjunto de alterações.

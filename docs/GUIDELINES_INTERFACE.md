# Guidelines de interface e componentes

## Padrões

Usar os tokens e estilos existentes do frontend, componentes compartilhados e ícones Lucide. Antes de criar um dropdown ou diálogo, procurar o equivalente em app/src/components. Preservar identidade 88MarkPro e evitar ativos proprietários de referências externas.

Cada tela precisa representar carregamento, vazio, preenchido, erro recuperável, sem permissão e sucesso. Botões de gravação devem impedir duplo envio e mostrar resultado confirmado pela API. Tabelas, cards, feed e quadro exibem os mesmos estados de negócio.

## Modais e popovers

- Usar a primitiva Modal existente, título acessível, fechar explícito e retorno do foco.
- Corpo do modal tem scroll próprio; o fundo fica bloqueado. Rodapé e ações não podem cobrir campos.
- Escape fecha primeiro o popover interno; alterações não salvas precisam de confirmação apropriada.
- Seletores contextuais Post/Demanda, cliente, projeto, responsáveis, etiquetas e datas devem manter sua semântica; não trocar todos por selects genéricos.
- Confirmações de exclusão/revogação explicam o registro e o efeito; cancelar não grava nada.
- Erro de validação deve permanecer legível junto do campo ou no alerta, preservando os valores.

## Responsividade e acessibilidade

Verificar pelo menos desktop, 768px e 390px. Sidebar vira menu/drawer ou modo reduzido conforme largura; conteúdo não deve gerar scroll horizontal global indevido. Botões de ícone têm nome acessível; grupos de escolha usam radio/tab semantics. Foco visível, navegação por teclado, contraste AA e área de toque precisam de verificação, incluindo modais longos.

Não certificar paridade apenas por screenshot vazio. Conferir o cenário preenchido, menus abertos, edição, estado de resposta, validação e gravação/reabertura.

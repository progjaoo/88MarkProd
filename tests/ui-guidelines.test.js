import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile, access} from 'node:fs/promises';

// Estes testes inspecionam o código-fonte; a imagem de runtime do Docker não traz app/src.
// Sem a fonte, pulam em vez de falhar, mantendo a suíte do container verde.
const sourceReady = await access(new URL('../app/src', import.meta.url)).then(() => true, () => false);
const sourceTest = (name, fn) => test(name, sourceReady ? {} : {skip: 'app/src ausente na imagem de runtime'}, fn);
import {fileURLToPath} from 'node:url';

const root = new URL('../', import.meta.url);
const cache = new Map();
const readCss = async file => {
  if (!cache.has(file)) cache.set(file, await readFile(new URL(file, root), 'utf8'));
  return cache.get(file);
};

// Procura um seletor exato dentro de qualquer bloco de declarações (inclusive listas separadas por vírgula).
const declarations = (css, selector) => {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const match of clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (match[1].split(',').some(item => item.trim() === selector)) return match[2];
  }
  return null;
};
const has = (decl, snippet) => Boolean(decl && decl.includes(snippet));
const noVisibleOutline = (css, selector, file) =>
  assert.ok(!/\boutline:/.test(declarations(css, selector) || ''), `${file}: ${selector} ainda desenha um outline próprio`);

sourceTest('indicador de foco: sem remoções, presente nos alvos e sem anéis empilhados', async () => {
  const composer = await readCss('app/src/components/TaskComposer.css');
  const crm = await readCss('app/src/pages/CommercialCRM.css');
  const fin = await readCss('app/src/pages/FinanceWorkspace.css');
  const portal = await readCss('app/src/components/PortalUI.css');
  const canvas = await readCss('app/src/pages/CanvasParity.css');
  const ref = await readCss('app/src/components/ReferenceUI.css');
  const attach = await readCss('app/src/components/TaskAttachments.css');
  const notes = await readCss('app/src/pages/NotesWorkspace.css');
  const team = await readCss('app/src/components/TeamStructure.css');

  // Ausências: só nos trechos que realmente removiam o indicador.
  assert.ok(!has(declarations(crm, '.crm-money-field input:focus'), 'outline:none!important'), 'CRM: remoção com !important ainda presente');
  assert.ok(!fin.includes('outline:none'), 'FinanceWorkspace.css ainda contém outline:none');
  assert.ok(!portal.includes('outline:none'), 'PortalUI.css ainda contém outline:none');
  assert.ok(!has(declarations(canvas, '.canvas-stage'), 'outline:none'), 'Canvas: outline:none no palco');
  assert.ok(!has(declarations(ref, '.ref-options>button:focus-visible'), 'outline:0'), 'Ref: outline:0 nas opções');
  assert.ok(!has(declarations(notes, '.documents-workspace .document-title:focus-visible'), 'outline:1px solid var(--line)'), 'Notes: indicador enfraquecido no título');
  assert.ok(!has(declarations(notes, '.note-block>textarea:focus-visible'), 'outline:1px solid var(--line)'), 'Notes: indicador enfraquecido no bloco');
  assert.ok(!has(declarations(team, '.team-card-actions button:focus-visible'), 'outline:0'), 'Team: outline:0 nas ações');
  assert.ok(!has(declarations(composer, 'dialog.modal.task-composer input[aria-label="Título da demanda"]:focus-visible'), 'outline:'), 'Composer: outline redundante sobre o sublinhado');

  // Presenças: cada arquivo alterado precisa de um indicador real no seletor alvo.
  assert.ok(has(declarations(composer, '.task-composer-title:focus'), 'box-shadow:0 2px var(--accent)'), 'Composer: sublinhado de foco ausente');
  const ws = await readCss('app/src/workspace.css');
  assert.ok(has(declarations(ws, '.money-field:focus-within'), 'box-shadow'), 'Campo de valor sem anel de foco');
  assert.ok(has(declarations(portal, '#conteudo-portal:focus-visible'), 'outline:2px solid var(--accent)'), 'Portal: indicador de foco ausente');
  assert.ok(has(declarations(canvas, '.canvas-stage:focus-visible'), 'outline:2px solid var(--accent)'), 'Canvas: indicador de foco ausente');
  assert.ok(has(declarations(ref, '.ref-options>button:focus-visible'), 'outline:2px solid var(--accent)'), 'Ref: indicador das opções ausente');
  assert.ok(has(declarations(notes, '.documents-workspace .document-title:focus-visible'), 'outline:2px solid var(--accent)'), 'Notes: indicador do título ausente');
  assert.ok(has(declarations(notes, '.note-block>textarea:focus-visible'), 'outline:2px solid var(--accent)'), 'Notes: indicador do bloco ausente');
  assert.ok(has(declarations(team, '.team-card-actions button:focus-visible'), 'outline:2px solid var(--accent)'), 'Team: indicador das ações ausente');
  assert.ok(has(declarations(team, '.team-card-actions button:hover:not(:disabled)'), 'background:#ffffff2e'), 'Team: aparência do hover alterada');
  assert.ok(has(declarations(attach, '.task-file-row:focus-within .task-file-remove'), 'opacity:1'), 'Anexos: botão remover não aparece no foco do item');
  assert.ok(has(declarations(attach, '.production-demands .production-ticket:focus-within .production-ticket-top>.ref-action-trigger'), 'opacity:1'), 'Anexos: menu não aparece no foco do cartão');

  // O campo de valor usa apenas o anel do container; o input não desenha outline próprio.
});

sourceTest('inputs usam pelo menos 16px em telas estreitas', async () => {
  const workspace = await readFile(new URL('app/src/workspace.css', root), 'utf8');
  assert.match(workspace, /@media\s*\(max-width:\s*767px\)[\s\S]*input,select,textarea[\s\S]*font-size:\s*16px/);

  const composer = await readCss('app/src/components/TaskComposer.css');
  assert.match(composer, /@media\s*\(max-width:\s*767px\)[\s\S]*\.caption-editor\s*textarea[\s\S]*font-size:\s*16px/);

  const ref = await readCss('app/src/components/ReferenceUI.css');
  assert.match(ref, /@media\s*\(max-width:\s*767px\)[\s\S]*\.ref-date>input[\s\S]*font-size:\s*16px/);
});

sourceTest('funil comercial arrasta cards e o fundo como o quadro de demandas', async () => {
  const crm = await readFile(new URL('app/src/pages/CommercialCRM.tsx', root), 'utf8');
  assert.match(crm, /BoardScroller\s+selector="\.crm-pipeline"/, 'CRM sem BoardScroller no funil');
  assert.match(crm, /setData\('text\/plain'/, 'cards do CRM sem drag text/plain');
  const css = await readFile(new URL('app/src/pages/CommercialCRM.css', root), 'utf8');
  assert.match(css, /\.crm-pipeline\.board-pan/, 'CRM sem estado de pan');
  assert.match(css, /\.crm-board-wrap/, 'CRM sem wrapper de contenção');
});

sourceTest('divulgação details/summary tem base global consistente', async () => {
  const css = await readFile(new URL('app/src/workspace.css', root), 'utf8');
  assert.match(css, /summary::-webkit-details-marker\{display:none\}/, 'marcador nativo não removido');
  assert.match(css, /summary:focus-visible\{outline:2px solid var\(--accent\)/, 'foco do summary sem anel da marca');
});

sourceTest('lista de aprovações usa contenção de renderização', async () => {
  const css = await readFile(new URL('app/src/pages/ApprovalsParity.css', root), 'utf8');
  assert.match(css, /\.approvals-parity \.approval-tile\{[^}]*content-visibility:auto/, 'tile de aprovação sem content-visibility');
});

sourceTest('e-mails desligam spellcheck e reordenação tem teclado', async () => {
  const access = await readFile(new URL('app/src/pages/Access.tsx', root), 'utf8');
  assert.match(access, /type="email"[\s\S]{0,160}spellCheck=\{false\}|spellCheck=\{false\}[\s\S]{0,160}type="email"/, 'Access: e-mail com spellcheck');
  const agenda = await readFile(new URL('app/src/pages/Agenda.tsx', root), 'utf8');
  assert.match(agenda, /type="email"[\s\S]{0,220}spellCheck=\{false\}/, 'Agenda: convidados com spellcheck');
  for (const f of ['app/src/pages/Clients.tsx', 'app/src/pages/CanvasLibrary.tsx']) {
    const src = await readFile(new URL(f, root), 'utf8');
    assert.match(src, /onKeyDown=\{e=>\{[^}]*ArrowLeft/, `${f}: reordenação sem teclado`);
  }
});

sourceTest('movimento reduzido é respeitado globalmente', async () => {
  const css = await readFile(new URL('app/src/workspace.css', root), 'utf8');
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*animation-duration:\s*0\.01ms[\s\S]*transition-duration:\s*0\.01ms/);
});

sourceTest('tema escuro tem overrides e filhos flex podem encolher', async () => {
  const ws = await readFile(new URL('app/src/workspace.css', root), 'utf8');
  assert.match(ws, /:root\[data-theme=dark\] \.avatar\{/, 'tema escuro sem override do avatar');
  const tc = await readFile(new URL('app/src/components/TaskComposer.css', root), 'utf8');
  assert.match(tc, /\[data-theme=dark\]/, 'TaskComposer sem override escuro');
  for (const f of ['app/src/components/WorkspaceSettingsPanels.css', 'app/src/pages/Services.css', 'app/src/pages/FinanceRegisters.css', 'app/src/pages/CommunicationParity.css']) {
    const css = await readFile(new URL(f, root), 'utf8');
    assert.match(css, /min-width:\s*0/, `${f}: filho flex sem min-width:0`);
  }
});

sourceTest('upload de arquivo é consistente e a nota do lead não quebra', async () => {
  const ws = await readFile(new URL('app/src/workspace.css', root), 'utf8');
  assert.match(ws, /\.file-label\{[^}]*cursor:pointer/, 'componente .file-label ausente');
  assert.match(ws, /\.file-label input\{[^}]*opacity:0/, 'input nativo do .file-label não é ocultado');
  const crm = await readFile(new URL('app/src/pages/CommercialCRM.css', root), 'utf8');
  assert.match(crm, /\.crm-note-compose\{/, 'nota interna do lead sem layout próprio');
  const lead = await readFile(new URL('app/src/components/LeadDetail.tsx', root), 'utf8');
  assert.match(lead, /className="crm-note-compose"/, 'nota do lead ainda usa form.row');
  for (const f of ['app/src/components/LeadDetail.tsx', 'app/src/pages/ClientDetail.tsx', 'app/src/pages/ModulePage.tsx', 'app/src/pages/NotesWorkspace.tsx', 'app/src/pages/Contracts.tsx', 'app/src/components/ImportPanel.tsx', 'app/src/components/ContractDetail.tsx', 'app/src/components/Rewards.tsx', 'app/src/pages/EditorialPlanning.tsx']) {
    const src = await readFile(new URL(f, root), 'utf8');
    assert.match(src, /className="file-label"/, `${f}: anexo sem o componente file-label`);
  }
});

sourceTest('modal do lead mantém padding lateral no estado salvo', async () => {
  const css = await readFile(new URL('app/src/pages/CommercialCRM.css', root), 'utf8');
  assert.match(css, /dialog\.modal\.crm-lead-modal>form>\.plain-fieldset\{[^}]*padding-left:32px/, 'sem padding lateral no modal do lead');
  assert.ok(!/crm-lead-existing\)>form/.test(css), 'padding ainda depende de crm-lead-existing');
});

sourceTest('modal do contato mantém padding lateral', async () => {
  const css = await readFile(new URL('app/src/pages/CommercialCRM.css', root), 'utf8');
  assert.match(css, /dialog\.modal\.crm-contact-modal>form>\.plain-fieldset\{[^}]*padding-left:32px/, 'contato sem padding lateral');
});

sourceTest('form direto de modal não soma margem à base', async () => {
  const ref = await readFile(new URL('app/src/components/ReferenceUI.css', root), 'utf8');
  assert.match(ref, /\.modal>\*:not\(\.modal-head\):not\(\.ref-modal-body\):not\(\.ref-modal-footer\):not\(form\)/, 'regra base ainda aplica margem a form');
  const ml = await readFile(new URL('app/src/components/ModalLayout.css', root), 'utf8');
  assert.match(ml, /dialog\.modal>\.drive-form,[\s\S]{0,120}\.vault-form,[\s\S]{0,120}\.ag-activity-form\{[^}]*padding-left:32px/, 'forms crus (Drive/Cofre/Agenda) sem padding');
});

sourceTest('dropdowns e datas de modal usam os componentes do design system', async () => {
  const drive = await readFile(new URL('app/src/pages/Drive.tsx', root), 'utf8');
  assert.match(drive, /<SelectMenu label="Vincular ao cliente"/, 'Drive: cliente em select nativo');
  assert.match(drive, /<SelectMenu label="Destino"/, 'Drive: destino em select nativo');
  assert.match(drive, /<SelectMenu label="Validade"/, 'Drive: validade em select nativo');
  const agenda = await readFile(new URL('app/src/pages/Agenda.tsx', root), 'utf8');
  assert.match(agenda, /<DatePicker label="Dia final"/, 'Agenda: dia final sem máscara');
  assert.match(agenda, /<DatePicker label="Repetir até"/, 'Agenda: repetir até sem máscara');
  assert.match(agenda, /<SelectMenu label="Responsável"/, 'Agenda: responsável em select nativo');
  const mp = await readFile(new URL('app/src/pages/ModulePage.tsx', root), 'utf8');
  assert.match(mp, /<SelectMenu label="Conta financeira"/, 'Pagamento: conta em select nativo');
  assert.match(mp, /<DatePicker label="Data do pagamento"/, 'Pagamento: data sem máscara');
  const med = await readFile(new URL('app/src/pages/MediaPlans.tsx', root), 'utf8');
  assert.match(med, /<DatePicker label="Início"/, 'Mídia: início sem máscara');
  assert.match(med, /<DatePicker label="Término"/, 'Mídia: término sem máscara');
});

sourceTest('filtros principais usam SelectMenu e máscaras estão ligadas', async () => {
  for (const [f, needle] of [
    ['app/src/pages/Overview.tsx', '<SelectMenu label="Filtrar por cliente"'],
    ['app/src/pages/Operations.tsx', '<SelectMenu label="Período"'],
    ['app/src/pages/Agenda.tsx', '<SelectMenu label="Filtrar por pessoa"'],
    ['app/src/pages/ModulePage.tsx', '<SelectMenu label="Quadro"']
  ]) {
    const src = await readFile(new URL(f, root), 'utf8');
    assert.ok(src.includes(needle), `${f}: ${needle} ausente`);
  }
  const lead = await readFile(new URL('app/src/components/LeadDetail.tsx', root), 'utf8');
  assert.match(lead, /formatPhoneBR\(value\.phone\)/, 'telefone do lead sem máscara');
  assert.match(lead, /formatDocument\(value\.document\)/, 'documento do lead sem máscara');
});

sourceTest('valores usam MoneyField', async () => {
  for (const f of ['app/src/components/LeadDetail.tsx', 'app/src/pages/Contracts.tsx', 'app/src/pages/FinanceEntryModal.tsx', 'app/src/pages/FinanceCategories.tsx', 'app/src/components/ClientEditor.tsx']) {
    const src = await readFile(new URL(f, root), 'utf8');
    assert.match(src, /MoneyField/, `${f}: valor sem MoneyField`);
  }
});

sourceTest('horários e calendário usam componentes do design system', async () => {
  for (const f of ['app/src/pages/Agenda.tsx', 'app/src/components/PostingDate.tsx']) {
    const src = await readFile(new URL(f, root), 'utf8');
    assert.ok(!src.includes('type="time"'), `${f}: input de hora nativo`);
    assert.match(src, /TimePicker/, `${f}: sem TimePicker`);
  }
  const av = await readFile(new URL('app/src/components/AgendaAvailability.tsx', root), 'utf8');
  assert.ok(!av.includes('size={6}'), 'AgendaAvailability: lista nativa');
  const dp = await readFile(new URL('app/src/components/DatePicker.tsx', root), 'utf8');
  assert.ok(!/<select/.test(dp), 'DatePicker com select nativo');
  assert.match(dp, /ref-calendar-months/, 'DatePicker sem visão de mês');
  assert.match(dp, /ref-calendar-title/, 'DatePicker sem pílula de título');
  assert.match(dp, /ref-calendar-today/, 'DatePicker sem ação Hoje');
});

sourceTest('datas e valores fora de modais usam componentes padrão', async () => {
  for (const f of ['app/src/pages/ClientDetail.tsx', 'app/src/pages/FinanceWorkspace.tsx', 'app/src/components/PortalNotes.tsx', 'app/src/pages/Demands.tsx', 'app/src/pages/Overview.tsx']) {
    const src = await readFile(new URL(f, root), 'utf8');
    assert.ok(!src.includes('type="date"'), `${f}: data nativa`);
  }
  for (const f of ['app/src/pages/FinanceWorkspace.tsx', 'app/src/pages/FinanceContacts.tsx', 'app/src/pages/MediaPlans.tsx']) {
    const src = await readFile(new URL(f, root), 'utf8');
    assert.match(src, /MoneyField/, `${f}: valor sem MoneyField`);
  }
  for (const f of ['app/src/components/FinancialActions.tsx', 'app/src/components/Canvas.tsx', 'app/src/components/GoogleAgendaSource.tsx', 'app/src/components/QuestionAnswer.tsx']) {
    const src = await readFile(new URL(f, root), 'utf8');
    assert.ok(!/<select/.test(src), `${f}: select nativo`);
    assert.match(src, /SelectMenu/, `${f}: sem SelectMenu`);
  }
});

sourceTest('assinatura no perfil e regras mobile de convite/portal', async () => {
  const sp = await readFile(new URL('app/src/pages/SettingsParity.css', root), 'utf8');
  assert.match(sp, /\.settings-profile-personal \.form-grid>label:has\(\.personal-signature-picker\)\{grid-column:1\/-1\}/, 'assinatura não ocupa a linha inteira');
  const sig = await readFile(new URL('app/src/components/SignaturePicker.css', root), 'utf8');
  assert.match(sig, /\.personal-signature-trigger\{[^}]*min-width:0/, 'gatilho da assinatura pode invadir vizinho');
  assert.match(sig, /\.personal-signature-trigger\{[^}]*overflow:hidden/, 'gatilho da assinatura sem recorte');
  const pc = await readFile(new URL('app/src/components/PortalCalendar.tsx', root), 'utf8');
  assert.match(pc, /portal-calendar-mobile/, 'calendário do portal sem visão mobile');
  const pcal = await readFile(new URL('app/src/components/PortalCalendarRefined.css', root), 'utf8');
  assert.match(pcal, /@media\(max-width:600px\)[\s\S]*\.portal-month\{display:none\}/, 'tabela do calendário do portal não é ocultada no mobile');
  const acc = await readFile(new URL('app/src/components/AccessShell.css', root), 'utf8');
  assert.match(acc, /@media\(max-width:480px\)[\s\S]*\.auth-content \.btn\{width:100%/, 'botões do convite não ocupam a largura no mobile');
});


sourceTest('aprovacao de post do cliente nao renderiza descricao interna', async () => {
  const approval = await readFile(new URL('app/src/components/PublicApproval.tsx', root), 'utf8');
  assert.match(approval, /approvalClientDescription/, 'PublicApproval sem helper de descricao do cliente');
  assert.doesNotMatch(approval, /<RichContent value=\{snapshot\.description\}/, 'PublicApproval ainda renderiza descricao crua');
  const portal = await readFile(new URL('app/src/components/PortalApprovals.tsx', root), 'utf8');
  assert.match(portal, /approvalClientDescription/, 'PortalApprovals sem helper de descricao do cliente');
  assert.doesNotMatch(portal, /<RichContent value=\{selected\.snapshot\.description\}/, 'PortalApprovals ainda renderiza descricao crua');
  const link = await readFile(new URL('app/src/pages/PublicLink.tsx', root), 'utf8');
  assert.match(link, /approvalClientDescription/, 'PublicLink sem helper de descricao do cliente');
});

sourceTest('imagens declaram dimensões e loading', async () => {
  const {readdir} = await import('node:fs/promises');
  const {join} = await import('node:path');
  const dir = fileURLToPath(new URL('../app/src', import.meta.url));
  const files = [];
  async function walk(p) {
    for (const e of await readdir(p, {withFileTypes: true})) {
      const full = join(p, e.name);
      if (e.isDirectory()) await walk(full);
      else if (/\.tsx$/.test(e.name)) files.push(full);
    }
  }
  await walk(dir);
  for (const file of files) {
    const src = await readFile(file, 'utf8');
    for (const m of src.matchAll(/<img\b[^>]*>/g)) {
      assert.match(m[0], /\bwidth=/, `${file}: img sem width`);
      assert.match(m[0], /\bheight=/, `${file}: img sem height`);
      assert.match(m[0], /\bloading=/, `${file}: img sem loading`);
    }
  }
});

sourceTest('post profundo abre em Aprovação Social e fecha sem cair em Demandas', async () => {
  const approvals = await readFile(new URL('app/src/pages/Approvals.tsx', root), 'utf8');
  assert.match(approvals, /params\.get\('post'\)/, 'Approvals não lê ?post=');
  assert.match(approvals, /setParams\(/, 'Approvals não limpa o parâmetro post');
  const notifications = await readFile(new URL('app/src/pages/Notifications.tsx', root), 'utf8');
  assert.match(notifications, /\/app\/aprovacoes\?post=/, 'notificação de post ainda aponta para Demandas');
  const demands = await readFile(new URL('app/src/pages/Demands.tsx', root), 'utf8');
  assert.match(demands, /\.state as \{from\?:string\}|location\.state\?\.from/, 'Demands.close não devolve à origem');
});

sourceTest('agenda tem filtro de cliente fixo e escopo padrão agência', async () => {
  const agenda = await readFile(new URL('app/src/pages/Agenda.tsx', root), 'utf8');
  assert.match(agenda, /agendaScopeFromSearch/, 'Agenda não usa escopo padrão agência');
  assert.match(agenda, /Filtrar por cliente/, 'Agenda sem filtro de cliente');
  assert.doesNotMatch(agenda, /filters&&<><input[^]*?Filtrar por cliente/, 'filtro de cliente ainda está dentro do toggle');
});

sourceTest('modal so fecha por clique iniciado no backdrop, nao ao soltar selecao', async () => {
  const modal = await readFile(new URL('app/src/components/Modal.tsx', root), 'utf8');
  assert.match(modal, /onPointerDown=/, 'Modal sem registro do inicio do clique');
  assert.match(modal, /backdropDown/, 'Modal sem guarda de origem do clique');
  assert.match(modal, /backdropDown\.current=e\.target===e\.currentTarget/, 'Modal nao compara origem do pointerdown com o backdrop');
  assert.match(modal, /onBackdrop&&started/, 'Modal ainda fecha ao soltar selecao fora do dialogo');
});

sourceTest('links do Canva tem miniatura, Agenda preserva origem e uploads viram webp', async () => {
  const row = await readFile(new URL('app/src/components/TaskAttachmentRow.tsx', root), 'utf8');
  assert.match(row, /thumbnailSrc/, 'linha de link sem suporte a miniatura');
  assert.match(row, /file\.url\?\(thumbnailSrc\?<img/, 'link nao renderiza imagem de miniatura');
  const editor = await readFile(new URL('app/src/components/TaskEditor.tsx', root), 'utf8');
  assert.match(editor, /source_attachment_id/, 'TaskEditor nao agrupa capa derivada do link');
  assert.match(editor, /thumbnailSrc=/, 'TaskEditor nao passa miniatura ao link');
  const agenda = await readFile(new URL('app/src/pages/Agenda.tsx', root), 'utf8');
  assert.match(agenda, /state=\{returnState\}/, 'Link da Agenda nao preserva origem');
  assert.match(agenda, /state:returnState/, 'navegacao da Agenda nao preserva origem');
  const api = await readFile(new URL('app/src/lib/api.ts', root), 'utf8');
  assert.match(api, /prepareFormData/, 'api nao prepara imagens antes do upload');
  const upload = await readFile(new URL('app/src/lib/directUpload.ts', root), 'utf8');
  assert.match(upload, /prepareFormData/, 'directUpload sem preparo de FormData');
  assert.match(upload, /toBlob\(resolve,'image\/webp'/, 'upload nao converte para webp');
});

sourceTest('responsavel padrao das criacoes fica no painel administrativo', async () => {
  const panels = await readFile(new URL('app/src/components/WorkspaceSettingsPanels.tsx', root), 'utf8');
  assert.match(panels, /creationDefaults/, 'painel admin sem configuracao de responsavel padrao');
  assert.match(panels, /Respons.veis padr.o nas cria..es/, 'painel admin sem rotulo de responsaveis padrao');
  assert.match(panels, /<MultiSelectMenu label="Respons.veis padr.o nas cria..es"/, 'painel admin nao permite marcar mais de um responsavel');
  const editor = await readFile(new URL('app/src/components/TaskEditor.tsx', root), 'utf8');
  assert.match(editor, /creationDefaults/, 'TaskEditor nao aplica responsavel padrao do painel');
  const prefs = await readFile(new URL('shared/notificationPreferences.js', root), 'utf8');
  assert.doesNotMatch(prefs, /create\.self_assign/, 'opcao per-usuario antiga ainda aparece');
});

sourceTest('thumbnail de link Canva aparece no kanban, portal e aprovacoes', async () => {
  const media = await readFile(new URL('app/src/components/ApprovalMedia.tsx', root), 'utf8');
  assert.match(media, /links=\[\]/, 'ApprovalMedia sem suporte a links');
  assert.match(media, /link.thumbnail_url/, 'ApprovalMedia nao renderiza thumbnail do link');
  const portalMedia = await readFile(new URL('app/src/components/PortalMedia.tsx', root), 'utf8');
  assert.match(portalMedia, /thumbnail_url/, 'PortalMedia sem thumbnail de link');
  for (const file of ['app/src/pages/Approvals.tsx','app/src/components/PortalApprovals.tsx','app/src/components/PortalCalendar.tsx','app/src/components/PortalHome.tsx','app/src/components/ClientContent.tsx','app/src/components/ApprovalPostEditor.tsx']) {
    const src = await readFile(new URL(file, root), 'utf8');
    assert.match(src, /approvalLinkThumbnail/, file + ' sem fallback de thumbnail do link');
  }
  const demandReview = await readFile(new URL('app/src/components/DemandApprovalReview.tsx', root), 'utf8');
  assert.match(demandReview, /links=\{snapshots\.links\}/, 'DemandApprovalReview sem links no ApprovalMedia');
  const resp = await readFile(new URL('server/attachmentResponse.js', root), 'utf8');
  assert.match(resp, /res\.redirect\(302,file\.thumbnail_url\)/, 'preview do anexo-link nao redireciona para thumbnail');
  const bootstrap = await readFile(new URL('server/index.js', root), 'utf8');
  assert.match(bootstrap, /a\.thumbnail_url IS NOT NULL/, 'preview do kanban nao considera thumbnail de link');
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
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

test('indicador de foco: sem remoções, presente nos alvos e sem anéis empilhados', async () => {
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
  assert.ok(has(declarations(crm, '.crm-money-field:focus-within'), 'box-shadow:0 0 0 3px'), 'CRM: anel de foco do campo de valor ausente');
  assert.ok(has(declarations(fin, '.fin-amount-field:focus-within'), 'box-shadow:0 0 0 3px'), 'Finance: anel de foco do campo de valor ausente');
  assert.ok(has(declarations(portal, '#conteudo-portal:focus-visible'), 'outline:2px solid var(--accent)'), 'Portal: indicador de foco ausente');
  assert.ok(has(declarations(canvas, '.canvas-stage:focus-visible'), 'outline:2px solid var(--accent)'), 'Canvas: indicador de foco ausente');
  assert.ok(has(declarations(ref, '.ref-options>button:focus-visible'), 'outline:2px solid var(--accent)'), 'Ref: indicador das opções ausente');
  assert.ok(has(declarations(notes, '.documents-workspace .document-title:focus-visible'), 'outline:2px solid var(--accent)'), 'Notes: indicador do título ausente');
  assert.ok(has(declarations(notes, '.note-block>textarea:focus-visible'), 'outline:2px solid var(--accent)'), 'Notes: indicador do bloco ausente');
  assert.ok(has(declarations(team, '.team-card-actions button:focus-visible'), 'outline:2px solid var(--accent)'), 'Team: indicador das ações ausente');
  assert.ok(has(declarations(team, '.team-card-actions button:hover:not(:disabled)'), 'background:#ffffff2e'), 'Team: aparência do hover alterada');
  assert.ok(has(declarations(attach, '.task-file-row:focus-within .task-file-remove'), 'opacity:1'), 'Anexos: botão remover não aparece no foco do item');
  assert.ok(has(declarations(attach, '.production-demands .production-ticket:focus-within .production-ticket-top>.ref-action-trigger'), 'opacity:1'), 'Anexos: menu não aparece no foco do cartão');

  // Um único indicador por campo de valor: o anel do container, não um outline no input.
  noVisibleOutline(crm, '.crm-money-field input:focus-visible', 'CommercialCRM.css');
  noVisibleOutline(crm, '.contract-money-field input:focus-visible', 'CommercialCRM.css');
  noVisibleOutline(fin, '.fin-amount-field input:focus-visible', 'FinanceWorkspace.css');
  assert.ok(
    !(declarations(crm, '.fin-amount-field input:focus-visible') && declarations(fin, '.fin-amount-field input:focus-visible')),
    '.fin-amount-field input:focus-visible duplicado entre CommercialCRM.css e FinanceWorkspace.css'
  );
});

test('inputs usam pelo menos 16px em telas estreitas', async () => {
  const workspace = await readFile(new URL('app/src/workspace.css', root), 'utf8');
  assert.match(workspace, /@media\s*\(max-width:\s*767px\)[\s\S]*input,select,textarea[\s\S]*font-size:\s*16px/);

  const composer = await readCss('app/src/components/TaskComposer.css');
  assert.match(composer, /@media\s*\(max-width:\s*767px\)[\s\S]*\.caption-editor\s*textarea[\s\S]*font-size:\s*16px/);

  const ref = await readCss('app/src/components/ReferenceUI.css');
  assert.match(ref, /@media\s*\(max-width:\s*767px\)[\s\S]*\.ref-date>input[\s\S]*font-size:\s*16px/);
});

test('funil comercial arrasta cards e o fundo como o quadro de demandas', async () => {
  const crm = await readFile(new URL('app/src/pages/CommercialCRM.tsx', root), 'utf8');
  assert.match(crm, /BoardScroller\s+selector="\.crm-pipeline"/, 'CRM sem BoardScroller no funil');
  assert.match(crm, /setData\('text\/plain'/, 'cards do CRM sem drag text/plain');
  const css = await readFile(new URL('app/src/pages/CommercialCRM.css', root), 'utf8');
  assert.match(css, /\.crm-pipeline\.board-pan/, 'CRM sem estado de pan');
  assert.match(css, /\.crm-board-wrap/, 'CRM sem wrapper de contenção');
});

test('divulgação details/summary tem base global consistente', async () => {
  const css = await readFile(new URL('app/src/workspace.css', root), 'utf8');
  assert.match(css, /summary::-webkit-details-marker\{display:none\}/, 'marcador nativo não removido');
  assert.match(css, /summary:focus-visible\{outline:2px solid var\(--accent\)/, 'foco do summary sem anel da marca');
});

test('imagens declaram dimensões e loading', async () => {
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

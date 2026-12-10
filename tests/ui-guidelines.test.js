import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const forbidden = [
  ['app/src/components/TaskComposer.css', 'box-shadow:none!important'],
  ['app/src/pages/CommercialCRM.css', 'outline:none!important'],
  ['app/src/pages/FinanceWorkspace.css', 'outline:none'],
  ['app/src/components/PortalUI.css', 'outline:none'],
  ['app/src/pages/CanvasParity.css', 'outline:none'],
  ['app/src/components/ReferenceUI.css', 'outline:0'],
  ['app/src/pages/NotesWorkspace.css', 'outline:1px solid var(--line)'],
  ['app/src/components/TeamStructure.css', 'outline:0']
];

test('não remove o indicador de foco sem substituto visível', async () => {
  for (const [file, snippet] of forbidden) {
    const css = await readFile(new URL(file, root), 'utf8');
    assert.ok(!css.includes(snippet), `${file} ainda contém ${snippet}`);
  }
});

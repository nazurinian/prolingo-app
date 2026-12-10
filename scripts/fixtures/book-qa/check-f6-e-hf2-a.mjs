import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

export async function checkDraftClosure({ evaluate, wait, call }) {
  const seed = await evaluate(`(async () => {
    const b = fixtureBook();
    const doc = fixtureProps('[data-text-structured-player]', 'documentTree');
    const drafts = b.presetDrafts;
    const save = async name => {
      const draft = drafts.open(doc.uid);
      return drafts.publish(drafts.replace(draft, { ...draft.recipe, name, narrator: { text: { split: {
        source:'live', live:{identity:fixtureInventory[0]} } } } }), 'first-save');
    };
    const original = await save('Aku Laa');
    window.hf2a = { b, doc, drafts, save, original };
    return original.packageId;
  })()`);
  const click = async selector => {
    const query = `document.querySelector(${JSON.stringify(selector)})`;
    await wait(`${query} && !${query}.disabled`, selector);
    await evaluate(`${query}.click(); true`);
  };
  const named = async (scope, label) => {
    const query = `[...document.querySelectorAll(${JSON.stringify(scope + ' button')})].find(b => b.textContent.trim() === ${JSON.stringify(label)})`;
    await wait(`${query} && !${query}.disabled`, label);
    await evaluate(`${query}.click(); true`);
  };
  await click('[data-book-qa-sidebar] [data-book-qa-open-studio="workspace"]');
  await click('[data-b7-area-tab="download"]');
  await click('[data-b7-open-download-btn]');
  if (process.argv.includes('--baseline')) await click('[data-b7-lang-toggle="text"] input');
  await click('[data-b7-method-tab="preset"]');
  const open = () => named('[data-b7-preset-download]', 'Edit Preset');
  const editor = '[data-b7-shared-preset-editor]';
  await open();
  await wait(`Boolean(document.querySelector('${editor}'))`, 'preset editor');
  const update = `${editor} [data-b7-preset-save-btn]`;
  if (process.argv.includes('--baseline')) {
    assert.equal(await evaluate(`document.querySelector('${update}').disabled`), false);
    assert.match(await evaluate(`document.querySelector('${editor} header').textContent`), /Keep Draft/u);
    const duplicate = await evaluate(`hf2a.save(' aku laa ').then(row => row, error => error.code)`);
    // The one-draft guard must be released before probing duplicate titles.
    assert.equal(duplicate, 'PRESET_DRAFT_OPEN');
    await named(editor, 'Discard');
    await click('[data-b7-area-tab="tts"]');
    await wait("document.body.textContent.includes('Switch area and discard unsaved download edits')", 'hidden Default flag blocks navigation from Preset');
    assert.equal((await evaluate(`hf2a.save(' aku laa ')`)).name, 'aku laa');
    console.log('Reproduced clean Update enabled, clean editor retains draft, conflicting name accepted, and hidden Default edits trigger the Preset-area leave warning.');
    return;
  }
  assert.equal(await evaluate(`document.querySelector('${update}').disabled`), true);
  await named(editor, 'Close');
  assert.equal(await evaluate('hf2a.drafts.get(hf2a.doc.uid)'), null);
  await open();
  const name = `${editor} input[type=text]`;
  const setName = (selector, value) => evaluate(`setControlValue(document.querySelector(${JSON.stringify(selector)}), ${JSON.stringify(value)}); true`);
  await setName(name, 'Edited');
  await wait(`document.querySelector('${update}').disabled === false`, 'meaningful update enabled');
  await setName(name, 'Aku Laa');
  await wait(`document.querySelector('${update}').disabled === true`, 'edit then revert is clean');
  await named(editor, 'Save As New');
  const popup = '[data-hf2-save-as]';
  await wait(`Boolean(document.querySelector('${popup}'))`, 'separate naming dialog');
  await setName(`${popup} input`, ' aku laa ');
  await named(popup, 'Save New');
  await wait(`document.querySelector('${popup} [role=alert]')?.textContent.includes('already')`, 'collision shown in naming dialog');
  const gallery = new URL('../../../docs/milestones/book/F6/f6-e-hf2-evidence/', import.meta.url);
  await mkdir(gallery, { recursive: true });
  const { data } = await call('Page.captureScreenshot', { format: 'png' });
  await writeFile(new URL('save-as-validation.png', gallery), Buffer.from(data, 'base64'));
  await named(popup, 'Cancel');
  assert.ok(await evaluate(`Boolean(document.querySelector('${editor}'))`));
  await setName(name, 'Edited source draft');
  await named(editor, 'Save As New');
  await setName(`${popup} input`, 'Copy by name');
  await named(popup, 'Save New');
  await wait(`!document.querySelector('${editor}')`, 'publication closes both dialogs');
  const names = await evaluate(`hf2a.b.packages.list(hf2a.doc.uid).map(row => [row.name,row.revision,row.packageId])`);
  assert.deepEqual(names[0], ['Aku Laa', 1, seed]);
  assert.equal(names[1][0], 'Copy by name');
  assert.notEqual(names[1][2], seed);
  await open();
  await named(editor, 'Discard');
  await click('[data-b7-area-tab="tts"]');
  assert.equal(await evaluate("Boolean(document.querySelector('[data-b7-download-editor]'))"), false);
  await click('[data-b7-area-tab="download"]');
  await click('[data-b7-method-tab="default"]');
  await click('[data-b7-lang-toggle="text"] input');
  await click('[data-b7-method-tab="preset"]');
  await open();
  await named(editor, 'Discard');
  await click('[data-b7-area-tab="tts"]');
  await click('[data-b7-area-tab="download"]');
  await click('[data-b7-method-tab="default"]');
  assert.ok(await evaluate(`document.querySelector('[data-b7-lang-toggle="text"] input').checked`));
  await click('[data-b7-area-tab="tts"]');
  await wait("document.body.textContent.includes('Discard unsaved Default batch edits')", 'genuine Default edits are named');
  await named('[data-book-qa-audio-studio]', 'Discard & Continue');
  await click('[data-b7-area-tab="download"]');
  assert.equal(await evaluate(`document.querySelector('[data-b7-lang-toggle="text"] input').checked`), false);
  const commands = await evaluate(`(async () => {
    const { b, doc, drafts, original } = hf2a;
    const mutate = (action, source, recipe) => b.presetAudio.mutate({ workspaceUid: doc.uid, action, packageId: source.packageId,
      expectedRecipeRevision: source.revision, expectedRevision: b.session.getState().revision, recipe });
    const dup = async source => {
      const packageId = crypto.randomUUID();
      const result = await mutate('duplicate', source, { packageId });
      if (!result.ok) throw Error(result.error.message);
      return b.packages.list(doc.uid).find(row => row.packageId === packageId);
    };
    const first = await dup(original), second = await dup(original), nested = await dup(first);
    const before = b.session.getState().revision;
    const unchanged = await mutate('rename', original, { name: 'Aku Laa' });
    const noRevision = b.session.getState().revision === before;
    const conflict = await mutate('rename', second, { name: ' aku laa ' });
    const draft = drafts.open(doc.uid, original.packageId);
    const noop = await drafts.publish(draft, 'update').then(() => null, error => error.code);
    drafts.discard(draft);
    return [first.name, second.name, nested.name, unchanged.error?.code, noRevision, conflict.error?.code, noop];
  })()`);
  assert.deepEqual(commands, ['Aku Laa (1)', 'Aku Laa (2)', 'Aku Laa (1) (1)', 'NO_PRESET_CHANGES', true, 'PRESET_NAME_CONFLICT', 'NO_PRESET_CHANGES']);
  console.log('PASS HF2-01/02 semantic dirty, named Save As, clean discard, no-op and unique copy names');
}

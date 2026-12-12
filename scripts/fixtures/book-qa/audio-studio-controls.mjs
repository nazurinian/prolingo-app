import assert from 'node:assert/strict';

const q = JSON.stringify;
export const bookHost = 'window.__bookQaProps("[data-book-qa-indicator]", "bookQaConnection", true).bookQaConnection';
export const studioProp = name => `window.__bookQaProps('[data-book-qa-audio-studio]', ${q(name)}, true).${name}`;
export const transferStatus = 'document.querySelector("[data-book-qa-transfer-status]")?.textContent';
export const transferError = 'document.querySelector("[data-book-qa-transfer-error]")?.dataset.bookQaTransferError';
export const generationStatus = 'document.querySelector("[data-book-qa-gen-status]")?.textContent';
export const generationError = 'document.querySelector("[data-book-qa-gen-error]")?.dataset.bookQaGenError';
export const headingField = (kind, label) => `[...document.querySelectorAll(${q(
  (kind === 'Read' ? '[data-book-heading-playback]' : '[data-book-heading-visibility]') + ' label'
)})].find(label => label.textContent.trim() === ${q(kind + ' ' + label)})?.querySelector('input')`;

export function audioStudio({ evaluate, waitFor }) {
  const node = selector => `document.querySelector(${q(selector)})`;
  const connected = () => waitFor(`Boolean(${node('[data-book-qa-indicator]')})`);
  const click = async selector => {
    await waitFor(`${node(selector)} && !${node(selector)}.disabled`);
    await evaluate(`${node(selector)}.click(); true`);
  };
  const select = async (selector, value) => {
    await waitFor(`${node(selector)} && !${node(selector)}.disabled`);
    await evaluate(`(() => {
      const el = ${node(selector)};
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(el, ${q(value)});
      if (el.value !== ${q(value)}) throw Error('Missing option ' + ${q(value)} + ' in ' + ${q(selector)});
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    })()`);
  };
  const root = node('[data-book-qa-audio-studio]');
  const open = async (section = 'workspace') => {
    if (!(await evaluate(`Boolean(${root}?.open)`))) {
      const launcher = `[...document.querySelectorAll('[data-book-qa-open-studio="workspace"], [aria-label="Open Audio Control Center"]')]
        .find(node => node.getClientRects().length && !node.disabled)`;
      if (!(await evaluate(`Boolean(${launcher})`))) {
        await evaluate(`window.__bookQaProps('[data-book-qa-indicator]', 'onOpenBookQaAudioStudio', true).onOpenBookQaAudioStudio('workspace'); true`);
      } else {
        await evaluate(`${launcher}.click(); true`);
      }
      await waitFor(`${root}?.open`);
    }
    if (await evaluate(`${root}.dataset.bookQaAudioStudioSection`) !== section) {
      await click(`[data-book-qa-studio-tab="${section}"]`);
    }
    await waitFor(`${root}?.dataset.bookQaAudioStudioSection === ${q(section)}`);
  };
  const close = async () => {
    if (await evaluate(`Boolean(${root}?.open)`)) await click('[data-book-qa-studio-close]');
    await waitFor(`!${root}`);
  };
  const globalAudio = async (...changes) => {
    await open('workspace');
    for (const change of changes) await evaluate(`${studioProp('onApplyGlobalAudio')}(${q(change)}); true`);
  };
  const workspaceEditor = async (channel = 'text', speakerId) => {
    await open('workspace');
    const toggle = speakerId ? `[data-book-qa-speaker-toggle="${speakerId}"]` : '[data-book-qa-narrator-edit-toggle]';
    const owner = speakerId ? `[data-book-qa-speaker-editor="${speakerId}"]` : '[data-book-qa-narrator-section]';
    const editor = `${owner} [data-book-qa-channel-editor="${channel}"]`;
    if (!(await evaluate(`Boolean(${node(editor)})`))) await click(toggle);
    await waitFor(`Boolean(${node(editor)})`);
    return editor;
  };
  const saveVoice = async ({ browser, edge, speaker, channel = 'text' }) => {
    const editor = await workspaceEditor(channel, speaker);
    const settled = async (name, value) => {
      const selector = `${editor} select[aria-label$="${name}"]`;
      if (await evaluate(`${node(selector)}.value`) === value) return;
      const rev = await evaluate(`${bookHost}.session.getState().revision`);
      await select(selector, value);
      await waitFor(`${bookHost}.session.getState().revision > ${rev} && ${node(selector)}.value === ${q(value)}`);
    };
    if (browser) await settled('Browser TTS Voice', browser);
    if (edge) await settled('Edge Generation Voice', edge);
    await close();
  };
  const readingSettings = async () => {
    if (await evaluate(`Boolean(${node('[data-shared-reading-settings-toggle]')})`)) {
      if (!(await evaluate(`Boolean(${node('[data-book-heading-visibility]')}?.getClientRects().length)`))) {
        await click('[data-shared-reading-settings-toggle]');
      }
    } else {
      await evaluate(`(() => { const settings = ${node('[data-book-heading-visibility]')}.closest('details'); settings.open = true; })()`);
    }
    await waitFor(`Boolean(${node('[data-book-heading-visibility]')}?.getClientRects().length)`);
  };
  const playbackSettings = () => evaluate(`${node('[data-book-playback-settings]')}.open = true`);
  const headingToggle = async (kind, label, checked) => {
    if (kind === 'Read') await playbackSettings();
    else await readingSettings();
    const field = headingField(kind, label);
    await waitFor(`${field} && !(${field}).disabled`);
    if (checked === undefined || checked !== await evaluate(`(${field}).checked`)) {
      await evaluate(`(${field}).click(); true`);
      if (checked !== undefined) await waitFor(`(${field}).checked === ${checked}`);
      await waitFor(`!(${field}).disabled`);
    }
  };
  const draftGeneration = async ({ scope, cardId, segmentId, channel = 'text', reps = ['split'] }) => {
    await open('library');
    await select('[data-book-qa-gen-scope]', scope);
    if (cardId) await select('[data-book-qa-gen-card]', cardId);
    if (segmentId) await select('[data-book-qa-gen-segment]', segmentId);
    await select('[data-book-qa-gen-channels]', channel);
    await evaluate(`for (const input of document.querySelectorAll('[data-book-qa-gen-rep]')) {
      if (input.checked !== ${q(reps)}.includes(input.dataset.bookQaGenRep)) input.click();
    }`);
    await click('[data-book-qa-preview-generate]');
    await waitFor(`document.querySelector('[data-book-qa-gen-preview]') || ${generationError}`, 30000);
    assert.equal(await evaluate(generationError), undefined, await evaluate(`document.querySelector('[data-book-qa-gen-error]')?.textContent`));
  };
  const confirm = () => click('[data-book-qa-confirm-generate]');
  const generationDone = async () => {
    await waitFor(`${generationStatus}?.includes('Generation complete:') || ${generationError}`, 60000);
    assert.equal(await evaluate(generationError), undefined, await evaluate(`document.querySelector('[data-book-qa-gen-error]')?.textContent`));
    return evaluate(generationStatus);
  };
  return { connected, click, select, open, close, globalAudio, workspaceEditor, saveVoice, readingSettings, playbackSettings, headingToggle,
    draftGeneration, confirm, generationDone };
}

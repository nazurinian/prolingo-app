import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

export async function checkLocalLibrary({ evaluate, wait, call }) {
  const gallery = new URL('../../../docs/milestones/book/F6/f6-e-hf3-evidence/', import.meta.url);
  await mkdir(gallery, { recursive: true });
  const snap = async file => {
    if (process.argv.includes('--no-screenshots')) return;
    const { data } = await call('Page.captureScreenshot', { format: 'png' });
    await writeFile(new URL(file, gallery), Buffer.from(data, 'base64'));
  };
  const q = selector => `document.querySelector(${JSON.stringify(selector)})`;
  const click = async selector => {
    await wait(`${q(selector)} && !${q(selector)}.disabled`, selector);
    await evaluate(`${q(selector)}.click(); true`);
  };
  const filter = key => `[data-hf3-library-filter=${key}]`;
  const row = '[data-hf3-library-profile]';
  const rows = () => evaluate(`[...document.querySelectorAll('[data-hf4-voice-group]')].map(node => ({ text: node.textContent }))`);
  const count = (shown, total) => wait(`${q('[data-hf3-library-count]')}?.textContent === '${shown} of ${total} profiles'`, 'profile count');
  const set = async (key, value) => {
    await wait(`Boolean(${q(filter(key))})`, key);
    await evaluate(`setControlValue(${q(filter(key))}, ${JSON.stringify(value)}); true`);
    await wait(`${q(filter(key))}.value === ${JSON.stringify(value)}`, key + ' selection');
  };
  const studio = '[data-book-qa-sidebar] [data-book-qa-open-studio="workspace"]';
  const download = '[data-b7-area-tab="download"]';
  const channel = name => `[data-b7-info-tab=${name}]`;
  await evaluate(`(async () => {
    const b = fixtureBook(), doc = fixtureProps('[data-text-structured-player]', 'documentTree');
    const { getBookBodyGenerationRequests } = await import('/src/domain/text/bookQaBodyAudioDomain.js');
    const { getBookRecordedProfileKey, getBookRecordedProfileFromDescriptor } = await import('/src/domain/text/bookQaRecordedProfileDomain.js');
    const cards = doc.blocks.filter(row => row.blockType === 'paragraph');
    const [card] = cards;
    const [first, second] = card.segments;
    const render = (block, channel, voiceId, segment, pitch = 0) => getBookBodyGenerationRequests(doc, block, channel, { segment, full: !segment,
      options: { generationRender: { engine: 'edge', voiceId, rate: 0, pitch } } })[0];
    const custom = render(card, 'text', 'en-US-JennyNeural', first, 5);
    const recordings = [...cards.map(block => render(block, 'text', 'en-GB-SoniaNeural', null)), custom,
      render(card, 'text', 'en-GB-RyanNeural', first), render(card, 'text', 'en-GB-RyanNeural', second),
      render(card, 'meaning', 'id-ID-GadisNeural', first), render(card, 'meaning', 'jv-ID-DimasNeural', second, 4)];
    const blob = new Blob(Array(18).fill(fixtureToneBytes), { type: 'audio/mpeg' });
    await b.audio.submit(recordings.map(record => ({ ...record, blob })));
    const verify = b.presetAudio.verifyInventory;
    const describe = b.presetAudio.describeNavigation;
    const audition = b.audio.readRuntime;
    window.hf3library = { b, doc, reads: 0, route: null, sample: null, custom: custom.fingerprint,
      key: getBookRecordedProfileKey(getBookRecordedProfileFromDescriptor(custom.descriptor)) };
    b.presetAudio.verifyInventory = request => { hf3library.reads++; return verify(request); };
    b.presetAudio.describeNavigation = request => { hf3library.route = request; return describe(request); };
    b.audio.readRuntime = (request, options) => {
      if (options?.withUrl) hf3library.sample = request.fingerprint;
      return audition(request, options);
    };
    return true;
  })()`);
  const before = await evaluate('hf3library.b.ordinaryPlayback.get(hf3library.doc.uid).value');
  await click(studio);
  await click(download);
  await count(3, 3);
  const initial = await rows();
  assert.equal(await evaluate(`[...${q(filter('locale'))}.options].map(option => option.textContent).sort().join('|')`), 'All|United Kingdom|United States');
  await set('sort', 'coverage');
  assert.match((await rows())[0].text, /Sonia.*Full 100%/u);
  await set('sort', 'missing');
  assert.match((await rows())[0].text, /Jenny.*Split 2%/u);
  await set('sort', 'az');
  assert.match((await rows())[0].text, /Jenny/u);
  await set('sort', 'za');
  assert.match((await rows())[0].text, /Sonia/u);
  await set('status', 'ready');
  await set('format', 'full');
  await set('render', 'default');
  await count(1, 3);
  assert.match((await rows())[0].text, /Sonia.*Full 100%/u);
  await click('[data-hf3-library-reset]');
  assert.deepEqual(await rows(), initial, 'reset restores existing profile order');
  await set('search', 'jenny united states');
  await set('locale', 'United States');
  await set('format', 'split');
  await set('render', 'custom');
  await count(1, 3);
  await snap('local-library-en-desktop.png');
  await click(channel('meaning'));
  await count(2, 2);
  assert.equal(await evaluate(`${q(filter('search'))}.value`), '');
  assert.equal(await evaluate(`[...${q(filter('locale'))}.options].map(option => option.textContent).sort().join('|')`), 'All|Indonesian|Javanese');
  await set('locale', 'Javanese');
  await count(1, 2);
  await set('search', 'no match');
  await count(0, 2);
  assert.equal(await evaluate(`document.querySelector('[data-b7-download-landing]').textContent.includes('No profiles match these filters')`), true);
  await click(channel('text'));
  await count(1, 3);
  assert.equal(await evaluate(`${q(filter('search'))}.value`), 'jenny united states');
  assert.equal(await evaluate('hf3library.reads'), 1, 'filter changes never reverify inventory');
  await click('[data-b7-area-tab=player]');
  await click(download);
  await count(1, 3);
  await click('[data-book-qa-studio-close]');
  await click(studio);
  await click(download);
  await count(1, 3);
  await click(channel('meaning'));
  await count(0, 2);
  await click('[data-hf3-library-reset]');
  await count(2, 2);
  await click(channel('text'));
  await count(1, 3);
  await call('Emulation.setDeviceMetricsOverride', { width: 360, height: 844, deviceScaleFactor: 1, mobile: true });
  await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
  await wait('innerWidth === 360 && document.documentElement.classList.contains("dark")', 'mobile dark');
  assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), true);
  await snap('local-library-en-mobile360-dark.png');
  await click('[data-hf4-voice-group] > button[aria-expanded=false]');
  await click('[data-c4-sample-btn="available-text-en-US-JennyNeural"]');
  await wait('hf3library.sample === hf3library.custom', 'visible Sample reads exact filtered profile');
  await click(`${row} [data-c4-available-missing-btn]`);
  const route = await evaluate('hf3library.route');
  assert.deepEqual([route.channels, route.representations, route.profile.voiceId, route.profile.pitch], [['text'], ['split'], 'en-US-JennyNeural', 5]);
  assert.deepEqual(await evaluate('hf3library.b.ordinaryPlayback.get(hf3library.doc.uid).value'), before);
  assert.equal(await evaluate('fixtureSynthesisCalls'), 0);
  console.log('PASS HF3-07 verified regions/languages, format/status/variant, stable sorts, per-channel reopen/reset/no-match, unchanged Sample and Download Missing scope');
}

import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

export async function checkOwnerPlaybackCorrections({ evaluate, wait, call }) {
  const gallery = new URL('../../../docs/milestones/book/F6/f6-e-hf1-evidence/', import.meta.url);
  await mkdir(gallery, { recursive: true });
  const snap = async name => {
    if (process.argv.includes('--no-screenshots')) return;
    const { data } = await call('Page.captureScreenshot', { format: 'png' });
    await writeFile(new URL(name, gallery), Buffer.from(data, 'base64'));
  };
  await evaluate(`(async () => {
    const b = fixtureBook();
    const doc = fixtureProps('[data-text-structured-player]', 'documentTree');
    const card = doc.blocks.find(block => block.blockType === 'paragraph' && block.segments.filter(s => s.text?.trim() && s.meaning?.trim()).length >= 3);
    const [first, second, third] = card.segments.filter(s => s.text?.trim() && s.meaning?.trim());
    const { getBookBodyGenerationRequests } = await import('/src/domain/text/bookQaBodyAudioDomain.js');
    const { getBookRecordedProfileFromDescriptor } = await import('/src/domain/text/bookQaRecordedProfileDomain.js');
    const voice = (identity, rate = 1) => ({ identity, rate });
    const render = (channel, segment, voiceId) => getBookBodyGenerationRequests(doc, card, channel, { segment,
      options: { generationRender: { engine: 'edge', voiceId, rate: 0, pitch: 0 } } })[0];
    const en = render('text', first, 'en-GB-RyanNeural');
    const id = render('meaning', first, 'id-ID-GadisNeural');
    const profile = getBookRecordedProfileFromDescriptor(en.descriptor);
    const idProfile = getBookRecordedProfileFromDescriptor(id.descriptor);
    const recorded = profile => ({ source: 'recorded', profile });
    const split = assignment => ({ split: assignment });
    const live = { source: 'live', live: voice(fixtureInventory[0], 1.22) };
    const unit = card.units.find(row => row.id === second.unitId);
    const owner = { cardId: card.id, cardUid: card.uid, unitId: unit.id, unitUid: unit.uid,
      segmentId: second.id, segmentUid: second.uid };
    const save = async recipe => {
      const draft = b.presetDrafts.open(doc.uid);
      return b.presetDrafts.publish(b.presetDrafts.replace(draft, { ...draft.recipe, ...recipe }), 'first-save');
    };
    const scope = { workspaceId: doc.id, workspaceUid: doc.uid, cardId: card.id, cardUid: card.uid };
    const pkg = recipe => ({ workspaceUid: doc.uid, packageId: recipe.packageId, revision: recipe.revision });
    const review = (recipe, channel) => b.presetPlayback.previewActivation({ scope, channels: [channel], representations: ['split'], packageContext: pkg(recipe) });
    const empty = await save({ name: 'No local files', narrator: { text: split(recorded(profile)) }, policy: 'skip' });
    if ((await review(empty, 'text')).playable) throw Error('Missing recorded recipes must be rejected');
    await b.audio.submit([{ ...id, blob: new Blob([fixtureToneBytes], { type: 'audio/mpeg' }) }]);
    const recordedOnly = await save({ name: 'ID recording', narrator: { text: split(recorded(profile)), meaning: split(recorded(idProfile)) }, policy: 'skip' });
    await b.presetPlayback.activate(await review(recordedOnly, 'meaning'));
    const mixed = await save({ name: 'EN recorded and live', narrator: { text: split(recorded(profile)), meaning: split(recorded(idProfile)) }, policy: 'skip',
      exceptions: [{ ...owner, channel: 'text', representation: 'split', assignment: live }] });
    window.hf1a = { b, doc, first, second, third, card, id, mixed, recordedOnly, pkg, review, voice };
    return true;
  })()`);
  const player = "fixtureProps('[data-global-player]', 'readPlayer')()";
  const act = (prop, args) => `fixtureProps('[data-text-structured-player]', '${prop}')(${args}); true`;
  const segment = (name, channel) => act('onPlaySegmentChannel', `hf1a.${name}.id, '${channel}'`);
  const card = act('onPlayCard', "hf1a.card.id, { playbackChannelMode: 'text-only' }");
  const status = `document.querySelector('[data-player-book-status]')?.textContent`;
  await evaluate(segment('first', 'text'));
  await wait(`${status}?.includes('Audio not available.')`, 'single unavailable');
  await evaluate(card);
  await wait(`${status}?.includes('No playable audio available.')`, 'EN-only scope must ignore ID recording');
  assert.match(await evaluate("document.querySelector('[data-global-player]').innerText"), /Unavailable/u);
  await snap('playback-empty-scope-dark.png');
  await evaluate('(async()=> { const a = hf1a; await a.b.presetPlayback.activate(await a.review(a.mixed, "text")); return true; })()');
  await evaluate('fixtureSpeech.length = 0; fixtureSpeechDuration = 5000; ' + card);
  await wait(`${player}.nowPlaying?.voice?.includes('Sonia')`, 'next actual live voice');
  assert.equal(await evaluate(`${status}.includes('Skipping unavailable audio')`), false);
  assert.equal(await evaluate("document.querySelector('[data-reader-book-status]').textContent.includes('Skipping unavailable audio')"), false);
  await evaluate('fixtureEndStep(); true');
  await wait(`${status}?.includes('at the end was skipped')`, 'unavailable tail ends once');
  assert.match(await evaluate("document.querySelector('[data-global-player]').innerText"), /Ended/u);

  const reviewResults = await evaluate(`(async () => {
    const a = hf1a, api = a.b.presetPlayback, context = a.pkg(a.mixed);
    const liveEN = a.voice(fixtureInventory[0], 0.85);
    const liveID = a.voice(fixtureInventory[1], 0.9);
    const preview = (mode, choices) => api.previewExplicitOverride({ packageContext: context, mode, choices, base: api.readExplicitOverride(context).base });
    const pending = await preview('full', { all: { text: liveEN } });
    const competing = await preview('part', { title: { text: liveEN }, narrator: { text: liveEN, meaning: liveID } });
    await api.applyExplicitOverride(competing);
    const stale = await api.applyExplicitOverride(pending).then(() => '', error => error.code);
    const reader = (channels, representations) => api.inspect({ scope: { workspaceId: a.doc.id, workspaceUid: a.doc.uid },
      channels, representations, packageContext: context });
    const read = await reader(['text','meaning'], ['main-title','full-paragraph','split']);
    const origins = read.rows.flatMap(row => row.paths.map(path => [row.representation, row.channel, path.primary, path.effective?.origin]));
    window.hf1aOverrides = { preview, liveEN, liveID, api, context };
    return { stale, origins, count: competing.counts.narrator, title: competing.counts.title.text };
  })()`);
  assert.equal(reviewResults.stale, 'STALE_PRESET_OVERRIDE');
  assert.ok(reviewResults.title && reviewResults.count.text && reviewResults.count.meaning);
  for (const [representation, channel, primary] of [['split', 'text', 'live'], ['split', 'meaning', 'recorded'],
    ['full-paragraph', 'text', 'unassigned'], ['main-title', 'text', 'unassigned']]) {
    assert.ok(reviewResults.origins.some(row => row.join('|') === [representation, channel, primary, 'preset-override'].join('|')));
  }
  await evaluate('fixtureSpeech.length = 0; ' + segment('first', 'meaning'));
  await wait("fixtureSpeech.some(row => row.voice === 'fixture:gadis' && row.rate === 0.9)", 'override replaces ready ID recording');
  await evaluate('fixtureEndStep(); true');
  await wait(`${player}.transport.phase === 'idle'`, 'transport settled');
  await evaluate(`(async()=> { const a = hf1aOverrides; await a.api.applyExplicitOverride(await a.preview('full', { all: { text: a.liveEN } })); return true; })()`);
  await evaluate('fixtureSpeech.length = 0; ' + card);
  await wait('fixtureSpeech.some(row => row.rate === 0.85)', 'Full EN-only fills missing recording');
  await evaluate(`document.querySelector('[data-global-player] button[aria-label="Pause playback"]').click(); true`);
  await wait(`${player}.transport.phase === 'paused'`, 'captured Full session paused');
  await evaluate(`(async()=> { const a = hf1aOverrides; await a.api.applyExplicitOverride(await a.preview('full', {
    all: { text: { ...a.liveEN, rate: 0.92 }, meaning: a.liveID } })); return true; })()`);
  await evaluate(`document.querySelector('[data-global-player] button[aria-label="Resume playback"]').click(); fixtureEndStep(); true`);
  await wait('fixtureSpeech.length >= 2 && fixtureSpeech.at(-1).rate === 0.85', 'resumed next step retains original Full choice');
  await evaluate(`document.querySelector('[data-global-player] button[aria-label="Stop playback"]').click(); true`);
  await wait(`${player}.transport.phase === 'idle'`, 'explicit stop remains neutral');
  assert.equal(await evaluate(`${player}.bookOutcome`), null);
  await evaluate(`fixtureSetInventory([fixtureInventory[1]]); ${segment('first', 'meaning')}`);
  await wait(`${player}.nowPlaying?.source === 'browser-tts' || fixtureSpeech.at(-1)?.voice === 'fixture:gadis'`, 'Full both applies ID');
  await evaluate('fixtureEndStep(); true');
  await wait(`${player}.transport.phase === 'idle'`, 'ID settled');
  const fallback = await evaluate(`(async () => {
    const a = hf1aOverrides, h = hf1a;
    fixtureSetInventory([{ voiceURI: 'fixture:sonia', name: 'Microsoft Sonia Online (Natural) - English (United Kingdom)', lang: 'en-GB' }, fixtureInventory[0]]);
    await a.api.applyExplicitOverride(await a.preview('full', { all: { meaning: a.liveID } }));
    fixtureSetInventory([fixtureInventory[0]]);
    const result = await a.api.inspect({ scope: { workspaceId: h.doc.id, workspaceUid: h.doc.uid, cardId: h.card.id, cardUid: h.card.uid,
      segmentId: h.first.id, segmentUid: h.first.uid }, channels: ['meaning'], representations: ['split'], packageContext: a.context });
    return result.rows[0].paths[0].effective?.origin;
  })()`);
  assert.equal(fallback, 'recorded');
  const defaults = await evaluate(`(async () => {
    const { resolveBrowserTtsVoiceState } = await import('/src/domain/audio/browserTtsVoiceDecisionDomain.js');
    const { resolveBookOrdinaryLive } = await import('/src/domain/text/bookQaOrdinaryPlaybackDomain.js');
    const voices = [fixtureInventory[0], ...[
      ['Gadis', 'id-ID'], ['Google UK English Female', 'en-GB'], ['Google Bahasa Indonesia', 'id-ID'], ['Ravi', 'en-IN']
    ].map(([name,lang]) => ({ name,lang,voiceURI:name }))];
    const preferred = ['Edg/', 'Chrome/'].map(userAgent => {
      const { defaultEng, defaultId } = resolveBrowserTtsVoiceState(voices, { userAgent });
      return [defaultEng.name, defaultId.name];
    });
    const ravi = voices.at(-1), doc = hf1a.doc;
    const base = { system: 'browser', arrangement: 'single', live: { entries: [] } };
    const normal = resolveBookOrdinaryLive(base, doc, null, null, 'text', 'split', [ravi], true);
    const explicit = resolveBookOrdinaryLive({ ...base, live: { entries: [{ scope: 'all', channel: 'text', value: { voice: voices[0] } }] } },
      doc, null, null, 'text', 'split', [ravi], true);
    return { preferred, defaultWithoutPreferred: normal.voice?.name, explicit: [explicit.status, explicit.identity.name] };
  })()`);
  assert.deepEqual(defaults.preferred.map(([en, id]) => [en.includes('Sonia') ? 'Sonia' : en, id]),
    [['Sonia', 'Gadis'], ['Google UK English Female', 'Google Bahasa Indonesia']]);
  assert.equal(defaults.defaultWithoutPreferred, 'Ravi');
  assert.match(defaults.explicit[1], /Sonia/u);
  assert.equal(defaults.explicit[0], 'unavailable');
  console.log('PASS E01/E07/E08 scoped warnings, real media/speech resolution, revision fencing and preferred catalogs');
}

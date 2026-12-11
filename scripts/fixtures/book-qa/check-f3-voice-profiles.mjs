import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveBookPackageTts } from '../../../src/domain/text/bookQaAudioPackageDomain.js';
import { waitForBrowserVoices } from '../../../src/services/audio/audioRuntimeLifecycleService.js';
import {
  applyAutoMatchBrowserPairings, buildExactPackageProfile, copyNarratorSplitToFull,
  matchBrowserVoiceToEdge, matchEdgeVoiceToBrowser, narratorFullFollowsSplit
} from '../../../src/components/text/book/bookQaAudioUiUtils.js';

const sonia = 'en-GB-SoniaNeural';
const online = { voiceURI: 'fixture:sonia', name: 'Microsoft Sonia Online (Natural) - English (United Kingdom)', lang: 'en-GB' };
const local = { voiceURI: 'fixture:local', name: 'Microsoft Sonia Desktop', lang: 'en-GB', localService: true };
const check = (voices, loaded = true) => matchEdgeVoiceToBrowser(sonia, 'text', { voices, loaded });

test('Package Auto keeps exact pairing while Custom can inherit a same-language voice or the language default', () => {
  const slot = { browser: online, customTts: { voice: null, rate: 1.25 }, autoRate: 1 };
  const american = { ...online, lang: 'en-US' };
  const resolve = (step, voices, options = {}, source = slot) => resolveBookPackageTts(source, step, voices,
    { loaded: true, language: 'en-GB', rate: 1, ...options });
  assert.equal(resolve('auto', [american], { name: american.name }).status, 'unavailable');
  assert.equal(resolve('auto', [online, online]).status, 'ambiguous');
  assert.equal(resolve('auto', [], {}, { ...slot, browser: null }).status, 'unpaired');
  assert.equal(resolve('custom-tts', [american], { name: american.name }).voice, american);
  assert.equal(resolve('custom-tts', [], {}).usesNativeDefault, true);
  assert.equal(resolve('custom-tts', [], { name: american.name }).status, 'unavailable');
  assert.equal(resolve('custom-tts', [american], {}, { ...slot, customTts: { voice: online } }).status, 'unavailable');
  assert.equal(resolve('custom-tts', [online], { language: 'id' }, { ...slot, customTts: { voice: online } }).status, 'unavailable');
});

test('voice discovery resolves on inventory, abort, or timeout without depending on a nonempty event', async () => {
  const synth = new EventTarget();
  let voices = [];
  synth.getVoices = () => voices;
  const pending = waitForBrowserVoices(synth, { timeoutMs: 100 });
  synth.dispatchEvent(new Event('voiceschanged'));
  voices = [online];
  synth.dispatchEvent(new Event('voiceschanged'));
  assert.deepEqual(await pending, [online]);
  voices = [];
  const controller = new AbortController();
  const cancelled = waitForBrowserVoices(synth, { signal: controller.signal, timeoutMs: 100 });
  controller.abort();
  assert.deepEqual(await cancelled, []);
  assert.deepEqual(await waitForBrowserVoices(synth, { timeoutMs: 5 }), []);
});

test('Auto-Match requires an exact provider identity or one corresponding online voice in the same locale', () => {
  const exact = { voiceURI: sonia, name: 'Provider Sonia', lang: 'en_GB' };
  assert.equal(check([exact, online, local]).identity.voiceURI, sonia);
  assert.equal(check([online, local]).identity.voiceURI, online.voiceURI);
  assert.equal(check([online, online, local]).matched, false);
  assert.equal(check([{ ...exact, lang: 'en-US' }]).matched, false);
  assert.equal(check([{ ...online, lang: 'en-US' }]).matched, false);
  assert.equal(check([{ ...online, localService: true }, local]).matched, false);
  assert.equal(check([{ ...online, name: 'Sonia (English)', voiceURI: 'fixture:other' }]).matched, false);
  assert.equal(check([online, { ...online, voiceURI: 'fixture:ambiguous' }]).matched, false);
  assert.equal(check([exact, { ...exact, name: 'Different voice with same provider ID' }, online]).matched, false);
  assert.equal(check([], false).checking, true);
  assert.equal(check([]).checking, false);
  assert.equal(matchEdgeVoiceToBrowser(sonia, 'meaning', { voices: [online], loaded: true }).matched, false);
});

test('Follow Browser TTS offers a same-locale suggestion and leaves other voices to manual confirmation', () => {
  const catalog = [{ id: sonia }, { id: 'en-US-SoniaNeural' }];
  assert.equal(matchBrowserVoiceToEdge(online, 'text', catalog).voiceId, sonia);
  assert.equal(matchBrowserVoiceToEdge(local, 'text', catalog).matched, false);
  assert.equal(matchBrowserVoiceToEdge(online, 'text', catalog.slice(1)).matched, false);
  const manual = { identity: local, providerVoiceId: sonia, method: 'confirmed' };
  const recipe = { narrator: { text: { split: { profile: { voiceId: sonia }, browser: manual } } } };
  const after = applyAutoMatchBrowserPairings(recipe, { voices: [], loaded: true });
  assert.deepEqual(after.recipe, recipe);
});

test('Same as Split copies the complete ordered assignment and detects independent Full settings', () => {
  const workspace = { textLanguage: 'en', meaningLanguage: 'id' };
  const split = {
    profile: buildExactPackageProfile(workspace, 'text', 'split', { voiceId: sonia }),
    alternatives: [-20, 10].map(rate => buildExactPackageProfile(workspace, 'text', 'split', { voiceId: sonia, rate })),
    policy: 'alternative-local',
    browser: { identity: online, providerVoiceId: sonia, method: 'confirmed' }
  };
  const full = copyNarratorSplitToFull(workspace, 'text', split);
  assert.ok(full.profile.derivationVersion);
  assert.deepEqual(full.alternatives.map(value => value.rate), [-20, 10]);
  assert.equal(full.policy, split.policy);
  assert.deepEqual(full.browser, split.browser);
  assert.equal(narratorFullFollowsSplit(workspace, 'text', { split, full }), true);
  assert.equal(narratorFullFollowsSplit(workspace, 'text', { split }), false);
  assert.equal(narratorFullFollowsSplit(workspace, 'text', { full }), false);
  assert.equal(narratorFullFollowsSplit(workspace, 'text', { split, full: { ...full, alternatives: full.alternatives.toReversed() } }), false);
});

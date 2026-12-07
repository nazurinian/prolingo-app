import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  applyAutoMatchBrowserPairings, buildExactPackageProfile, copyNarratorSplitToFull,
  matchBrowserVoiceToEdge, matchEdgeVoiceToBrowser, narratorFullFollowsSplit
} from '../../../src/components/text/book/bookQaAudioUiUtils.js';

const sonia = 'en-GB-SoniaNeural';
const online = { voiceURI: 'fixture:sonia', name: 'Microsoft Sonia Online (Natural) - English (United Kingdom)', lang: 'en-GB' };
const local = { voiceURI: 'fixture:local', name: 'Microsoft Sonia Desktop', lang: 'en-GB', localService: true };
const check = (voices, loaded = true) => matchEdgeVoiceToBrowser(sonia, 'text', { voices, loaded });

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

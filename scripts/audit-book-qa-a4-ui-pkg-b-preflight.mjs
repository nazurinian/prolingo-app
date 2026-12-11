import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBookCatalogRequestKey,
  summarizeBookCatalogPolicy
} from '../src/components/text/book/bookQaAudioUiUtils.js';

const soniaDefault = {
  engine: 'edge', voiceId: 'en-GB-SoniaNeural', language: 'en', rate: 0, pitch: 0,
  rendererVersion: 'edge-tts-v1', codecProfile: 'mp3-48k-24khz-mono', schemaVersion: 1, derivationVersion: null
};
const soniaFast = { ...soniaDefault, rate: 20 };
const anaDefault = { ...soniaDefault, voiceId: 'en-US-AnaNeural' };

test('PA-RF01: Local First, Custom Local, and TTS Only distinguish saved pin vs saved priority truthfully', () => {
  // Local First uses priority [anaDefault, soniaDefault] even though a different pin (soniaFast) is saved!
  const localFirstCatalog = {
    slots: [
      {
        channel: 'text',
        representation: 'split',
        generation: { profile: soniaDefault, status: 'ready' },
        effective: { recorded: { mode: 'local-first', pin: { profile: soniaFast, source: 'global-pin', exact: true }, priority: { source: 'global-order' } } },
        preferred: { profile: anaDefault, status: 'ready' },
        permittedAlternates: [{ profile: soniaDefault, status: 'ready' }]
      }
    ]
  };
  const lf = summarizeBookCatalogPolicy(localFirstCatalog, 'text', 'local-first');
  assert.equal(lf.preferred.state, 'uniform');
  assert.equal(lf.preferred.groups[0].profile.voiceId, 'en-US-AnaNeural');
  assert.equal(lf.permittedAlternates.state, 'uniform');
  assert.equal(lf.permittedAlternates.groups[0].profile.voiceId, 'en-GB-SoniaNeural');

  // Custom Local uses ONLY the applicable pin (soniaFast); priority entries are NEVER permitted fallback alternatives!
  const customLocalCatalog = {
    slots: [
      {
        channel: 'text',
        representation: 'split',
        generation: { profile: soniaDefault, status: 'ready' },
        effective: { recorded: { mode: 'custom-local', pin: { profile: soniaFast, source: 'global-pin', exact: true }, priority: { source: 'global-order' } } },
        preferred: { profile: soniaFast, status: 'missing' },
        permittedAlternates: []
      }
    ]
  };
  const cl = summarizeBookCatalogPolicy(customLocalCatalog, 'text', 'custom-local');
  assert.equal(cl.preferred.state, 'uniform');
  assert.equal(cl.preferred.groups[0].profile.rate, 20);
  assert.equal(cl.preferred.groups[0].readyCount, 0);
  assert.equal(cl.permittedAlternates.state, 'disabled-custom-local');

  // TTS Only disables recorded playback candidates without deleting saved pin/priority
  const ttsCatalog = {
    slots: [
      {
        channel: 'text',
        representation: 'split',
        generation: { profile: soniaDefault, status: 'ready' },
        effective: { recorded: { mode: 'tts-only', pin: { profile: soniaFast, source: 'global-pin', exact: true }, priority: { source: 'global-order' } } },
        preferred: null,
        permittedAlternates: []
      }
    ]
  };
  const tts = summarizeBookCatalogPolicy(ttsCatalog, 'text', 'tts-only');
  assert.equal(tts.preferred.state, 'disabled-tts-only');
  assert.equal(tts.permittedAlternates.state, 'disabled-tts-only');

  // Mixed aggregate scope: different Speakers/Cards have different effective selections
  const mixedCatalog = {
    slots: [
      {
        channel: 'text', representation: 'split',
        generation: { profile: soniaDefault, status: 'ready' },
        preferred: { profile: soniaDefault, status: 'ready' },
        permittedAlternates: [{ profile: anaDefault, status: 'missing' }]
      },
      {
        channel: 'text', representation: 'split',
        generation: { profile: anaDefault, status: 'missing' },
        preferred: { profile: anaDefault, status: 'missing' },
        permittedAlternates: []
      }
    ]
  };
  const mixed = summarizeBookCatalogPolicy(mixedCatalog, 'text', 'local-first');
  assert.equal(mixed.generation.mixed, true);
  assert.equal(mixed.preferred.state, 'mixed');
  assert.equal(mixed.preferred.groups.length, 2);
  assert.equal(mixed.permittedAlternates.state, 'mixed');
});

test('PA-RF02: Semantic catalog request key captures full connection, owner scope, options, and revisions without unstable callback churn', () => {
  const connA = { dbName: 'qa_db_1', audio: { name: 'staging_1' } };
  const connB = { dbName: 'qa_db_1', audio: { name: 'staging_1' } };
  const baseScope = {
    workspaceId: 'DOC_1', workspaceUid: 'WSUID_1',
    cardId: 'CARD_1', cardUid: 'CARDUID_1',
    segmentId: 'SEG_1', segmentUid: 'SEGUID_1',
    kind: 'conversation', speakerId: 'SPK_1'
  };
  const baseOptions = {
    text: {
      audioSourceMode: 'local-first',
      globalRate: 1,
      globalPlaybackOrder: { channels: { text: [anaDefault], meaning: [] } },
      globalRecordedPins: { text: soniaFast },
      browserVoices: [{ name: 'DOM Voice Object' }],
      preferences: { edgeTextVoiceId: 'en-GB-SoniaNeural', edgeMeaningVoiceId: 'id-ID-GadisNeural', edgeRate: 0, edgePitch: 0 }
    }
  };

  const k1 = buildBookCatalogRequestKey({ connection: connA, scope: baseScope, channels: ['text'], optionsByChannel: baseOptions, revision: 3, coverageRevision: 1 });
  // Fresh object wrappers (unrelated React render) produce the EXACT SAME canonical key
  const k1Clone = buildBookCatalogRequestKey({
    connection: connA,
    scope: { ...baseScope },
    channels: ['text'],
    optionsByChannel: { text: { ...baseOptions.text, browserVoices: [{ name: 'Different wrapper' }], preferences: { ...baseOptions.text.preferences } } },
    revision: 3,
    coverageRevision: 1
  });
  assert.equal(k1, k1Clone);

  // Every meaningful dimension produces a distinct key
  assert.notEqual(k1, buildBookCatalogRequestKey({ connection: connB, scope: baseScope, channels: ['text'], optionsByChannel: baseOptions, revision: 3, coverageRevision: 1 }));
  assert.notEqual(k1, buildBookCatalogRequestKey({ connection: connA, scope: { ...baseScope, cardId: 'CARD_2', cardUid: 'CARDUID_2' }, channels: ['text'], optionsByChannel: baseOptions, revision: 3, coverageRevision: 1 }));
  assert.notEqual(k1, buildBookCatalogRequestKey({ connection: connA, scope: { ...baseScope, segmentId: 'SEG_2', segmentUid: 'SEGUID_2' }, channels: ['text'], optionsByChannel: baseOptions, revision: 3, coverageRevision: 1 }));
  assert.notEqual(k1, buildBookCatalogRequestKey({ connection: connA, scope: { ...baseScope, speakerId: 'SPK_2' }, channels: ['text'], optionsByChannel: baseOptions, revision: 3, coverageRevision: 1 }));
  assert.notEqual(k1, buildBookCatalogRequestKey({ connection: connA, scope: baseScope, channels: ['text'], optionsByChannel: { text: { ...baseOptions.text, audioSourceMode: 'custom-local' } }, revision: 3, coverageRevision: 1 }));
  assert.notEqual(k1, buildBookCatalogRequestKey({ connection: connA, scope: baseScope, channels: ['text'], optionsByChannel: { text: { ...baseOptions.text, preferences: { ...baseOptions.text.preferences, edgeRate: 20 } } }, revision: 3, coverageRevision: 1 }));
  assert.notEqual(k1, buildBookCatalogRequestKey({ connection: connA, scope: baseScope, channels: ['text'], optionsByChannel: baseOptions, revision: 4, coverageRevision: 1 }));
  assert.notEqual(k1, buildBookCatalogRequestKey({ connection: connA, scope: baseScope, channels: ['text'], optionsByChannel: baseOptions, revision: 3, coverageRevision: 2 }));
});

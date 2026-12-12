import { resolveTextLibraryDocumentTree } from '../../../src/domain/text/textLibraryDomain.js';
import { getBookBodyGenerationRequests, getBookSplitPlaybackRequests } from '../../../src/domain/text/bookQaBodyAudioDomain.js';
import { getBookRecordedProfileFromDescriptor } from '../../../src/domain/text/bookQaRecordedProfileDomain.js';
import { buildTextStructuredAudioRenderFingerprint } from '../../../src/domain/text/textStructuredAudioRenderFingerprintDomain.js';
import { findBookBodyRuntime } from '../../../src/services/audio/bookQaBodyAudioService.js';
import { isBookCardOwnAudioDirty, isBookSegmentAudioDirty } from '../../../src/domain/text/bookQaAudioOverrideDomain.js';
import { inspectA3Zip } from './a3-browser-probe.js';

export const core1Source = 'prolingo_text_library_d3b_qa_a4_core1_source';
export const core1Destination = 'prolingo_text_library_d3b_qa_a4_core1_copy';
const sonia = 'en-GB-SoniaNeural';
const ana = 'en-US-AnaNeural';
const preferences = { edgeTextVoiceId: sonia, edgeMeaningVoiceId: 'id-ID-GadisNeural', edgeRate: 0, edgePitch: 0 };
const variants = [{}, { rate: 20 }, { pitch: 10 }, { voiceId: ana }];
const options = { audioSourceMode: 'local-first', preferences, globalRate: 1, browserVoiceName: 'Fixture EN' };
const loadFixtureBytes = tone => fetch('/__book_audio_' + tone + '.mp3').then(response => response.blob());
const digest = async blob => new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())).toHex();
const currentRevision = connection => connection.session.getState().revision;

export const core1Owners = connection => {
  const snapshot = connection.session.getSnapshot();
  const id = snapshot.documents.find(row => row.documentType === 'mixed'
    && (connection.dbName !== core1Destination || row.metadata?.prolingoTextPackSource)).id;
  const doc = resolveTextLibraryDocumentTree(snapshot, id);
  const card = doc.blocks.find(block => block.blockType === 'paragraph');
  const scene = doc.blocks.find(block => block.blockType === 'conversation');
  const [first, second] = card.segments;
  const unit = card.units.find(turn => turn.id === first.unitId);
  return { doc, card, scene, first, second, unit };
};
const matrix = ({ doc, card, first }) => {
  const base = getBookBodyGenerationRequests(doc, card, 'text', { segment: first, options })[0];
  return variants.map(fields => {
    const { renderFingerprint, descriptor } = buildTextStructuredAudioRenderFingerprint({
      ...base.descriptor, content: first.text, voiceId: sonia, ...fields
    });
    return { ...base, fingerprint: renderFingerprint, descriptor };
  });
};

export async function core1Seed(connection) {
  if (connection.dbName !== core1Source) throw new Error('Unexpected Core1 fixture source');
  const owners = core1Owners(connection);
  const split = matrix(owners);
  const { doc, card, first } = owners;
  const meaning = getBookBodyGenerationRequests(doc, card, 'meaning', { segment: first, options })[0];
  const full = getBookBodyGenerationRequests(doc, card, 'text', { full: true, options })[0];
  const [low, high] = await Promise.all([loadFixtureBytes(440), loadFixtureBytes(660)]);
  const entries = [...split, meaning, full];
  await connection.audio.submit(entries.map((entry, index) => ({ ...entry, blob: index === 1 || index === 3 ? high : low })));
  const proofs = {};
  for (const entry of entries) {
    const { status, binary, url } = await connection.audio.readRuntime(entry);
    const measured = await digest(await fetch(url).then(response => response.blob()));
    if (status !== 'ready' || measured !== binary.digest) throw new Error('Fixture readback did not match its committed digest');
    proofs[entry.fingerprint] = measured;
  }
  return { entries, proofs, profiles: entries.map(entry => getBookRecordedProfileFromDescriptor(entry.descriptor)) };
}

export async function core1Dispatch(connection, scope, changes, expectedRevision = currentRevision(connection), uidOverride) {
  const { doc, card, scene, first, unit } = core1Owners(connection);
  const command = scope === 'card' || scope === 'scene'
    ? { type: 'block.update', payload: { id: scope === 'card' ? card.id : scene.id, cardAudioProfile: {
      workspaceUid: doc.uid, cardUid: uidOverride ?? (scope === 'card' ? card.uid : scene.uid), changes
    } } }
    : scope === 'sentence' ? { type: 'segment.update', payload: { id: first.id, segmentAudioProfile: {
      workspaceUid: doc.uid, cardUid: card.uid, segmentUid: first.uid, unitUid: uidOverride ?? unit.uid, changes
    } } }
      : { type: 'document.update', payload: { id: doc.id, speakerSync: { workspaceUid: doc.uid, changes } } };
  const result = await connection.session.dispatch(command, { expectedRevision });
  if (!result.ok) return result;
  return { ok: true, result: result.result, revision: currentRevision(connection), authoritative: result.snapshot === connection.session.getSnapshot() };
}

export async function core1Catalog(connection, mode = 'local-first', fields = {}, isCurrent = () => true) {
  const { doc, card, first } = core1Owners(connection);
  const scope = { workspaceId: doc.id, workspaceUid: doc.uid, cardId: card.id, cardUid: card.uid, segmentId: first.id, segmentUid: first.uid, ...fields };
  return connection.audio.verifyProfileCatalog({ scope, expectedRevision: currentRevision(connection), isCurrent,
    optionsByChannel: Object.fromEntries(['text', 'meaning'].map(channel => [channel, { ...options, audioSourceMode: mode }])) });
}

export async function core1PlaybackRequest(connection, mode, next = false) {
  const { doc, card, first, second } = core1Owners(connection);
  const requests = getBookSplitPlaybackRequests(doc, card, next ? second : first, 'text', { ...options, audioSourceMode: mode });
  const found = await findBookBodyRuntime(connection.audio, connection.session.getSnapshot(), requests);
  return found ? { fingerprint: found.request.fingerprint, digest: found.runtime.binary.digest, voiceId: found.request.descriptor.voiceId } : null;
}

export const core1Dirty = connection => {
  const { doc, card, scene, first } = core1Owners(connection);
  return { card: isBookCardOwnAudioDirty(card), scene: isBookCardOwnAudioDirty(scene), sentence: isBookSegmentAudioDirty(first),
    sceneSpeaker: isBookCardOwnAudioDirty(scene, { document: doc, speakerId: scene.units[1].speakerId }) };
};

export async function core1Corrupt(connection, fingerprint) {
  if (connection.dbName !== core1Source || !matrix(core1Owners(connection)).some(entry => entry.fingerprint === fingerprint)) {
    throw new Error('Scoped byte fault requires the Core1 fixture source');
  }
  const name = connection.audio.name;
  const id = name.split('__').at(-1) + '|' + fingerprint;
  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open(name);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction('audioBlob', 'readwrite');
      tx.oncomplete = resolve;
      tx.onabort = () => reject(tx.error);
      tx.objectStore('audioBlob').put({ id, blob: new Blob(['bad bytes'], { type: 'audio/mpeg' }) });
    });
  } finally { db.close(); }
}

export async function core1Repair(connection, entry) {
  return connection.audio.repair(entry, await loadFixtureBytes(660));
}

export async function core1Export(connection) {
  const { doc } = core1Owners(connection);
  const candidate = connection.session.exportBookJson('workspace');
  const { blob } = await connection.audio.exportPortable({ workspaceId: doc.id, preferences, includeAlternate: true });
  return { candidate, zip: await inspectA3Zip(blob), bytes: [...new Uint8Array(await blob.arrayBuffer())] };
}

export async function core1ImportArchive(connection, bytes) {
  if (connection.dbName !== core1Destination) throw new Error('Unexpected Core1 fixture destination');
  const { doc } = core1Owners(connection);
  return connection.audio.importPortable([new File([new Uint8Array(bytes)], 'PL_PORTABLE__A4_CORE1.zip', { type: 'application/zip' })], { workspaceId: doc.id, preferences });
}

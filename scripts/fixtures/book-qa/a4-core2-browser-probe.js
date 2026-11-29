import { resolveTextLibraryDocumentTree } from '../../../src/domain/text/textLibraryDomain.js';
import { getBookBodyGenerationRequests } from '../../../src/domain/text/bookQaBodyAudioDomain.js';
import { buildTextStructuredAudioRenderFingerprint } from '../../../src/domain/text/textStructuredAudioRenderFingerprintDomain.js';
import { getBookRecordedProfileFromDescriptor } from '../../../src/domain/text/bookQaRecordedProfileDomain.js';

export const core2Library = 'prolingo_text_library_d3b_qa_a4_core2_runtime';
const engine = { edgeTextVoiceId: 'en-GB-SoniaNeural', edgeMeaningVoiceId: 'id-ID-GadisNeural', edgeRate: 0, edgePitch: 0 };
const options = { audioSourceMode: 'local-first', globalRate: 1, preferences: engine };
const getBlob = tone => fetch('/__book_audio_' + tone + '.mp3').then(response => response.blob());
const digest = async blob => new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())).toHex();

export function core2Model(connection) {
  const snapshot = connection.session.getSnapshot();
  const document = snapshot.documents.find(item => item.documentType === 'mixed');
  const doc = resolveTextLibraryDocumentTree(snapshot, document.id);
  const [paragraph, scene] = doc.blocks;
  const [section, laterSection] = paragraph.units;
  const [turn] = scene.units;
  const other = snapshot.documents.find(item => item.id !== doc.id);
  return { doc, paragraph, scene, section, laterSection, turn, other };
}
const targetOf = (doc, card, unit) => ({ workspaceId: doc.id, workspaceUid: doc.uid, cardId: card.id,
  cardUid: card.uid, unitId: unit.id, unitUid: unit.uid });

export async function core2Seed(connection) {
  if (connection.dbName !== core2Library) throw Error('Expected a disposable Core2 fixture');
  const { doc, paragraph, scene, section, laterSection, turn } = core2Model(connection);
  const request = (card, segment, channel) => getBookBodyGenerationRequests(doc, card, channel, { segment, options })[0];
  const en = section.segments.map(item => request(paragraph, item, 'text'));
  const id = section.segments.map(item => request(paragraph, item, 'meaning'));
  const later = laterSection.segments.map(item => request(paragraph, item, 'text'));
  const turnEntries = turn.segments.map(item => request(scene, item, 'text'));
  const alternate = [{ rate: 20 }, { pitch: 10 }, { voiceId: 'en-US-AnaNeural' }].map(extra => {
    const { renderFingerprint, descriptor } = buildTextStructuredAudioRenderFingerprint({
      ...en[0].descriptor, content: section.segments[0].text, ...extra
    });
    return { ...en[0], fingerprint: renderFingerprint, descriptor };
  });
  const [low, high] = await Promise.all([getBlob(440), getBlob(660)]);
  const rows = [...en, ...id, ...later, ...turnEntries, ...alternate];
  const alternates = new Set(alternate.map(item => item.fingerprint));
  await connection.audio.submit(rows.map(item => ({ ...item, blob: alternates.has(item.fingerprint) ? high : low })));
  const expected = { standard: await digest(low), alternate: await digest(high) };
  const proofs = {};
  for (const entry of rows) {
    const read = await connection.audio.readRuntime(entry);
    const measured = await digest(await fetch(read.url).then(response => response.blob()));
    if (read.status !== 'ready' || measured !== read.binary.digest
      || measured !== expected[alternates.has(entry.fingerprint) ? 'alternate' : 'standard']) throw Error('Fixture binary proof mismatch');
    proofs[entry.fingerprint] = measured;
  }
  return { en, id, later, turnEntries, alternate, proofs, profiles: [en[0], ...alternate].map(entry => getBookRecordedProfileFromDescriptor(entry.descriptor)) };
}

export async function core2SetCard(connection, cardId, changes) {
  const { doc } = core2Model(connection);
  const card = doc.blocks.find(item => item.id === cardId);
  const result = await connection.session.dispatch({ type: 'block.update', payload: { id: card.id, cardAudioProfile: {
    workspaceUid: doc.uid, cardUid: card.uid, changes
  } } }, { expectedRevision: connection.session.getState().revision });
  if (!result.ok) throw Error(result.error.code);
  return true;
}

export function core2Eligibility(connection, cardId, unitId, mode = 'local-first', channels = ['text']) {
  const { doc } = core2Model(connection);
  const card = doc.blocks.find(item => item.id === cardId);
  const unit = card.units.find(item => item.id === unitId);
  return connection.audio.verifyFullUnitEligibility({ target: targetOf(doc, card, unit), channels,
    expectedRevision: connection.session.getState().revision, isCurrent: () => true,
    optionsByChannel: Object.fromEntries(channels.map(channel => [channel, { ...options, audioSourceMode: mode }])) });
}

export async function core2Corrupt(connection, fingerprint) {
  if (connection.dbName !== core2Library || !/^rf-sha256-[0-9a-f]{64}$/.test(fingerprint)) throw Error('Expected a Core2 fixture RF');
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
      tx.objectStore('audioBlob').put({ id, blob: new Blob(['damaged fixture'], { type: 'audio/mpeg' }) });
    });
  } finally { db.close(); }
}

export async function core2Repair(connection, entry) {
  return connection.audio.repair(entry, await getBlob(440));
}

export function core2ObserveDecoder() {
  const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
  const original = Context.prototype.decodeAudioData;
  const close = Context.prototype.close;
  const revoke = URL.revokeObjectURL;
  const observer = { decodes: 0, closed: 0, revoke: [], gate: null, rejectNext: false };
  Context.prototype.decodeAudioData = function (...args) {
    observer.decodes++;
    if (observer.rejectNext) {
      observer.rejectNext = false;
      return Promise.reject(Error('Controlled Full Unit decode failure'));
    }
    const gate = observer.gate;
    if (!gate || gate.entered) return original.apply(this, args);
    gate.entered = true;
    return new Promise((resolve, reject) => {
      gate.release = () => original.apply(this, args).then(resolve, reject);
    });
  };
  Context.prototype.close = function (...args) {
    observer.closed++;
    return close.apply(this, args);
  };
  URL.revokeObjectURL = function (url) {
    observer.revoke.push(url);
    return revoke.call(this, url);
  };
  window.core2Observer = observer;
  return true;
}

export async function core2WaveEvidence(media) {
  const blob = await fetch(media.src).then(response => response.blob());
  const view = new DataView(await blob.arrayBuffer());
  return { mimeType: blob.type, format: view.getUint16(20, true), channels: view.getUint16(22, true),
    sampleRate: view.getUint32(24, true), bits: view.getUint16(34, true), bytes: blob.size,
    duration: media.duration, listeningSpeed: media.playbackRate };
}

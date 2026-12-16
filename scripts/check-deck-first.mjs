import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { DECK_CACHE_STORAGE_KEY as decksKey, DECK_PROGRESS_KEY as progressKey,
  MASTERY_STORAGE_KEY_REFERENCE as masteryKey, STUDY_TRACKING_STORAGE_KEY_REFERENCE as trackingKey,
  classifyProLingoStorageKey } from '../src/domain/progress/storageSafetyDomain.js';
import { createProgressBackupPayload } from '../src/domain/progress/progressBackupDomain.js';
import { initializeDecks, rememberDeckNames, readDeckProgress, writeDeckProgress, parseDeckBackup, captureDeckProgress, restoreRow,
  emptyProgress, subset } from '../src/services/progress/deckProgress.js';
import { bookDemoCommand } from '../src/domain/text/bookDemos.js';
import { applyBookJsonImport } from '../src/domain/text/bookQaTransferDomain.js';
import { createPersistentBookQaDemo } from './fixtures/book-qa/persistent-demo.js';

const server = await createServer({ mode: 'stable-test', server: { middlewareMode: true, hmr: false }, logLevel: 'error' });
try {
  const { parseTableRecords, serializeTableRecords } = await server.ssrLoadModule('/src/utils/csvUtils.js');
  const { normalizeDeckEntry, mergeSourcePackBaselines } = await server.ssrLoadModule('/src/utils/multiSourceUtils.js');
  const { recordingIntent, playableInventory, attachToRows } = await server.ssrLoadModule('/src/domain/audio/tableRecording.js');
  const { getStableAudioIdentity } = await server.ssrLoadModule('/src/utils/audioUtils.js');
  const { buildSavedEntry, exportStamp } = await server.ssrLoadModule('/src/services/persistence/datasetPersistenceService.js');
  const { buildProLingoDemoDeckEntry } = await server.ssrLoadModule('/src/services/persistence/deckCacheLifecycleService.js');
  const { updateDeck } = await server.ssrLoadModule('/src/services/persistence/tableWriter.js');
  // No actual site data, playback, file downloads or provider requests.
  const values = new Map();
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, raw) => values.set(key, raw) };
  Object.defineProperty(globalThis, 'localStorage', { value: storage });
  Object.defineProperty(globalThis, 'navigator', { value: { locks: { request: async (name, action) => {
    assert.equal(name, 'prolingo-table-writer');
    return action();
  } } } });
  const one = buildProLingoDemoDeckEntry(true);
  const cards = parseTableRecords(one.content);
  const a = cards[0].id, b = cards[1].id, c = cards[2].id;
  const smaller = serializeTableRecords(cards.slice(0, 2));
  const legacy = { One: { ...one, content: smaller }, Two: serializeTableRecords([cards[0]]) };
  const mastery = { [a]: 'MASTERED', [b]: 'FAMILIAR', [c]: 'LEARNING', LOST: 'MASTERED' };
  const activity = { [a]: { studyCount: 5, firstStudiedAt: 100, lastStudiedAt: 500 } };
  const raw = JSON.stringify(legacy);
  values.set(decksKey, raw);
  values.set(masteryKey, 'broken');
  assert.throws(() => initializeDecks(storage, parseTableRecords));
  assert.equal(values.get(decksKey), raw);
  const v1 = JSON.stringify({ schemaVersion: 1, masteryByVocabId: mastery });
  values.set(masteryKey, v1);
  values.set(trackingKey, JSON.stringify({ schemaVersion: 1, activityByVocabId: activity }));
  assert.throws(() => initializeDecks({ ...storage, setItem(k,v) {
    if (k === progressKey) throw Error('quota');
    storage.setItem(k,v);
  } }, parseTableRecords), /quota/);
  const decks = JSON.parse(values.get(decksKey));
  const id = decks.One.deckId;
  const other = decks.Two.deckId;
  const initial = initializeDecks(storage, parseTableRecords);
  assert.deepEqual(initial, initializeDecks(storage, parseTableRecords));
  assert.equal(classifyProLingoStorageKey(progressKey), 'deckProgress');
  assert.deepEqual(initial.byDeckId[id].masteryByVocabId, { [b]: 'FAMILIAR', [c]: 'LEARNING' });
  assert.deepEqual(initial.unassigned.masteryByVocabId, { [a]: 'MASTERED', LOST: 'MASTERED' });
  assert.deepEqual(initial.unassigned.activityByVocabId, activity);
  assert.equal(values.get(masteryKey), v1);
  assert.equal(decks.Two.content, legacy.Two);
  assert.equal(normalizeDeckEntry({ content: smaller, baselineContent: '' }).baselineContent, '');
  assert.notEqual(id, other);
  const marker = { id, name: 'One', entry: JSON.stringify(decks.One), raw: JSON.stringify(initial) };
  await writeDeckProgress(storage, other, row => ({ ...row, queue: [a] }));
  await assert.rejects(writeDeckProgress(storage, id, emptyProgress, marker), /changed/);
  const moved = await writeDeckProgress(storage, id, (row, next) => {
    const incoming = subset(next.unassigned, new Set([a]));
    next.unassigned = subset(next.unassigned, new Set(['LOST']));
    return restoreRow(row, incoming);
  });
  assert.equal(moved.byDeckId[id].activityByVocabId[a].studyCount, 5);
  assert.deepEqual(moved.byDeckId[id].queue, []);
  assert.deepEqual(moved.byDeckId[other].queue, [a]);
  assert.deepEqual(moved.unassigned.masteryByVocabId, { LOST: 'MASTERED' });
  assert.equal(restoreRow(moved.byDeckId[id], moved.byDeckId[id]).activityByVocabId[a].studyCount, 5);
  await assert.rejects(captureDeckProgress(storage, 'test'), /prior/);
  const backup = parseDeckBackup((await captureDeckProgress(storage, 'test')).content);
  assert.deepEqual(backup.byDeckId, moved.byDeckId);
  const old = createProgressBackupPayload({ masteryByVocabId: mastery, activityByVocabId: activity });
  assert.deepEqual(parseDeckBackup(JSON.stringify(old)).unassigned.masteryByVocabId, mastery);
  assert.throws(() => parseDeckBackup(JSON.stringify({ ...old, masteryByVocabId: { BAD: 'wrong' } })));
  assert.throws(() => updateDeck('One', {}, one), /changed/);
  values.set(decksKey, JSON.stringify({ Renamed: decks.One }));
  await assert.rejects(writeDeckProgress(storage, other, emptyProgress), /available/);
  assert.equal(rememberDeckNames(storage, { Renamed: decks.One }).byDeckId[id].name, 'Renamed');
  const renamed = await writeDeckProgress(storage, id, row => ({ ...row, queue: [c] }));
  assert.equal(renamed.byDeckId[id].name, 'Renamed');
  assert.equal(renamed.byDeckId[id].masteryByVocabId[a], 'MASTERED');
  assert.deepEqual(renamed.byDeckId[other].queue, [a]);
  assert.deepEqual(initializeDecks(storage, parseTableRecords), readDeckProgress(storage));
  console.log('PASS migration, interruption, stale confirmation, backup, rename, orphan retention');

  const main = cards.slice(0, 2).map(row => ({ ...row, exp5En: '', exp5Idn: '' }));
  const pack = { main: { baselineContent: serializeTableRecords(main) },
    sentence: { baselineContent: 'VOCAB_ID,EN,IDN\n' + a + ',override,replace\nORPHAN,other,lain' },
    exp1: { baselineContent: 'VOCAB_ID,EN,IDN\n' + b + ',overlay,lapisan' } };
  const rows = mergeSourcePackBaselines(pack);
  rows[0].sentence = 'changed';
  rows[1].exp1En = 'new';
  rows[1].exp5Idn = 'baru';
  const saved = buildSavedEntry(serializeTableRecords(rows), pack, 100, 98, 12);
  assert.equal(saved.content, serializeTableRecords(mergeSourcePackBaselines(saved.sources)));
  assert.equal(saved.sources.sentence.baselineContent.split('\n').length, 3);
  assert(saved.sources.sentence.baselineContent.includes('ORPHAN'));
  assert(saved.sources.exp5.baselineContent.includes('baru'));
  const savedMain = parseTableRecords(saved.sources.main.baselineContent);
  assert.equal(savedMain[0].sentence, main[0].sentence);
  assert.equal(savedMain[1].exp1En, main[1].exp1En);
  assert.deepEqual(saved.meta, { maxAssignedNo: 100, maxManualId: 98, importedRowCount: 12 });
  assert.equal(exportStamp(new Date(2026,11,16,8,5,3)), '2026-12-16_080503');
  const original = cards[0], copy = { ...parseTableRecords(saved.content)[0], deckId: other };
  const settings = { generatorEngine: 'edge', edgeVoice: 'test', edgeRate: 0, edgePitch: 0 };
  const key = getStableAudioIdentity(original) + '_word';
  const intent = recordingIntent(original, 'word', settings);
  const inventory = { [key]: [{ render: intent.render, voiceId: 'test', engine: 'edge', part: 'word', vocabId: original.vocabId }] };
  const attached = attachToRows(inventory, [original]);
  assert.deepEqual(recordingIntent(copy, 'word', settings), intent);
  for (const inv of [inventory, attached]) {
    assert.equal(playableInventory(inv, [copy])[key].length, 1);
    for (const change of [{ no: 104, displayId: 104 }, { vocabId: 'OTHER', id: 'OTHER' }, { word: 'changed' }])
      assert.deepEqual(playableInventory(inv, [{ ...copy, ...change }]), {});
  }
  console.log('PASS source rebuild, sparse layers, shadowed MAIN, EXP, high-water, exact audio reuse');

  const before = createPersistentBookQaDemo();
  const command = bookDemoCommand('all', before.documents);
  const { result, snapshot } = applyBookJsonImport(before, command.payload, Date.now());
  assert.equal(result.documentIds.length, 3);
  const packs = command.payload.candidate.packs;
  assert.deepEqual(packs.map(p => [p.blocks.length, p.contentUnits.length, p.segments.length]), [[2,3,6],[2,5,6],[4,11,37]]);
  for (const p of packs) {
    assert(p.segments.every(s => s.text && s.meaning));
    assert.equal(p.audioVariants.length, 0);
    assert(!p.documents[0].metadata.bookBodyAudioProfilesV1);
  }
  const repeated = bookDemoCommand('mixed', snapshot.documents);
  assert.equal(repeated.payload.candidate.packs[0].documents[0].title, 'A Journey to London 3');
  console.log('PASS three bilingual Book demos and repeated copy');
} finally { await server.close(); }

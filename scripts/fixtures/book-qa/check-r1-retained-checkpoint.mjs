import { resolve } from 'node:path';

async function inspectRetainedCheckpoint(expectedOrigin, expectedProof) {
  const { TEXT_LIBRARY_DB_NAME, TEXT_LIBRARY_STORES } = await import('/src/constants/textDatabaseConstants.js');
  const { isBookQaWorkspace } = await import('/src/domain/text/bookQaCapabilities.js');
  const { decodeBookRecoveryArchive } = await import('/src/services/persistence/bookRecoveryArchive.js');
  const { prepareLegacyBookCutover } = await import('/src/services/persistence/bookLegacyCutover.js');
  const { validateArchivedLegacyBookRows } = await import('/src/services/persistence/textDataManagementPersistenceService.js');
  const { planTextV2MigrationCopy } = await import('/src/domain/text/textV2MigrationCopyDomain.js');
  const { createV1BaseStores } = await import('/src/services/persistence/textContentUnitPersistenceService.js');
  const { exactJson, requestResult, transactionDone } = await import('/scripts/fixtures/book-qa/r0-closure-storage.js');
  const assert = (condition, message) => { if (!condition) throw Error(message); };
  assert(location.origin === 'http://127.0.0.1:5194' && !(await indexedDB.databases()).length, 'Requires a fresh disposable Edge profile');
  const file = document.querySelector('#r1-checkpoint').files[0];
  const archive = await decodeBookRecoveryArchive(file, { physicalVersion: 1 });
  assert(archive.sourceOrigin === expectedOrigin && archive.library === TEXT_LIBRARY_DB_NAME && archive.proof === expectedProof
    && !archive.rows.legacyOnly && !archive.rows.portable, 'Unexpected source label or checkpoint proof');
  const { rows, preferences, audio } = archive;
  assert(rows.digests.length === 0 && audio.audioMeta.length === 0 && audio.audioBlob.length === 0 && audio.batchSessions.length === 0,
    'This focused rehearsal requires the approved Legacy-only sources without Text recordings');
  const keys = new Set(['prolingo_text_identity_v1', 'prolingo_text_main_reader_v1', 'prolingo_text_structured_preferences_v1',
    'prolingo_text_structured_audio_generation_preferences_v1']);
  assert(preferences.length === keys.size && preferences.every(([key, raw]) => {
    if (!keys.delete(key)) return false;
    if (raw === null) return true;
    if (typeof raw !== 'string') return false;
    const value = JSON.parse(raw);
    return Boolean(value) && Object.getPrototypeOf(value) === Object.prototype;
  }), 'Invalid scoped preference records');
  const request = indexedDB.open(TEXT_LIBRARY_DB_NAME, 1);
  request.onupgradeneeded = () => createV1BaseStores(request.result);
  const db = await requestResult(request);
  try {
    const stores = Object.values(TEXT_LIBRARY_STORES);
    const write = db.transaction(stores, 'readwrite', { durability: 'strict' });
    const done = transactionDone(write);
    for (const name of stores) for (const row of rows[name]) write.objectStore(name).add(row);
    await done;
    const read = db.transaction(stores, 'readonly');
    const restored = await Promise.all(stores.map(name => requestResult(read.objectStore(name).getAll())));
    assert(stores.every((name, i) => exactJson(restored[i]) === exactJson(rows[name])), 'Raw V1 IndexedDB rows differ after restore');
  } finally { db.close(); }
  for (const [key, raw] of preferences) if (raw !== null) localStorage.setItem(key, raw);
  const reread = await prepareLegacyBookCutover();
  assert(reread.proof === archive.proof && reread.recordings === 0 && reread.unresolved.length === 0,
    'Reopened V1 database, preferences or migration preflight differ');
  const plan = planTextV2MigrationCopy(validateArchivedLegacyBookRows(rows));
  assert(plan.snapshot.schemaVersion === 2 && plan.snapshot.documents.length === 1 && !plan.snapshot.documents.some(isBookQaWorkspace)
    && plan.snapshot.blocks.length === 3 && plan.snapshot.segments.length === 3
    && plan.snapshot.segments.every(segment => segment.uid && rows.segments.some(row =>
      row.id === segment.id && (row.uid == null || row.uid === segment.uid) && row.text === segment.text))
    && plan.snapshot.contentUnits.length === 0, 'V2 migration plan lost Legacy identities or created a Book Workspace');
  const dbNames = (await indexedDB.databases()).map(({ name }) => name);
  assert(!dbNames.some(name => name.startsWith('prolingo_book_')), 'Unexpected test-origin database: ' + dbNames.filter(name => name.startsWith('prolingo_book_')).join(', '));
  return { origin: expectedOrigin, sourceProof: archive.proof, bytes: file.size, stores: Object.values(TEXT_LIBRARY_STORES).length,
    legacyWorkspaces: 1, cards: 3, sentences: 3, bookWorkspaces: 0, readyRecordings: 0,
    legacyUidBackfill: rows.segments.filter(row => !row.uid).length, preferences: preferences.filter(([, raw]) => raw !== null).length, exactV1Readback: true, v2PlanVerified: true, routePublished: false };
}

export async function checkR1RetainedCheckpoint({ evaluate, wait, call, origin }) {
  const { PROLINGO_R1_ARCHIVE, PROLINGO_R1_ARCHIVE_ORIGIN, PROLINGO_R1_ARCHIVE_PROOF } = process.env;
  const validOrigin = ['https://prolingo.web.id', 'https://beta.prolingo.web.id'].includes(PROLINGO_R1_ARCHIVE_ORIGIN);
  if (!PROLINGO_R1_ARCHIVE || !validOrigin || !/^[0-9a-f]{64}$/u.test(PROLINGO_R1_ARCHIVE_PROOF)) throw Error('Expected the approved source file, origin and proof');
  await evaluate("(() => {const input = document.createElement('input'); input.id = 'r1-checkpoint'; input.type = 'file'; document.body.append(input);})()");
  const { root } = await call('DOM.getDocument');
  const { nodeId } = await call('DOM.querySelector', { nodeId: root.nodeId, selector: '#r1-checkpoint' });
  await call('DOM.setFileInputFiles', { nodeId, files: [resolve(PROLINGO_R1_ARCHIVE)] });
  const args = [PROLINGO_R1_ARCHIVE_ORIGIN, PROLINGO_R1_ARCHIVE_PROOF].map(value => JSON.stringify(value)).join(',');
  const result = await evaluate('(' + inspectRetainedCheckpoint.toString() + ')(' + args + ')');
  await call('Page.navigate', { url: origin + '/?qa=book-qa' });
  await wait("Boolean(document.querySelector('nav[aria-label=Environments]')) || [...document.querySelectorAll('button')].some(button => button.textContent.includes('Mulai Latihan'))", 'Normal Beta landing');
  await evaluate("[...document.querySelectorAll('button')].find(button => button.textContent.includes('Mulai Latihan'))?.click()");
  await wait("Boolean(document.querySelector('nav[aria-label=Environments]')) && document.body.innerText.includes('abandon')", 'Table startup from the normal shell');
  const mode = label => evaluate('[...document.querySelectorAll(\'nav[aria-label="Environments"] button\')].find(button => button.textContent === ' + JSON.stringify(label) + ').click()');
  await mode('Legacy');
  await wait("Boolean(document.querySelector('[data-legacy-placeholder]'))", 'Legacy placeholder');
  await mode('Book');
  await wait("Boolean(document.querySelector('[data-book-startup=migration-required]')) && fixtureV1Opens === 0", 'Retained V1 source requires separate activation');
  console.log(JSON.stringify({ ...result, tableStartup: true, normalShell: true, runtimeV1Opens: 0 }));
}

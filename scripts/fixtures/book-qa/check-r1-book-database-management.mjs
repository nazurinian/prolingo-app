import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

async function initializeRecoverySource() {
  if (location.origin !== 'http://127.0.0.1:5194' || (await indexedDB.databases()).length) throw Error('R1-B requires a fresh disposable browser profile');
  const { createLegacyTextMigrationPlan } = await import('/src/domain/text/textLibraryDomain.js');
  const { createTextIdentityStateFromContent } = await import('/src/domain/text/textIdentityDomain.js');
  const { backfillTextContentUnits } = await import('/src/domain/text/textContentUnitDomain.js');
  const { createProductionBookStore } = await import('/src/services/persistence/textDataManagementPersistenceService.js');
  const { createBookRecoveryRouteJournal } = await import('/src/services/persistence/bookRecoveryRouteJournal.js');
  const { createBookRecoveryPreferences } = await import('/src/services/persistence/bookRecoveryPreferences.js');
  const { newProductionBookLibrary, BOOK_ROUTE_DB, BOOK_PREFERENCES_DB } = await import('/src/services/persistence/bookProductionNames.js');
  const { snapshot } = backfillTextContentUnits({ ...createLegacyTextMigrationPlan(createTextIdentityStateFromContent('Legacy archive test.')),
    initialized: true });
  const library = newProductionBookLibrary();
  await createProductionBookStore(library).initialize({ snapshot });
  await createBookRecoveryPreferences(BOOK_PREFERENCES_DB).install(library, []);
  await createBookRecoveryRouteJournal(BOOK_ROUTE_DB).commit(0, { active: { library, generation: 1 }, pending: null });
  localStorage.setItem('prolingo_study_activity_v1', '{}');
  localStorage.setItem('prolingo-r1b-table-sentinel', 'preserve');
  return library;
}

async function exerciseRuntime(original) {
  const { createBookProductionRuntime } = await import('/src/services/persistence/bookProductionRuntime.js');
  const { createBookRecoveryRouteJournal } = await import('/src/services/persistence/bookRecoveryRouteJournal.js');
  const { BOOK_ROUTE_DB } = await import('/src/services/persistence/bookProductionNames.js');
  const { createProductionBookStore } = await import('/src/services/persistence/textDataManagementPersistenceService.js');
  const { collectBookPortableReferences, listBookPortableTargets } = await import('/src/domain/text/bookPortableAudioDomain.js');
  const active = await createBookProductionRuntime().open();
  const book = active.connection;
  const journal = await createBookRecoveryRouteJournal(BOOK_ROUTE_DB).read();
  const snapshot = book.session.getSnapshot();
  const uid = 'WSUID_8c4bcdb1-17cb-42e3-b660-1fafaed92c4f';
  const packageId = '5ba7c31e-4cce-46ed-8908-0e41db75ab1d';
  const recipe = book.packages.list(uid).find(row => row.packageId === packageId);
  const all = collectBookPortableReferences(snapshot, listBookPortableTargets(snapshot)).filter(ref => ref.binary);
  const heading = all.find(item => item.entry.kind === 'heading');
  const split = all.find(item => item.entry.kind === 'split');
  const full = all.find(item => item.entry.descriptor.engine === 'derived' && item.trustedComposition);
  const markers = (await createProductionBookStore(journal.active.library).readRecoveryRows()).meta.filter(row => row.key.startsWith('bookQaAudioCommitV1:'));
  if (recipe?.revision !== 3 || all.length !== 187 || markers.length !== 16 || journal.retainedLegacyLibrary !== original
    || journal.previous.library !== original || snapshot.documents.length !== 4) throw Error('Original Owner Book records, preset, receipts or Legacy retention differ');
  for (const target of [split, full, heading]) {
    const playback = target && await book.audio.readRuntime(target.entry, { withUrl: false });
    if (playback?.status !== 'ready' || playback.binary.digest !== target.binary.digest) throw Error('Restored recording did not resolve');
  }
  const previous = await createProductionBookStore(original).readRecoveryRows();
  if (!previous.documents.some(doc => doc.editorModel === 'legacy-line-v1')) throw Error('Retained Legacy source was lost');
  if (book.packages.getPlayback(uid).warning || book.packages.getPlayback(uid).value.packageId !== packageId) {
    throw Error('Saved Book preset preference did not reopen');
  }
  const stale = await window.r1bPrevious.connection.session.dispatch({ type: 'document.create', payload: { title: 'Forbidden stale writer', documentType: 'paragraph' } });
  if (stale.ok || !stale.error.message.includes('route changed')) throw Error('Old route writer was not fenced');
  const id = snapshot.documents.find(row => row.uid === uid).id;
  book.session.navigate({ workspaceId: id });
  const edit = await book.session.dispatch({ type: 'document.update', payload: { id, title: 'R1-B newer disposable edit' } });
  if (!edit.ok) throw Error(edit.error?.message ?? 'Could not edit the restored Book');
  active.close();
  return { library: journal.active.library, bindings: all.length, receipts: markers.length, recipeRevision: recipe.revision, runtimeSamples: 3 };
}

export async function checkR1BookDatabaseManagement({ evaluate, wait, call, origin, profile }) {
  const path = process.env.PROLINGO_R1B_OWNER_CHECKPOINT;
  if (!path) throw Error('Set the authorized Owner Book checkpoint path.');
  const archive = resolve(path);
  const run = (fn, ...args) => evaluate('(' + fn.toString() + ')(' + args.map(value => JSON.stringify(value)).join(',') + ')');
  const original = await run(initializeRecoverySource);
  await call('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: profile });
  const panel = '[data-book-database-management]';
  const click = (label, selector = 'body', last = false) => evaluate(
    '(() => { const root = document.querySelector(' + JSON.stringify(selector) + '); const buttons = [...root.querySelectorAll("button")].filter(b => b.textContent.trim() === '
    + JSON.stringify(label) + '); const button = buttons[' + (last ? 'buttons.length - 1' : '0') + '];if(!button || button.disabled)throw Error("Unavailable control"); button.click(); })()');
  const setFile = async (selector, file) => {
    const { root } = await call('DOM.getDocument');
    const { nodeId } = await call('DOM.querySelector', { nodeId: root.nodeId, selector });
    if (!nodeId) throw Error('Missing upload control');
    await call('DOM.setFileInputFiles', { nodeId, files: [file] });
  };
  const snapshots = () => readdir(profile).then(entries => entries.filter(name => /^ProLingo-Book-Backup-.+\.zip$/u.test(name)));
  const download = async (label) => {
    const before = new Set(await snapshots());
    await click(label, panel);
    for (let attempt = 0; attempt < 150; attempt++) {
      const added = (await snapshots()).find(name => !before.has(name));
      if (added) return join(profile, added);
      await delay(100);
    }
    throw Error(await evaluate('document.querySelector(' + JSON.stringify(panel) + ')?.querySelector("[role=alert]")?.textContent || "No completed backup download"'));
  };
  const text = (value, label) => wait('document.body.innerText.includes(' + JSON.stringify(value) + ')', label);
  const openPanel = async () => {
    await wait("Boolean(document.querySelector('nav[aria-label=Environments]')) || [...document.querySelectorAll('button')].some(b=>b.textContent.includes('Mulai Latihan'))", 'Normal Book shell');
    await evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent.includes('Mulai Latihan'))?.click()");
    await wait("Boolean(document.querySelector('nav[aria-label=Environments]'))", 'Environment navigation');
    await click('Book', 'nav[aria-label=Environments]');
    await wait("[...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Book Data')", 'Book entered');
    await click('Book Data');
    await click('Backup & Restore', '[data-book-data-manager]');
  };
  await call('Page.navigate', { url: origin });
  await openPanel();
  await call('Emulation.setDeviceMetricsOverride', { width: 360, height: 800, deviceScaleFactor: 1, mobile: true });
  if (!await evaluate('document.querySelector(' + JSON.stringify(panel) + ').getBoundingClientRect().width <= innerWidth')) throw Error('Mobile recovery panel overflows');
  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  const incoming = panel + ' input[type=file]';
  const damaged = await readFile(archive);
  // Flip one byte of the first audio entry, keeping the manifest and ZIP directory intact.
  const localData = offset => offset + 30 + damaged.readUInt16LE(offset + 26) + damaged.readUInt16LE(offset + 28);
  const firstAudio = localData(0) + damaged.readUInt32LE(18);
  if (damaged.readUInt32LE(firstAudio) !== 0x04034b50) throw Error('Expected a stored audio member');
  damaged[localData(firstAudio)] ^= 1;
  const damagedPath = join(profile, 'damaged-book-backup.zip');
  await writeFile(damagedPath, damaged);
  await setFile(incoming, damagedPath);
  await wait('Boolean(document.querySelector(' + JSON.stringify(panel + ' [role=alert]') + ')?.textContent)', 'Corrupt audio ZIP rejected');
  await setFile(incoming, archive);
  await text('187', 'Owner archive counts reviewed');
  const confirm = async label => {
    await click(label, panel);
    await click(label, 'body', true);
  };
  const currentFile = await download('Download current-library backup');
  const setSafety = file => setFile(panel + ' div.border-t input[type=file]', file);
  await setSafety(currentFile);
  await text('The saved backup matches', 'Verified current-library file');
  await evaluate('window.r1bStorageEstimate = navigator.storage.estimate; navigator.storage.estimate = async () => ({ usage: 100, quota: 101 });');
  await confirm('Restore and replace Book library');
  await text('not enough verified storage space', 'Insufficient staging quota rejected');
  await evaluate('navigator.storage.estimate = window.r1bStorageEstimate;');
  await setSafety(currentFile);
  await text('The saved backup matches', 'Verified file after quota refusal');
  // A second writer commits after the safety file was reviewed.
  await evaluate("(async()=>{ const { createBookProductionRuntime }=await import('/src/services/persistence/bookProductionRuntime.js'); window.r1bPrevious=await createBookProductionRuntime().open(); const result=await window.r1bPrevious.connection.session.dispatch({type:'document.create',payload:{title:'R1-B original disposable Book',documentType:'paragraph'}});if(!result.ok)throw Error(result.error.message); })()");
  await confirm('Restore and replace Book library');
  await text('Save and verify a new backup', 'Stale safety checkpoint rejected');
  const refreshedSafety = await download('Download current-library backup');
  await setSafety(refreshedSafety);
  await text('The saved backup matches', 'Refreshed safety file verified');
  await confirm('Restore and replace Book library');
  await text('Book backup restored.', 'Published restored Book');
  await text('Workspaces', 'Reconnected Book catalog');
  const evidence = await run(exerciseRuntime, original);
  await openPanel();
  await evaluate("document.querySelector('[data-book-database-management] input[type=checkbox]').click()");
  const optOut = await download('Download Book backup');
  await setFile(incoming, optOut);
  await text('Saved Book playback preference records included: 0.', 'Verified preference opt-out');
  await click('Review previous library', panel);
  await text('Previous Book library', 'Rollback review');
  const rollbackSafety = await download('Download current-library backup');
  await setSafety(rollbackSafety);
  await text('The saved backup matches', 'Rollback safety file verified');
  await confirm('Switch to previous library');
  await text('Previous Book library reopened.', 'Verified rollback');
  const after = await evaluate('(async()=>{const { createBookRecoveryRouteJournal }=await import("/src/services/persistence/bookRecoveryRouteJournal.js");const { BOOK_ROUTE_DB }=await import("/src/services/persistence/bookProductionNames.js");const { createProductionBookStore }=await import("/src/services/persistence/textDataManagementPersistenceService.js");const state=await createBookRecoveryRouteJournal(BOOK_ROUTE_DB).read();const previous=await createProductionBookStore(state.previous.library).loadState();return {active:state.active.library,previous:state.previous.library,newer:previous.snapshot.documents.some(row=>row.title==="R1-B newer disposable edit"),table:localStorage.getItem("prolingo-r1b-table-sentinel"),canonical:fixtureV1Opens,synthesis:fixtureSynthesisCalls};})()');
  if (after.active !== original || after.previous !== evidence.library || !after.newer || after.table !== 'preserve' || after.canonical || after.synthesis) {
    throw Error('Rollback lost newer writes or touched unrelated storage or providers');
  }
  const interrupted = await evaluate(`(async () => {
    const { createBookRecoveryRouteJournal } = await import('/src/services/persistence/bookRecoveryRouteJournal.js');
    const { BOOK_ROUTE_DB, newProductionBookLibrary } = await import('/src/services/persistence/bookProductionNames.js');
    const journal = createBookRecoveryRouteJournal(BOOK_ROUTE_DB);
    const state = await journal.read();
    const candidate = newProductionBookLibrary();
    await journal.commit(state.revision, { ...state, pending: {
      kind: 'book-database-restore', id: 'disposable-interruption', source: state.active, candidate
    } });
    return { active: state.active, previous: state.previous, candidate };
  })()`);
  await call('Page.navigate', { url: origin });
  await openPanel();
  await evaluate(`(async (expected) => {
    const { createBookRecoveryRouteJournal } = await import('/src/services/persistence/bookRecoveryRouteJournal.js');
    const { BOOK_ROUTE_DB } = await import('/src/services/persistence/bookProductionNames.js');
    const state = await createBookRecoveryRouteJournal(BOOK_ROUTE_DB).read();
    if (state.pending || state.active.library !== expected.active.library || state.active.generation !== expected.active.generation
      || state.previous.library !== expected.previous.library || state.active.library === expected.candidate) throw Error('Interrupted restore changed the active or previous route');
  })(${JSON.stringify(interrupted)})`);
  console.log(JSON.stringify({ ...evidence, staleWriterFenced: true, staleSafetyRejected: true, preferencesOptOut: true,
    corruptZipRejected: true, lowQuotaRejected: true, interruptedIntentAbandonedOnRestart: true,
    newerWritesPreservedOnRollback: true, legacyRetained: true, mobileWidth: 360, canonicalOpens: after.canonical, synthesis: after.synthesis }));
}

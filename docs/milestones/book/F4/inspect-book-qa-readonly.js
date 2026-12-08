// Review this function before running it in a DevTools console on the Book QA origin.
// It returns counts and statuses for one target without logging content, IDs or hashes.
(async function inspectBookQaReadOnly({ library, workspaceId, targetId, kind, channel }) {
  if (!/^prolingo_text_library_d3b_qa_[a-z0-9_-]+$/iu.test(library)
    || !['split', 'full', 'heading', 'mainTitle'].includes(kind) || !['text', 'meaning'].includes(channel)) {
    throw Error('Provide a Book QA library, target kind and channel');
  }
  const request = req => new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  const openExisting = async name => {
    if (!(await indexedDB.databases()).some(db => db.name === name)) return null;
    const opening = indexedDB.open(name);
    opening.onupgradeneeded = () => opening.transaction.abort();
    return request(opening);
  };
  const hexDigest = async bytes => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
    byte => byte.toString(16).padStart(2, '0')).join('');
  const db = await openExisting(library);
  if (!db) return { textDatabase: 'missing' };
  let workspace, target, variants = [], markers, schema, initialized;
  try {
    const tx = db.transaction(['meta', 'documents', 'blocks', 'segments', 'audioVariants'], 'readonly');
    const meta = tx.objectStore('meta');
    [schema, initialized, markers, workspace, target, variants] = await Promise.all([
      request(meta.get('schemaVersion')), request(meta.get('initialized')),
      request(meta.getAllKeys(IDBKeyRange.bound('bookQaAudioCommitV1:', 'bookQaAudioCommitV1:\uffff'))),
      request(tx.objectStore('documents').get(workspaceId)),
      kind === 'mainTitle' ? null : request(tx.objectStore(kind === 'split' ? 'segments' : 'blocks').get(targetId)),
      kind === 'split' ? request(tx.objectStore('audioVariants').index('bySegmentChannel').getAll([targetId, channel])) : []
    ]);
  } finally { db.close(); }
  const result = { dbVersion: db.version, schemaVersion: schema?.value ?? null, initialized: initialized?.value === true,
    webLocks: typeof navigator.locks?.request === 'function', voiceCount: globalThis.speechSynthesis?.getVoices().length ?? 0 };
  if (!workspace || (kind !== 'mainTitle' && target?.documentId !== workspace.id)) return { ...result, target: 'missing-or-outside-workspace' };
  let preference = null;
  let preferenceRead = 'missing';
  try {
    const raw = localStorage.getItem('prolingo-book-package-playback-v1:' + JSON.stringify([library, workspace.uid]));
    if (raw !== null) {
      preference = JSON.parse(raw);
      preferenceRead = preference?.schemaVersion === 1 ? 'version-1' : 'unrecognized';
    }
  } catch { preferenceRead = 'unreadable'; }
  const packages = workspace.metadata?.bookAudioPackagesV1?.packages;
  const selected = Array.isArray(packages) && packages.find(recipe => recipe.packageId === preference?.packageId);
  Object.assign(result, {
    preferenceRead,
    hasSavedPackageSelection: typeof preference?.packageId === 'string',
    selectedRecipePresent: Boolean(selected),
    recipeRevision: Number.isSafeInteger(selected?.revision) ? selected.revision : null,
    savedSource: ['local', 'tts-only'].includes(preference?.source) ? preference.source : null,
    savedPolicy: typeof preference?.policy === 'string'
      && ['auto', 'custom-tts', 'alternative-local', 'skip'].includes(preference.policy) ? preference.policy : null
  });
  const metadata = (kind === 'mainTitle' ? workspace : target)?.metadata;
  const refs = kind === 'split' ? variants.flatMap(({ metadata: variant }) =>
    Object.entries(variant?.bookAudioRenderReferencesV1 ?? {}))
    : kind === 'full' ? (metadata?.fullAudioArtifactsV1?.artifacts ?? []).filter(value => value.descriptor?.channel === channel)
      .map(value => [value.fullArtifactFingerprint, { binary: value.metadata?.bookAudioBinaryV1 }])
      : Object.entries(metadata?.bookHeadingAudioV1?.[channel] ?? {});
  const bound = refs.filter(([, ref]) => ref?.binary);
  result.unverifiedReferences = refs.length - bound.length + variants.filter(row =>
    !row.metadata?.bookAudioRenderReferencesV1 && row.metadata?.audioRenderFingerprintV1).length;
  result.referencesWithByteProof = bound.length;
  result.matchingBlobs = 0;
  result.missingBlobs = 0;
  result.mismatchedBlobs = 0;
  result.bindingsWithUnresolvedJob = 0;
  const namespace = await hexDigest(new TextEncoder().encode(library));
  const stage = await openExisting('prolingo_book_qa_audio_staging_v1__' + namespace);
  result.audioDatabasePresent = Boolean(stage);
  if (!stage) return { ...result, missingBlobs: bound.length };
  try {
    for (const [fingerprint, ref] of bound) {
      const key = namespace + '|' + fingerprint;
      const tx = stage.transaction(['audioMeta', 'audioBlob'], 'readonly');
      const [metaRow, bytesRow] = await Promise.all([
        request(tx.objectStore('audioMeta').get(key)), request(tx.objectStore('audioBlob').get(key))
      ]);
      const blob = bytesRow?.blob;
      if (!blob) result.missingBlobs++;
      else if (metaRow?.library === library && metaRow.mapKey === fingerprint && blob.size === ref.binary.bytes
        && metaRow.binary?.digest === ref.binary.digest && await hexDigest(await blob.arrayBuffer()) === ref.binary.digest) result.matchingBlobs++;
      else result.mismatchedBlobs++;
      if (metaRow?.batchSessionId) {
        const job = await request(stage.transaction('batchSessions', 'readonly').objectStore('batchSessions').get(metaRow.batchSessionId));
        if (!job || job.status !== 'committed' || !markers.includes('bookQaAudioCommitV1:' + metaRow.batchSessionId)) {
          result.bindingsWithUnresolvedJob++;
        }
      }
    }
  } finally { stage.close(); }
  return result;
})

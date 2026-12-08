// ProLingo V6 F4-HF1 — Zero-Input Read-Only Runtime Eligibility Diagnostic
// Paste into Microsoft Edge DevTools Console on the disconnected Book QA gate.
// Strictly read-only: guards opens, aborts version upgrades, uses only 'readonly' IDB transactions and
// localStorage reads. Never mutates DBs, staging journals, or preferences. Never logs authored text or Blobs.
(async function inspectBookQaRuntimeReadOnly(requestedLibrary = 'prolingo_text_library_d3b_qa_book_a2_manual') {
  const req = r => new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  const openExisting = async name => {
    const dbs = await indexedDB.databases();
    if (!dbs.some(db => db.name === name)) return null;
    const opening = indexedDB.open(name);
    opening.onupgradeneeded = () => opening.transaction.abort();
    return req(opening);
  };
  const hexDigest = async input => {
    const bytes = input instanceof ArrayBuffer ? new Uint8Array(input)
      : ArrayBuffer.isView(input) ? new Uint8Array(input.buffer, input.byteOffset, input.byteLength)
        : new TextEncoder().encode(String(input ?? ''));
    return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
      b => b.toString(16).padStart(2, '0')).join('');
  };
  const canonicalize = value => {
    if (Array.isArray(value)) return value.map(canonicalize);
    if (value && typeof value === 'object') {
      const out = {};
      for (const k of Object.keys(value).sort()) {
        if (value[k] !== undefined) out[k] = canonicalize(value[k]);
      }
      return out;
    }
    if (typeof value === 'string') return value.replace(/\r\n?/g, '\n');
    return value;
  };
  const canon = value => JSON.stringify(canonicalize(value));
  const canonHash = async (value, prefix) => `${prefix}-${await hexDigest(canon(value))}`;
  const isPlain = (value, allowed = null) => Boolean(value) && typeof value === 'object'
    && [Object.prototype, null].includes(Object.getPrototypeOf(value))
    && (!allowed || Object.keys(value).every(k => allowed.includes(k)));
  const token = (v, max = 128) => typeof v === 'string' && v.length > 0 && v.length <= max && v === v.trim();
  const uuidRe = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/u;
  const rfRe = /^rf-sha256-[a-f0-9]{64}$/u;
  const digestRe = /^[a-f0-9]{64}$/u;
  const sameLocale = (a, b) => String(a || '').toLowerCase().replaceAll('_', '-') === String(b || '').toLowerCase().replaceAll('_', '-');
  const matchingLanguage = (a, b) => sameLocale(a, b) || (
    (!String(a || '').includes('-') || !String(b || '').includes('-'))
    && String(a || '').split('-')[0].toLowerCase() === String(b || '').split('-')[0].toLowerCase()
  );
  const policies = ['auto', 'custom-tts', 'alternative-local', 'skip'];
  const isPolicy = v => policies.includes(v) || (Array.isArray(v) && v.length > 1 && v.length <= 8
    && v.at(-1) === 'skip' && v.every(s => policies.includes(s)) && new Set(v).size === v.length);
  const fallbackSteps = p => Array.isArray(p) ? p : p === 'skip' ? ['skip'] : [p, 'skip'];
  const isBrowserId = v => isPlain(v, ['voiceURI', 'name', 'lang'])
    && token(v.voiceURI, 512) && token(v.name, 256) && token(v.lang);
  const isBinary = v => isPlain(v, ['digest', 'format', 'bytes', 'sampleRate'])
    && typeof v.digest === 'string' && digestRe.test(v.digest) && ['mp3', 'wav'].includes(v.format)
    && Number.isSafeInteger(v.bytes) && v.bytes > 0 && v.bytes <= 64 * 1024 * 1024
    && Number.isSafeInteger(v.sampleRate) && v.sampleRate > 0;

  // 1. Discover Book QA databases & environment + async voice inventory
  const allDbs = await indexedDB.databases();
  const bookQaDbs = allDbs.filter(d => /^prolingo_text_library_d3b_qa_[a-z0-9_-]+$/iu.test(d.name || ''));
  const library = bookQaDbs.some(d => d.name === requestedLibrary) ? requestedLibrary : bookQaDbs[0]?.name || null;

  const synth = globalThis.speechSynthesis;
  const syncVoices = typeof synth?.getVoices === 'function' ? Array.from(synth.getVoices() || []) : [];
  let asyncVoices = syncVoices;
  let voicesWaitMs = 0;
  if (typeof synth?.getVoices === 'function' && syncVoices.length === 0) {
    const started = Date.now();
    asyncVoices = await new Promise(resolve => {
      let done = false;
      const finish = list => {
        if (done) return;
        done = true;
        synth.removeEventListener?.('voiceschanged', onChange);
        clearInterval(timer);
        clearTimeout(timeout);
        resolve(list);
      };
      const poll = () => {
        const list = Array.from(synth.getVoices() || []);
        if (list.length > 0) finish(list);
      };
      const onChange = () => poll();
      synth.addEventListener?.('voiceschanged', onChange);
      const timer = setInterval(poll, 100);
      const timeout = setTimeout(() => finish(Array.from(synth.getVoices() || [])), 1500);
      poll();
    });
    voicesWaitMs = Date.now() - started;
  }

  const voiceTupleCounts = new Map();
  for (const v of asyncVoices) {
    const key = `${v.voiceURI}||${v.name}||${String(v.lang || '').toLowerCase().replaceAll('_', '-')}`;
    voiceTupleCounts.set(key, (voiceTupleCounts.get(key) || 0) + 1);
  }
  const duplicateVoiceTuples = [...voiceTupleCounts.entries()].filter(([, count]) => count > 1).length;

  const uiHost = {
    origin: location.origin,
    urlPath: location.pathname,
    dbQueryParam: new URLSearchParams(location.search).get('db'),
    disconnectedGateVisible: Boolean(document.querySelector('[data-book-qa-host="disconnected"]')),
    visibleBookQaErrorCode: document.querySelector('[data-book-qa-error]')?.getAttribute('data-book-qa-error') || null
  };

  if (!library) {
    const out = { error: 'NO_BOOK_QA_DB_ON_ORIGIN', uiHost, foundBookQaDbs: bookQaDbs.map(d => ({ name: d.name, version: d.version })) };
    console.log(JSON.stringify(out, null, 2));
    return out;
  }

  // 2. Read Text DB (readonly)
  const db = await openExisting(library);
  if (!db) return { error: 'DB_OPEN_FAILED', library };
  let metaRecords, documents, blocks, contentUnits, segments, audioVariants;
  try {
    const hasUnits = db.objectStoreNames.contains('contentUnits');
    const storeNames = ['meta', 'documents', 'blocks', 'segments', 'audioVariants', ...(hasUnits ? ['contentUnits'] : [])];
    const tx = db.transaction(storeNames, 'readonly');
    [metaRecords, documents, blocks, segments, audioVariants, contentUnits] = await Promise.all([
      req(tx.objectStore('meta').getAll()),
      req(tx.objectStore('documents').getAll()),
      req(tx.objectStore('blocks').getAll()),
      req(tx.objectStore('segments').getAll()),
      req(tx.objectStore('audioVariants').getAll()),
      hasUnits ? req(tx.objectStore('contentUnits').getAll()) : Promise.resolve([])
    ]);
  } finally { db.close(); }

  const metaMap = new Map(metaRecords.map(r => [r.key, r.value]));
  const commitMarkers = new Map(metaRecords.filter(r => String(r.key).startsWith('bookQaAudioCommitV1:'))
    .map(r => [String(r.key).slice('bookQaAudioCommitV1:'.length), r.value]));

  // 3. Full read-only staging journal audit (Boundary 3 / Cold-Read Poisoning check)
  const namespace = await hexDigest(library);
  const stagingName = 'prolingo_book_qa_audio_staging_v1__' + namespace;
  const stage = await openExisting(stagingName);
  // A storage-only estimate of the baseline recovery checks. It cannot
  // reproduce the live lock, transaction timing, full validators or playback.
  const journalAudit = {
    stagingPresent: Boolean(stage),
    totalJobs: 0,
    statusCounts: {},
    unresolvedJobs: [],
    wouldRecoverThrow: false,
    recoverThrowReasons: [],
    totalAudioMetaRows: 0,
    totalAudioBlobRows: 0
  };
  let stageMetaById = new Map();
  let stageBlobById = new Map();
  if (stage) {
    try {
      const tx = stage.transaction(['batchSessions', 'audioMeta', 'audioBlob'], 'readonly');
      const [jobs, metas, blobs] = await Promise.all([
        req(tx.objectStore('batchSessions').getAll()),
        req(tx.objectStore('audioMeta').getAll()),
        req(tx.objectStore('audioBlob').getAll())
      ]);
      journalAudit.totalJobs = jobs.length;
      journalAudit.totalAudioMetaRows = metas.length;
      journalAudit.totalAudioBlobRows = blobs.length;
      stageMetaById = new Map(metas.map(m => [m.id, m]));
      stageBlobById = new Map(blobs.map(b => [b.id, b]));
      for (const job of jobs) {
        const st = String(job?.status ?? 'undefined');
        journalAudit.statusCounts[st] = (journalAudit.statusCounts[st] || 0) + 1;
        if (['committed', 'precommit-failed'].includes(job?.status)) continue;
        const reasons = [];
        if (job?.library !== library || !uuidRe.test(String(job?.id || '')) || !uuidRe.test(String(job?.connectionId || ''))
          || !['provisional', 'committing', 'uncertain', 'committed-unaccepted'].includes(job?.status)) {
          reasons.push('INVALID_AUDIO_JOURNAL:metadata');
        }
        const marker = commitMarkers.get(job?.id);
        if (marker) {
          const expectedMarker = { id: job.id, connectionId: job.connectionId, library: job.library };
          if (canon(marker) !== canon(expectedMarker)) reasons.push('INVALID_AUDIO_JOURNAL:marker-mismatch');
          let missingOrMismatchedStaging = 0;
          for (const entry of (job.entries || [])) {
            const aid = `${namespace}|${entry.fingerprint}`;
            const m = stageMetaById.get(aid);
            const b = stageBlobById.get(aid)?.blob;
            if (!b || !m || m.library !== library || m.mapKey !== entry.fingerprint
              || canon(m.binary) !== canon(entry.binary) || b.size !== entry.binary?.bytes) {
              missingOrMismatchedStaging++;
            }
          }
          if (missingOrMismatchedStaging > 0) reasons.push(`AUDIO_READBACK_FAILED:${missingOrMismatchedStaging}-entries`);
        } else if (job?.status === 'committed-unaccepted') {
          reasons.push('AUDIO_RECONCILIATION_REQUIRED:missing-marker');
        }
        journalAudit.unresolvedJobs.push({
          status: job?.status ?? null,
          entryCount: Array.isArray(job?.entries) ? job.entries.length : null,
          hasMarker: Boolean(marker),
          wouldThrow: reasons.length > 0,
          reasons
        });
        if (reasons.length > 0) {
          journalAudit.wouldRecoverThrow = true;
          journalAudit.recoverThrowReasons.push(...reasons);
        }
      }
    } finally { stage.close(); }
  }

  // Exact profile & recipe validator mirroring bookQaAudioPackageDomain.js
  const profileFields = ['engine', 'voiceId', 'rate', 'pitch', 'language', 'rendererVersion', 'codecProfile', 'schemaVersion', 'derivationVersion'];
  const validateExactProfile = (val, language, rep) => {
    if (!isPlain(val, profileFields) || !profileFields.every(f => Object.hasOwn(val, f))) return 'missing-or-extra-fields';
    if (!['engine', 'voiceId', 'language', 'rendererVersion', 'codecProfile'].every(f => token(val[f]))) return 'bad-string-token';
    if (val.engine !== 'edge') return `engine:${val.engine}`;
    if (val.language !== language) return `language-mismatch:${val.language}!=${language}`;
    if (!Number.isInteger(val.rate) || Math.abs(val.rate) > 50) return `bad-rate:${val.rate}`;
    if (!Number.isInteger(val.pitch) || Math.abs(val.pitch) > 20) return `bad-pitch:${val.pitch}`;
    if (!Number.isSafeInteger(val.schemaVersion) || val.schemaVersion < 1) return `bad-schema:${val.schemaVersion}`;
    if (rep === 'full' ? val.derivationVersion === null : val.derivationVersion !== null) return `bad-derivation:${val.derivationVersion}`;
    return null;
  };
  const isCompatibleProfile = (val, language, rep) => {
    const full = rep === 'full';
    return val?.engine === 'edge' && val.language === language
      && val.rendererVersion === 'prolingo-edge-v1' && val.codecProfile === 'mp3-default-v1'
      && val.schemaVersion === (full ? 2 : 1)
      && val.derivationVersion === (full ? 'full-audio-v1' : null);
  };
  const validateAssignment = (a, lang, rep, label, errs) => {
    if (!isPlain(a, ['profile', 'browser', 'alternatives', 'policy'])) { errs.push(`${label}:bad-shape`); return; }
    const pe = validateExactProfile(a.profile, lang, rep);
    if (pe) errs.push(`${label}.profile:${pe}`);
    if (a.policy !== undefined && !isPolicy(a.policy)) errs.push(`${label}.policy:invalid`);
    const alts = a.alternatives ?? [];
    if (!Array.isArray(alts) || alts.length > 8) errs.push(`${label}.alternatives:invalid`);
    else alts.forEach((alt, i) => {
      const ae = validateExactProfile(alt, lang, rep);
      if (ae) errs.push(`${label}.alternatives[${i}]:${ae}`);
    });
    if (a.browser !== undefined) {
      if (!isPlain(a.browser, ['identity', 'method', 'providerVoiceId']) || !isBrowserId(a.browser.identity)
        || !matchingLanguage(a.browser.identity.lang, lang) || a.browser.method !== 'confirmed'
        || a.browser.providerVoiceId !== a.profile?.voiceId) {
        errs.push(`${label}.browser:invalid`);
      }
    }
  };
  const validateRecipeDetailed = (recipe, doc) => {
    const errs = [];
    const langOf = ch => String((ch === 'meaning' ? doc?.meaningLanguage : doc?.textLanguage) ?? '').trim() || (ch === 'meaning' ? 'id' : 'en');
    if (!isPlain(recipe, ['packageId', 'workspaceUid', 'revision', 'name', 'narrator', 'heading', 'speakers', 'exceptions', 'policy'])) {
      errs.push('recipe:bad-top-level-fields');
    }
    if (!uuidRe.test(String(recipe?.packageId || ''))) errs.push('recipe:bad-packageId');
    if (!Number.isSafeInteger(recipe?.revision) || recipe.revision <= 0) errs.push('recipe:bad-revision');
    if (!token(recipe?.name)) errs.push('recipe:bad-name');
    if (recipe?.workspaceUid !== doc?.uid) errs.push('recipe:workspaceUid-mismatch');
    if (!isPolicy(recipe?.policy)) errs.push('recipe:bad-policy');
    if (isPlain(recipe?.narrator, ['text', 'meaning'])) {
      for (const [ch, bySlot] of Object.entries(recipe.narrator)) {
        if (!isPlain(bySlot, ['split', 'full'])) errs.push(`narrator.${ch}:bad-slots`);
        else for (const [slot, val] of Object.entries(bySlot)) validateAssignment(val, langOf(ch), slot, `narrator.${ch}.${slot}`, errs);
      }
    } else errs.push('narrator:invalid');
    if (isPlain(recipe?.heading, ['text', 'meaning'])) {
      for (const [ch, bySlot] of Object.entries(recipe.heading)) {
        if (!isPlain(bySlot, ['heading'])) errs.push(`heading.${ch}:bad-slots`);
        else {
          const val = bySlot.heading;
          if (val?.mode === 'follow-narrator') {
            if (!isPlain(val, ['mode', 'policy']) || (val.policy !== undefined && !isPolicy(val.policy))) errs.push(`heading.${ch}:bad-follow`);
          } else validateAssignment(val, langOf(ch), 'heading', `heading.${ch}`, errs);
        }
      }
    } else errs.push('heading:invalid');
    if (!Array.isArray(recipe?.speakers) || recipe.speakers.length > 128) errs.push('speakers:invalid');
    else recipe.speakers.forEach((sp, i) => {
      if (!isPlain(sp, ['speakerId', 'channels']) || !token(sp.speakerId) || !isPlain(sp.channels, ['text', 'meaning'])) {
        errs.push(`speakers[${i}]:bad-shape`);
      } else {
        for (const [ch, bySlot] of Object.entries(sp.channels)) {
          if (!isPlain(bySlot, ['split'])) errs.push(`speakers[${i}].${ch}:bad-slots`);
          else validateAssignment(bySlot.split, langOf(ch), 'split', `speakers[${i}].${ch}.split`, errs);
        }
      }
    });
    if (!Array.isArray(recipe?.exceptions) || recipe.exceptions.length > 256) errs.push('exceptions:invalid');
    else recipe.exceptions.forEach((ex, i) => {
      if (!['text', 'meaning'].includes(ex?.channel) || !['full', 'split', 'heading'].includes(ex?.representation)) {
        errs.push(`exceptions[${i}]:bad-channel-or-rep`);
      } else validateAssignment(ex.assignment, langOf(ex.channel), ex.representation, `exceptions[${i}]`, errs);
    });
    const bytes = new TextEncoder().encode(canon(recipe)).length;
    if (bytes > 64 * 1024) errs.push(`recipe:oversized:${bytes}`);
    return { valid: errs.length === 0, errors: errs.slice(0, 12), canonicalBytes: bytes };
  };

  // Validate saved localStorage preference mirroring bookQaPackagePlaybackPreferences.js
  const scopeFields = {
    global: [], heading: [], narrator: [], speaker: ['speakerId'], card: ['cardId', 'cardUid'],
    sentence: ['cardId', 'cardUid', 'unitId', 'unitUid', 'segmentId', 'segmentUid']
  };
  const validatePrefDetailed = pref => {
    const errs = [];
    const allowedTop = ['schemaVersion', 'packageId', 'source', 'rates', 'tts', 'policy', 'policies'];
    if (!isPlain(pref, allowedTop)) errs.push('pref:bad-top-keys');
    if (pref?.schemaVersion !== 1) errs.push(`pref:bad-schemaVersion:${pref?.schemaVersion}`);
    if (pref?.packageId !== null && !uuidRe.test(String(pref?.packageId || ''))) errs.push('pref:bad-packageId');
    if (!['local', 'tts-only'].includes(pref?.source)) errs.push(`pref:bad-source:${pref?.source}`);
    if (pref?.policy !== null && !isPolicy(pref?.policy)) errs.push('pref:bad-policy');
    for (const [kind, list] of [['rate', pref?.rates], ['tts', pref?.tts], ['policy', pref?.policies]]) {
      if (!Array.isArray(list) || list.length > 256) { errs.push(`pref.${kind}:not-array`); continue; }
      const seen = new Set();
      for (const item of list) {
        if (!Object.hasOwn(scopeFields, item?.scope)) { errs.push(`pref.${kind}:bad-scope`); continue; }
        const keys = scopeFields[item.scope];
        const allowed = kind === 'rate' ? ['rate'] : kind === 'policy' ? ['policy'] : ['rate', 'voice'];
        const ok = isPlain(item, ['scope', 'channel', ...keys, ...allowed]) && keys.every(k => token(item[k]))
          && ['text', 'meaning'].includes(item.channel)
          && (item.rate === undefined ? kind !== 'rate' : Number.isFinite(item.rate) && item.rate >= 0.5 && item.rate <= 2)
          && (kind !== 'tts' || item.voice !== undefined || item.rate !== undefined)
          && (kind !== 'policy' || isPolicy(item.policy))
          && (item.voice === undefined || isBrowserId(item.voice));
        if (!ok) errs.push(`pref.${kind}:invalid-entry`);
        const sk = JSON.stringify([item.scope, item.channel, ...keys.map(k => item[k])]);
        if (seen.has(sk)) errs.push(`pref.${kind}:duplicate-scope`);
        seen.add(sk);
      }
    }
    return { valid: errs.length === 0, errors: errs.slice(0, 12) };
  };

  const inspectAudioMagic = async blob => {
    if (!blob) return null;
    const head = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
    const hex = Array.from(head, b => b.toString(16).padStart(2, '0')).join('');
    const isId3 = head[0] === 0x49 && head[1] === 0x44 && head[2] === 0x33;
    const isMp3Sync = head[0] === 0xff && (head[1] & 0xe0) === 0xe0;
    const isRiff = head[0] === 0x52 && head[1] === 0x49 && head[2] === 0x46 && head[3] === 0x46;
    return { size: blob.size, mimeType: blob.type || null, headerClass: isId3 ? 'mp3-id3' : isMp3Sync ? 'mp3-frame' : isRiff ? 'wav-riff' : 'unknown', headHex: hex };
  };

  const matchVoice = (identity, inventory) => {
    if (!identity) return { status: 'unpaired', matchCount: 0 };
    const matches = inventory.filter(v => v.voiceURI === identity.voiceURI && v.name === identity.name && sameLocale(v.lang, identity.lang));
    return {
      status: matches.length === 1 ? 'available' : matches.length > 1 ? 'ambiguous-duplicate' : (inventory.length === 0 ? 'checking' : 'unavailable'),
      matchCount: matches.length,
      savedLang: identity.lang,
      localService: matches[0]?.localService ?? null
    };
  };

  const resolveScoped = (list, block, unit, seg, channel, role, speakerId, field) => {
    const matches = (list || []).filter(v => v.channel === channel && v[field] !== undefined);
    const cardOk = v => v.cardId === block?.id && v.cardUid === block?.uid;
    return (unit && matches.find(v => v.scope === 'sentence' && cardOk(v) && v.unitId === unit.id && v.unitUid === unit.uid
      && v.segmentId === seg.id && v.segmentUid === seg.uid)?.[field])
      ?? matches.find(v => v.scope === 'card' && cardOk(v))?.[field]
      ?? matches.find(v => v.scope === role && (role !== 'speaker' || v.speakerId === speakerId))?.[field]
      ?? matches.find(v => v.scope === 'global')?.[field] ?? null;
  };

  // 4. Inspect every Workspace and detailed target slot eligibility
  const workspaceReports = [];
  for (const doc of documents) {
    const docBlocks = blocks.filter(b => b.documentId === doc.id).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    const docUnits = contentUnits.filter(u => u.documentId === doc.id);
    const docSegments = segments.filter(s => s.documentId === doc.id).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    const prefKey = 'prolingo-book-package-playback-v1:' + JSON.stringify([library, doc.uid]);
    let rawPrefStr = null, rawPref = null, prefParseErr = null;
    try {
      rawPrefStr = localStorage.getItem(prefKey);
      if (rawPrefStr !== null) rawPref = JSON.parse(rawPrefStr);
    } catch (e) { prefParseErr = String(e?.message || e); }
    const prefCheck = rawPref ? validatePrefDetailed(rawPref) : { valid: rawPrefStr === null, errors: prefParseErr ? [prefParseErr] : [] };

    const rawPkgContainer = doc.metadata?.bookAudioPackagesV1;
    const rawPackages = Array.isArray(rawPkgContainer?.packages) ? rawPkgContainer.packages : [];
    const recipeChecks = rawPackages.map(r => ({ packageIdPresent: Boolean(r?.packageId), revision: r?.revision ?? null, policy: r?.policy ?? null, ...validateRecipeDetailed(r, doc) }));
    const selectedRawRecipe = rawPref?.packageId ? rawPackages.find(r => r?.packageId === rawPref.packageId) : null;
    const selectedRecipeCheck = selectedRawRecipe ? validateRecipeDetailed(selectedRawRecipe, doc) : null;
    const effectivePackageActive = Boolean(rawPref && prefCheck.valid && selectedRawRecipe && selectedRecipeCheck?.valid);

    // Pick sample targets: first paragraph segment + first conversation segment in this Workspace
    const sampleTargets = [];
    for (const blockType of ['paragraph', 'conversation']) {
      const blk = docBlocks.find(b => b.blockType === blockType && b.metadata?.paragraphRole !== 'title');
      if (!blk) continue;
      const seg = docSegments.find(s => s.blockId === blk.id && (String(s.text || '').trim() || String(s.meaning || '').trim()));
      if (seg) sampleTargets.push({ blockType, block: blk, unit: docUnits.find(u => u.id === seg.unitId) || null, segment: seg });
    }

    const slotDiagnostics = [];
    for (const { blockType, block, unit, segment } of sampleTargets) {
      // Console-paste build mirrors getTextStructuredSegmentSpeakerId.
      const speakerId = String(segment.metadata?.speakerIdentityV1 ?? '').trim() || null;
      const role = blockType === 'paragraph' ? 'narrator' : 'speaker';
      for (const channel of ['text', 'meaning']) {
        const content = String(segment[channel] ?? '').replace(/\r\n?/g, '\n').trim();
        if (!content) continue;
        const lang = String((channel === 'meaning' ? doc.meaningLanguage : doc.textLanguage) ?? '').trim() || (channel === 'meaning' ? 'id' : 'en');
        const contentFp = await canonHash({ version: 2, channel, content }, 'sha256');
        const segVariants = audioVariants.filter(v => v.segmentId === segment.id && v.channel === channel);

        // Inspect all stored references on this segment/channel + strict validateReferences check
        const storedRefs = [];
        let invalidReferenceVariants = 0;
        for (const variant of segVariants) {
          const map = variant.metadata?.bookAudioRenderReferencesV1;
          if (!map) continue;
          let mapValid = isPlain(map) && Object.keys(map).length <= 64;
          for (const [rf, ref] of Object.entries(map)) {
            const rfComputed = ref?.descriptor ? await canonHash(ref.descriptor, 'rf-sha256') : null;
            const entryValid = rfRe.test(rf) && isPlain(ref, ['descriptor', 'binary'])
              && (!ref.binary || (isBinary(ref.binary) && rfComputed === rf));
            if (!entryValid) mapValid = false;
            const aid = `${namespace}|${rf}`;
            const stMeta = stageMetaById.get(aid);
            const stBlob = stageBlobById.get(aid)?.blob;
            const stageMetaBinaryExact = Boolean(stMeta && ref?.binary && canon(stMeta.binary) === canon(ref.binary)
              && stMeta.library === library && stMeta.mapKey === rf);
            const magic = await inspectAudioMagic(stBlob);
            storedRefs.push({
              variantVoiceId: variant.voiceId,
              engine: ref?.descriptor?.engine ?? null,
              voiceId: ref?.descriptor?.voiceId ?? null,
              language: ref?.descriptor?.language ?? null,
              rate: ref?.descriptor?.rate ?? null,
              pitch: ref?.descriptor?.pitch ?? null,
              rendererVersion: ref?.descriptor?.rendererVersion ?? null,
              codecProfile: ref?.descriptor?.codecProfile ?? null,
              schemaVersion: ref?.descriptor?.schemaVersion ?? null,
              contentMatchesCurrentText: ref?.descriptor?.contentFingerprint === contentFp,
              rfMatchesDescriptor: rfComputed === rf,
              refEntryValid: entryValid,
              stageMetaBinaryExact,
              blobPresent: Boolean(stBlob),
              blobSizeMatchesRef: Boolean(stBlob && ref?.binary && stBlob.size === ref.binary.bytes),
              audioMagic: magic
            });
          }
          if (!mapValid) invalidReferenceVariants++;
        }

        // Resolve exact Package slot if effectivePackageActive
        let packageSlotDiag = null;
        if (effectivePackageActive) {
          const scopedExceptions = (selectedRawRecipe.exceptions || []).filter(ex =>
            ex.cardId === block.id && ex.cardUid === block.uid && ex.channel === channel && ex.representation === 'split');
          const ex = (unit && scopedExceptions.find(e => e.segmentId === segment.id && e.segmentUid === segment.uid && e.unitId === unit.id && e.unitUid === unit.uid))
            || scopedExceptions.find(e => e.speakerId && e.speakerId === speakerId)
            || scopedExceptions.find(e => e.segmentId === undefined && !e.speakerId);
          const savedRole = role === 'speaker'
            ? (selectedRawRecipe.speakers || []).find(s => s.speakerId === speakerId)?.channels
            : selectedRawRecipe[role];
          const assignment = role === 'speaker' && !savedRole ? null : ex?.assignment ?? savedRole?.[channel]?.split ?? null;
          const scopedPolicy = resolveScoped(rawPref.policies, block, unit, segment, channel, role, speakerId, 'policy');
          const effectivePolicy = rawPref.source === 'tts-only'
            ? ['custom-tts', 'skip']
            : fallbackSteps(scopedPolicy ?? rawPref.policy ?? assignment?.policy ?? selectedRawRecipe.policy);
          const candidates = assignment?.profile ? [assignment.profile, ...(assignment.alternatives || [])] : [];
          const eligibleCandidates = rawPref.source === 'tts-only' ? []
            : candidates.slice(0, effectivePolicy.includes('alternative-local') ? candidates.length : 1);

          const candidateChecks = [];
          for (let i = 0; i < candidates.length; i++) {
            const prof = candidates[i];
            const compat = isCompatibleProfile(prof, lang, 'split');
            const expectedDescriptor = {
              schemaVersion: 1, contentFingerprint: contentFp, channel, language: lang,
              engine: 'edge', voiceId: String(prof.voiceId || '').trim(),
              rate: Number(prof.rate) || 0, pitch: Number(prof.pitch) || 0,
              rendererVersion: prof.rendererVersion, codecProfile: prof.codecProfile
            };
            const expectedRf = await canonHash(expectedDescriptor, 'rf-sha256');
            const matchingVariant = segVariants.find(v => v.source === 'generated' && v.engine === 'edge' && v.voiceId === expectedDescriptor.voiceId);
            const exactRef = matchingVariant?.metadata?.bookAudioRenderReferencesV1?.[expectedRf] || null;
            const exactDescriptorEq = Boolean(exactRef && canon(exactRef.descriptor) === canon(expectedDescriptor));
            const aid = `${namespace}|${expectedRf}`;
            const stMeta = stageMetaById.get(aid);
            const stBlob = stageBlobById.get(aid)?.blob;
            candidateChecks.push({
              rank: i === 0 ? 'primary' : `alternative-${i}`,
              permittedByPolicy: i < eligibleCandidates.length,
              profileTuple: { voiceId: prof.voiceId, language: prof.language, rate: prof.rate, pitch: prof.pitch, rendererVersion: prof.rendererVersion, codecProfile: prof.codecProfile, schemaVersion: prof.schemaVersion, derivationVersion: prof.derivationVersion },
              compatibleWithCurrentRuntime: compat,
              matchingVariantExists: Boolean(matchingVariant),
              exactRfBoundInVariant: Boolean(exactRef?.binary),
              exactDescriptorCanonicalMatch: exactDescriptorEq,
              stagingMetaExactMatch: Boolean(stMeta && exactRef?.binary && canon(stMeta.binary) === canon(exactRef.binary) && stMeta.library === library && stMeta.mapKey === expectedRf),
              stagingBlobReady: Boolean(stBlob && exactRef?.binary && stBlob.size === exactRef.binary.bytes)
            });
          }

          const customTtsVoice = resolveScoped(rawPref.tts, block, unit, segment, channel, role, speakerId, 'voice');
          packageSlotDiag = {
            role,
            speakerRegisteredInRecipe: role === 'speaker' ? Boolean(savedRole) : null,
            assignmentPresent: Boolean(assignment),
            effectiveSource: rawPref.source,
            effectivePolicy,
            primaryProfileMatchesAnyStoredBlob: candidateChecks[0]?.exactRfBoundInVariant === true && candidateChecks[0]?.stagingBlobReady === true,
            anyAlternativeMatchesStoredBlob: candidateChecks.slice(1).some(c => c.exactRfBoundInVariant && c.stagingBlobReady),
            candidateChecks,
            browserPairing: {
              autoSyncCheck: matchVoice(assignment?.browser?.identity || null, syncVoices),
              autoAsyncCheck: matchVoice(assignment?.browser?.identity || null, asyncVoices),
              customTtsSaved: Boolean(customTtsVoice),
              customTtsAsyncCheck: customTtsVoice ? matchVoice(customTtsVoice, asyncVoices) : null
            }
          };
        }

        // Also inspect Full Card artifacts for this block/channel
        const fullArtifacts = (block.metadata?.fullAudioArtifactsV1?.artifacts || []).filter(a => a?.descriptor?.channel === channel);
        slotDiagnostics.push({
          blockType,
          channel,
          workspaceLanguage: lang,
          storedVariantCount: segVariants.length,
          storedRefCount: storedRefs.length,
          invalidReferenceVariants,
          storedRefs,
          fullArtifactCount: fullArtifacts.length,
          packageSlotDiag
        });
      }
    }

    workspaceReports.push({
      workspaceIndex: workspaceReports.length + 1,
      documentType: doc.documentType,
      editorModel: doc.editorModel,
      hasUid: Boolean(doc.uid),
      textLanguage: doc.textLanguage,
      meaningLanguage: doc.meaningLanguage,
      blockCount: docBlocks.length,
      unitCount: docUnits.length,
      segmentCount: docSegments.length,
      prefPresent: rawPrefStr !== null,
      prefValid: prefCheck.valid,
      prefErrors: prefCheck.errors,
      prefSummary: rawPref ? {
        source: rawPref.source,
        topPolicy: rawPref.policy,
        scopedRatesCount: Array.isArray(rawPref.rates) ? rawPref.rates.length : null,
        scopedTtsCount: Array.isArray(rawPref.tts) ? rawPref.tts.length : null,
        scopedPolicies: Array.isArray(rawPref.policies) ? rawPref.policies.map(p => ({ scope: p.scope, channel: p.channel, policy: p.policy })) : null
      } : null,
      rawRecipeCount: rawPackages.length,
      validRecipeCount: recipeChecks.filter(r => r.valid).length,
      selectedRecipeRawPresent: Boolean(selectedRawRecipe),
      selectedRecipeValid: selectedRecipeCheck?.valid ?? null,
      selectedRecipeErrors: selectedRecipeCheck?.errors ?? [],
      selectedRecipeRevision: selectedRawRecipe?.revision ?? null,
      selectedRecipeDefaultPolicy: selectedRawRecipe?.policy ?? null,
      effectiveAuthority: effectivePackageActive ? 'package' : (rawPref?.packageId ? 'standard-fallback' : 'standard'),
      slotDiagnostics
    });
  }

  const report = {
    diagnosticVersion: 'f4-hf1-runtime-readonly-v1',
    uiHost,
    environment: {
      userAgent: navigator.userAgent,
      webLocks: typeof navigator.locks?.request === 'function',
      syncVoiceCount: syncVoices.length,
      asyncVoiceCount: asyncVoices.length,
      voicesWaitMs,
      duplicateVoiceTuples,
      englishVoiceCount: asyncVoices.filter(v => String(v.lang || '').toLowerCase().startsWith('en')).length,
      indonesianVoiceCount: asyncVoices.filter(v => /^(?:id|in)(?:$|[-_])/i.test(String(v.lang || ''))).length
    },
    database: {
      library,
      dbVersion: db.version,
      schemaVersion: metaMap.get('schemaVersion') ?? null,
      initialized: metaMap.get('initialized') === true,
      counters: metaMap.get('idCounters') ?? null,
      commitMarkerCount: commitMarkers.size,
      workspaceCount: documents.length,
      blockCount: blocks.length,
      unitCount: contentUnits.length,
      segmentCount: segments.length,
      audioVariantCount: audioVariants.length
    },
    journalAudit,
    workspaces: workspaceReports
  };

  console.log(JSON.stringify(report, null, 2));
  return report;
})();

import { getBookPresetSourceType, isBookAudioPackageId, isBookBrowserIdentity, isBookPackagePolicy, readBookAudioPackages,
  resolveBookPackageScopeControls } from '../../domain/text/bookQaAudioPackageDomain.js';
import { getTextStructuredSegmentSpeakerId, getTextStructuredSpeakerRegistry } from '../../domain/text/textStructuredSpeakerIdentityDomain.js';
import { canonicalJsonStringify } from '../../domain/text/textCanonicalFingerprintDomain.js';
import { applyBookOrdinaryPlaybackCommand, createBookOrdinaryPlayback, isBookOrdinaryPlayback, readBookPlaybackSystem } from '../../domain/text/bookQaOrdinaryPlaybackDomain.js';

import { isBookReading, normalizeBookReading } from '../../domain/text/bookReadingPreferencesDomain.js';

const fields = (value, names) => value && Object.getPrototypeOf(value) === Object.prototype
  && Object.keys(value).every(key => names.includes(key));
const token = value => typeof value === 'string' && value.length > 0 && value.length <= 128 && value.trim() === value;
const scopeFields = {
  global: [], heading: [], narrator: [], speaker: ['speakerId'], card: ['cardId', 'cardUid'],
  sentence: ['cardId', 'cardUid', 'unitId', 'unitUid', 'segmentId', 'segmentUid']
};
const scopeKey = value => JSON.stringify([value.scope, value.channel, ...scopeFields[value.scope].map(key => value[key])]);
const validScoped = (values, kind) => Array.isArray(values) && values.length <= 256 && values.every(value => {
  if (!Object.hasOwn(scopeFields, value?.scope)) return false;
  const keys = scopeFields[value.scope];
  const allowed = kind === 'rate' ? ['rate'] : kind === 'policy' ? ['policy'] : ['rate', 'voice'];
  return fields(value, ['scope', 'channel', ...keys, ...allowed]) && keys.every(key => token(value[key]))
    && ['text', 'meaning'].includes(value.channel)
    && (value.rate === undefined ? kind !== 'rate' : Number.isFinite(value.rate) && value.rate >= 0.5 && value.rate <= 2)
    && (kind !== 'tts' || value.voice !== undefined || value.rate !== undefined)
    && (kind !== 'policy' || isBookPackagePolicy(value.policy))
    && (value.voice === undefined || isBookBrowserIdentity(value.voice));
}) && new Set(values.map(scopeKey)).size === values.length;
const defaultPreferences = Object.freeze({ schemaVersion: 1, packageId: null, source: 'local', rates: [], tts: [], policy: null, policies: [] });
const valid = (value, extended = false) => fields(value, [...Object.keys(defaultPreferences), 'ordinary', 'reading']) && value.schemaVersion === 1
  && (value.packageId === null || isBookAudioPackageId(value.packageId)) && ['local', 'tts-only'].includes(value.source)
  && (value.policy === null || isBookPackagePolicy(value.policy)) && validScoped(value.rates, 'rate')
  && validScoped(value.tts, 'tts') && validScoped(value.policies, 'policy')
  && (value.ordinary === undefined || isBookOrdinaryPlayback(value.ordinary, extended))
  && (value.reading === undefined || isBookReading(value.reading));
const changedEntries = (before, after) => {
  const remaining = new Map(before.map(value => [scopeKey(value), value]));
  const changed = [];
  for (const value of after) {
    const key = scopeKey(value);
    const previous = remaining.get(key);
    remaining.delete(key);
    if (!previous || canonicalJsonStringify(value) !== canonicalJsonStringify(previous)) changed.push({ value, removed: false });
  }
  return [...changed, ...[...remaining.values()].map(value => ({ value, removed: true }))];
};

const resolveOwner = (document, value) => {
  if (value.scope === 'speaker' && !getTextStructuredSpeakerRegistry(document).some(speaker => speaker.id === value.speakerId)) return null;
  if (!value.cardId) return {};
  const block = document.blocks?.find(block => block.id === value.cardId && block.uid === value.cardUid);
  if (!block) return null;
  if (!value.unitId) return { block };
  const unit = block.units?.find(unit => unit.id === value.unitId && unit.uid === value.unitUid);
  const segment = unit?.segments.find(segment => segment.id === value.segmentId && segment.uid === value.segmentUid);
  return segment ? { block, segment } : null;
};

const browserControlsEnabled = (recipe, playback, value, { block, segment }) => {
  const { channel, scope } = value;
  const enabled = (role, representation, speakerId) => resolveBookPackageScopeControls(recipe, playback,
    { block, segment, channel, role, representation, speakerId }).browserControls;
  if (!block) {
    if (scope === 'narrator') return enabled('narrator', 'split') || enabled('narrator', 'full');
    return enabled(scope, scope === 'heading' ? 'heading' : 'split', value.speakerId);
  }
  if (block.blockType === 'paragraph') return enabled('narrator', 'split') || (!segment && enabled('narrator', 'full'));
  if (segment) return enabled('speaker', 'split', getTextStructuredSegmentSpeakerId(segment));
  // A shared Card setting cannot borrow permission from just one of its Speakers.
  const speakerIds = new Set(block.segments.filter(segment => segment[channel]?.trim()).map(getTextStructuredSegmentSpeakerId));
  if (!speakerIds.size) speakerIds.add(null);
  return [...speakerIds].every(speakerId => enabled('speaker', 'split', speakerId));
};

const memoryWarning = 'Book playback preferences are available in memory only';
const invalidWarning = 'Invalid saved Book playback preferences';
const protectedWarning = 'Protected Book playback preferences could not be read. Reload or recover the protected record.';
const enrollmentWarning = 'Book playback preferences could not be protected. Restore storage access and retry.';
const protectedLockWarning = 'Protected Book playback preferences are read-only without Web Locks.';
const storageError = (code, message) => Object.assign(new Error(message), { code });
const same = (a, b) => canonicalJsonStringify(a) === canonicalJsonStringify(b);
const authority = value => [value.packageId, value.source, value.policy, value.policies, value.tts];
const findRecipe = (doc, id) => readBookAudioPackages(doc).find(recipe => recipe.packageId === id);
const selectable = recipe => recipe && (recipe.recipeVersion !== 2 || getBookPresetSourceType(recipe) !== 'empty');
const withoutPackage = value => ({ ...value, packageId: null, source: 'local' });

export const createBookQaPackagePlaybackPreferences = ({
  library, allowBrowserSpeed = false, getWorkspace, getWorkspaceTree = getWorkspace, getDurableWorkspace = getWorkspace,
  getDurableWorkspaceTree = getWorkspaceTree, verifyLocalPlayback,
  durableStorage, runWrite = run => run(),
  storage = () => globalThis.localStorage, locks = globalThis.navigator?.locks, storageEvents = globalThis.window
}) => {
  const entries = new Map();
  const memory = new Map();
  const protectedValues = new Map();
  const pendingProtection = new Map();
  const listeners = new Set();
  const lifetime = new AbortController();
  let memoryQueue = Promise.resolve();
  const legacyKey = uid => 'prolingo-book-package-playback-v1:' + JSON.stringify([library, uid]);
  const protectedKey = uid => 'prolingo-book-package-playback-v2:' + JSON.stringify([library, uid]);
  const hasLock = () => typeof locks?.request === 'function';
  const snapshot = (value, epoch, warning, fresh = false, lastPresetRevision = null) =>
    Object.freeze({ value: freeze(value), epoch, warning, fresh, lastPresetRevision });
  function freeze(value) {
    if (value && typeof value === 'object' && !Object.isFrozen(value)) {
      Object.values(value).forEach(freeze);
      Object.freeze(value);
    }
    return value;
  }
  freeze(defaultPreferences.rates);
  freeze(defaultPreferences.tts);
  freeze(defaultPreferences.policies);
  const empty = snapshot(defaultPreferences, 0, null);
  const parse = raw => {
    try { return JSON.parse(raw); } catch { return null; }
  };
  const blocked = (value, warning) => ({ value, warning, readOnly: true });
  const c1Record = (uid, value) => {
    if (value?.ordinary === undefined || !valid(value)) return;
    const previous = pendingProtection.get(uid);
    pendingProtection.set(uid, { value, warning: previous?.warning ?? (hasLock() ? null : enrollmentWarning), partition: 'c1' });
  };
  const readStored = uid => {
    try {
      const target = storage();
      if (!target) throw new Error('Storage unavailable');
      const rawProtected = target.getItem(protectedKey(uid));
      // Presence of a protected record seals the authority, even if it cannot
      // be decoded. A V1 write can never become the fallback for this book.
      if (rawProtected !== null) {
        const saved = parse(rawProtected);
        memory.delete(uid);
        pendingProtection.delete(uid);
        const v2 = fields(saved, ['schemaVersion', 'preferences']) && saved.schemaVersion === 2
          && saved.preferences?.ordinary !== undefined && valid(saved.preferences);
        const v3 = allowBrowserSpeed && fields(saved, ['schemaVersion', 'preferences', 'rollback']) && saved.schemaVersion === 3
          && saved.preferences?.ordinary?.browser?.speed !== undefined && valid(saved.preferences, true)
          && fields(saved.rollback, ['schemaVersion', 'preferences']) && saved.rollback.schemaVersion === 2
          && saved.rollback.preferences?.ordinary !== undefined && valid(saved.rollback.preferences);
        if (v2 || v3) {
          protectedValues.set(uid, saved.preferences);
          return hasLock() ? { value: saved.preferences, warning: null, partition: 'protected', rollback: saved.rollback }
            : blocked(saved.preferences, protectedLockWarning);
        }
        if (!protectedValues.has(uid)) protectedValues.set(uid, defaultPreferences);
        return blocked(protectedValues.get(uid), protectedWarning);
      }
      if (protectedValues.has(uid)) return blocked(protectedValues.get(uid), protectedWarning);
      const raw = target.getItem(legacyKey(uid));
      const value = raw == null ? null : parse(raw);
      c1Record(uid, value);
      if (pendingProtection.has(uid)) return pendingProtection.get(uid);
      if (memory.has(uid)) return { value: memory.get(uid), warning: memoryWarning };
      if (raw != null) {
        return valid(value) ? { value, warning: null } : blocked(defaultPreferences, invalidWarning);
      }
      return empty;
    } catch {
      if (protectedValues.has(uid)) return blocked(protectedValues.get(uid), protectedWarning);
      if (pendingProtection.has(uid)) return blocked(pendingProtection.get(uid).value, enrollmentWarning);
      return { value: memory.get(uid) ?? entries.get(uid)?.value ?? defaultPreferences, warning: memoryWarning };
    }
  };
  const publish = (uid, stored, notify = true, activatedRevision) => {
    const { value, warning } = stored;
    // An older connected catalog may not know the selected recipe yet. The
    // effective A4 fallback must not write over the saved selection.
    const effective = selectable(findRecipe(getWorkspace(uid), value.packageId)) ? value : withoutPackage(value);
    const previous = entries.get(uid);
    const fresh = allowBrowserSpeed && stored === empty;
    // The protected record retains the preset ID. Only a successful activation can
    // establish the reviewed revision for this connection.
    const lastPresetRevision = activatedRevision ?? (effective.packageId && effective.source !== 'tts-only'
      && previous?.value.packageId === effective.packageId ? previous.lastPresetRevision : null);
    if (previous?.warning === warning && previous.fresh === fresh && previous.lastPresetRevision === lastPresetRevision
      && same(previous.value, effective)) return previous;
    const epoch = previous ? previous.epoch + Number(previous.fresh !== fresh || !same(authority(previous.value), authority(effective))) : 0;
    const ordinary = effective.ordinary;
    const previousOrdinary = previous?.value.ordinary;
    // Publish unchanged banks by reference so changing only the selected system
    // does not invalidate verified projections of those banks.
    const stable = ordinary && previousOrdinary ? { ...effective, ordinary: { ...ordinary,
      browser: same(ordinary.browser, previousOrdinary.browser) ? previousOrdinary.browser : ordinary.browser,
      local: same(ordinary.local, previousOrdinary.local) ? previousOrdinary.local : ordinary.local
    } } : effective;
    const next = snapshot(stable, epoch, warning, fresh, lastPresetRevision);
    entries.set(uid, next);
    if (notify) listeners.forEach(listener => listener());
    return next;
  };
  const get = uid => uid ? entries.get(uid) ?? publish(uid, readStored(uid), false) : empty;
  const reconcile = uid => uid ? publish(uid, readStored(uid)) : empty;
  const refresh = () => { for (const uid of entries.keys()) reconcile(uid); };
  const onStorage = event => {
    for (const uid of entries.keys()) {
      if (event.key === legacyKey(uid) && !protectedValues.has(uid)) {
        c1Record(uid, parse(event.newValue));
        void protectExisting(uid);
      }
      if (event.key === null || event.key === legacyKey(uid) || event.key === protectedKey(uid)) reconcile(uid);
    }
  };
  storageEvents?.addEventListener('storage', onStorage, { signal: lifetime.signal });
  const unsubscribeDurable = durableStorage?.subscribe(refresh);

  const persist = async (uid, next, stored, locked, requireProtected = false, activatedRevision) => {
    const protect = requireProtected || stored.partition === 'c1' || stored.partition === 'protected' || next.ordinary !== undefined;
    if (stored.partition !== 'c1' && same(next, stored.value) && (!requireProtected || stored.partition === 'protected')) {
      return publish(uid, stored, true, activatedRevision);
    }
    const value = structuredClone(next);
    if (protect && locked && stored.warning !== memoryWarning) {
      try {
        const rollback = stored.rollback ?? { schemaVersion: 2, preferences: {
          ...stored.value, ordinary: stored.value.ordinary ?? createBookOrdinaryPlayback()
        } };
        const envelope = value.ordinary?.browser?.speed
          ? { schemaVersion: 3, preferences: value, rollback }
          : { schemaVersion: 2, preferences: value };
        const raw = JSON.stringify(envelope);
        if (durableStorage) await durableStorage.write(uid, protectedKey(uid), raw);
        else storage().setItem(protectedKey(uid), raw);
      } catch {
        throw storageError('BOOK_AUDIO_PREFERENCE_WRITE_FAILED', enrollmentWarning);
      }
      protectedValues.set(uid, value);
      pendingProtection.delete(uid);
      memory.delete(uid);
      return publish(uid, { value, warning: null }, true, activatedRevision);
    }
    if (requireProtected || stored.partition === 'c1' || stored.partition === 'protected') {
      throw storageError('BOOK_AUDIO_PREFERENCE_LOCK_REQUIRED', enrollmentWarning);
    }
    // A read/modify/write without the origin-wide lock can lose data.
    if (locked && !memory.has(uid) && stored.warning !== memoryWarning) {
      try {
        const raw = JSON.stringify(value);
        if (durableStorage) await durableStorage.write(uid, legacyKey(uid), raw);
        else storage().setItem(legacyKey(uid), raw);
        return publish(uid, { value, warning: null });
      } catch (error) {
        if (durableStorage) throw error;
        // Keep changes usable in this connection if storage cannot commit.
      }
    }
    memory.set(uid, value);
    return publish(uid, { value, warning: memoryWarning });
  };

  const runUpdate = (uid, apply) => {
    const locked = hasLock();
    const run = async () => {
      await durableStorage?.reload();
      lifetime.signal.throwIfAborted();
      const stored = readStored(uid);
      if (stored.readOnly) {
        publish(uid, stored);
        throw storageError('BOOK_AUDIO_PREFERENCES_UNAVAILABLE', stored.warning);
      }
      return apply(stored, locked);
    };
    // Both generations of the app must contend on the original lock. Only
    // the current generation knows how to read or write the protected key.
    if (locked) return runWrite(() => locks.request(legacyKey(uid), { mode: 'exclusive', signal: lifetime.signal }, run));
    const pending = memoryQueue.then(run);
    memoryQueue = pending.catch(() => {});
    return pending;
  };

  const protectExisting = async uid => {
    if (readStored(uid).partition !== 'c1') return;
    try {
      await runUpdate(uid, (stored, locked) => {
        if (stored.partition === 'c1') return persist(uid, stored.value, stored, locked);
        return publish(uid, stored);
      });
    } catch {
      if (lifetime.signal.aborted) return;
      const pending = pendingProtection.get(uid);
      if (pending) {
        pending.warning = enrollmentWarning;
        reconcile(uid);
      }
    }
  };

  const selections = new Map();
  const beginSelection = uid => {
    selections.get(uid)?.abort();
    const controller = new AbortController();
    selections.set(uid, controller);
    return AbortSignal.any([controller.signal, lifetime.signal]);
  };
  const updateOrdinary = async (uid, command) => {
    const requested = structuredClone(command);
    const signal = requested.type === 'select-system' ? beginSelection(uid) : lifetime.signal;
    const initial = get(uid).value.ordinary;
    const prepared = requested.type === 'select-system' && requested.value === 'local'
      && initial?.system !== 'local' && verifyLocalPlayback && getWorkspace(uid)
      ? await verifyLocalPlayback(getWorkspace(uid), initial, signal) : undefined;
    signal.throwIfAborted();
    return runUpdate(uid, async (stored, locked) => {
      if (stored.warning && stored.warning !== memoryWarning) throw new Error(stored.warning);
      const speed = requested?.type === 'set-browser-speed';
      if (speed && !allowBrowserSpeed) throw storageError('OUT_OF_SCOPE', 'Browser speed defaults require an isolated C2 Book QA library.');
      const tree = await getDurableWorkspaceTree(uid);
      lifetime.signal.throwIfAborted();
      if (!getWorkspace(uid) || tree?.uid !== uid) throw new Error('Book is unavailable. Refresh the Book library.');
      // An ordinary system selection and a legacy Package activation choose
      // the same playback authority. A stale selection must see either change.
      let operation = requested;
      if (requested?.type === 'select-system') {
        const { ordinary, packageId, source } = stored.value;
        if (!same(requested.expected, { system: ordinary?.system ?? null, packageId, source })) {
          throw Object.assign(new Error('Book playback selection changed. Review the current system and retry.'),
            { code: 'STALE_BOOK_ORDINARY_AUDIO' });
        }
        operation = { ...requested, expected: requested.expected.system };
        if (verifyLocalPlayback && requested.value === 'local' && ordinary?.system !== 'local') {
          await verifyLocalPlayback(tree, ordinary, signal, prepared);
          lifetime.signal.throwIfAborted();
        }
      }
      signal.throwIfAborted();
      let ordinary = applyBookOrdinaryPlaybackCommand(stored.value.ordinary, operation, tree);
      if (allowBrowserSpeed && stored === empty && requested.type !== 'select-system') ordinary = { ...ordinary, system: 'browser' };
      return persist(uid, { ...stored.value, ordinary }, stored, locked, speed);
    });
  };

  const resetConfiguration = (uid, system, expected) => runUpdate(uid, async (stored, locked) => {
    if (!allowBrowserSpeed || !['local', 'preset'].includes(system)) throw storageError('OUT_OF_SCOPE', 'Choose a Book audio configuration to reset.');
    const tree = await getDurableWorkspaceTree(uid);
    lifetime.signal.throwIfAborted();
    if (!getWorkspace(uid) || tree?.uid !== uid) throw storageError('OUT_OF_SCOPE', 'Select a current Book.');
    const { value } = stored;
    const current = get(uid);
    const actual = readBookPlaybackSystem(value, stored === empty);
    const comparable = system === 'local' && !selectable(findRecipe(getWorkspace(uid), value.packageId)) ? withoutPackage(value) : value;
    if (expected !== current || !same(comparable, current.value)) throw storageError('STALE_BOOK_ORDINARY_AUDIO', 'Book audio changed. Review the current settings and retry.');
    const defaults = createBookOrdinaryPlayback();
    const ordinary = { ...(value.ordinary ?? defaults), ...(system === 'local' ? { local: defaults.local } : {}),
      ...(actual === system ? { system: 'browser' } : {}) };
    const next = { ...value, ordinary, rates: value.rates.filter(row => row.scope !== 'global'),
      ...(system === 'preset' ? { packageId: null } : {}) };
    return persist(uid, next, stored, locked, true);
  });

  const update = (uid, requested, resumeLocal = false) => {
    const base = get(uid).value;
    return runUpdate(uid, async (stored, locked) => {
      const doc = getWorkspace(uid);
      const saved = stored.value;
      let previous = saved;
      if (saved.packageId && !findRecipe(doc, saved.packageId)) {
        const durable = await getDurableWorkspace(uid);
        lifetime.signal.throwIfAborted();
        if (findRecipe(durable, saved.packageId)) throw new Error('Refresh the Book library to load the active playback package');
        previous = withoutPackage(saved);
      } else if (!saved.packageId && saved.source === 'tts-only') {
        previous = withoutPackage(saved);
      }
      const patch = typeof requested === 'function' ? requested(freeze(previous)) : requested;
      if (!doc || !fields(patch, ['packageId', 'source', 'rates', 'tts', 'policy', 'policies'])) throw new Error('Invalid Book playback settings or Workspace');
      if (typeof requested !== 'function' && ['rates', 'tts', 'policies'].some(kind =>
        Object.hasOwn(patch, kind) && !same(base[kind], previous[kind]))) {
        throw new Error('Book playback settings changed. Review the current settings and retry.');
      }
      const candidate = { ...previous, ...patch };
      if (candidate.ordinary?.system && (resumeLocal || Object.hasOwn(patch, 'packageId') || Object.hasOwn(patch, 'source'))) {
        candidate.ordinary = { ...candidate.ordinary, system: null };
      }
      if (!valid(candidate, allowBrowserSpeed)) throw new Error('Invalid Book playback settings');
      const next = candidate.packageId ? candidate : withoutPackage(candidate);
      if (!resumeLocal && next.packageId !== previous.packageId && (previous.source === 'tts-only' || next.source === 'tts-only')) {
        throw new Error('Active Playback Package is locked during Browser TTS Only');
      }
      const recipe = findRecipe(doc, next.packageId);
      if (next.packageId && !recipe) throw new Error('Package is unavailable');
      if (recipe?.recipeVersion === 2 && (resumeLocal || Object.hasOwn(patch, 'source') || Object.hasOwn(patch, 'packageId'))) {
        throw storageError('PRESET_ACTIVATION_REVIEW_REQUIRED', 'Review scoped playability before activating a versioned preset.');
      }
      if (next.packageId && next.packageId !== previous.packageId) {
        const durable = await getDurableWorkspace(uid);
        lifetime.signal.throwIfAborted();
        if (!findRecipe(durable, next.packageId)) throw new Error('Package is unavailable. Refresh the Book library.');
      }
      const changed = ['rates', 'tts', 'policies'].flatMap(kind => previous[kind] === next[kind] ? []
        : changedEntries(previous[kind], next[kind]).map(entry => ({ ...entry, kind })));
      const tree = changed.length ? getWorkspaceTree(uid) : null;
      for (const { value, removed, kind } of changed) {
        const owner = resolveOwner(tree, value);
        if (!owner) {
          if (removed) continue;
          throw new Error('Book playback settings are outside the current Workspace scope');
        }
        if (recipe && ((kind === 'rates' && next.source === 'tts-only')
          || (kind === 'tts' && !browserControlsEnabled(recipe, next, value, owner)))) {
          throw new Error('Playback control is locked by the selected audio source and missing policy');
        }
      }
      return persist(uid, next, stored, locked);
    });
  };
  const activatePreset = (uid, packageId, revision, expected, verify) => runUpdate(uid, async (stored, locked) => {
    const selected = selectable(findRecipe(getWorkspace(uid), stored.value.packageId)) ? stored.value : withoutPackage(stored.value);
    const actual = { packageId: selected.packageId, system: selected.ordinary?.system ?? null, source: selected.source };
    if (!same(actual, expected)) throw storageError('STALE_PRESET_ACTIVATION', 'Playback selection changed. Review again.');
    const durable = await getDurableWorkspace(uid);
    const recipe = findRecipe(durable, packageId);
    if (!selectable(recipe) || recipe.revision !== revision) {
      throw storageError('STALE_PRESET_ACTIVATION', 'This preset is empty or its revision changed.');
    }
    await verify(stored.value, durable);
    lifetime.signal.throwIfAborted();
    const next = { ...stored.value, packageId, source: 'local',
      ordinary: { ...(stored.value.ordinary ?? createBookOrdinaryPlayback()), system: null } };
    return persist(uid, next, stored, locked, true, revision);
  });
  const clearUnavailable = (uid, packageId) => runUpdate(uid, async (stored, locked) => {
    if (stored.value.packageId !== packageId) return publish(uid, stored);
    const durable = await getDurableWorkspace(uid);
    lifetime.signal.throwIfAborted();
    const next = withoutPackage(stored.value);
    if (allowBrowserSpeed && !next.ordinary?.system) next.ordinary = { ...(next.ordinary ?? createBookOrdinaryPlayback()), system: 'browser' };
    return selectable(findRecipe(durable, packageId)) ? publish(uid, stored) : persist(uid, next, stored, locked);
  });
  return {
    get,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    update: (uid, patch) => update(uid, patch),
    updateReading(uid, patch, legacy) {
      return runUpdate(uid, (stored, locked) => {
        if (!getWorkspace(uid)) throw storageError('OUT_OF_SCOPE', 'Select a current Book.');
        const reading = normalizeBookReading({ ...normalizeBookReading(stored.value.reading, legacy), ...patch });
        const ordinary = stored === empty && allowBrowserSpeed
          ? { ...createBookOrdinaryPlayback(), system: 'browser' } : stored.value.ordinary;
        return persist(uid, { ...stored.value, ...(ordinary ? { ordinary } : {}), reading }, stored, locked);
      });
    },
    beginSelection, updateOrdinary,
    resetConfiguration,
    activatePreset,
    clearUnavailable,
    protectExisting,
    resumeLocalAndActivate: (uid, packageId) => update(uid, { packageId, source: 'local' }, true),
    reconcile,
    refresh,
    dispose() {
      unsubscribeDurable?.();
      lifetime.abort();
      listeners.clear();
    },
  };
};

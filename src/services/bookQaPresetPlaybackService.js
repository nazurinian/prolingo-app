import { BOOK_PORTABLE_KINDS } from '../domain/text/bookPortableAudioManifestDomain.js';
import { bookAudioLanguage } from '../domain/text/bookQaAudioOverrideDomain.js';
import { getBookPresetSourceType, isBookPresetLiveIntent, readBookAudioPackages, readBookPackageBrowserVoice, readRememberedBookPreset, resolveBookPackageSlot, resolveBookPackageTts }
  from '../domain/text/bookQaAudioPackageDomain.js';
import { getBookFullPlaybackRequests, getBookSplitPlaybackRequests } from '../domain/text/bookQaBodyAudioDomain.js';
import { planBookAtomicPlayback, resolveBookAtomicHeading } from '../domain/text/bookQaHeadingAudioDomain.js';
import { BOOK_EXPLICIT_OVERRIDE, bookOverrideRole, bookPresetPlaybackOrder, bookPresetSlotKey, readBookPresetOverride,
  hasBookExplicitOverrideChange, resolveBookPresetSpeech } from '../domain/text/bookQaPresetPlaybackDomain.js';
import { listBookPortableTargets } from '../domain/text/bookPortableAudioDomain.js';
import { getTextStructuredSpeakerRegistry } from '../domain/text/textStructuredSpeakerIdentityDomain.js';
import { canonicalJsonStringify } from '../domain/text/textCanonicalFingerprintDomain.js';
import { freezeTextManagementView } from '../domain/text/textDataManagementDomain.js';
import { captureBookGenerateMissing, selectBookAudioTargets } from './audio/bookQaGenerateMissingService.js';
import { readBrowserVoices } from './audio/audioRuntimeLifecycleService.js';
import { isBrowserTtsSpeechSupported } from './audio/audioPlaybackSideEffectService.js';

const fail = (code, message) => { throw Object.assign(new Error(message), { code }); };
const channels = ['text', 'meaning'];
const representations = Object.keys(BOOK_PORTABLE_KINDS);
const packageFor = (snapshot, context) => readBookAudioPackages(snapshot.documents.find(doc => doc.uid === context.workspaceUid))
  .find(recipe => recipe.packageId === context.packageId && recipe.revision === context.revision);
const selection = value => ({ packageId: value.packageId, source: value.source, system: value.ordinary?.system ?? null });
const bindingFor = (row, channel, options) => {
  const { doc, block, segment, native, representation } = row;
  const kind = BOOK_PORTABLE_KINDS[representation];
  if (kind === 'heading') return planBookAtomicPlayback(doc, block, native.slot, channel, options);
  return kind === 'full' ? getBookFullPlaybackRequests(doc, block, channel, options)
    : getBookSplitPlaybackRequests(doc, block, segment, channel, options);
};
const audible = ({ doc, block, native, segment }, channel) => native.slot
  ? resolveBookAtomicHeading(doc, block, native.slot, channel)
  : segment ? segment[channel]?.trim() : block.segments.some(item => item[channel]?.trim());

export const createBookQaPresetPlayback = ({ getSnapshot, getDurableSnapshot, audio, preferences }) => {
  const reviews = new WeakMap();
  const overrideReviews = new WeakMap();
  const overrides = new Map();
  const overrideListeners = new Set();
  let overrideRevision = 0;
  const notifyOverrides = () => {
    overrideRevision++;
    overrideListeners.forEach(listener => listener());
  };
  const putOverride = (key, bank) => {
    overrides.set(key, bank);
    notifyOverrides();
  };
  let disposed = false;
  const overrideKey = context => JSON.stringify([context.workspaceUid, context.packageId, context.revision]);
  const assess = async args => {
    if (!args.verified && audio.reviewRecordings) {
      return audio.reviewRecordings(read => evaluate({ ...args, read }), args.signal);
    }
    return evaluate(args);
  };
  const evaluate = async ({ request, snapshot, value, temporary, verified, signal, read }) => {
    const { scope, channels, representations, packageContext } = request;
    const recipe = packageFor(snapshot, packageContext);
    if (!recipe) fail('STALE_AUDIO_PACKAGE', 'Review a current saved preset.');
    const { targets, union } = selectBookAudioTargets(snapshot, scope, representations, channels);
    const synth = globalThis.speechSynthesis;
    const inventory = verified && !isBrowserTtsSpeechSupported({ synth }) ? [] : readBrowserVoices(synth);
    const options = { packageContext: { ...packageContext, playback: { ...value, source: 'local' } } };
    const rows = [];
    for (const target of targets) {
      for (const channel of union.get(target)) {
        if (!audible(target, channel)) continue;
        const { doc, block, representation } = target;
        const steps = representation === 'full-conversation'
          ? block.segments.filter(item => item[channel]?.trim()).map(segment => ({ ...target, segment, representation: 'split' }))
          : [target];
        const paths = [];
        for (const entry of steps) {
          signal?.throwIfAborted();
          const kind = BOOK_PORTABLE_KINDS[entry.representation];
          const slot = resolveBookPackageSlot(doc, block, entry.segment, channel, kind, options);
          const requests = bindingFor(entry, channel, options);
          const exactCount = slot.local[0]?.status === 'compatible' ? 1 : 0;
          const slotKey = bookPresetSlotKey({ block, segment: entry.segment, channel, representation: kind });
          const override = readBookPresetOverride(temporary, { ...entry, channel, representation: kind, headingSlot: entry.native.slot });
          let effective = null;
          let primaryStatus = slot.primarySource === 'unassigned' ? 'unassigned' : 'unavailable';
          const primary = slot.versioned ? slot.primarySource : 'recorded';
          const order = slot.versioned ? bookPresetPlaybackOrder(slot, override) : ['recorded', ...slot.policy];
          for (const step of order) {
            if (step === 'skip') break;
            if (step === 'recorded' || step === 'alternative-local') {
              const clips = step === 'recorded' ? requests.slice(0, exactCount) : requests.slice(exactCount);
              if (step === 'recorded') primaryStatus = slot.local[0]?.status === 'compatible' ? 'missing' : slot.local[0]?.status ?? 'missing';
              for (const clip of clips) {
                const result = verified ? verified(clip) ?? { status: 'missing' }
                  : read ? await read(clip) : await audio.readRuntime(clip, { withUrl: false });
                if (step === 'recorded') primaryStatus = result.status;
                if (result.status === 'ready') {
                  effective = { source: 'recorded', origin: step, fingerprint: clip.fingerprint, rate: slot.rate };
                  break;
                }
              }
            } else {
              const language = bookAudioLanguage(doc, channel);
              const speech = slot.versioned ? resolveBookPresetSpeech(slot, step, { ordinary: value.ordinary, document: doc, block, override,
                segment: entry.segment, channel, representation: kind, inventory, loaded: true })
                : resolveBookPackageTts(slot, step, inventory, { loaded: true, language, rate: 1 });
              if (step === 'live') primaryStatus = speech.status;
              if (speech.voice) effective = { source: 'live', origin: speech.origin ?? step, voice: speech.voice.name,
                identity: { voiceURI: speech.voice.voiceURI, name: speech.voice.name, lang: speech.voice.lang },
                rate: speech.rate ?? 1, pitch: speech.pitch ?? 1 };
              if (!slot.versioned && speech.usesNativeDefault && inventory.some(voice => voice.lang?.split('-')[0] === language?.split('-')[0])) {
                effective = { source: 'live', origin: 'native-default', rate: speech.rate ?? 1 };
              }
            }
            if (effective) break;
          }
          if (effective && verified) return { playable: getBookPresetSourceType(recipe) !== 'empty' };
          paths.push({ primary, primaryStatus, slotKey,
            owner: entry.segment ? { id: entry.segment.id, uid: entry.segment.uid } : null, effective });
        }
        rows.push({ target: target.native, channel, representation, paths });
      }
    }
    return { rows, playable: getBookPresetSourceType(recipe) !== 'empty'
      && rows.some(row => row.paths.some(path => path.effective)) };
  };
  const pruneOverrides = () => {
    const snapshot = getSnapshot();
    for (const [key] of overrides) {
      const [workspaceUid, packageId, revision] = JSON.parse(key);
      const value = preferences.get(workspaceUid).value;
      if (value.packageId !== packageId || value.ordinary?.system || !packageFor(snapshot, { workspaceUid, packageId, revision })) {
        overrides.delete(key);
      }
    }
  };
  const unsubscribe = preferences.subscribe(() => {
    const before = overrides.size;
    pruneOverrides();
    if (overrides.size !== before) notifyOverrides();
  });
  const inspect = async (input, activation, signal) => {
    const request = captureBookGenerateMissing(input);
    if (!request.packageContext) fail('INVALID_AUDIO_PACKAGE', 'Select a saved preset and revision.');
    const snapshot = getSnapshot();
    const fingerprint = canonicalJsonStringify(snapshot);
    const { workspaceUid } = request.scope;
    const value = preferences.get(workspaceUid).value;
    pruneOverrides();
    const key = overrideKey(request.packageContext);
    const temporary = overrides.get(key);
    const assessment = await assess({ request, snapshot, value, temporary, signal });
    if (fingerprint !== (await getDurableSnapshot()).snapshotFingerprint || snapshot !== getSnapshot()
      || value !== preferences.get(workspaceUid).value || temporary !== overrides.get(key)) {
      fail('STALE_PRESET_ACTIVATION', 'Refresh before reviewing preset playability.');
    }
    const preview = freezeTextManagementView({ scope: request.scope, packageContext: request.packageContext, ...assessment });
    if (activation) reviews.set(preview, { request, snapshot, fingerprint, temporary, expected: selection(value) });
    return preview;
  };
  const rememberedRequest = scope => {
    const { value } = preferences.get(scope.workspaceUid);
    const recipe = readRememberedBookPreset(getSnapshot().documents.find(doc => doc.uid === scope.workspaceUid), value);
    return recipe ? { scope, channels, representations,
      packageContext: { workspaceUid: scope.workspaceUid, packageId: recipe.packageId, revision: recipe.revision } } : null;
  };
  const planOverride = ({ target, channel, representation, packageContext, live }, roleBatch) => {
    if (!packageContext || !target || representation === 'full-conversation'
      || roleBatch && (!['narrator', 'speaker', 'heading'].includes(target.role) || target.selected)) {
      fail('INVALID_PRESET_OVERRIDE', 'Choose an exact slot or one identified role, channel and representation.');
    }
    const request = captureBookGenerateMissing({ scope: target, channels: [channel], representations: [representation], packageContext });
    const { workspaceUid, packageId } = request.packageContext;
    const snapshot = getSnapshot();
    const value = preferences.get(workspaceUid).value;
    const { targets } = selectBookAudioTargets(snapshot, request.scope, request.representations, request.channels);
    const candidates = roleBatch ? targets.filter(row => audible(row, channel)) : targets;
    if (!candidates.length || !roleBatch && candidates.length !== 1 || candidates.length > 256
      || packageFor(snapshot, request.packageContext)?.recipeVersion !== 2 || value.packageId !== packageId || value.ordinary?.system
      || candidates.some(row => row.doc.uid !== workspaceUid || !audible(row, channel)
        || !isBookPresetLiveIntent(live, bookAudioLanguage(row.doc, channel)))) {
      fail('INVALID_PRESET_OVERRIDE', 'Choose an active versioned preset and one compatible browser voice for the affected slots.');
    }
    const precision = BOOK_PORTABLE_KINDS[representation];
    const rows = candidates.map(row => {
      const slot = resolveBookPackageSlot(row.doc, row.block, row.segment, channel, precision, { packageContext: request.packageContext });
      if (slot.primarySource === 'unassigned') fail('INVALID_PRESET_OVERRIDE', 'The selected scope includes an unconfigured slot.');
      const unit = row.segment && row.block.units.find(unit => unit.id === row.segment.unitId);
      return { target: row.native, representation, slotKey: bookPresetSlotKey({ ...row, channel, representation: precision }),
        ...(unit ? { unitId: unit.id, unitUid: unit.uid } : {}), channel, primary: slot.primarySource };
    });
    const slots = overrides.get(overrideKey(request.packageContext));
    const previous = rows.map(row => slots?.get(row.slotKey));
    return { snapshot, value, request, rows, previous, bank: slots, live: freezeTextManagementView(structuredClone(live)) };
  };
  const assertOverrideCurrent = async ({ snapshot, value, request }) => {
    if ((await getDurableSnapshot()).snapshotFingerprint !== canonicalJsonStringify(snapshot)
      || snapshot !== getSnapshot() || value !== preferences.get(request.packageContext.workspaceUid).value) {
      fail('STALE_PRESET_OVERRIDE', 'Refresh and review the active scope.');
    }
  };
  const applyOverride = ({ request, rows, previous, bank, live }) => {
    const key = overrideKey(request.packageContext);
    const slots = new Map(overrides.get(key));
    if (disposed || overrides.get(key) !== bank || slots.has(BOOK_EXPLICIT_OVERRIDE)
      || rows.some((row, index) => slots.get(row.slotKey) !== previous[index])) {
      fail('STALE_PRESET_OVERRIDE', 'The affected overrides changed. Review the scope again.');
    }
    for (const row of rows) slots.set(row.slotKey, live);
    putOverride(key, slots);
  };
  const assertExplicitVoices = choices => {
    const inventory = readBrowserVoices(globalThis.speechSynthesis);
    for (const channels of Object.values(choices)) {
      for (const live of Object.values(channels)) {
        if (readBookPackageBrowserVoice(live.identity, inventory, { loaded: true }).status !== 'available') {
          fail('INVALID_PRESET_OVERRIDE', 'A selected browser voice is unavailable. Choose an available voice or remove it.');
        }
      }
    }
  };
  function activateInternal(preview, signal, isCurrent) {
      const approval = reviews.get(preview);
      if (!approval || !preview.playable) fail('PRESET_NOT_PLAYABLE', 'Review a preset with a playable path in the selected scope.');
      reviews.delete(preview);
      const { workspaceUid, packageId, revision } = approval.request.packageContext;
      signal ??= preferences.beginSelection?.(workspaceUid);
      return preferences.activatePreset(workspaceUid, packageId, revision, approval.expected, async value => {
        const current = await assess({ ...approval, value, signal });
        const durable = await getDurableSnapshot();
        signal?.throwIfAborted();
        if ((isCurrent && !isCurrent()) || approval.snapshot !== getSnapshot() || approval.fingerprint !== durable.snapshotFingerprint
          || approval.temporary !== overrides.get(overrideKey(approval.request.packageContext))
          || !current.playable || canonicalJsonStringify(current.rows) !== canonicalJsonStringify(preview.rows)) {
          fail('STALE_PRESET_ACTIVATION', 'Preset content or availability changed. Review activation again.');
        }
      });
    }
  const playback = {
    inspect: input => inspect(input, false),
    previewActivation: input => inspect(input, true),
    hasOverrides: context => Boolean(overrides.get(overrideKey(context))?.size),
    getOverrideRevision: () => overrideRevision,
    subscribeOverrides(listener) { overrideListeners.add(listener); return () => overrideListeners.delete(listener); },
    async isRememberedPlayable(scope, verified, signal) {
      const request = rememberedRequest(scope);
      if (!request) return false;
      const snapshot = getSnapshot();
      const { value } = preferences.get(scope.workspaceUid);
      const temporary = value.ordinary?.system ? undefined : overrides.get(overrideKey(request.packageContext));
      const result = await assess({ request, snapshot, value, temporary, verified, signal });
      return result.playable;
    },
    async activateRemembered(scope, isCurrent = () => true) {
      const request = rememberedRequest(scope);
      if (!request) fail('STALE_PRESET_ACTIVATION', 'Choose or review a saved preset in Player Settings.');
      const signal = preferences.beginSelection?.(scope.workspaceUid);
      const preview = await inspect(request, true, signal);
      signal?.throwIfAborted();
      if (!isCurrent()) return false;
      if (!preview.playable) fail('PRESET_NOT_PLAYABLE', 'The remembered preset has no playable audio. Review it in Player Settings.');
      await activateInternal(preview, signal, isCurrent);
      return true;
    },
    activate: preview => activateInternal(preview),
    async assertStart(context) {
      const before = getSnapshot();
      if (!packageFor(before, context) || (await getDurableSnapshot()).snapshotFingerprint !== canonicalJsonStringify(before)
        || before !== getSnapshot()) fail('STALE_AUDIO_PACKAGE', 'Refresh before starting playback from the changed Book.');
    },
    async setOverride(input) {
      const plan = planOverride(input, false);
      await assertOverrideCurrent(plan);
      applyOverride(plan);
      return plan.rows[0].slotKey;
    },
    async previewRoleOverride(input) {
      const plan = planOverride(input, true);
      await assertOverrideCurrent(plan);
      const preview = freezeTextManagementView({ scope: plan.request.scope, packageContext: plan.request.packageContext,
        channel: input.channel, representation: input.representation, live: plan.live, rows: plan.rows });
      overrideReviews.set(preview, plan);
      return preview;
    },
    async applyRoleOverride(preview) {
      const plan = overrideReviews.get(preview);
      if (!plan) fail('INVALID_PRESET_OVERRIDE', 'Review the exact affected slots before applying an override.');
      overrideReviews.delete(preview);
      await assertOverrideCurrent(plan);
      applyOverride(plan);
      return preview.rows.map(row => row.slotKey);
    },
    async previewExplicitOverride({ packageContext, mode, choices: proposed, base }) {
      pruneOverrides();
      const key = overrideKey(packageContext);
      const bank = overrides.get(key);
      const snapshot = getSnapshot();
      const value = preferences.get(packageContext.workspaceUid).value;
      const doc = snapshot.documents.find(row => row.uid === packageContext.workspaceUid);
      if (disposed || bank !== base || !doc || !['full', 'part'].includes(mode) || value.ordinary?.system
        || value.packageId !== packageContext.packageId || packageFor(snapshot, packageContext)?.recipeVersion !== 2) {
        fail('STALE_PRESET_OVERRIDE', 'Reopen the active preset before reviewing temporary voices.');
      }
      const roles = new Set(mode === 'full' ? ['all'] : ['title', 'heading', 'narrator',
        ...getTextStructuredSpeakerRegistry(doc).map(speaker => `speaker:${speaker.id}`)]);
      if (!proposed || Object.getPrototypeOf(proposed) !== Object.prototype || Object.entries(proposed).some(([role, channels]) =>
        !roles.has(role) || !channels || Object.getPrototypeOf(channels) !== Object.prototype || Object.keys(channels).length > 2)) {
        fail('INVALID_PRESET_OVERRIDE', 'Choose one temporary voice per applicable role and language.');
      }
      const choices = freezeTextManagementView(structuredClone(proposed));
      const counts = Object.fromEntries(Object.entries(choices).map(([role, channels]) => [role,
        Object.fromEntries(Object.entries(channels).map(([channel, live]) => {
          if (!['text', 'meaning'].includes(channel) || !isBookPresetLiveIntent(live, bookAudioLanguage(doc, channel))) {
            fail('INVALID_PRESET_OVERRIDE', 'Choose a compatible browser voice for the selected channel.');
          }
          return [channel, 0];
        }))]));
      for (const target of listBookPortableTargets(snapshot, doc.id)) {
        const kind = BOOK_PORTABLE_KINDS[target.representation];
        if (target.representation === 'full-conversation') continue;
        const role = mode === 'full' ? 'all' : bookOverrideRole(target.block, target.segment, kind, target.native.slot);
        if (!Object.hasOwn(counts, role)) continue;
        for (const channel of Object.keys(counts[role])) if (audible(target, channel)) counts[role][channel]++;
      }
      if (Object.values(counts).some(channels => Object.values(channels).some(count => !count))) {
        fail('INVALID_PRESET_OVERRIDE', 'One selected role or language has no spoken content in this Book.');
      }
      const plan = { snapshot, value, request: { packageContext }, bank };
      await assertOverrideCurrent(plan);
      if (disposed || bank !== overrides.get(key)) fail('STALE_PRESET_OVERRIDE', 'Temporary voices changed. Reopen the review.');
      if (!hasBookExplicitOverrideChange(bank?.get(BOOK_EXPLICIT_OVERRIDE), mode, choices)) {
        fail('NO_PRESET_CHANGES', 'There are no temporary voice changes to apply.');
      }
      assertExplicitVoices(choices);
      const preview = freezeTextManagementView({ mode, choices, counts });
      overrideReviews.set(preview, plan);
      return preview;
    },
    async applyExplicitOverride(preview) {
      const plan = overrideReviews.get(preview);
      if (!plan) fail('INVALID_PRESET_OVERRIDE', 'Review temporary voices before applying.');
      overrideReviews.delete(preview);
      await assertOverrideCurrent(plan);
      const key = overrideKey(plan.request.packageContext);
      if (disposed || plan.bank !== overrides.get(key)) fail('STALE_PRESET_OVERRIDE', 'Temporary voices changed. Reopen the review.');
      assertExplicitVoices(preview.choices);
      // A fresh bank is the compare-and-swap revision, including a clear publication.
      const bank = new Map();
      if (Object.values(preview.choices).some(channels => Object.keys(channels).length)) bank.set(BOOK_EXPLICIT_OVERRIDE, preview);
      putOverride(key, bank);
      return preview;
    },
    readExplicitOverride(context) {
      pruneOverrides();
      const base = overrides.get(overrideKey(context));
      return { base, applied: base?.get(BOOK_EXPLICIT_OVERRIDE) };
    },
    clearOverride(context, slotKey, expected) {
      const slots = overrides.get(overrideKey(context));
      if (slotKey === undefined && slots?.size) putOverride(overrideKey(context), new Map());
      else if (slots?.has(slotKey) && (expected === undefined || slots.get(slotKey) === expected)) {
        const next = new Map(slots);
        next.delete(slotKey);
        putOverride(overrideKey(context), next);
      }
    },
    captureOverrides(context) {
      pruneOverrides();
      return new Map(overrides.get(overrideKey(context)));
    },
    dispose() {
      disposed = true;
      unsubscribe();
      overrides.clear();
      overrideListeners.clear();
    }
  };
  return playback;
};

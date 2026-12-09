import { BOOK_PORTABLE_KINDS } from '../domain/text/bookPortableAudioManifestDomain.js';
import { bookAudioLanguage } from '../domain/text/bookQaAudioOverrideDomain.js';
import { getBookPresetSourceType, isBookPresetLiveIntent, readBookAudioPackages, resolveBookPackageSlot }
  from '../domain/text/bookQaAudioPackageDomain.js';
import { getBookFullPlaybackRequests, getBookSplitPlaybackRequests } from '../domain/text/bookQaBodyAudioDomain.js';
import { planBookAtomicPlayback, resolveBookAtomicHeading } from '../domain/text/bookQaHeadingAudioDomain.js';
import { bookPresetPlaybackOrder, bookPresetSlotKey, resolveBookPresetSpeech } from '../domain/text/bookQaPresetPlaybackDomain.js';
import { canonicalJsonStringify } from '../domain/text/textCanonicalFingerprintDomain.js';
import { freezeTextManagementView } from '../domain/text/textDataManagementDomain.js';
import { captureBookGenerateMissing, selectBookAudioTargets } from './audio/bookQaGenerateMissingService.js';
import { readBrowserVoices } from './audio/audioRuntimeLifecycleService.js';

const fail = (code, message) => { throw Object.assign(new Error(message), { code }); };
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
  const overrides = new Map();
  const overrideKey = context => JSON.stringify([context.workspaceUid, context.packageId, context.revision]);
  const assess = async ({ request, snapshot, value }) => {
    const { scope, channels, representations, packageContext } = request;
    const recipe = packageFor(snapshot, packageContext);
    if (recipe?.recipeVersion !== 2) fail('STALE_AUDIO_PACKAGE', 'Review a current versioned preset.');
    const { targets, union } = selectBookAudioTargets(snapshot, scope, representations, channels);
    const synth = globalThis.speechSynthesis;
    const inventory = readBrowserVoices(synth);
    const options = { packageContext: { ...packageContext, playback: value } };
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
          const kind = BOOK_PORTABLE_KINDS[entry.representation];
          const slot = resolveBookPackageSlot(doc, block, entry.segment, channel, kind, options);
          const requests = bindingFor(entry, channel, options);
          const exactCount = slot.local[0]?.status === 'compatible' ? 1 : 0;
          let effective = null;
          for (const step of bookPresetPlaybackOrder(slot, null)) {
            if (step === 'skip') break;
            if (step === 'recorded' || step === 'alternative-local') {
              const clips = step === 'recorded' ? requests.slice(0, exactCount) : requests.slice(exactCount);
              for (const clip of clips) {
                if ((await audio.readRuntime(clip, { withUrl: false })).status === 'ready') {
                  effective = { source: 'recorded', origin: step, fingerprint: clip.fingerprint };
                  break;
                }
              }
            } else {
              const speech = resolveBookPresetSpeech(slot, step, { ordinary: value.ordinary, document: doc, block,
                segment: entry.segment, channel, representation: kind, inventory, loaded: true, language: bookAudioLanguage(doc, channel) });
              if (speech.voice) effective = { source: 'live', origin: speech.origin ?? step, voice: speech.voice.name };
            }
            if (effective) break;
          }
          paths.push({ primary: slot.primarySource, effective });
        }
        rows.push({ target: target.native, channel, representation, paths });
      }
    }
    return { rows, playable: getBookPresetSourceType(recipe) !== 'empty'
      && rows.some(row => row.paths.some(path => path.effective)) };
  };
  return {
    async previewActivation(input) {
      const request = captureBookGenerateMissing(input);
      if (!request.packageContext) fail('INVALID_AUDIO_PACKAGE', 'Select a saved preset and revision.');
      const snapshot = getSnapshot();
      const fingerprint = canonicalJsonStringify(snapshot);
      const value = preferences.get(request.scope.workspaceUid).value;
      const assessment = await assess({ request, snapshot, value });
      if (fingerprint !== (await getDurableSnapshot()).snapshotFingerprint || snapshot !== getSnapshot()) {
        fail('STALE_PRESET_ACTIVATION', 'Refresh before reviewing activation.');
      }
      const preview = freezeTextManagementView({ scope: request.scope, packageContext: request.packageContext, ...assessment });
      reviews.set(preview, { request, snapshot, fingerprint, expected: selection(value) });
      return preview;
    },
    activate(preview) {
      const approval = reviews.get(preview);
      if (!approval || !preview.playable) fail('PRESET_NOT_PLAYABLE', 'Review a preset with a playable path in the selected scope.');
      reviews.delete(preview);
      const { workspaceUid, packageId, revision } = approval.request.packageContext;
      return preferences.activatePreset(workspaceUid, packageId, revision, approval.expected, async value => {
        const current = await assess({ ...approval, value });
        if (approval.snapshot !== getSnapshot() || approval.fingerprint !== (await getDurableSnapshot()).snapshotFingerprint
          || !current.playable || canonicalJsonStringify(current.rows) !== canonicalJsonStringify(preview.rows)) {
          fail('STALE_PRESET_ACTIVATION', 'Preset content or availability changed. Review activation again.');
        }
      });
    },
    async setOverride({ target, channel, representation, packageContext, live }) {
      captureBookGenerateMissing({ scope: target, channels: [channel], representations: [representation], packageContext });
      const { workspaceUid, packageId } = packageContext;
      const snapshot = getSnapshot();
      const { targets } = selectBookAudioTargets(snapshot, target, [representation], [channel]);
      const row = targets[0];
      const { value } = preferences.get(workspaceUid);
      if (targets.length !== 1 || row.doc.uid !== workspaceUid || !audible(row, channel)
        || representation === 'full-conversation' || packageFor(snapshot, packageContext)?.recipeVersion !== 2
        || value.packageId !== packageId || value.ordinary?.system
        || !isBookPresetLiveIntent(live, bookAudioLanguage(row.doc, channel))) {
        fail('INVALID_PRESET_OVERRIDE', 'Choose an active preset slot and an exact spoken-language voice.');
      }
      const precision = BOOK_PORTABLE_KINDS[representation];
      const slot = resolveBookPackageSlot(row.doc, row.block, row.segment, channel, precision, { packageContext });
      if (slot.primarySource === 'unassigned') fail('INVALID_PRESET_OVERRIDE', 'Configure a preferred source for this slot first.');
      if ((await getDurableSnapshot()).snapshotFingerprint !== canonicalJsonStringify(snapshot)
        || snapshot !== getSnapshot() || value !== preferences.get(workspaceUid).value) {
        fail('STALE_PRESET_OVERRIDE', 'Refresh and review the active slot.');
      }
      const key = overrideKey(packageContext);
      const slots = overrides.get(key) ?? new Map();
      const slotKey = bookPresetSlotKey({ ...row, channel, representation: precision });
      slots.set(slotKey, freezeTextManagementView(structuredClone(live)));
      overrides.set(key, slots);
      return slotKey;
    },
    clearOverride(context, slotKey, expected) {
      const slots = overrides.get(overrideKey(context));
      if (slotKey === undefined) overrides.delete(overrideKey(context));
      else if (expected === undefined || slots?.get(slotKey) === expected) slots?.delete(slotKey);
    },
    captureOverrides(context) {
      const snapshot = getSnapshot();
      for (const [key] of overrides) {
        const [workspaceUid, packageId, revision] = JSON.parse(key);
        const value = preferences.get(workspaceUid).value;
        if (value.packageId !== packageId || value.ordinary?.system || !packageFor(snapshot, { workspaceUid, packageId, revision })) {
          overrides.delete(key);
        }
      }
      return new Map(overrides.get(overrideKey(context)));
    }
  };
};

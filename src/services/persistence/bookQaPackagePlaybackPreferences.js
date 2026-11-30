import { isBookAudioPackageId, isBookBrowserIdentity, isBookPackagePolicy, readBookAudioPackages,
  resolveBookPackageControls } from '../../domain/text/bookQaAudioPackageDomain.js';
import { getTextStructuredSpeakerRegistry } from '../../domain/text/textStructuredSpeakerIdentityDomain.js';

const fields = (value, names) => value && Object.getPrototypeOf(value) === Object.prototype
  && Object.keys(value).every(key => names.includes(key));
const token = value => typeof value === 'string' && value.length > 0 && value.length <= 128 && value.trim() === value;
const scopeFields = {
  global: [], heading: [], narrator: [], speaker: ['speakerId'], card: ['cardId', 'cardUid'],
  sentence: ['cardId', 'cardUid', 'unitId', 'unitUid', 'segmentId', 'segmentUid']
};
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
}) && new Set(values.map(value => JSON.stringify([value.scope, value.channel, ...scopeFields[value.scope].map(key => value[key])]))).size === values.length;
const defaultPreferences = Object.freeze({ schemaVersion: 1, packageId: null, source: 'local', rates: [], tts: [], policy: null, policies: [] });
const valid = value => fields(value, Object.keys(defaultPreferences)) && value.schemaVersion === 1
  && (value.packageId === null || isBookAudioPackageId(value.packageId)) && ['local', 'tts-only'].includes(value.source)
  && (value.policy === null || isBookPackagePolicy(value.policy)) && validScoped(value.rates, 'rate')
  && validScoped(value.tts, 'tts') && validScoped(value.policies, 'policy');
const usesCustomTts = policy => policy === 'custom-tts' || (Array.isArray(policy) && policy.includes('custom-tts'));
const hasScopedCustomTts = (recipe, playback) => playback.policies.some(value => usesCustomTts(value.policy))
  || (!playback.policy && ([recipe.narrator, recipe.heading, ...recipe.speakers.map(speaker => speaker.channels)]
    .some(channels => Object.values(channels).some(slots => Object.values(slots).some(slot => usesCustomTts(slot.policy))))
    || recipe.exceptions.some(exception => usesCustomTts(exception.assignment.policy))));
const validateOwners = (document, entries) => entries.every(value => {
  if (value.scope === 'speaker') return getTextStructuredSpeakerRegistry(document).some(speaker => speaker.id === value.speakerId);
  if (!value.cardId) return true;
  const block = document.blocks?.find(block => block.id === value.cardId && block.uid === value.cardUid);
  if (!block || !value.unitId) return Boolean(block);
  const unit = block.units.find(unit => unit.id === value.unitId && unit.uid === value.unitUid);
  return Boolean(unit?.segments.some(segment => segment.id === value.segmentId && segment.uid === value.segmentUid));
});

export const createBookQaPackagePlaybackPreferences = ({ library, getWorkspace, getWorkspaceTree = getWorkspace, storage = () => globalThis.localStorage }) => {
  const entries = new Map();
  const listeners = new Set();
  const key = uid => 'prolingo-book-package-playback-v1:' + JSON.stringify([library, uid]);
  const snapshot = (value, epoch, warning) => Object.freeze({ value: freeze(value), epoch, warning });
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
  const get = uid => {
    if (!uid) return empty;
    if (entries.has(uid)) return entries.get(uid);
    let result = empty;
    try {
      const raw = storage()?.getItem(key(uid));
      if (raw != null) {
        const value = JSON.parse(raw);
        result = valid(value) ? snapshot(value, 0, null) : snapshot(defaultPreferences, 0, 'Invalid saved Book playback preferences');
      }
    } catch { result = snapshot(defaultPreferences, 0, 'Book playback preferences are available in memory only'); }
    entries.set(uid, result);
    return result;
  };
  const store = (uid, value) => {
    const previous = get(uid);
    let warning = null;
    try {
      const target = storage();
      if (!target) throw new Error('Storage unavailable');
      target.setItem(key(uid), JSON.stringify(value));
    } catch { warning = 'Book playback preferences are available in memory only'; }
    const authority = value => JSON.stringify([value.packageId, value.source, value.policy, value.policies, value.tts]);
    entries.set(uid, snapshot(value, previous.epoch + Number(authority(value) !== authority(previous.value)), warning));
    listeners.forEach(listener => listener());
    return get(uid);
  };
  return {
    get,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    update(uid, patch) {
      const doc = getWorkspace(uid);
      const previous = get(uid).value;
      if (!doc || !fields(patch, ['packageId', 'source', 'rates', 'tts', 'policy', 'policies'])) throw new Error('Invalid Book playback settings or Workspace');
      const next = { ...previous, ...patch };
      if (!valid(next)) throw new Error('Invalid Book playback settings');
      if (Object.hasOwn(patch, 'packageId') && (previous.source === 'tts-only' || next.source === 'tts-only')) {
        throw new Error('Active Playback Package is locked during Browser TTS Only');
      }
      const recipe = readBookAudioPackages(doc).find(value => value.packageId === next.packageId);
      if (next.packageId && !recipe) throw new Error('Package is unavailable');
      const controls = recipe ? resolveBookPackageControls(recipe, next) : null;
      if (controls && (('rates' in patch && !controls.localSpeed)
        || ('tts' in patch && !controls.browserControls && !hasScopedCustomTts(recipe, next)))) {
        throw new Error('Playback control is locked by the selected audio source and missing policy');
      }
      if (('rates' in patch || 'tts' in patch || 'policies' in patch) && !validateOwners(getWorkspaceTree(uid),
        [...(patch.rates ?? []), ...(patch.tts ?? []), ...(patch.policies ?? [])])) {
        throw new Error('Book playback settings are outside the current Workspace scope');
      }
      return JSON.stringify(next) === JSON.stringify(previous) ? get(uid) : store(uid, structuredClone(next));
    },
    reconcile(uid) {
      const value = get(uid).value;
      if (value.packageId && !readBookAudioPackages(getWorkspace(uid)).some(recipe => recipe.packageId === value.packageId)) {
        return store(uid, { ...value, packageId: null });
      }
      return get(uid);
    }
  };
};

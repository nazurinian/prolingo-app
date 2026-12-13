import { bookAudioLanguage } from './bookQaAudioOverrideDomain.js';
import { validateBookExplicitRecordedProfile, getBookRecordedProfileKey, isBookProfileObject, resolveBookRecordedProfile } from './bookQaRecordedProfileDomain.js';
import { getTextStructuredSegmentSpeakerId, getTextStructuredSpeakerRegistry } from './textStructuredSpeakerIdentityDomain.js';
import { canonicalJsonStringify } from './textCanonicalFingerprintDomain.js';
import { isEdgeVoiceUnavailable } from '../../constants/voiceConstants.js';
import { resolveTextParagraphCardRole } from './textParagraphRoleDomain.js';
import { TEXT_AUDIO_RENDER_FINGERPRINT_VERSION } from './textStructuredAudioRenderFingerprintDomain.js';

export const BOOK_AUDIO_PACKAGES = 'bookAudioPackagesV1';
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/u;
export const isBookAudioPackageId = value => typeof value === 'string' && uuid.test(value);
export const BOOK_PACKAGE_CHANNELS = ['text', 'meaning'];
const slots = { narrator: ['split', 'full'], speaker: ['split'], heading: ['heading'] };
const recipeFields = ['name', 'narrator', 'heading', 'speakers', 'exceptions', 'policy'];
const intentFields = ['recipeVersion', 'arrangement', 'unassignedPolicy', 'mainTitle', 'downloadScope'];
const downloadRepresentations = ['main-title', 'paragraph-heading', 'scene-heading', 'split', 'full-paragraph', 'full-conversation'];
const policies = ['auto', 'custom-tts', 'alternative-local', 'skip'];
const plain = (value, fields) => isBookProfileObject(value) && Object.keys(value).every(field => fields.includes(field));
const token = (value, max = 128) => typeof value === 'string' && value.length > 0 && value.length <= max && value === value.trim();
const array = (value, max) => Array.isArray(value) && value.length <= max
  && Object.keys(value).every((key, index) => key === String(index)) && Object.keys(value).length === value.length;
const unique = values => new Set(values).size === values.length;
const size = value => new TextEncoder().encode(canonicalJsonStringify(value)).length;
const fail = (message, code = 'INVALID_AUDIO_PACKAGE') => { throw Object.assign(new Error(message), { code }); };
const revision = value => Number.isSafeInteger(value) && value > 0;

export const isBookPackagePolicy = value => policies.includes(value) || (array(value, 8)
  && value.length > 1 && value.at(-1) === 'skip' && value.every(step => policies.includes(step)) && unique(value));

const exact = (value, language, representation) => {
  const profile = validateBookExplicitRecordedProfile(value, language);
  return profile && getBookRecordedProfileKey(profile) && canonicalJsonStringify(profile) === canonicalJsonStringify(value)
    && Number.isInteger(profile.rate) && Math.abs(profile.rate) <= 50 && Number.isInteger(profile.pitch) && Math.abs(profile.pitch) <= 20
    && (representation === 'full' ? profile.derivationVersion !== null : profile.derivationVersion === null);
};

export const isBookBrowserIdentity = value => plain(value, ['voiceURI', 'name', 'lang'])
  && token(value.voiceURI, 512) && token(value.name, 256) && token(value.lang);
const sameLocale = (first, second) => first.toLowerCase().replaceAll('_', '-') === second.toLowerCase().replaceAll('_', '-');
export const bookBrowserVoiceIdentity = ({ voiceURI, name, lang }) => ({ voiceURI, name, lang });
export const bookBrowserVoiceKey = voice => voice ? JSON.stringify([voice.voiceURI, voice.name, String(voice.lang ?? '').toLowerCase().replaceAll('_', '-')]) : '';
const localeCache = new Map();
const MAX_LOCALE_CACHE = 512;
const bookVoiceLocale = value => {
  const key = String(value ?? '').replaceAll('_', '-');
  if (localeCache.has(key)) return localeCache.get(key);
  let parsed = null;
  try { parsed = new Intl.Locale(key); }
  catch { parsed = null; }
  if (localeCache.size >= MAX_LOCALE_CACHE) localeCache.clear();
  localeCache.set(key, parsed);
  return parsed;
};
const matchesBookBrowserVoiceLanguage = (voiceLocale, channelLocale, allowRegional) => {
  const voice = bookVoiceLocale(voiceLocale);
  const channel = bookVoiceLocale(channelLocale);
  if (!voice || !channel || voice.script && channel.script && voice.script !== channel.script) return false;
  if (voice.language === channel.language) return true;
  // Indonesian Book channels accept explicit regional choices. Identity, recording pairing and defaults remain language-specific.
  return allowRegional && channel.language === 'id' && ['jv', 'su'].includes(voice.language)
    && (!voice.region || voice.region === 'ID');
};
export const isBookBrowserVoiceLanguageCompatible = (voiceLocale, channelLocale) =>
  matchesBookBrowserVoiceLanguage(voiceLocale, channelLocale, true);
const matchingLanguage = (first, second) => sameLocale(first, second) || (
  (!first.includes('-') || !second.includes('-')) && first.split('-')[0].toLowerCase() === second.split('-')[0].toLowerCase()
);
const validAssignment = (assignment, language, representation) => {
  if (!plain(assignment, ['profile', 'browser', 'alternatives', 'policy']) || !exact(assignment.profile, language, representation)
    || (assignment.policy !== undefined && !isBookPackagePolicy(assignment.policy))) return false;
  const { profile, browser, alternatives = [] } = assignment;
  return array(alternatives, 8) && alternatives.every(value => exact(value, language, representation))
    && unique([profile, ...alternatives].map(getBookRecordedProfileKey))
    && (browser === undefined || (plain(browser, ['identity', 'method', 'providerVoiceId'])
      && isBookBrowserIdentity(browser.identity) && matchingLanguage(browser.identity.lang, language)
      && browser.method === 'confirmed' && browser.providerVoiceId === profile.voiceId));
};

export const isBookPresetLiveIntent = (value, language) => plain(value, ['identity', 'rate', 'pitch'])
  && isBookBrowserIdentity(value.identity) && isBookBrowserVoiceLanguageCompatible(value.identity.lang, language)
  && (value.rate === undefined || Number.isFinite(value.rate) && value.rate >= 0.5 && value.rate <= 2)
  && (value.pitch === undefined || Number.isFinite(value.pitch) && value.pitch >= 0 && value.pitch <= 2);

const validIntent = (value, language, representation) => {
  if (!isBookProfileObject(value)) return false;
  const { source, live, customLive, followOrdinary, policy, ...recorded } = value;
  if (source === 'unassigned') return plain(value, ['source']);
  if (customLive !== undefined && !isBookPresetLiveIntent(customLive, language)
    || followOrdinary !== undefined && typeof followOrdinary !== 'boolean'
    || customLive && followOrdinary) return false;
  if (source === 'live') {
    return plain(value, ['source', 'live', 'policy', 'customLive', 'followOrdinary'])
      && isBookPresetLiveIntent(live, language)
      && (policy === undefined || isBookPackagePolicy(policy));
  }
  return source === 'recorded' && live === undefined && validAssignment({ ...recorded, policy }, language, representation);
};

const followsNarrator = value => value?.mode === 'follow-narrator';
const validRole = (value, document, role, validateSlot) => plain(value, BOOK_PACKAGE_CHANNELS) && Object.entries(value).every(([channel, bySlot]) =>
  plain(bySlot, slots[role]) && Object.entries(bySlot).every(([slot, value]) => slot === 'heading' && followsNarrator(value)
    ? plain(value, ['mode', 'policy']) && (value.policy === undefined || isBookPackagePolicy(value.policy))
    : validateSlot(value, bookAudioLanguage(document, channel), slot)));
const ownerFields = ['cardId', 'cardUid', 'unitId', 'unitUid', 'segmentId', 'segmentUid'];
const hasSegment = value => value.segmentId !== undefined;
const exceptionKey = value => JSON.stringify([...ownerFields.map(key => value[key] ?? null), value.speakerId ?? null, value.channel, value.representation]);
const validException = (value, document, strictOwners, validateSlot) => {
  if (!plain(value, [...ownerFields, 'speakerId', 'channel', 'representation', 'assignment'])
    || !token(value.cardId) || !token(value.cardUid) || !BOOK_PACKAGE_CHANNELS.includes(value.channel)
    || !['full', 'split', 'heading'].includes(value.representation)
    || !validateSlot(value.assignment, bookAudioLanguage(document, value.channel), value.representation)) return false;
  if (Object.hasOwn(value, 'speakerId') && (!token(value.speakerId) || hasSegment(value) || value.representation !== 'split')) return false;
  if (hasSegment(value) ? (value.representation !== 'split' || !ownerFields.slice(2).every(key => token(value[key])))
    : ownerFields.slice(2).some(key => Object.hasOwn(value, key))) return false;
  if (!strictOwners) return true;
  const block = document.blocks.find(card => card.id === value.cardId && card.uid === value.cardUid);
  if (!block || !['paragraph', 'conversation'].includes(block.blockType)
    || (value.speakerId && (block.blockType !== 'conversation' || !getTextStructuredSpeakerRegistry(document).some(speaker => speaker.id === value.speakerId)))
    || (value.representation === 'full' && block.blockType !== 'paragraph')
    || resolveTextParagraphCardRole(block) === 'title') return false;
  if (!hasSegment(value)) return true;
  const unit = block.units?.find(unit => unit.id === value.unitId && unit.uid === value.unitUid);
  return Boolean(unit?.segments.some(segment => segment.id === value.segmentId && segment.uid === value.segmentUid));
};

const singleVoiceKey = intent => intent?.source === 'live' ? canonicalJsonStringify(intent.live.identity)
  : intent?.source === 'recorded' ? canonicalJsonStringify([intent.profile.engine, intent.profile.voiceId]) : null;
const validSingle = recipe => recipe.speakers.length === 0 && BOOK_PACKAGE_CHANNELS.every(channel =>
  uniqueOrSameVoice({ ...recipe.narrator[channel], ...recipe.heading[channel] }));
const uniqueOrSameVoice = channel => new Set(Object.values(channel).map(singleVoiceKey).filter(Boolean)).size <= 1;
const validDownloadScope = (scope, document, strictOwners) => plain(scope, BOOK_PACKAGE_CHANNELS)
  && Object.keys(scope).length > 0 && Object.values(scope).every(value =>
    plain(value, ['representations', 'selected']) && array(value.representations, downloadRepresentations.length)
    && value.representations.length > 0 && unique(value.representations)
    && value.representations.every(rep => downloadRepresentations.includes(rep))
    && (value.selected === undefined || (array(value.selected, 1024)
      && unique(value.selected.map(row => canonicalJsonStringify([row?.representation, row?.ownerUid])))
      && value.selected.every(row => plain(row, ['representation', 'ownerUid'])
        && value.representations.includes(row.representation) && token(row.ownerUid)
        && (!strictOwners || (row.representation === 'main-title' ? row.ownerUid === document.uid
          : row.representation === 'split' ? document.blocks.some(block => block.segments?.some(segment => segment.uid === row.ownerUid))
            : document.blocks.some(block => block.uid === row.ownerUid && (block.blockType === 'conversation'
              ? ['scene-heading', 'full-conversation'].includes(row.representation)
              : block.blockType === 'paragraph' && ['paragraph-heading', 'full-paragraph'].includes(row.representation)))))))));

export const bookPresetIncludesDownloadTarget = (recipe, row, channel) => {
  if (!recipe?.downloadScope) return true;
  const scope = recipe.downloadScope[channel];
  return Boolean(scope?.representations.includes(row.representation)
    && (!scope.selected || scope.selected.some(target => target.representation === row.representation && target.ownerUid === row.owner.uid)));
};

const validateRecipe = (recipe, document, strictOwners = false) => {
  const intent = recipe?.recipeVersion === 2;
  const validateSlot = intent ? validIntent : validAssignment;
  if (!plain(recipe, ['packageId', 'workspaceUid', 'revision', ...recipeFields, ...(intent ? intentFields : [])])
    || !isBookAudioPackageId(recipe.packageId) || !revision(recipe.revision) || !token(recipe.name) || recipe.workspaceUid !== document.uid
    || (intent && (!['single', 'combination'].includes(recipe.arrangement) || !['skip', 'ordinary-combination'].includes(recipe.unassignedPolicy)))
    || (intent && recipe.mainTitle !== undefined && !validRole(recipe.mainTitle, document, 'heading', validateSlot))
    || (intent && recipe.downloadScope !== undefined && !validDownloadScope(recipe.downloadScope, document, strictOwners))
    || !validRole(recipe.narrator, document, 'narrator', validateSlot) || !validRole(recipe.heading, document, 'heading', validateSlot)
    || !isBookPackagePolicy(recipe.policy) || !array(recipe.speakers, 128) || !array(recipe.exceptions, 256)) return false;
  const registry = strictOwners ? new Set(getTextStructuredSpeakerRegistry(document).map(speaker => speaker.id)) : null;
  return recipe.speakers.every(value => plain(value, ['speakerId', 'channels']) && token(value.speakerId)
      && (!registry || registry.has(value.speakerId)) && validRole(value.channels, document, 'speaker', validateSlot))
    && unique(recipe.speakers.map(value => value.speakerId))
    && recipe.exceptions.every(value => validException(value, document, strictOwners, validateSlot))
    && unique(recipe.exceptions.map(exceptionKey)) && (!intent || recipe.arrangement !== 'single' || validSingle(recipe))
    && size(recipe) <= 64 * 1024;
};
export { validateRecipe as isBookAudioPackageRecipe };

export const getBookPresetSourceType = recipe => {
  const roles = [recipe.narrator, recipe.heading, recipe.mainTitle ?? {}, ...recipe.speakers.map(speaker => speaker.channels)];
  const types = new Set([...roles.flatMap(role => Object.values(role).flatMap(Object.values)),
    ...recipe.exceptions.map(exception => exception.assignment)]
    .map(slot => slot.source ?? (slot.profile && 'recorded')).filter(source => source === 'recorded' || source === 'live'));
  return types.size === 2 ? 'mixed' : [...types][0] ?? 'empty';
};

const readRecords = document => {
  const value = document?.metadata?.[BOOK_AUDIO_PACKAGES];
  if (value === undefined) return { packages: [], valid: true };
  if (!plain(value, ['schemaVersion', 'packages']) || ![1, 2].includes(value.schemaVersion) || !array(value.packages, 16)) return { packages: [], valid: false };
  const packages = value.packages.filter(recipe => (value.schemaVersion === 2 || recipe?.recipeVersion === undefined) && validateRecipe(recipe, document));
  if (!unique(packages.map(recipe => recipe.packageId)) || size({ schemaVersion: value.schemaVersion, packages }) > 512 * 1024
    || (value.schemaVersion === 2 && packages.length !== value.packages.length)) return { packages: [], valid: false };
  return { packages, valid: packages.length === value.packages.length, schemaVersion: value.schemaVersion };
};

const cachedRecords = new WeakMap();
export const hasVersionedBookAudioPackages = document => {
  const value = document.metadata?.[BOOK_AUDIO_PACKAGES];
  return value != null && (value.schemaVersion !== 1
    || Array.isArray(value.packages) && value.packages.some(recipe => recipe?.recipeVersion !== undefined));
};

export const hasCompatibleBookAudioPackages = document => readRecords(document).valid;
export const readBookAudioPackages = document => {
  if (!document) return [];
  if (!Object.isFrozen(document.metadata) || !document.metadata) return readRecords(document).packages;
  let cached = cachedRecords.get(document.metadata);
  const key = JSON.stringify([document.uid, document.textLanguage, document.meaningLanguage]);
  if (cached?.key !== key) {
    cached = { key, packages: Object.freeze(readRecords(document).packages) };
    cachedRecords.set(document.metadata, cached);
  }
  return cached.packages;
};

export const readRememberedBookPreset = (document, playback) => {
  if (!playback?.packageId || playback.source === 'tts-only') return null;
  return readBookAudioPackages(document).find(recipe => recipe.packageId === playback.packageId
    && (recipe.recipeVersion !== 2 || getBookPresetSourceType(recipe) !== 'empty')) ?? null;
};

export const editableBookPreset = recipe => {
  const fields = { ...recipe };
  delete fields.packageId;
  delete fields.workspaceUid;
  delete fields.revision;
  return fields;
};
export const bookPresetEditKey = recipe => canonicalJsonStringify({ ...editableBookPreset(recipe), name: recipe.name?.trim() });
const presetNameKey = name => name.trim().normalize('NFKC').toLowerCase();
const nextCopyName = (source, occupied) => {
  for (let number = 1; number <= occupied.size + 1; number++) {
    const suffix = ` (${number})`;
    let base = source.slice(0, 128 - suffix.length).trimEnd();
    if (/[\uD800-\uDBFF]$/u.test(base)) base = base.slice(0, -1).trimEnd();
    const name = base + suffix;
    if (!occupied.has(presetNameKey(name))) return name;
  }
};

export const suggestBookPresetName = (document, name) => {
  const base = name.slice(0, 128).replace(/[\uD800-\uDBFF]$/u, '').trim();
  const occupied = new Set(readBookAudioPackages(document).map(row => presetNameKey(row.name)));
  return occupied.has(presetNameKey(base)) ? nextCopyName(base, occupied) : base;
};

export const updateBookAudioPackageMetadata = (document, payload) => {
  if (!plain(payload, ['workspaceUid', 'action', 'packageId', 'expectedRecipeRevision', 'recipe', 'basedOn']) || payload.workspaceUid !== document.uid) {
    fail('Package must belong to the selected Workspace', 'OUT_OF_SCOPE');
  }
  const { action, packageId, expectedRecipeRevision, recipe, basedOn } = payload;
  if (!isBookAudioPackageId(packageId) || !['create', 'update', 'duplicate', 'rename', 'delete'].includes(action)) fail('Invalid package command');
  const stored = readRecords(document);
  if (!stored.valid) fail('Package metadata requires reconciliation');
  const index = stored.packages.findIndex(value => value.packageId === packageId);
  const existing = stored.packages[index];
  if (basedOn !== undefined) {
    if (action !== 'create' || !plain(basedOn, ['packageId', 'revision']) || !isBookAudioPackageId(basedOn.packageId) || !revision(basedOn.revision)) {
      fail('Save As requires a captured source package and revision');
    }
    if (!stored.packages.some(value => value.packageId === basedOn.packageId && value.revision === basedOn.revision)) {
      fail('The source package changed. Refresh and review the draft.', 'STALE_AUDIO_PACKAGE');
    }
  }
  if (action === 'create' ? existing || expectedRecipeRevision != null : !existing || existing.revision !== expectedRecipeRevision) {
    fail('The package changed. Refresh and review the draft.', 'STALE_AUDIO_PACKAGE');
  }
  const packages = [...stored.packages];
  if (action === 'delete') {
    if (Object.hasOwn(payload, 'recipe')) fail('Delete accepts only the captured package identity and revision');
    packages.splice(index, 1);
  } else {
    if (!isBookProfileObject(recipe)) fail('A plain package recipe is required');
    if (action === 'duplicate' && (!plain(recipe, ['packageId', 'name']) || recipe.packageId === packageId
      || packages.some(value => value.packageId === recipe.packageId))) fail('Duplicate needs a new package ID and name');
    if (action === 'rename' ? !plain(recipe, ['name'])
      : action !== 'duplicate' && !plain(recipe, [...recipeFields, ...intentFields])) {
      fail('Invalid package recipe fields');
    }
    if (action === 'update' && existing.recipeVersion === 2 && recipe.recipeVersion !== 2) {
      fail('This preset requires the version-aware editor.');
    }
    const occupied = new Set(packages.filter(row => (action !== 'update' && action !== 'rename') || row !== existing)
      .map(row => presetNameKey(row.name)));
    const next = action === 'duplicate'
      ? { ...existing, packageId: recipe.packageId, name: recipe.name === undefined ? nextCopyName(existing.name, occupied)
        : typeof recipe.name === 'string' ? recipe.name.trim() : recipe.name, revision: 1 }
      : action === 'rename' ? { ...existing, name: typeof recipe.name === 'string' ? recipe.name.trim() : recipe.name, revision: existing.revision + 1 }
      : { ...recipe, packageId, name: typeof recipe.name === 'string' ? recipe.name.trim() : recipe.name,
        workspaceUid: document.uid, revision: action === 'create' ? 1 : existing.revision + 1 };
    if (!validateRecipe(next, document, true)) fail('Invalid, oversized or out-of-scope package recipe');
    const editing = action === 'update' || action === 'rename';
    if (editing && bookPresetEditKey(next) === bookPresetEditKey(existing)) fail('This preset has no changes to save.', 'NO_PRESET_CHANGES');
    if ((!editing || presetNameKey(next.name) !== presetNameKey(existing.name)) && occupied.has(presetNameKey(next.name))) {
      fail('That preset name is already used in this Book. Choose a distinct name or rename the existing preset.', 'PRESET_NAME_CONFLICT');
    }
    if (action === 'update' || action === 'rename') packages[index] = next;
    else packages.push(next);
  }
  const schemaVersion = stored.schemaVersion === 2 || packages.some(value => value.recipeVersion === 2) ? 2 : 1;
  const value = { schemaVersion, packages };
  if (packages.length > 16 || size(value) > 512 * 1024) fail('Workspace audio package limit exceeded');
  return { ...document.metadata, [BOOK_AUDIO_PACKAGES]: value };
};

export const readBookPackageBrowserVoice = (identity, inventory, { loaded = false, name, language, inherited = false } = {}) => {
  if (!identity && !name) return { status: 'unavailable', voice: null };
  if (identity && language !== undefined && !isBookBrowserVoiceLanguageCompatible(identity.lang, language)) {
    return { status: 'unavailable', voice: null };
  }
  const matches = (inventory ?? []).filter(voice => identity
    ? typeof voice?.lang === 'string' && bookBrowserVoiceKey(voice) === bookBrowserVoiceKey(identity)
    : voice.name === name && token(voice.voiceURI, 512) && token(voice.lang)
      && (inherited ? isBookBrowserVoiceLanguageCompatible : matchingLanguage)(voice.lang, language));
  if (matches.length === 1) return { status: 'available', voice: matches[0] };
  if (matches.length > 1) return { status: 'ambiguous', voice: null };
  return { status: !loaded && !inventory?.length ? 'checking' : 'unavailable', voice: null };
};

const compatibleVoicesCache = new WeakMap();
export const getCompatibleBookBrowserVoices = (inventory, language, { forDefault = false } = {}) => {
  if (Array.isArray(inventory)) {
    let byKey = compatibleVoicesCache.get(inventory);
    if (!byKey) {
      byKey = new Map();
      compatibleVoicesCache.set(inventory, byKey);
    }
    const cacheKey = `${language ?? ''}|${Boolean(forDefault)}`;
    if (byKey.has(cacheKey)) return byKey.get(cacheKey);
    const candidates = inventory.filter(voice => voice && isBookBrowserIdentity(bookBrowserVoiceIdentity(voice))
      && matchesBookBrowserVoiceLanguage(voice.lang, language, !forDefault));
    const byIdentity = Map.groupBy(candidates, bookBrowserVoiceKey);
    const result = candidates.filter(voice => byIdentity.get(bookBrowserVoiceKey(voice)).length === 1);
    byKey.set(cacheKey, result);
    return result;
  }
  const candidates = (inventory ?? []).filter(voice => voice && isBookBrowserIdentity(bookBrowserVoiceIdentity(voice))
    && matchesBookBrowserVoiceLanguage(voice.lang, language, !forDefault));
  const byIdentity = Map.groupBy(candidates, bookBrowserVoiceKey);
  return candidates.filter(voice => byIdentity.get(bookBrowserVoiceKey(voice)).length === 1);
};

export const getBookPackageContext = (document, options) => {
  const context = options?.packageContext;
  if (!context || context.workspaceUid !== document?.uid) return null;
  const recipe = readBookAudioPackages(document).find(value => value.packageId === context.packageId && value.revision === context.revision);
  return recipe ? { recipe, playback: context.playback } : null;
};

const fallbackSteps = policy => Array.isArray(policy) ? policy : policy === 'skip' ? ['skip'] : [policy, 'skip'];
export const resolveBookPackageControls = (recipe, playback, scopedPolicy = null, assignedPolicy = null) => {
  if (recipe.recipeVersion === 2) {
    const policy = fallbackSteps(assignedPolicy ?? recipe.policy);
    return { policy, packageSelection: true, localSpeed: true, browserControls: false };
  }
  const policy = playback?.source === 'tts-only' ? ['custom-tts', 'skip']
    : fallbackSteps(scopedPolicy ?? playback?.policy ?? assignedPolicy ?? recipe.policy);
  const local = playback?.source !== 'tts-only';
  return { policy, packageSelection: local, localSpeed: local, browserControls: policy.includes('custom-tts') };
};

export const resolveBookPackageTts = (slot, step, inventory, { loaded, name, language, rate }) => {
  const auto = step === 'auto';
  const identity = auto ? slot.browser : slot.customTts.voice;
  const effectiveRate = auto ? slot.autoRate : slot.customTts.rate ?? rate;
  if (auto && !identity) return { status: 'unpaired', voice: null, rate: effectiveRate, differences: [] };
  const selected = readBookPackageBrowserVoice(identity, inventory, {
    loaded, name: auto ? null : name, language: auto ? undefined : language ?? '', inherited: !auto
  });
  // Only an unassigned Custom slot can use the browser's language-directed
  // default. A named choice or confirmed identity must resolve uniquely.
  if (!auto && !identity && !name) {
    if (!loaded && !inventory?.length) return { status: 'checking', voice: null, rate: effectiveRate, differences: [] };
    return { status: 'available', voice: null, usesNativeDefault: true, rate: effectiveRate, differences: ['voice'], matched: false };
  }
  if (!selected.voice) return { ...selected, rate: effectiveRate, differences: [] };
  const differences = [];
  if (selected.voice.voiceURI !== slot.browser?.voiceURI || selected.voice.name !== slot.browser?.name
    || !sameLocale(selected.voice.lang, slot.browser.lang)) differences.push('voice');
  if (Math.abs(effectiveRate - slot.autoRate) > 0.001) differences.push('speed');
  return { ...selected, rate: effectiveRate, differences, matched: differences.length === 0 };
};

const resolvePackageAssignment = (recipe, block, segment, channel, representation, role, speakerId) => {
  const unit = segment && block.units?.find(value => value.id === segment.unitId);
  const scoped = recipe.exceptions.filter(value => value.cardId === block?.id && value.cardUid === block?.uid
    && value.channel === channel && value.representation === representation);
  const exception = (unit && scoped.find(value => value.segmentId === segment.id && value.segmentUid === segment.uid
    && value.unitId === unit.id && value.unitUid === unit.uid))
    || scoped.find(value => value.speakerId && value.speakerId === speakerId)
    || scoped.find(value => !hasSegment(value) && !value.speakerId);
  const single = recipe.arrangement === 'single';
  const savedRole = single ? recipe.narrator : role === 'speaker'
    ? recipe.speakers.find(value => value.speakerId === speakerId)?.channels : recipe[role];
  const title = role === 'heading' && !block ? recipe.mainTitle?.[channel]?.heading : null;
  const fallback = title ?? (single && role === 'heading' ? recipe.heading[channel]?.heading ?? { mode: 'follow-narrator' }
    : savedRole?.[channel]?.[representation] ?? (single && savedRole?.[channel]?.[representation === 'full' ? 'split' : 'full']?.source === 'live'
      ? savedRole[channel][representation === 'full' ? 'split' : 'full'] : null));
  return { assignment: recipe.recipeVersion !== 2 && role === 'speaker' && !savedRole ? null : exception?.assignment ?? fallback, exception };
};

const resolveScopedControls = (recipe, playback, block, segment, channel, role, speakerId, assignment) =>
  resolveBookPackageControls(recipe, playback,
    resolveScopedSetting(playback?.policies, block, segment, channel, role, speakerId, 'policy'), assignment?.policy);

export const resolveBookPackageScopeControls = (recipe, playback, { block, segment, channel, representation, role, speakerId }) =>
  resolveScopedControls(recipe, playback, block, segment, channel, role, speakerId,
    resolvePackageAssignment(recipe, block, segment, channel, representation, role, speakerId).assignment);

const resolveLinkedHeading = (recipe, channel, language) => {
  const narrator = recipe.narrator[channel];
  if (narrator?.split) return narrator.split;
  if (!narrator?.full) return null;
  if (!narrator.full.profile) return narrator.full;
  const toHeading = profile => resolveBookRecordedProfile(profile, language, 'full', {}, { exact: true }).status === 'compatible'
    ? { ...profile, schemaVersion: TEXT_AUDIO_RENDER_FINGERPRINT_VERSION, derivationVersion: null }
    : profile;
  return { ...narrator.full, profile: toHeading(narrator.full.profile),
    alternatives: narrator.full.alternatives?.map(toHeading) };
};

export const resolveBookPackageSlot = (document, block, segment, channel, representation, options) => {
  const context = getBookPackageContext(document, options);
  if (!context) return null;
  const { recipe, playback } = context;
  const speakerId = getTextStructuredSegmentSpeakerId(segment);
  const role = representation === 'heading' ? 'heading' : block.blockType === 'paragraph' ? 'narrator' : 'speaker';
  const { assignment: saved, exception } = resolvePackageAssignment(recipe, block, segment, channel, representation, role, speakerId);
  const language = bookAudioLanguage(document, channel);
  const linked = role === 'heading' && followsNarrator(saved);
  const assignment = linked ? resolveLinkedHeading(recipe, channel, language) : saved;
  const versioned = recipe.recipeVersion === 2;
  const primarySource = assignment?.source ?? (assignment?.profile ? 'recorded' : 'unassigned');
  const profile = assignment?.profile ?? null;
  const candidates = profile ? [profile, ...(assignment.alternatives ?? [])] : [];
  const compatible = value => resolveBookRecordedProfile(value, language, representation === 'full' ? 'full' : 'split', {}, { exact: true });
  const catalog = options.preferences?.edgeVoices;
  const generationBlocked = profile && (compatible(profile).status !== 'compatible'
    || isEdgeVoiceUnavailable(profile.voiceId, catalog)
    || (Array.isArray(catalog) && catalog.length > 0 && !catalog.some(voice => voice.id === profile.voiceId)));
  const mode = versioned ? 'local' : playback?.source ?? 'local';
  const controls = resolveScopedControls(recipe, playback, block, segment, channel, role, speakerId, saved);
  const { policy } = controls;
  const rate = resolveBookPackageLocalRate(playback, block, segment, channel, role, speakerId);
  return {
    origin: linked ? 'package-heading-follow-narrator'
      : exception ? (hasSegment(exception) ? 'package-sentence' : exception.speakerId ? 'package-card-speaker' : 'package-card') : 'package-' + role,
    profile, exactProfile: profile && compatible(profile).status === 'compatible' ? profile : null,
    generationProfile: generationBlocked ? null : profile,
    blocker: !profile ? primarySource === 'live' ? 'live-primary' : 'unassigned' : generationBlocked ? 'unreproducible-profile' : null,
    local: mode === 'tts-only' ? [] : candidates.slice(0, policy.includes('alternative-local') || options.includeSavedAlternatives ? candidates.length : 1).map(compatible),
    policy, controls, mode, rate, browser: assignment?.browser?.identity ?? null,
    customTts: {
      voice: resolveScopedSetting(playback?.tts, block, segment, channel, role, speakerId, 'voice'),
      rate: resolveScopedSetting(playback?.tts, block, segment, channel, role, speakerId, 'rate')
    },
    autoRate: Math.min(2, Math.max(0.5, (1 + (profile?.rate ?? 0) / 100) * rate)),
    ...(versioned ? { versioned, primarySource, live: assignment?.live, customLive: assignment?.customLive,
      followOrdinary: assignment?.followOrdinary === true, unassignedPolicy: recipe.unassignedPolicy } : {})
  };
};

const resolveScopedSetting = (settings, block, segment, channel, role, speakerId, field, includeGlobal = true) => {
  const matches = (settings ?? []).filter(value => value.channel === channel && value[field] !== undefined);
  const unit = segment && block?.units?.find(value => value.id === segment.unitId);
  const cardMatches = value => value.cardId === block?.id && value.cardUid === block?.uid;
  return (unit && matches.find(value => value.scope === 'sentence' && cardMatches(value) && value.unitId === unit.id && value.unitUid === unit.uid
    && value.segmentId === segment.id && value.segmentUid === segment.uid)?.[field])
    ?? matches.find(value => value.scope === 'card' && cardMatches(value))?.[field]
    ?? matches.find(value => value.scope === role && (role !== 'speaker' || value.speakerId === speakerId))?.[field]
    ?? (includeGlobal ? matches.find(value => value.scope === 'global')?.[field] : null) ?? null;
};
export const readBookScopedLocalRate = (playback, block, segment, channel, role, speakerId, includeGlobal = true) =>
  resolveScopedSetting(playback?.rates, block, segment, channel, role, speakerId, 'rate', includeGlobal);
export const resolveBookPackageLocalRate = (playback, block, segment, channel, role, speakerId) =>
  readBookScopedLocalRate(playback, block, segment, channel, role, speakerId) ?? 1;

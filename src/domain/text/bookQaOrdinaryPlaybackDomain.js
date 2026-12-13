import { getCompatibleBookBrowserVoices, isBookBrowserIdentity, isBookBrowserVoiceLanguageCompatible, readBookPackageBrowserVoice } from './bookQaAudioPackageDomain.js';
import { bookAudioLanguage } from './bookQaAudioOverrideDomain.js';
import { resolveBookRecordedProfile, validateBookExplicitRecordedProfile } from './bookQaRecordedProfileDomain.js';
import { getTextStructuredSegmentSpeakerId, getTextStructuredSpeakerRegistry } from './textStructuredSpeakerIdentityDomain.js';
import { canonicalJsonStringify } from './textCanonicalFingerprintDomain.js';
import { resolveDefaultEnglishBrowserVoice, resolveDefaultIndonesianBrowserVoice } from '../audio/browserTtsVoiceDecisionDomain.js';

const systems = ['browser', 'local'];
const arrangements = ['single', 'combination'];
const channels = ['text', 'meaning'];
const ownerFields = {
  all: [], heading: [], narrator: [], speaker: ['speakerId'], card: ['cardId', 'cardUid'],
  sentence: ['cardId', 'cardUid', 'unitId', 'unitUid', 'segmentId', 'segmentUid']
};
const plain = (value, keys) => value && Object.getPrototypeOf(value) === Object.prototype
  && Object.keys(value).every(key => keys.includes(key));
const token = value => typeof value === 'string' && value.length > 0 && value.length <= 128 && value.trim() === value;
const same = (left, right) => canonicalJsonStringify(left) === canonicalJsonStringify(right);
const scopeFields = ['scope', 'channel', 'representation', ...new Set(Object.values(ownerFields).flat())];
const rowKey = row => JSON.stringify([row.scope, row.channel, row.representation ?? null, ...ownerFields[row.scope].map(key => row[key])]);

const validScope = (row, arrangement) => {
  if (!Object.hasOwn(ownerFields, row?.scope) || !channels.includes(row.channel)
    || (arrangement === 'single' && row.scope !== 'all')) return false;
  const owner = ownerFields[row.scope];
  return scopeFields.every(key => !Object.hasOwn(row, key) || ['scope', 'channel', 'representation', ...owner].includes(key))
    && owner.every(key => token(row[key]))
    && (row.representation === undefined || ['split', 'full', 'heading'].includes(row.representation))
    && (row.scope !== 'heading' || row.representation === 'heading')
    && (!['speaker', 'sentence'].includes(row.scope) || [undefined, 'split'].includes(row.representation))
    && (row.scope !== 'narrator' || row.representation !== 'heading');
};

const validRow = (row, system, arrangement) => {
  if (!plain(row, [...scopeFields, 'value']) || !validScope(row, arrangement)) return false;
  const value = row.value;
  if (system === 'local') {
    const profile = validateBookExplicitRecordedProfile(value);
    return Boolean(row.representation && profile && same(profile, value)
      && resolveBookRecordedProfile(profile, profile.language, row.representation === 'full' ? 'full' : 'split', {}, { exact: true }).status === 'compatible');
  }
  return plain(value, ['voice', 'rate', 'pitch']) && isBookBrowserIdentity(value.voice)
    && (value.rate === undefined || Number.isFinite(value.rate) && value.rate >= 0.5 && value.rate <= 2)
    && (value.pitch === undefined || Number.isFinite(value.pitch) && value.pitch >= 0 && value.pitch <= 2);
};

const voiceKey = (row, system) => canonicalJsonStringify(system === 'local' ? [row.value.engine, row.value.voiceId] : row.value.voice);
const validBank = (bank, system, arrangement) => plain(bank, ['entries', 'followOrdinaryTts', 'followOrdinaryTtsWhenUnassigned'])
  && ['followOrdinaryTts', 'followOrdinaryTtsWhenUnassigned'].every(key =>
    bank[key] === undefined || system === 'local' && typeof bank[key] === 'boolean')
  && Array.isArray(bank.entries) && bank.entries.length <= 256
  && bank.entries.every(row => validRow(row, system, arrangement))
  && new Set(bank.entries.map(rowKey)).size === bank.entries.length
  && (arrangement !== 'single' || channels.every(channel =>
    new Set(bank.entries.filter(row => row.channel === channel).map(row => voiceKey(row, system))).size <= 1));

const initialSystem = () => ({ selected: 'single', single: { entries: [] }, combination: { entries: [] } });
export const createBookOrdinaryPlayback = () => ({ system: null, browser: initialSystem(), local: initialSystem() });
const validSpeed = value => plain(value, ['text', 'meaning', 'linked']) && typeof value.linked === 'boolean'
  && channels.every(channel => Number.isFinite(value[channel]) && value[channel] >= 0.5 && value[channel] <= 2)
  && (!value.linked || value.text === value.meaning);
export const isBookOrdinaryPlayback = (value, extended = false) => plain(value, ['system', ...systems])
  && (value.system === null || systems.includes(value.system))
  && systems.every(system => {
    const config = value[system];
    return plain(config, ['selected', ...arrangements, ...(extended && system === 'browser' ? ['speed'] : [])])
      && (config.speed === undefined || validSpeed(config.speed)) && arrangements.includes(config.selected)
      && arrangements.every(arrangement => validBank(config[arrangement], system, arrangement));
  });

const validateOwner = (document, row, system) => {
  const language = bookAudioLanguage(document, row.channel);
  if (system === 'local' ? row.value.language !== language : !isBookBrowserVoiceLanguageCompatible(row.value.voice.lang, language)) return false;
  if (row.speakerId) return getTextStructuredSpeakerRegistry(document).some(speaker => speaker.id === row.speakerId);
  if (!row.cardId) return true;
  const card = document.blocks?.find(item => item.id === row.cardId && item.uid === row.cardUid);
  if (!card || !['paragraph', 'conversation'].includes(card.blockType)
    || row.representation === 'full' && card.blockType !== 'paragraph') return false;
  if (!row.unitId) return true;
  const unit = card.units?.find(item => item.id === row.unitId && item.uid === row.unitUid);
  return Boolean(unit?.segments?.some(item => item.id === row.segmentId && item.uid === row.segmentUid));
};

const invalid = () => { throw new Error('Invalid ordinary Book audio command or target'); };
const conflict = () => { throw Object.assign(new Error('Ordinary Book audio changed. Review the current settings and retry.'),
  { code: 'STALE_BOOK_ORDINARY_AUDIO' }); };

// Compare-and-swap only the setting being edited; disjoint rows and banks can merge.
export const applyBookOrdinaryPlaybackCommand = (previous, command, document) => {
  if (!document || !plain(command, ['type', 'system', 'arrangement', 'target', 'expected', 'value', 'channel'])
    || !Object.hasOwn(command, 'expected')) return invalid();
  const current = previous ?? createBookOrdinaryPlayback();
  if (command.type === 'set-browser-speed') {
    if (command.system !== undefined || command.arrangement !== undefined || command.target !== undefined || command.channel !== undefined
      || !validSpeed(command.value)) return invalid();
    if (!same(current.browser.speed ?? null, command.expected)) return conflict();
    return { ...current, browser: { ...current.browser, speed: command.value } };
  }
  if (command.type === 'select-system') {
    if (command.system !== undefined || command.arrangement !== undefined || command.target !== undefined || command.channel !== undefined
      || !(command.value === null || systems.includes(command.value))) return invalid();
    if (current.system !== command.expected) return conflict();
    return { ...current, system: command.value };
  }
  const { system, arrangement } = command;
  if (!systems.includes(system) || !arrangements.includes(arrangement)) return invalid();
  const config = current[system];
  const bank = config[arrangement];
  if (command.type === 'select-arrangement' && command.target === undefined && command.value === undefined && command.channel === undefined) {
    if (config.selected !== command.expected) return conflict();
    return { ...current, [system]: { ...config, selected: arrangement } };
  }
  let next;
  if (command.type === 'replace-single-channel' && arrangement === 'single' && channels.includes(command.channel)
    && command.target === undefined && Array.isArray(command.value)) {
    const existing = bank.entries.filter(item => item.channel === command.channel);
    if (!same(existing, command.expected)) return conflict();
    if (!command.value.every(row => row?.channel === command.channel && validRow(row, system, arrangement)
      && validateOwner(document, row, system))) return invalid();
    next = { ...bank, entries: [...bank.entries.filter(item => item.channel !== command.channel), ...command.value] };
  } else if (['set-fallback', 'set-unassigned'].includes(command.type) && system === 'local' && typeof command.value === 'boolean'
    && command.target === undefined && command.channel === undefined) {
    const key = command.type === 'set-fallback' ? 'followOrdinaryTts' : 'followOrdinaryTtsWhenUnassigned';
    if ((bank[key] ?? false) !== command.expected) return conflict();
    next = { ...bank, [key]: command.value };
  } else if (command.type === 'set-entry' && command.channel === undefined
    && plain(command.target, scopeFields) && validScope(command.target, arrangement)) {
    const row = { ...command.target, value: command.value };
    const key = rowKey(row);
    const existing = bank.entries.find(item => rowKey(item) === key);
    if (!same(existing?.value ?? null, command.expected)) return conflict();
    if (row.value === null && !existing) return current;
    if (row.value !== null && (!validRow(row, system, arrangement) || !validateOwner(document, row, system))) return invalid();
    if (same(existing?.value ?? null, row.value)) return current;
    const entries = bank.entries.filter(item => rowKey(item) !== key);
    if (row.value !== null) entries.push(row);
    next = { ...bank, entries };
  } else return invalid();
  if (!validBank(next, system, arrangement)) return invalid();
  return { ...current, [system]: { ...config, [arrangement]: next } };
};

const freshBrowserPlayback = createBookOrdinaryPlayback();
freshBrowserPlayback.system = 'browser';
export const readBookOrdinaryRuntime = (ordinary, fresh = false) => {
  if (fresh) ordinary = freshBrowserPlayback;
  if (!ordinary?.system) return null;
  const { browser, system } = ordinary;
  const arrangement = ordinary[system].selected;
  const bank = ordinary[system][arrangement];
  const canUseLive = bank.followOrdinaryTts || bank.followOrdinaryTtsWhenUnassigned;
  return { system, arrangement, bank, live: system === 'browser' ? bank : canUseLive ? browser[arrangement] : null };
};

export const readBookPlaybackSystem = (playback, fresh = false) => playback?.ordinary?.system
  ?? (playback?.packageId && playback.source !== 'tts-only' ? 'preset' : fresh ? 'browser' : 'legacy');

const selectEntry = (bank, block, segment, channel, representation) => {
  const speakerId = getTextStructuredSegmentSpeakerId(segment);
  const unit = segment && block?.units?.find(item => item.id === segment.unitId);
  const rank = row => {
    if (row.scope === 'all') return 1;
    if (row.scope === 'heading') return representation === 'heading' ? 2 : 0;
    if (row.scope === 'narrator') return representation !== 'heading' && block?.blockType === 'paragraph' ? 2 : 0;
    if (row.scope === 'speaker') return row.speakerId === speakerId && representation === 'split' ? 2 : 0;
    if (row.cardId !== block?.id || row.cardUid !== block?.uid) return 0;
    if (row.scope === 'card') return row.representation || representation !== 'heading' ? 3 : 0;
    return representation === 'split' && row.segmentId === segment?.id && row.segmentUid === segment?.uid
      && row.unitId === unit?.id && row.unitUid === unit?.uid ? 4 : 0;
  };
  let selected;
  let best = 0;
  for (const row of bank?.entries ?? []) {
    if (row.channel !== channel || row.representation && row.representation !== representation) continue;
    const priority = rank(row);
    const order = priority * 2 + Number(Boolean(row.representation));
    if (priority && order > best) { selected = row; best = order; }
  }
  return selected;
};

export const readBookOrdinaryRecorded = (runtime, document, block, segment, channel, representation) => {
  if (runtime?.system !== 'local') return null;
  const row = selectEntry(runtime.bank, block, segment, channel, representation);
  return row ? resolveBookRecordedProfile(row.value, bookAudioLanguage(document, channel),
    representation === 'full' ? 'full' : 'split', {}, { exact: true }) : null;
};

const defaultVoiceCache = new WeakMap();
export const resolveDefaultBookBrowserVoice = (document, channel, inventory, browser) => {
  const language = bookAudioLanguage(document, channel);
  if (browser === undefined && Array.isArray(inventory)) {
    let byKey = defaultVoiceCache.get(inventory);
    if (!byKey) {
      byKey = new Map();
      defaultVoiceCache.set(inventory, byKey);
    }
    const cacheKey = `${language ?? ''}|${channel ?? ''}`;
    if (byKey.has(cacheKey)) return byKey.get(cacheKey);
    const compatible = getCompatibleBookBrowserVoices(inventory, language, { forDefault: true });
    const resolved = (channel === 'meaning' ? resolveDefaultIndonesianBrowserVoice(compatible, browser)
      : resolveDefaultEnglishBrowserVoice(compatible, browser)) ?? compatible[0] ?? null;
    byKey.set(cacheKey, resolved);
    return resolved;
  }
  const compatible = getCompatibleBookBrowserVoices(inventory, language, { forDefault: true });
  return (channel === 'meaning' ? resolveDefaultIndonesianBrowserVoice(compatible, browser)
    : resolveDefaultEnglishBrowserVoice(compatible, browser)) ?? compatible[0] ?? null;
};

export const resolveBookOrdinaryLive = (runtime, document, block, segment, channel, representation, inventory, loaded) => {
  if (runtime?.system === 'local') {
    const assigned = selectEntry(runtime.bank, block, segment, channel, representation);
    const permitted = assigned ? runtime.bank.followOrdinaryTts : runtime.bank.followOrdinaryTtsWhenUnassigned;
    if (!permitted) return { status: 'unassigned', voice: null };
  }
  const row = selectEntry(runtime?.live, block, segment, channel, representation);
  if (!row && runtime?.system === 'browser' && runtime.arrangement === 'single') {
    const voice = resolveDefaultBookBrowserVoice(document, channel, inventory);
    return { status: voice ? 'available' : !loaded && !inventory?.length ? 'checking' : 'unavailable',
      voice, identity: voice };
  }
  if (!row) return { status: 'unassigned', voice: null };
  const { voice, rate, pitch } = row.value;
  const resolved = readBookPackageBrowserVoice(voice, inventory, { loaded, language: bookAudioLanguage(document, channel) });
  return { ...resolved, identity: voice, rate, pitch };
};

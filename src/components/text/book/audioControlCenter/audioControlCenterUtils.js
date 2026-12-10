import { bookAudioLanguage } from '../../../../domain/text/bookQaAudioOverrideDomain.js';
import { getBookRecordedProfileKey, resolveBookRecordedProfile } from '../../../../domain/text/bookQaRecordedProfileDomain.js';
import { getBookPresetSourceType } from '../../../../domain/text/bookQaAudioPackageDomain.js';
import { planBookConversationFullGeneration } from '../../../../domain/text/bookQaBodyAudioDomain.js';
import { resolveBookAtomicHeading } from '../../../../domain/text/bookQaHeadingAudioDomain.js';
import { getTextStructuredSegmentSpeakerId, getTextStructuredSpeakerRegistry } from '../../../../domain/text/textStructuredSpeakerIdentityDomain.js';
import { isEdgeVoiceUnavailable } from '../../../../constants/voiceConstants.js';
import {
  formatBrowserTtsVoiceLabel,
  formatCompactBrowserTtsVoiceLabel,
  groupBrowserTtsVoicesByRegion
} from '../../../../domain/audio/browserTtsVoicePresentationDomain.js';
import {
  extractEdgeVoiceLocaleInfo,
  formatEdgeVoiceLabel,
  getEnglishRegionCountryName,
  groupEdgeVoicesByRegion
} from '../../../../domain/audio/voicePresentationDomain.js';
import { localDownloadChoiceKey } from '../../../../services/bookQaPresetNavigationService.js';
import { formatEdgeVoiceFriendlyName, formatSignedHz, formatSignedPercent } from '../bookQaAudioUiUtils.js';

export const B7_MAX_BATCHES = 4;
export const B7_CHANNELS = Object.freeze(['text', 'meaning']);
export const B7_ALL_REPRESENTATIONS = Object.freeze([
  'main-title',
  'paragraph-heading',
  'scene-heading',
  'split',
  'full-paragraph',
  'full-conversation'
]);

export const selectBookPlaybackSystem = (connection, workspace, value, playback) => {
  if (playback.ordinary?.system === value) return;
  return connection.ordinaryPlayback.dispatch(workspace.uid, {
    type: 'select-system', value,
    expected: { system: playback.ordinary?.system ?? null, packageId: playback.packageId, source: playback.source }
  });
};

export const reviewBookPresetActivation = (connection, workspace, recipe) =>
  connection.presetPlayback.previewActivation({
    scope: { workspaceId: workspace.id, workspaceUid: workspace.uid },
    channels: B7_CHANNELS, representations: B7_ALL_REPRESENTATIONS,
    packageContext: { workspaceUid: workspace.uid, packageId: recipe.packageId, revision: recipe.revision }
  });

export const REPRESENTATION_LABELS = Object.freeze({
  'main-title': 'Main Title',
  'paragraph-heading': 'Paragraph Headings',
  'scene-heading': 'Conversation Headings',
  split: 'Split Sentences',
  'full-paragraph': 'Full Paragraph',
  'full-conversation': 'Full Conversation'
});

export const PRESET_ROLE_ORDER = Object.freeze([
  'title',
  'heading',
  'narratorSplit',
  'narratorFull'
]);

export const formatChannelShort = channel => (channel === 'meaning' ? 'ID' : 'EN');
export const formatChannelLong = channel => (channel === 'meaning' ? 'Indonesian (ID)' : 'English (EN)');

export const getBookSpeakers = workspace => (
  workspace ? getTextStructuredSpeakerRegistry(workspace) : []
);

export const getRoleListForBook = workspace => {
  const speakers = getBookSpeakers(workspace);
  const hasParagraph = Boolean(workspace?.blocks?.some(b => b.blockType === 'paragraph'));
  const hasConversation = Boolean(workspace?.blocks?.some(b => b.blockType === 'conversation'));
  const roles = [
    { key: 'title', kind: 'title', label: 'Main Title', shortLabel: 'Title', representations: ['main-title'] },
    { key: 'heading', kind: 'heading', label: 'Section & Scene Headings', shortLabel: 'Headings', representations: ['paragraph-heading', 'scene-heading'] }
  ];
  if (hasParagraph || !hasConversation) {
    roles.push(
      { key: 'narratorSplit', kind: 'narrator', label: 'Narrator (Split Sentences)', shortLabel: 'Narrator Split', representations: ['split'] },
      { key: 'narratorFull', kind: 'narrator', label: 'Narrator (Full Paragraph)', shortLabel: 'Narrator Full', representations: ['full-paragraph'] }
    );
  }
  speakers.forEach(speaker => {
    roles.push({
      key: `speaker:${speaker.id}`,
      kind: 'speaker',
      speakerId: speaker.id,
      label: `Speaker: ${speaker.label || speaker.displayName || speaker.name || speaker.id}`,
      shortLabel: speaker.label || speaker.displayName || speaker.name || speaker.id,
      representations: ['split']
    });
  });
  return roles;
};

export function groupLocalMissingTargets(route, workspace) {
  const roleNames = new Map(getRoleListForBook(workspace).map(role => [role.key, role.shortLabel]));
  return [...Map.groupBy(route.localTargets, localDownloadChoiceKey)].map(([key, targets]) => ({
    key, channel: targets[0].channel, label: roleNames.get(targets[0].role), targets,
    unresolved: [...new Set(targets.filter(target => target.profile === null).map(target => target.representation))],
    known: [...new Map(targets.flatMap(({ profile }) => profile ? [[getBookRecordedProfileKey(profile), profile]] : [])).values()]
  }));
}

/**
 * Compute authoritative canonical recorded profile + key via bookQaRecordedProfileDomain.js.
 * Preserves exact engine, voiceId, language, rate, pitch, rendererVersion, codecProfile, schemaVersion, derivationVersion.
 */
export const buildCanonicalEdgeProfile = (workspace, channel, voiceId, rate = 0, pitch = 0, precision = 'split') => {
  if (!workspace || !voiceId) return null;
  const language = bookAudioLanguage(workspace, channel);
  const normalizedRate = Math.max(-50, Math.min(50, Math.round(Number(rate) || 0)));
  const normalizedPitch = Math.max(-20, Math.min(20, Math.round(Number(pitch) || 0)));
  const resolved = resolveBookRecordedProfile(
    { engine: 'edge', voiceId: String(voiceId).trim(), rate: normalizedRate, pitch: normalizedPitch },
    language,
    precision === 'full' ? 'full' : 'split',
    {},
    { exact: false }
  );
  if (resolved.status !== 'compatible' || !resolved.profile) return null;
  const key = getBookRecordedProfileKey(resolved.profile);
  return key ? { profile: resolved.profile, key } : null;
};

export const getEligibleEdgeVoicesForChannel = (edgeVoices = [], workspace, channel) => {
  const langPrefix = String(bookAudioLanguage(workspace, channel) || (channel === 'meaning' ? 'id' : 'en'))
    .toLowerCase()
    .split(/[-_]/u)[0];
  return (edgeVoices || []).filter(voice => {
    if (!voice?.id || isEdgeVoiceUnavailable(voice.id, edgeVoices)) return false;
    const vLang = String(voice.lang || voice.locale || '').toLowerCase();
    if (langPrefix === 'id') return vLang.startsWith('id') || vLang.startsWith('jv') || vLang.startsWith('su');
    return vLang.startsWith(langPrefix);
  });
};

export const formatCompactVoiceName = (voiceId, edgeVoices = []) => {
  const formatted = formatEdgeVoiceLabel(voiceId, { edgeVoices, includeUnavailable: false });
  if (formatted && formatted !== '—') return formatted;
  return formatEdgeVoiceFriendlyName(voiceId, edgeVoices);
};

export const formatLiveVoiceOptionLabel = (voice, allVoices = []) => {
  if (!voice) return '';
  const compact = formatCompactBrowserTtsVoiceLabel(voice) || voice.name || voice.voiceURI || '';
  if (!compact || !Array.isArray(allVoices) || allVoices.length <= 1) return compact;
  const collisions = allVoices.filter(candidate => (
    candidate
    && (formatCompactBrowserTtsVoiceLabel(candidate) || candidate.name || candidate.voiceURI || '') === compact
  ));
  if (collisions.length <= 1) return compact;
  const detailed = formatBrowserTtsVoiceLabel(voice, { fallbackLabel: compact });
  const detailedCollisions = collisions.filter(candidate => (
    formatBrowserTtsVoiceLabel(candidate, { fallbackLabel: compact }) === detailed
  ));
  if (detailedCollisions.length <= 1) return detailed;
  return voice.name || detailed;
};

export const getLiveVoiceEngineLabel = voice => (
  voice?.localService === false
    ? 'Online / Cloud Speech'
    : voice?.localService === true
      ? 'OS / Device Speech'
      : 'Browser Speech'
);

export const groupLiveVoicesByEngineAndRegion = (voices = [], channel = 'text') => {
  const engineBuckets = groupBrowserVoicesByEngine(voices);
  const singleEngine = engineBuckets.length <= 1;
  const regionContext = channel === 'meaning' ? 'meaning' : 'main';
  const result = [];

  for (const [engineLabel, engineList] of engineBuckets) {
    const byRegion = groupBrowserTtsVoicesByRegion(engineList, regionContext);
    const placed = new Set();
    for (const [regionLabel, regionList] of Object.entries(byRegion)) {
      if (!regionList?.length) continue;
      regionList.forEach(v => placed.add(v));
      result.push({
        engineLabel,
        regionLabel,
        flatLabel: singleEngine ? `${engineLabel} · ${regionLabel}` : `${engineLabel} · ${regionLabel}`,
        voices: regionList
      });
    }
    const leftovers = engineList.filter(v => !placed.has(v));
    if (leftovers.length) {
      result.push({
        engineLabel,
        regionLabel: 'Other',
        flatLabel: `${engineLabel} · Other`,
        voices: leftovers
      });
    }
  }
  return result;
};

export const groupEdgeVoicesByRegionList = (voices = [], channel = 'text') => {
  const list = Array.isArray(voices) ? voices : [];
  if (!list.length) return [];
  const regionContext = channel === 'meaning' ? 'meaning' : 'main';
  const byRegion = groupEdgeVoicesByRegion(list, regionContext);
  const placed = new Set();
  const result = [];
  for (const [regionLabel, regionList] of Object.entries(byRegion)) {
    if (!regionList?.length) continue;
    regionList.forEach(v => placed.add(v));
    result.push({ regionLabel, voices: regionList });
  }
  const leftovers = list.filter(v => !placed.has(v));
  if (leftovers.length) {
    result.push({ regionLabel: 'Other', voices: leftovers });
  }
  return result;
};

export const groupLocalProfilesByRegion = (profiles = [], channel = 'text', edgeVoices = []) => {
  const list = Array.isArray(profiles) ? profiles : [];
  if (!list.length) return [];
  const regionContext = channel === 'meaning' ? 'meaning' : 'main';
  const synthetic = list.map(entry => {
    const catalog = (edgeVoices || []).find(v => v?.id === entry.profile?.voiceId);
    return {
      ...(catalog || {}),
      id: entry.profile?.voiceId || entry.key,
      lang: entry.profile?.language || catalog?.lang || '',
      __entry: entry
    };
  });
  const byRegion = groupEdgeVoicesByRegion(synthetic, regionContext);
  const placed = new Set();
  const groups = [];
  for (const [regionLabel, regionList] of Object.entries(byRegion)) {
    if (!regionList?.length) continue;
    regionList.forEach(item => placed.add(item.__entry));
    groups.push({ regionLabel, profiles: regionList.map(item => item.__entry) });
  }
  const leftovers = list.filter(entry => !placed.has(entry));
  if (leftovers.length) {
    groups.push({ regionLabel: 'Other', profiles: leftovers });
  }
  return groups;
};

export const formatRenderVariantBadge = (rate = 0, pitch = 0) => {
  const r = Math.round(Number(rate) || 0);
  const p = Math.round(Number(pitch) || 0);
  if (r === 0 && p === 0) return 'Default render';
  return `${formatSignedPercent(r)} / ${formatSignedHz(p)}`;
};

export const defaultLibraryFilters = Object.freeze({ search: '', locale: '', format: '', status: '', render: '', sort: 'az' });
export const formatRecordedCoverage = (ready, total) => total > 0 ? `${ready}/${total} · ${Math.round(ready / total * 100)}%` : '';
export const presetTargetKey = ({ representation, ownerUid, channel, fingerprint }) => JSON.stringify([representation, ownerUid, channel, fingerprint]);

export const describePresetDownloadEligibility = (model, inventoryStatus) => {
  if (model?.staleScope) return { label: 'Linked scope changed' };
  if (!model) return { label: inventoryStatus === 'error' ? 'Verification failed' : 'Checking…' };
  if (model.sourceType === 'live') return { label: 'Live Only · No download required' };
  if (model.sourceType === 'empty') return { label: 'Not configured' };
  const recorded = model.rows.filter(row => row.recorded);
  if (!recorded.length) return { label: 'No recorded targets in scope' };
  if (inventoryStatus !== 'ready') return { label: inventoryStatus === 'error' ? 'Verification failed' : 'Checking…' };
  const count = recorded.filter(row => row.status === 'missing').length;
  if (count) return { selectable: true, count, label: `${count} downloadable` };
  if (recorded.every(row => row.status === 'ready')) return { ready: true, label: model.scoped ? 'Ready in scope' : 'Ready' };
  return { label: 'No eligible targets · Needs attention' };
};

export function describePresetComposition(model, inventoryStatus) {
  if (!model) return null;
  const rows = model.compositionRows;
  const counts = [0, 0, 0, 0];
  for (const row of rows) {
    counts[row.source === 'live' ? 0 : row.recorded ? row.status === 'ready' ? 1 : 2 : 3]++;
  }
  const total = rows.length;
  const local = counts[1] + counts[2];
  const settled = !local || inventoryStatus === 'ready';
  const buckets = settled
    ? ['Live', 'Local Ready', 'Local Not Ready', 'None'].map((label, index) => ({ label, count: counts[index] }))
    : [{ label: 'Live', count: counts[0] }, { label: 'Local assigned', count: local }, { label: 'None', count: counts[3] }];
  if (total) {
    const sorted = buckets.map((bucket, index) => {
      const scaled = bucket.count * 100;
      bucket.percent = Math.floor(scaled / total);
      return { index, remainder: scaled % total };
    }).sort((a, b) => b.remainder - a.remainder || a.index - b.index);
    let remaining = 100 - buckets.reduce((sum, bucket) => sum + bucket.percent, 0);
    for (const { index } of sorted) {
      if (remaining-- <= 0) break;
      buckets[index].percent++;
    }
  }
  return { buckets, total, settled, verification: inventoryStatus, local,
    recordedCoverage: settled ? formatRecordedCoverage(counts[1], local) : '',
    unavailableLive: rows.filter(row => row.unavailableLive).length };
}

export function describePresetCoverage(preset, model, inventoryStatus) {
  if (preset.sourceType === 'live') return { status: 'live', label: 'No Download Required' };
  if (preset.sourceType === 'empty') return { status: 'unconfigured', label: 'Not Configured' };
  const rows = model?.rows.filter(row => row.recorded) ?? [];
  if (model?.staleScope || inventoryStatus === 'error') return { status: 'attention', label: 'Needs Attention' };
  if (inventoryStatus !== 'ready' || !model || rows.some(row => row.status === 'checking')) return { status: 'checking', label: 'Checking…' };
  const total = rows.length;
  const ready = rows.filter(row => row.status === 'ready').length;
  const status = rows.some(row => !['ready', 'missing'].includes(row.status)) ? 'attention'
    : !total ? 'unconfigured' : ready === total ? 'ready' : ready ? 'partial' : 'missing';
  const label = { attention: 'Needs Attention', unconfigured: 'Not Configured', ready: 'Fully Ready', partial: 'Partially Ready', missing: 'All Missing' }[status];
  return { status, label, count: formatRecordedCoverage(ready, total), ratio: total ? ready / total : -1 };
}

export function filterBookPresets(presets, filters, coverage) {
  const search = filters.search?.trim().toLowerCase();
  const matches = presets.filter(row => (!search || row.recipe.name.toLowerCase().includes(search))
    && (!filters.arrangement || row.arrangement === filters.arrangement)
    && (!filters.source || row.sourceType === filters.source)
    && (!filters.coverage || coverage.get(row.recipe.packageId)?.status === filters.coverage));
  if (filters.sort === 'az' || filters.sort === 'za') matches.sort((a,b) => (filters.sort === 'az' ? 1 : -1) * localAudioLibraryCollator.compare(a.recipe.name, b.recipe.name));
  if (filters.sort === 'coverage') matches.sort((a,b) => (coverage.get(b.recipe.packageId)?.ratio ?? -1) - (coverage.get(a.recipe.packageId)?.ratio ?? -1));
  return matches;
}
const unknown = 'Other / Unknown';
const languageNames = new Intl.DisplayNames(['en'], { type: 'language', fallback: 'none' });
export const localAudioLibraryCollator = new Intl.Collator('en', { sensitivity: 'base' });

export function describeLocalAudioProfiles(channelView, channel, edgeVoices) {
  if (!channelView) return [];
  const voiceCatalog = new Map(edgeVoices.map(voice => [voice.id, voice]));
  const full = channelView.slots.filter(slot => slot.representation === 'full-paragraph').length;
  const split = channelView.slots.filter(slot => !slot.representation.startsWith('full-')).length;
  return channelView.profiles.map(entry => {
    const profile = entry.profile;
    const voice = voiceCatalog.get(profile.voiceId);
    const regionVoice = { ...voice, id: profile.voiceId, lang: voice?.lang || voice?.locale };
    const metadata = extractEdgeVoiceLocaleInfo(regionVoice);
    const { language, regionCode } = metadata;
    const region = getEnglishRegionCountryName(regionCode);
    const locale = channel === 'text' ? (language === 'en' && region !== regionCode ? region : '') || unknown
      : (language && languageNames.of(language)) || unknown;
    const name = formatCompactVoiceName(profile.voiceId, edgeVoices);
    const isFullProf = profile.derivationVersion !== null;
    const readyCount = entry.readySlots.length;
    const totalApplicable = (isFullProf ? full : split) || readyCount;
    const missingCount = Math.max(0, totalApplicable - readyCount);
    return { entry, name, locale, regionVoice, isFullProf, readyCount, totalApplicable, missingCount,
      status: missingCount ? 'partial' : 'ready', format: isFullProf ? 'full' : 'split',
      render: formatRenderVariantBadge(profile.rate, profile.pitch) === 'Default render' ? 'default' : 'custom',
      search: [name, profile.voiceId, locale, region, voice?.lang, voice?.locale, profile.language].filter(Boolean).join(' ').toLowerCase() };
  });
}

export function filterLocalAudioProfiles(rows, filters, channel) {
  const terms = filters.search.trim().toLowerCase().split(/\s+/u);
  const filtered = rows.filter(row => terms.every(term => row.search.includes(term))
    && ['locale', 'format', 'status', 'render'].every(key => !filters[key] || row[key] === filters[key]));
  if (filters.sort === 'region') {
    const voices = [...new Map(filtered.map(row => [row.regionVoice.id, row.regionVoice])).values()];
    const ranked = Object.values(groupEdgeVoicesByRegion(voices, channel === 'meaning' ? 'meaning' : 'main')).flat();
    const rank = new Map(ranked.map((voice, index) => [voice.id, index]));
    return filtered.sort((a, b) => (rank.get(a.regionVoice.id) ?? ranked.length) - (rank.get(b.regionVoice.id) ?? ranked.length)
      || localAudioLibraryCollator.compare(a.name, b.name));
  }
  const sorters = {
    az: (a, b) => localAudioLibraryCollator.compare(a.name, b.name),
    za: (a, b) => localAudioLibraryCollator.compare(b.name, a.name),
    coverage: (a, b) => b.readyCount / b.totalApplicable - a.readyCount / a.totalApplicable,
    missing: (a, b) => b.missingCount - a.missingCount
  };
  return sorters[filters.sort] ? filtered.sort(sorters[filters.sort]) : filtered;
}

export function groupAvailableLocalAudio(rows) {
  return [...Map.groupBy(rows, ({ entry: { profile } }) => JSON.stringify([profile.engine, profile.voiceId, profile.language]))]
    .map(([key, matches]) => ({ key, name: matches[0].name, variants: [
      ...Map.groupBy(matches, ({ entry: { profile } }) => JSON.stringify([profile.rate, profile.pitch, profile.rendererVersion, profile.codecProfile]))
    ].map(([key, profiles]) => ({ key, profiles, profile: profiles[0].entry.profile }))
      .sort((a, b) => Number(b.profile.rate === 0 && b.profile.pitch === 0) - Number(a.profile.rate === 0 && a.profile.pitch === 0)
        || a.profile.rate - b.profile.rate || a.profile.pitch - b.profile.pitch || a.key.localeCompare(b.key)) }));
}

/**
 * Determine which verified inventory slots belong to a given role/channel/representations set.
 */
export const filterInventorySlotsForRole = (inventory, channel, roleMeta = null, representations = null, workspace = null) => {
  const channelView = inventory?.byChannel?.[channel];
  if (!channelView?.slots) return [];
  const roleBlockType = roleMeta?.key === 'narratorSplit' ? 'paragraph' : roleMeta?.kind === 'speaker' ? 'conversation' : null;
  const roleCardUids = roleBlockType && workspace
    ? new Set(workspace.blocks.filter(block => block.blockType === roleBlockType).map(block => block.uid)) : null;
  return channelView.slots.filter(slot => {
    if (representations?.length && !representations.includes(slot.representation)) return false;
    if (!roleMeta) return slot.representation !== 'full-conversation';
    if (roleMeta.kind === 'title') return slot.representation === 'main-title';
    if (roleMeta.kind === 'heading') return slot.representation === 'paragraph-heading' || slot.representation === 'scene-heading';
    if (roleMeta.key === 'narratorSplit') return slot.representation === 'split' && (roleCardUids
      ? roleCardUids.has(slot.cardUid) : !slot.speakerId);
    if (roleMeta.key === 'narratorFull') return slot.representation === 'full-paragraph';
    if (roleMeta.kind === 'speaker') return slot.representation === 'split' && slot.speakerId === roleMeta.speakerId
      && (!roleCardUids || roleCardUids.has(slot.cardUid));
    return true;
  });
};

export const getLocalPlaybackProfiles = (inventory, workspace, channel, role = null) => {
  if (!workspace || inventory?.workspaceUid !== workspace.uid) return [];
  const slots = filterInventorySlotsForRole(inventory, channel, role, null, workspace);
  const applicable = new Set(slots.map(({ ownerUid, representation }) => JSON.stringify([ownerUid, representation])));
  return (inventory?.byChannel?.[channel]?.profiles ?? []).flatMap(profile => {
    const readySlots = profile.readySlots.filter(slot => slot.channel === channel
      && applicable.has(JSON.stringify([slot.ownerUid, slot.representation])));
    return readySlots.length ? [{ ...profile, readySlots }] : [];
  });
};

/**
 * Evaluate exact-profile readiness for one slot from authoritative verified inventory.
 * Returns: 'ready' | 'missing' | 'repair' | 'unknown'
 */
export const evaluateSlotForProfile = (slot, workspace, channel, voiceId, rate = 0, pitch = 0) => {
  if (!slot) return 'unknown';
  if (!voiceId) return 'missing';
  const precision = slot.representation === 'full-paragraph' ? 'full' : 'split';
  const canonical = buildCanonicalEdgeProfile(workspace, channel, voiceId, rate, pitch, precision);
  if (!canonical) return 'unknown';
  const match = (slot.stored || []).find(entry => getBookRecordedProfileKey(entry.profile) === canonical.key);
  if (!match) return 'missing';
  if (match.status === 'ready') return 'ready';
  if (['corrupt', 'stale', 'metadata-only', 'unverified-composition', 'conflict'].includes(match.status)) return 'repair';
  return 'missing';
};

/**
 * Evaluate whether a candidate voice (at exact rate/pitch) is completely Ready for all
 * relevant eligible slots in the requested representations (conservative domain if none selected yet).
 * B7 §5.1: NEVER marks Ready if Full/Title/Heading remains missing when relevant!
 */
export const isVoiceCompleteForContext = ({
  inventory,
  inventoryStatus,
  workspace,
  channel,
  voiceId,
  rate = 0,
  pitch = 0,
  roleMeta = null,
  representations = null
}) => {
  if (inventoryStatus !== 'ready' || !inventory || !workspace || !voiceId) return false;
  const effectiveReps = representations?.length
    ? representations
    : (roleMeta?.representations || ['main-title', 'paragraph-heading', 'scene-heading', 'split', 'full-paragraph']);
  if (effectiveReps.includes('full-conversation') && (!roleMeta || roleMeta.kind === 'speaker')
    && workspace.blocks.some(block => block.blockType === 'conversation')) return false;
  const slots = filterInventorySlotsForRole(inventory, channel, roleMeta, effectiveReps, workspace);
  if (!slots.length) return false;
  return slots.every(slot => evaluateSlotForProfile(slot, workspace, channel, voiceId, rate, pitch) === 'ready');
};

/**
 * Create a completely blank B7 Default download holder.
 * B7 §3.2: Initial state has NO chosen languages, NO chosen voices, NO All/Selected mode, NO targets.
 */
export const createBlankBatchHolder = index => ({
  id: `batch-${index + 1}`,
  label: `Batch ${index + 1}`,
  draft: {
    channels: [], // [] | ['text'] | ['meaning'] | ['text', 'meaning']
    singleByChannel: {
      text: { voiceId: '', rate: 0, pitch: 0 },
      meaning: { voiceId: '', rate: 0, pitch: 0 }
    },
    comboByChannel: {
      text: {}, // { [roleKey]: { voiceId, rate, pitch } }
      meaning: {}
    },
    scopeMode: null, // null | 'all' | 'selected'
    representations: ['split'], // user-controlled; Split default when scope chosen
    selectedOwners: [] // array of stable target keys
  },
  savedSnapshot: null,
  dirty: false
});

export const hasHolderContent = holder => {
  if (!holder) return false;
  if (holder.savedSnapshot) return true;
  const d = holder.draft;
  if (d.channels.length > 0 || d.scopeMode !== null || d.selectedOwners.length > 0) return true;
  if (d.singleByChannel.text.voiceId || d.singleByChannel.meaning.voiceId) return true;
  if (Object.values(d.comboByChannel.text || {}).some(v => v?.voiceId)) return true;
  if (Object.values(d.comboByChannel.meaning || {}).some(v => v?.voiceId)) return true;
  return false;
};

/**
 * B7 §5.1 Duplicate Check across all included holders (1..batchCount).
 * - Single Voice: same canonical profile key in another batch for the same language.
 * - Combination: same canonical profile key in the same canonical role & language of another batch.
 * Returns Map<canonicalKey, batchLabel> of profiles already used in OTHER batches.
 */
export const getOtherBatchDuplicateMap = ({
  holders,
  batchCount,
  currentIndex,
  arrangement,
  workspace,
  channel,
  roleKey = null,
  precision = 'split'
}) => {
  const used = new Map();
  for (let i = 0; i < batchCount; i++) {
    if (i === currentIndex) continue;
    const holder = holders[i];
    if (!holder) continue;
    const source = holder.draft;
    if (!source.channels.includes(channel)) continue;
    if (arrangement === 'single') {
      const cfg = source.singleByChannel[channel];
      if (!cfg?.voiceId) continue;
      const canon = buildCanonicalEdgeProfile(workspace, channel, cfg.voiceId, cfg.rate, cfg.pitch, precision);
      if (canon && !used.has(canon.key)) used.set(canon.key, holder.label);
    } else if (roleKey) {
      const cfg = source.comboByChannel[channel]?.[roleKey];
      if (!cfg?.voiceId) continue;
      const canon = buildCanonicalEdgeProfile(workspace, channel, cfg.voiceId, cfg.rate, cfg.pitch, precision);
      if (canon && !used.has(canon.key)) used.set(canon.key, holder.label);
    }
  }
  return used;
};

/**
 * Detect any active duplicate conflicts across ALL included holders (e.g., after reverse-editing
 * Batch 1 or changing pitch/rate so two batches now collide).
 */
export const findHolderConflicts = ({ holders, batchCount, arrangement, workspace }) => {
  const conflicts = [];
  const seen = new Map();
  const roleNames = new Map(getRoleListForBook(workspace).map(role => [role.key, role.shortLabel]));
  for (let i = 0; i < batchCount; i++) {
    const holder = holders[i];
    const cfg = holder?.draft;
    if (!cfg) continue;
    for (const channel of cfg.channels) {
      if (arrangement === 'single') {
        const entry = cfg.singleByChannel[channel];
        if (!entry?.voiceId) continue;
        const canon = buildCanonicalEdgeProfile(workspace, channel, entry.voiceId, entry.rate, entry.pitch, 'split');
        if (!canon) continue;
        const slotId = `single|${channel}|${canon.key}`;
        if (seen.has(slotId)) {
          conflicts.push({
            batchIndex: i,
            otherBatch: seen.get(slotId),
            channel,
            roleKey: null,
            message: `${holder.label} (${formatChannelShort(channel)}) duplicates ${seen.get(slotId)}. Change voice, pitch, rate, or consolidate targets.`
          });
        } else {
          seen.set(slotId, holder.label);
        }
      } else {
        const roles = cfg.comboByChannel[channel] || {};
        for (const [roleKey, entry] of Object.entries(roles)) {
          if (!entry?.voiceId) continue;
          const precision = roleKey === 'narratorFull' ? 'full' : 'split';
          const canon = buildCanonicalEdgeProfile(workspace, channel, entry.voiceId, entry.rate, entry.pitch, precision);
          if (!canon) continue;
          const slotId = `combo|${channel}|${roleKey}|${canon.key}`;
          if (seen.has(slotId)) {
            conflicts.push({
              batchIndex: i,
              otherBatch: seen.get(slotId),
              channel,
              roleKey,
              message: `${holder.label} (${formatChannelShort(channel)} · ${roleNames.get(roleKey) || 'Voice role'}) duplicates ${seen.get(slotId)}.`
            });
          } else {
            seen.set(slotId, holder.label);
          }
        }
      }
    }
  }
  return conflicts;
};

/**
 * Build hierarchical selectable target tree for a Book workspace (B7 §4.3).
 * Stable keys use cardUid / unitUid / segmentUid, never display labels or array indices.
 */
export const buildBookTargetHierarchy = workspace => {
  if (!workspace) return [];
  const groups = [];
  const blocks = workspace.blocks || [];
  const paragraphs = blocks.filter(b => b.blockType === 'paragraph');
  const conversations = blocks.filter(b => b.blockType === 'conversation');
  const speakers = getBookSpeakers(workspace);

  // 1. Main Title
  groups.push({
    id: 'group:title',
    kind: 'title',
    roleKey: 'title',
    label: 'Main Title',
    leaves: [{
      id: 'leaf:main-title',
      roleKey: 'title',
      representation: 'main-title',
      label: workspace.title || 'Main Title',
      owner: { heading: 'main-title' },
      ownerUid: workspace.uid
    }]
  });

  // 2. Headings (Paragraph & Conversation card headings)
  const headingLeaves = blocks.map((block, idx) => ({
    id: `leaf:heading:${block.uid}`,
    roleKey: 'heading',
    representation: block.blockType === 'conversation' ? 'scene-heading' : 'paragraph-heading',
    label: block.title || `Card ${idx + 1} Heading`,
    owner: { cardId: block.id, cardUid: block.uid, role: 'heading' },
    ownerUid: block.uid
  }));
  if (headingLeaves.length) {
    groups.push({
      id: 'group:heading',
      kind: 'heading',
      roleKey: 'heading',
      label: 'Section & Scene Headings',
      leaves: headingLeaves
    });
  }

  // 3. Narrator (Paragraph cards -> Full Paragraph + Sections -> Split Sentences)
  if (paragraphs.length) {
    const narratorCards = paragraphs.map((card, cIdx) => {
      const cardLeaves = [];
      cardLeaves.push({
        id: `leaf:full:${card.uid}`,
        roleKey: 'narratorFull',
        representation: 'full-paragraph',
        label: `Full Paragraph · ${card.title || `Card ${cIdx + 1}`}`,
        owner: { cardId: card.id, cardUid: card.uid },
        ownerUid: card.uid
      });
      const units = (card.units || []).map((unit, uIdx) => {
        const segs = (card.segments || []).filter(s => s.unitId === unit.id);
        return {
          id: `unit:${unit.uid}`,
          label: unit.title || `Section ${uIdx + 1}`,
          leaves: segs.map((seg, sIdx) => ({
            id: `leaf:seg:${seg.uid}`,
            roleKey: 'narratorSplit',
            representation: 'split',
            label: `S${sIdx + 1}: ${String(seg.text || seg.meaning || '').slice(0, 68)}`,
            owner: { cardId: card.id, cardUid: card.uid, segmentId: seg.id, segmentUid: seg.uid },
            ownerUid: seg.uid
          }))
        };
      });
      // Fallback if segments lack units
      const orphanSegs = (card.segments || []).filter(s => !s.unitId);
      if (orphanSegs.length) {
        units.push({
          id: `unit:orphan:${card.uid}`,
          label: 'Sentences',
          leaves: orphanSegs.map((seg, sIdx) => ({
            id: `leaf:seg:${seg.uid}`,
            roleKey: 'narratorSplit',
            representation: 'split',
            label: `S${sIdx + 1}: ${String(seg.text || seg.meaning || '').slice(0, 68)}`,
            owner: { cardId: card.id, cardUid: card.uid, segmentId: seg.id, segmentUid: seg.uid },
            ownerUid: seg.uid
          }))
        });
      }
      return {
        id: `card:${card.uid}`,
        label: card.title || `Paragraph ${cIdx + 1}`,
        fullLeaf: cardLeaves[0],
        units
      };
    });
    groups.push({
      id: 'group:narrator',
      kind: 'narrator',
      roleKey: 'narratorSplit',
      label: 'Narrator (Paragraphs)',
      cards: narratorCards
    });
  }

  // 4. Speakers (Registered speakers -> Conversation Cards -> Turns -> Split Sentences)
  if (conversations.length && speakers.length) {
    speakers.forEach(speaker => {
      const spCards = [];
      conversations.forEach((card, cIdx) => {
        const matchingSegs = (card.segments || []).filter(seg => getTextStructuredSegmentSpeakerId(seg) === speaker.id);
        if (!matchingSegs.length) return;
        const unitMap = new Map();
        matchingSegs.forEach(seg => {
          const u = (card.units || []).find(item => item.id === seg.unitId);
          const uKey = u?.uid || `orphan:${card.uid}`;
          if (!unitMap.has(uKey)) {
            const turnIdx = u ? (card.units || []).indexOf(u) + 1 : 1;
            unitMap.set(uKey, {
              id: `sp:${speaker.id}:unit:${uKey}`,
              label: u?.title || `Turn ${turnIdx}`,
              leaves: []
            });
          }
          unitMap.get(uKey).leaves.push({
            id: `leaf:seg:${seg.uid}`,
            roleKey: `speaker:${speaker.id}`,
            speakerId: speaker.id,
            representation: 'split',
            label: String(seg.text || seg.meaning || '').slice(0, 72),
            owner: { cardId: card.id, cardUid: card.uid, segmentId: seg.id, segmentUid: seg.uid },
            ownerUid: seg.uid
          });
        });
        spCards.push({
          id: `sp:${speaker.id}:card:${card.uid}`,
          label: card.title || `Conversation ${cIdx + 1}`,
          units: [...unitMap.values()]
        });
      });
      if (spCards.length) {
        groups.push({
          id: `group:speaker:${speaker.id}`,
          kind: 'speaker',
          roleKey: `speaker:${speaker.id}`,
          speakerId: speaker.id,
          label: `Speaker: ${speaker.label || speaker.displayName || speaker.name || speaker.id}`,
          cards: spCards
        });
      }
    });
  }
  if (conversations.length) groups.push({
    id: 'group:full-conversations', label: 'Full Conversations',
    leaves: conversations.map(card => ({
      id: `leaf:full-conversation:${card.uid}`, representation: 'full-conversation',
      label: card.title || 'Conversation', owner: { cardId: card.id, cardUid: card.uid }, ownerUid: card.uid
    }))
  });

  return groups;
};

const holderProfile = (config, arrangement, channel, role) => arrangement === 'single'
  ? config?.singleByChannel[channel] : config?.comboByChannel[channel]?.[role];
const conversationInputs = (workspace, leaf, config, arrangement, channel) => {
  const card = workspace.blocks.find(block => block.uid === leaf.ownerUid);
  return card.segments.filter(segment => segment[channel]?.trim()).map(segment => {
    const role = `speaker:${getTextStructuredSegmentSpeakerId(segment) ?? ''}`;
    const render = holderProfile(config, arrangement, channel, role);
    return { segmentId: segment.id, segmentUid: segment.uid, role,
      profile: buildCanonicalEdgeProfile(workspace, channel, render?.voiceId, render?.rate, render?.pitch)?.profile };
  });
};

export const evaluateConversationForHolder = (slot, workspace, leaf, config, arrangement, channel) => {
  const inputs = conversationInputs(workspace, leaf, config, arrangement, channel);
  if (!inputs.length || inputs.some(input => !input.profile)) return 'missing';
  const card = workspace.blocks.find(block => block.uid === leaf.ownerUid);
  const { entry } = planBookConversationFullGeneration(workspace, card, channel, { generationInputs: inputs.map(input => input.profile) });
  const stored = entry && slot.stored.find(recording => recording.fingerprint === entry.fingerprint);
  return stored?.status === 'ready' ? 'ready' : stored ? 'repair' : 'missing';
};

export const hasLeafContent = (workspace, leaf, channel, block = workspace.blocks.find(item => item.uid === leaf.owner.cardUid)) => {
  if (leaf.representation === 'main-title' || leaf.representation.endsWith('-heading')) {
    return Boolean(resolveBookAtomicHeading(workspace, block, block ? 'heading' : 'mainTitle', channel));
  }
  const segments = leaf.owner.segmentId ? block?.segments.filter(segment => segment.uid === leaf.ownerUid) : block?.segments;
  return segments?.some(segment => segment[channel]?.trim());
};

export const collectAllTreeLeaves = groups => {
  const leaves = [];
  for (const g of groups || []) {
    if (g.leaves) leaves.push(...g.leaves);
    if (g.cards) {
      for (const c of g.cards) {
        if (c.fullLeaf) leaves.push(c.fullLeaf);
        for (const u of c.units || []) {
          leaves.push(...(u.leaves || []));
        }
      }
    }
  }
  return leaves;
};

/**
 * Validate a single holder draft before Save Configuration (B7 §3.4, §4.2, B7-12).
 * Returns { valid, errors: string[], missingRoles: string[] }.
 */
export const validateBatchHolderDraft = ({ holder, arrangement, workspace, hierarchy, conflicts = [] }) => {
  const errors = [];
  const missingRoles = [];
  const d = holder?.draft;
  if (!d) return { valid: false, errors: ['Configuration is empty.'], missingRoles };

  if (!d.channels.length || d.channels.some(channel => !['text', 'meaning'].includes(channel))) {
    errors.push('Select at least one download language (EN or ID).');
  }
  if (!['all', 'selected'].includes(d.scopeMode)) {
    errors.push('Choose All or Selected targets.');
  }
  if (!d.representations.length || d.representations.some(rep => !B7_ALL_REPRESENTATIONS.includes(rep))) {
    errors.push('Select at least one audio representation.');
  }

  const allLeaves = collectAllTreeLeaves(hierarchy);
  const selectedLeafSet = new Set(d.selectedOwners);
  const selectedLeaves = d.scopeMode === 'selected'
    ? allLeaves.filter(leaf => selectedLeafSet.has(leaf.id) && d.representations.includes(leaf.representation))
    : allLeaves.filter(leaf => d.representations.includes(leaf.representation));

  if (d.scopeMode === 'selected' && !selectedLeaves.length) {
    errors.push('Select at least one missing target in the target tree.');
  }
  if (d.scopeMode === 'selected' && d.selectedOwners.some(id => !allLeaves.some(leaf => leaf.id === id))) {
    errors.push('A selected audio target changed. Review the configuration again.');
  }

  for (const ch of d.channels) {
    if (arrangement === 'single') {
      if (!d.singleByChannel[ch]?.voiceId) {
        errors.push(`Choose a ${formatChannelShort(ch)} voice.`);
      }
    } else {
      // Combination: check ONLY roles required by the selected/applicable targets (B7-12!)
      const neededRoles = new Set(selectedLeaves.filter(leaf => hasLeafContent(workspace, leaf, ch)).flatMap(leaf =>
        leaf.representation === 'full-conversation'
          ? conversationInputs(workspace, leaf, d, arrangement, ch).map(input => input.role) : [leaf.roleKey]));
      for (const roleKey of neededRoles) {
        if (!d.comboByChannel[ch]?.[roleKey]?.voiceId) {
          const nice = roleKey.startsWith('speaker:')
            ? (getBookSpeakers(workspace).find(s => s.id === roleKey.slice(8))?.label || getBookSpeakers(workspace).find(s => s.id === roleKey.slice(8))?.displayName || roleKey.slice(8) || 'Unassigned speaker')
            : ({ title: 'Main Title', heading: 'Headings', narratorSplit: 'Narrator (Split)', narratorFull: 'Narrator (Full)' }[roleKey] || roleKey);
          const label = `${nice} (${formatChannelShort(ch)})`;
          if (!missingRoles.includes(label)) missingRoles.push(label);
        }
      }
    }
  }

  if (missingRoles.length) {
    errors.push(`Assign a voice for required role(s): ${missingRoles.join(', ')}.`);
  }

  const ownConflicts = conflicts.filter(c => c.batchIndex === Number(holder.id.split('-')[1]) - 1);
  if (ownConflicts.length) {
    ownConflicts.forEach(c => errors.push(c.message));
  }

  return { valid: errors.length === 0, errors, missingRoles };
};

/**
 * Compile 1..N saved batch holders into exact C2-HF1 `presetDownloads.previewDirect` variant jobs.
 * Preserves independent casts without cross-product and respects exact single-sentence Split scope (B7-05, B7-06, B7-07).
 */
export const buildDirectVariantsFromHolders = ({ holders, arrangement, workspace, hierarchy, edgeVoices }) => {
  const book = { workspaceId: workspace.id, workspaceUid: workspace.uid };
  const allLeaves = collectAllTreeLeaves(hierarchy);
  const edgeCatalog = (edgeVoices || []).map(({ id, available, unavailable }) => ({ id, available, unavailable }));
  const variants = [];

  for (const holder of holders) {
    const cfg = holder.savedSnapshot;
    if (!cfg) continue;
    const validation = validateBatchHolderDraft({ holder: { ...holder, draft: cfg }, arrangement, workspace, hierarchy });
    if (!validation.valid) throw new Error(validation.errors[0]);
    const optionsByChannel = Object.fromEntries(cfg.channels.map(ch => [ch, { preferences: { edgeVoices: edgeCatalog } }]));
    const picked = allLeaves.filter(leaf => cfg.representations.includes(leaf.representation)
      && (cfg.scopeMode === 'all' || cfg.selectedOwners.includes(leaf.id)));
    const fullConversations = picked.filter(leaf => leaf.representation === 'full-conversation');

    if (arrangement === 'single') {
      const customProfilesByChannel = Object.fromEntries(cfg.channels.map(ch => [ch, {
        voiceId: cfg.singleByChannel[ch].voiceId,
        rate: Math.round(Number(cfg.singleByChannel[ch].rate) || 0),
        pitch: Math.round(Number(cfg.singleByChannel[ch].pitch) || 0)
      }]));

      if (cfg.scopeMode === 'all') {
        const reps = cfg.representations.filter(rep => picked.some(leaf => leaf.representation === rep));
        if (reps.length) {
          variants.push({
            holderId: holder.id,
            scope: book,
            channels: [...cfg.channels],
            representations: reps,
            customProfilesByChannel,
            optionsByChannel
          });
        }
      } else {
        const selected = picked.map(leaf => ({ ...leaf.owner, representations: [leaf.representation] }));
        const reps = [...new Set(picked.map(l => l.representation))];
        if (selected.length && reps.length) {
          variants.push({
            holderId: holder.id,
            scope: { ...book, selected },
            channels: [...cfg.channels],
            representations: reps,
            customProfilesByChannel,
            optionsByChannel
          });
        }
      }
    } else {
      // Combination: group roles inside THIS holder that share the exact same (channel, profile) to stay well within core job bounds
      // while NEVER merging across different holders (zero cross-product!).
      for (const ch of cfg.channels) {
        const applicableLeaves = picked.filter(leaf => hasLeafContent(workspace, leaf, ch));
        const byProfileKey = new Map();
        const roleEntries = cfg.comboByChannel[ch] || {};

        for (const [roleKey, prof] of Object.entries(roleEntries)) {
          if (!prof?.voiceId) continue;
          const roleLeaves = applicableLeaves.filter(l => l.roleKey === roleKey);
          if (!roleLeaves.length) continue;

          const render = {
            voiceId: prof.voiceId,
            rate: Math.round(Number(prof.rate) || 0),
            pitch: Math.round(Number(prof.pitch) || 0)
          };
          const pKey = `${ch}|${render.voiceId}|${render.rate}|${render.pitch}`;
          const bucket = byProfileKey.get(pKey) || { channel: ch, render, owners: [], reps: new Set() };

          if (cfg.scopeMode === 'all') {
            if (roleKey === 'title') {
              bucket.owners.push({ heading: 'main-title', representations: ['main-title'] });
              bucket.reps.add('main-title');
            } else if (roleKey === 'heading') {
              const hReps = ['paragraph-heading', 'scene-heading'].filter(r => cfg.representations.includes(r));
              if (hReps.length) {
                bucket.owners.push({ role: 'heading', representations: hReps });
                hReps.forEach(r => bucket.reps.add(r));
              }
            } else if (roleKey === 'narratorSplit') {
              bucket.owners.push({ role: 'narrator', representations: ['split'] });
              bucket.reps.add('split');
            } else if (roleKey === 'narratorFull') {
              bucket.owners.push({ role: 'narrator', representations: ['full-paragraph'] });
              bucket.reps.add('full-paragraph');
            } else if (roleKey.startsWith('speaker:')) {
              bucket.owners.push({ role: 'speaker', speakerId: roleKey.slice(8), representations: ['split'] });
              bucket.reps.add('split');
            }
          } else {
            roleLeaves.forEach(leaf => {
              bucket.owners.push({ ...leaf.owner, representations: [leaf.representation] });
              bucket.reps.add(leaf.representation);
            });
          }

          byProfileKey.set(pKey, bucket);
        }

        for (const bucket of byProfileKey.values()) {
          if (!bucket.owners.length || !bucket.reps.size) continue;
          const scope = bucket.owners.length === 1 && !bucket.owners[0].segmentId && !bucket.owners[0].cardId
            ? (() => {
                const { representations: _r, ...rest } = bucket.owners[0];
                return { ...book, ...rest };
              })()
            : { ...book, selected: bucket.owners };
          variants.push({
            holderId: holder.id,
            scope,
            channels: [bucket.channel],
            representations: [...bucket.reps],
            customProfilesByChannel: { [bucket.channel]: bucket.render },
            optionsByChannel: { [bucket.channel]: optionsByChannel[bucket.channel] }
          });
        }
        for (const leaf of fullConversations) {
          const inputs = conversationInputs(workspace, leaf, cfg, arrangement, ch);
          if (!inputs.length) continue;
          if (inputs.some(input => !input.profile)) throw new Error('Choose voices for all speakers in the selected Full Conversation.');
          variants.push({ holderId: holder.id, scope: { ...book, ...leaf.owner }, channels: [ch],
            representations: ['full-conversation'], optionsByChannel,
            exactRequirement: { inputs: inputs.map(({ segmentId, segmentUid, profile }) => ({ segmentId, segmentUid, profile })) } });
        }
      }
    }
  }

  return variants;
};

export const summarizeBrowserEnvironment = () => {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const browser = ua.includes('Edg/') ? 'Microsoft Edge'
    : ua.includes('Chrome/') ? 'Chrome'
      : ua.includes('Safari/') && !ua.includes('Chrome/') ? 'Safari'
        : ua.includes('Firefox/') ? 'Firefox' : 'Browser';
  const platform = typeof navigator !== 'undefined' && navigator.platform ? navigator.platform : 'Device';
  return `${browser} · ${platform}`;
};

export const groupBrowserVoicesByEngine = (voices = []) => {
  const groups = new Map();
  for (const voice of voices || []) {
    const label = voice.localService === false
      ? 'Online / Cloud Speech'
      : voice.localService === true
        ? 'OS / Device Speech'
        : 'Browser Speech';
    if (!groups.has(label)) groups.set(label, []);
    groups.get(label).push(voice);
  }
  return [...groups.entries()];
};

export const formatPresetSourceLabel = recipe => {
  if (!recipe) return 'Empty';
  const type = getBookPresetSourceType(recipe);
  if (type === 'live') return 'Live-only';
  if (type === 'recorded') return 'Recorded';
  if (type === 'mixed') return 'Mixed';
  return 'Empty Draft';
};

export const readPresetRoleSlot = (recipe, roleMeta, ch) => {
  if (!recipe) return null;
  if (roleMeta.kind === 'title') return recipe.mainTitle?.[ch]?.heading || null;
  if (roleMeta.kind === 'heading') return recipe.heading?.[ch]?.heading || null;
  if (roleMeta.key === 'narratorSplit') return recipe.narrator?.[ch]?.split || null;
  if (roleMeta.key === 'narratorFull') return recipe.narrator?.[ch]?.full || null;
  if (roleMeta.kind === 'speaker') {
    const sp = (recipe.speakers || []).find(s => s.speakerId === roleMeta.speakerId);
    return sp?.channels?.[ch]?.split || null;
  }
  return null;
};

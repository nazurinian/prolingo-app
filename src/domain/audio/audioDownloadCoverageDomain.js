import { recordingIntent } from './tableRecording.js';
import { initialEdgeVoices, isEdgeVoiceUnavailable } from '../../constants/voiceConstants.js';
import { getAdvancedExpressionPairs, getStableAudioIdentity, getVocabIdentity, isIndonesianAudioPart } from '../../utils/audioUtils.js';
import { isTableAudioScopeMatch, resolveTableAudioBookId } from './audioStagingDomain.js';

export const AUDIO_DOWNLOAD_COVERAGE_STATUS = Object.freeze({
  READY: 'ready',
  DOWNLOADED: 'downloaded',
  OTHER_VOICE: 'other-voice',
  MISSING: 'missing'
});

const clean = value => String(value ?? '').trim();
const same = (a, b) => clean(a).toLowerCase() === clean(b).toLowerCase();

const getExpressionSelection = (batchConfig, lang) => {
  const key = lang === 'idn' ? 'expIdn' : 'expEn';
  if (Array.isArray(batchConfig?.[key]) && batchConfig[key].length === 5) return batchConfig[key];
  return Array(5).fill(false);
};

export const buildTableAudioBatchSlots = ({ playlist, batchConfig, generatorEngine = 'edge', edgeVoice, edgeIndonesianVoice, aiVoiceName, edgeRate, edgePitch }) => {
  const start = Number.parseInt(batchConfig?.start, 10);
  const end = Number.parseInt(batchConfig?.end, 10);
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end) return [];
  const expEn = getExpressionSelection(batchConfig, 'en');
  const expIdn = getExpressionSelection(batchConfig, 'idn');
  const slots = [];
  const add = (item, part) => {
    const intent = recordingIntent(item, part, { generatorEngine, edgeVoice, edgeIndonesianVoice, aiVoiceName, edgeRate, edgePitch });
    if (!intent) return;
    const stableId = getStableAudioIdentity(item);
    slots.push({
      ...intent, stableId,
      mapKey: `${stableId}_${part}`,
      itemId: item.id,
      displayId: item.displayId,
      vocabId: getVocabIdentity(item),
      bookId: resolveTableAudioBookId(item),
      part,
      engine: generatorEngine,
      requiredVoiceId: generatorEngine === 'edge' ? (isIndonesianAudioPart(part) ? edgeIndonesianVoice : edgeVoice) : aiVoiceName
    });
  };
  (Array.isArray(playlist) ? playlist : []).filter(item => item?.displayId >= start && item?.displayId <= end).forEach(item => {
    if (batchConfig?.doWord) add(item, 'word');
    if (batchConfig?.doWordTranslation && generatorEngine === 'edge') add(item, 'word_idn');
    if (batchConfig?.doSentence) add(item, 'sentence');
    if (batchConfig?.doMeaning && generatorEngine === 'edge') add(item, 'meaning');
    getAdvancedExpressionPairs(item).forEach(pair => {
      const idx = pair.number - 1;
      if (expEn[idx]) add(item, `exp${pair.number}_en`);
      if (generatorEngine === 'edge' && expIdn[idx]) add(item, `exp${pair.number}_idn`);
    });
  });
  return slots;
};

export const resolveTableAudioCoverageSlot = ({ slot, tableAudioVariantInventory, stagingRecords = [] }) => {
  const slotHasScope = Boolean(slot?.vocabId || slot?.bookId);
  const variants = (tableAudioVariantInventory?.[slot.mapKey] || []).filter(variant =>
    Boolean(variant) && (!slotHasScope || isTableAudioScopeMatch(variant, slot))
  );
  const verifiedVariants = variants.filter(variant => slot.render && variant.render === slot.render);
  const matchingVerified = slot.requiredVoiceId
    ? verifiedVariants.find(variant => variant?.voiceId && same(variant.voiceId, slot.requiredVoiceId))
    : verifiedVariants[0];
  if (matchingVerified) {
    return {
      ...slot,
      status: AUDIO_DOWNLOAD_COVERAGE_STATUS.READY,
      verified: true,
      stagingId: matchingVerified.stagingId,
      filename: matchingVerified.filename || null,
      voiceId: matchingVerified.voiceId || null,
      sourceType: matchingVerified.sourceType || null
    };
  }
  if (verifiedVariants.length) {
    const other = verifiedVariants.find(variant => variant?.voiceId) || verifiedVariants[0];
    return {
      ...slot,
      status: AUDIO_DOWNLOAD_COVERAGE_STATUS.OTHER_VOICE,
      verified: true,
      filename: other?.filename || null,
      voiceId: other?.voiceId || null,
      sourceType: other?.sourceType || null
    };
  }

  // R2 durable export ledger: released staging metadata survives refresh/OOM and
  // is voice-specific. This is completion history only; it never makes playback Ready.
  const stagedExportHistory = (Array.isArray(stagingRecords) ? stagingRecords : []).filter(record =>
    record?.metadata?.render === slot.render && record?.mapKey === slot.mapKey &&
    (!slotHasScope || isTableAudioScopeMatch(record, slot)) &&
    (record?.mp3ExportedAt || record?.zipExportedAt)
  );
  const matchingExported = slot.requiredVoiceId
    ? stagedExportHistory.find(record => record?.voiceId && same(record.voiceId, slot.requiredVoiceId))
    : stagedExportHistory[0];
  if (matchingExported) {
    return {
      ...slot,
      status: AUDIO_DOWNLOAD_COVERAGE_STATUS.DOWNLOADED,
      verified: false,
      filename: matchingExported.filename || matchingExported.lastExportFilename || null,
      voiceId: matchingExported.voiceId || null,
      sourceType: 'staging-export-history'
    };
  }
  if (stagedExportHistory.length) {
    const other = stagedExportHistory.find(record => record?.voiceId) || stagedExportHistory[0];
    return {
      ...slot,
      status: AUDIO_DOWNLOAD_COVERAGE_STATUS.OTHER_VOICE,
      verified: false,
      filename: other?.filename || other?.lastExportFilename || null,
      voiceId: other?.voiceId || null,
      sourceType: 'staging-export-history'
    };
  }

  const alternate = variants.find(v => v.sourceType === 'library' && v.attachedSpeech === slot.speech &&
    v.voiceId && !same(v.voiceId,slot.requiredVoiceId));
  if (alternate && !approvedLibraryRecording(tableAudioVariantInventory,slot)) {
    return { ...slot, status:AUDIO_DOWNLOAD_COVERAGE_STATUS.OTHER_VOICE, verified:false,
      filename:alternate.filename, voiceId:alternate.voiceId, sourceType:'library' };
  }

  // Legacy export history is retained separately. It cannot identify this input.
  return { ...slot, status: AUDIO_DOWNLOAD_COVERAGE_STATUS.MISSING, verified: false, filename: null, voiceId: null };
};


export const buildTableAudioCoverageScopeKey = slot => {
  const scope = clean(slot?.vocabId || slot?.bookId || '').toUpperCase() || 'UNSCOPED';
  return `${scope}|${clean(slot?.mapKey)}`;
};

export const buildTableAudioBatchCoverage = args => {
  const history = new Map();
  for (const record of args.stagingRecords || []) {
    if (!history.has(record.mapKey)) history.set(record.mapKey, []);
    history.get(record.mapKey).push(record);
  }
  const slots = buildTableAudioBatchSlots(args).map(slot => {
    const result = resolveTableAudioCoverageSlot({
      ...args, slot, stagingRecords: history.get(slot.mapKey) || []
    });
    if (shouldDownloadTableCoverageSlot(result) && approvedLibraryRecording(args.tableAudioVariantInventory,slot))
      result.libraryVoiceMatch = true;
    return result;
  });
  const counts = { total: slots.length, ready: 0, downloaded: 0, otherVoice: 0, missing: 0, needDownload: 0, covered: 0 };
  slots.forEach(slot => {
    if (slot.status === AUDIO_DOWNLOAD_COVERAGE_STATUS.READY) counts.ready += 1;
    else if (slot.status === AUDIO_DOWNLOAD_COVERAGE_STATUS.DOWNLOADED) counts.downloaded += 1;
    else if (slot.status === AUDIO_DOWNLOAD_COVERAGE_STATUS.OTHER_VOICE) counts.otherVoice += 1;
    else counts.missing += 1;
  });
  // R2.4.6: only a binary that is Ready now may suppress generation.
  // Exported* is durable history, not proof that the MP3/ZIP still exists locally.
  counts.needDownload = counts.downloaded + counts.otherVoice + counts.missing;
  counts.covered = counts.ready;
  counts.legacy = slots.filter(slot => slot.libraryVoiceMatch).length;
  counts.missingTargets = counts.needDownload - counts.legacy;
  counts.requests = new Set(slots.filter(slot=>shouldDownloadTableCoverageSlot(slot) && !slot.libraryVoiceMatch)
    .map(batchRequestKey)).size;
  return {
    slots,
    counts,
    // Legacy mapKey lookup remains for unique-NO datasets. Multi-book datasets
    // must use byScopedKey so NO_000001 in two books cannot overwrite coverage.
    byMapKey: Object.fromEntries(slots.map(slot => [slot.mapKey, slot])),
    byScopedKey: Object.fromEntries(slots.map(slot => [buildTableAudioCoverageScopeKey(slot), slot]))
  };
};

// Legacy labels identify an Edge voice only. Unknown voices and other providers
// remain playable, but cannot satisfy a specific generation request.
export function approvedLibraryRecording(inventory, spec) {
  if (spec.engine !== 'edge' || !spec.speech || !clean(spec.requiredVoiceId)) return null;
  return inventory?.[spec.mapKey]?.find(v => v.sourceType === 'library'
    && v.attachedSpeech === spec.speech && v.part === spec.part && isTableAudioScopeMatch(v,spec)
    && same(v.voiceId,spec.requiredVoiceId)) ?? null;
}

// Gemini's server-selected model is unknown. This key only coalesces identical
// outbound requests in one job and never serves as a permanent render key.
export function batchRequestKey(spec) {
  return spec.fingerprint ?? (spec.engine === 'gemini' && spec.content
    ? JSON.stringify(['gemini',spec.content,spec.requiredVoiceId]) : spec.render);
}

export const shouldDownloadTableCoverageSlot = slot => !slot || slot.status !== AUDIO_DOWNLOAD_COVERAGE_STATUS.READY;

export const resolveTableBatchRequiredChannels = (batchConfig = {}, generatorEngine = 'edge') => {
  const expEn = Array.isArray(batchConfig?.expEn) && batchConfig.expEn.length === 5
    ? batchConfig.expEn
    : Array(5).fill(Boolean(batchConfig?.doExpressions));
  const expIdn = Array.isArray(batchConfig?.expIdn) && batchConfig.expIdn.length === 5
    ? batchConfig.expIdn
    : Array(5).fill(Boolean(batchConfig?.doExpressions && batchConfig?.doExpressionTranslations));
  return {
    needsEnglishVoice: Boolean(batchConfig?.doWord || batchConfig?.doSentence || expEn.some(Boolean)),
    needsIndonesianVoice: generatorEngine === 'edge' && Boolean(batchConfig?.doWordTranslation || batchConfig?.doMeaning || expIdn.some(Boolean))
  };
};

export const resolveTableBatchUnavailableVoices = ({
  batchConfig = {},
  generatorEngine = 'edge',
  edgeVoice = null,
  edgeIndonesianVoice = null,
  edgeVoices = initialEdgeVoices,
  slots = null,
  exactOnly = false,
  missingOnly = false
} = {}) => {
  if (generatorEngine !== 'edge') return [];
  if (Array.isArray(slots)) {
    const targetSlots = missingOnly ? slots.filter(slot =>
      shouldDownloadTableCoverageSlot(slot) && (exactOnly || !slot?.libraryVoiceMatch)) : slots;
    return [...new Set(
      targetSlots
        .map(slot => slot?.requiredVoiceId)
        .filter(voiceId => voiceId && isEdgeVoiceUnavailable(voiceId, edgeVoices))
    )];
  }
  const { needsEnglishVoice, needsIndonesianVoice } = resolveTableBatchRequiredChannels(batchConfig, generatorEngine);
  return [...new Set([
    needsEnglishVoice && isEdgeVoiceUnavailable(edgeVoice, edgeVoices) ? edgeVoice : null,
    needsIndonesianVoice && isEdgeVoiceUnavailable(edgeIndonesianVoice, edgeVoices) ? edgeIndonesianVoice : null
  ].filter(Boolean))];
};

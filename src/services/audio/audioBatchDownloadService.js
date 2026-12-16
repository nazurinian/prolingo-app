import { getAudioOriginStorageEstimate, listAudioStagingMetadata, saveAudioBatchSession, hasStagedBinary } from '../persistence/audioStagingIndexedDbService.js';
import { exportStagedAudioZipGroups } from './audioBatchExportService.js';
import { tableJobPercent, publishTableBatchTelemetry, resetTableBatchTelemetry } from './audioBatchTelemetryService.js';
import { libraryBlob } from '../persistence/tableLibrary.js';
import { buildTableAudioBatchSlots, approvedLibraryRecording, batchRequestKey } from '../../domain/audio/audioDownloadCoverageDomain.js';
import { recordingIntent, sharedFilename } from '../../domain/audio/tableRecording.js';
import { tableOperation } from './tableOperation.js';

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const stages = ['generated', 'skippedReady', 'failed', 'cancelled', 'unstarted', 'inFlight'];

export function planTableJob({ playlist, batchConfig, settings, retry, card }) {
  const rows = new Map(playlist.map(item => [item.id, item]));
  const options = card ? { start: card.displayId, end: card.displayId, doWord: true, doSentence: true,
    doMeaning: true, doWordTranslation: true, expEn: Array(5).fill(true), expIdn: Array(5).fill(true) } : batchConfig;
  const slots = retry ? retry.session.requestedSpecs.filter((_, i) => {
    const state = retry.session.outcomes?.[i]?.state;
    return retry.kind === 'failed' ? state === 'failed' : ['unstarted', 'cancelled', 'inFlight'].includes(state);
  }) : buildTableAudioBatchSlots({ playlist, batchConfig: options, ...settings })
    .filter(slot => !card || (slot.itemId === card.id && card.parts.includes(slot.part)));
  const unique = new Map();
  for (const slot of slots) {
    const row = rows.get(slot.itemId);
    // Rebuild the receipt for older retry ledgers. Never trust a supplied
    // fingerprint to group two different provider requests.
    const intent = row && recordingIntent(row, slot.part, settings);
    if (!intent || intent.render !== slot.render) {
      throw Error('Content or voice settings changed. Review a new selection.');
    }
    const [, , engine, voiceId] = JSON.parse(intent.render);
    unique.set(slot.render, { ...slot, ...intent, engine, requiredVoiceId:voiceId, voiceId });
  }
  return { rows, specs: [...unique.values()] };
}

async function executeJob(args) {
  const { generateAIAudio, batchConfig, batchStopSignalRef, settings, onBatchDelivered,
    missingOnly = true, setBatchStatusText, card } = args;
  const { rows, specs } = planTableJob(args);
  const total = specs.length;
  if (!total) throw Error('No eligible targets in this selection.');
  const sessionId = 'BATCH_' + crypto.randomUUID();
  const origin = card || args.retry?.session.origin === 'card' ? 'card' : 'batch';
  const identity = origin === 'card' ? {
    id: specs[0].itemId, displayId: specs[0].displayId,
    targets: specs.map(({ part, speech }) => ({ part, speech }))
  } : null;
  const outcomes = Array.from({ length: total }, () => ({ state: 'unstarted' }));
  const counts = Object.fromEntries(stages.map(key => [key, key === 'unstarted' ? total : 0]));
  // Keep one outcome per requested target and one staging publication per
  // successful request. Export still needs a correctly named copy per target.
  const records = [], staged = new Map(), requests = new Map(), geminiTargets = new Map();
  let stagedBytes = 0;
  for (const spec of specs) {
    if (spec.engine !== 'gemini') continue;
    const key = batchRequestKey(spec);
    if (!geminiTargets.has(key)) geminiTargets.set(key,[]);
    geminiTargets.get(key).push(spec.speech);
  }
  function retain(record,spec) {
    if (!staged.has(record.id)) stagedBytes += Number(record.size || 0);
    staged.set(record.id,record);
    records.push(record.metadata.render === spec.render ? record : {
      ...record, mapKey:spec.mapKey, stableId:spec.stableId, part:spec.part, vocabId:spec.vocabId,
      bookId:spec.bookId, displayId:spec.displayId, filename:sharedFilename(rows.get(spec.itemId),spec.part,record)
    });
  }
  const autoExportZip = args.retry?.session.autoExportZip ?? (!card && batchConfig.autoExportZip !== false);
  let phase = 'running';
  let packaging = { status: 'not-requested', attempted: 0, groups: 0 };
  const stopped = () => batchStopSignalRef.current;
  const publish = slot => {
    const { generated, skippedReady, failed } = counts;
    const processed = generated + skippedReady + failed;
    publishTableBatchTelemetry({ sessionId, origin, card: identity, total, processed, ...counts, remaining: total - processed,
      percent: tableJobPercent(processed, total), currentDisplayId: slot?.displayId ?? null,
      currentLabel: slot?.part ?? null, status: phase, readyEstimate: records.length,
      missingEstimate: total - records.length, packaging, reconciled: !phase.startsWith('running') });
    setBatchStatusText(phase + ' ' + processed + '/' + total);
  };
  const settle = (i, state, detail = {}) => {
    counts[outcomes[i].state]--;
    counts[state]++;
    outcomes[i] = { state, ...detail };
  };
  const checkpoint = () => saveAudioBatchSession({
    id: sessionId, origin, mode: 'table', status: phase, generatorEngine: settings.generatorEngine,
    start: card?.displayId ?? specs[0].displayId, end: card?.displayId ?? specs.at(-1).displayId,
    requestedCount: total, requestedSpecs: specs, outcomes, missingOnly, exactOnly:!!args.exactOnly, autoExportZip, packaging,
    audioIds: [...staged.keys()], stagedCount: staged.size,
    stagedBytes,
    generatedCount: counts.generated, failedCount: counts.failed, skippedCount: counts.skippedReady,
    exportedZipCount: packaging.groups
  });
  resetTableBatchTelemetry({ sessionId, total });
  publish();
  await checkpoint();
  try {
    // Read metadata once under the job lock. Check existence without loading the recording.
    const ready = new Map(), byId = new Map();
    if (missingOnly) for (const row of await listAudioStagingMetadata({ mode: 'table', includeReleased: false })) {
      if (row.publication && row.metadata?.render && row.size > 0) { ready.set(row.metadata.render, row); byId.set(row.id,row); }
    }
    let attempts = 0;
    for (const [i, spec] of specs.entries()) {
      if (stopped()) break;
      const variants = args.inventory?.[spec.mapKey] ?? [];
      const shared = variants.find(v => v.shared && v.render === spec.render && v.vocabId === spec.vocabId);
      const prior = ready.get(spec.render) ?? byId.get(shared?.stagingId);
      const key = batchRequestKey(spec);
      const previous = requests.get(key);
      const library = missingOnly && !args.exactOnly && approvedLibraryRecording(args.inventory,spec);
      if (prior && await hasStagedBinary(prior.id)) {
        retain(prior,spec);
        settle(i, 'skippedReady', { id: prior.id });
      } else if (library) {
        await libraryBlob(library);
        settle(i, 'skippedReady', { libraryId:library.sourceId });
      } else if (previous?.record) {
        retain(previous.record,spec);
        settle(i, 'skippedReady', { id:previous.record.id, reusedFrom:previous.index });
      } else if (previous) {
        settle(i, 'failed', { reason:previous.reason, reusedFrom:previous.index });
      } else {
        if (attempts++ % 20 === 0) {
          const estimate = await getAudioOriginStorageEstimate();
          if (estimate?.quota && (estimate.available < 128 * 1024 ** 2 || estimate.ratio >= 0.92)) {
            phase = 'paused-storage-pressure';
            break;
          }
        }
        if (stopped()) break;
        settle(i, 'inFlight');
        publish(spec);
        const result = await generateAIAudio(rows.get(spec.itemId), spec.part, {
          skipReplaceConfirm: true, deferBrowserDownload: true, suppressFailureAlert: true,
          batchSessionId: sessionId, batchQuietMode: true,
          batchSpeech: geminiTargets.get(key)?.length > 1 ? geminiTargets.get(key) : undefined
        });
        const record = result?.stagingRecord;
        if (record?.publication && record.batchSessionId === sessionId && record.metadata.render === spec.render) {
          requests.set(key,{record,index:i});
          retain(record,spec);
          settle(i, 'generated', { id: record.id });
        } else if (result?.status === 'cancelled') {
          settle(i, 'cancelled');
          batchStopSignalRef.current = true;
        } else {
          const reason = result?.code || result?.status || 'no-receipt';
          requests.set(key,{reason,index:i});
          settle(i, 'failed', { reason });
          if (result?.code === 'storage-failed') phase = 'paused-storage-error';
        }
        if (!stopped() && phase === 'running') await delay(250);
      }
      publish();
      if (phase !== 'running') break;
      if ((i + 1) % 50 === 0) await checkpoint();
    }
    if (autoExportZip && phase === 'running' && records.length && !stopped()) {
      phase = 'running-export';
      packaging = { status: 'packing', attempted: 0, groups: 0 };
      publish();
      await checkpoint();
      try {
        const result = await exportStagedAudioZipGroups({ records, sessionId, stopped,
          onSent: count => {
            packaging = { ...packaging, attempted: packaging.attempted + count, groups: packaging.groups + 1 };
            publish();
          } });
        packaging = { ...packaging, status: packaging.attempted === records.length ? 'triggered' : 'partial' };
        await onBatchDelivered?.(result.flatMap(group => group.records));
      } catch {
        packaging = { ...packaging, status: stopped() ? 'cancelled' : 'error' };
      }
    }
    if (phase.startsWith('running')) phase = stopped() ? 'cancelled' :
      counts.failed || ['partial', 'error'].includes(packaging.status) ? 'completed-with-errors' :
        counts.generated ? 'completed' : 'up-to-date';
    const session = await checkpoint();
    publish();
    return { status: phase, session };
  } catch (error) {
    phase = 'interrupted';
    publish();
    await checkpoint();
    throw error;
  }
}

export async function executeAudioBatchDownloadService(args) {
  if (args.mode !== 'table' || args.isBatchDownloading) return { status: 'busy' };
  args.batchStopSignalRef.current = false;
  resetTableBatchTelemetry({ status: 'starting' });
  args.setIsBatchDownloading(true);
  try {
    const result = await tableOperation(() => executeJob(args));
    if (result.status === 'busy') throw Error('Another audio operation is active or Web Locks are unavailable.');
    return result;
  } catch (error) {
    args.addLog('Error', error.message);
    args.setBatchStatusText(error.message);
    publishTableBatchTelemetry({ status: 'interrupted', reconciled: false });
    return { status: 'interrupted', error };
  } finally {
    args.setIsBatchDownloading(false);
    args.setIsBatchStopping(false);
    await Promise.all([args.onBatchSessionsChanged?.(), args.onStagingChanged?.()]);
  }
}

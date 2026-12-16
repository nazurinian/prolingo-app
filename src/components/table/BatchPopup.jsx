import React from 'react';
import {
  X, CheckSquare, Square, XCircle, Loader2, Lock, FileArchive,
  Music, Trash2, Database, History, HardDrive, RotateCcw, Play
} from 'lucide-react';
import { SafetyConfirmDialog } from '../modals/ConfirmDialog';
import { clampBatchRangeNumber, resolveBatchRangeConfig } from '../../domain/audio/batchRangeDomain.js';
import { resolveTableBatchUnavailableVoices } from '../../domain/audio/audioDownloadCoverageDomain.js';
import { tableJobLabel, getTableBatchTelemetrySnapshot, subscribeTableBatchTelemetry } from '../../services/audio/audioBatchTelemetryService.js';
import { EdgeVoiceOptgroups } from '../common/GroupedVoiceSelect';
import { initialEdgeVoices } from '../../constants/voiceConstants';
import { formatEdgeVoiceLabel } from '../../domain/audio/voicePresentationDomain';
import { SHARED_CONTROL_TOKENS } from '../text/presentation/sharedDesignTokens.js';

const getExpressionSelection = (batchConfig, lang) => {
  const key = lang === 'idn' ? 'expIdn' : 'expEn';
  if (Array.isArray(batchConfig?.[key]) && batchConfig[key].length === 5) return batchConfig[key];
  const legacyEnabled = lang === 'idn'
    ? Boolean(batchConfig?.doExpressions && batchConfig?.doExpressionTranslations)
    : Boolean(batchConfig?.doExpressions);
  return Array(5).fill(legacyEnabled);
};

const toggleExpression = (setBatchConfig, lang, index) => {
  const key = lang === 'idn' ? 'expIdn' : 'expEn';
  setBatchConfig(prev => {
    const next = [...getExpressionSelection(prev, lang)];
    next[index] = !next[index];
    return { ...prev, [key]: next };
  });
};

const setAllExpressions = (setBatchConfig, lang, enabled) => {
  const key = lang === 'idn' ? 'expIdn' : 'expEn';
  setBatchConfig(prev => ({ ...prev, [key]: Array(5).fill(enabled) }));
};

const formatBytes = value => {
  const bytes = Number(value || 0);
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10240 ? 1 : 0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const sessionRangeLabel = session => {
  const start = Number(session?.start);
  const end = Number(session?.end);
  return Number.isFinite(start) && Number.isFinite(end) ? `${start}–${end}` : 'mixed';
};

const compactVoiceLabel = value => {
  const raw = String(value || '').trim();
  if (!raw) return '—';
  const tail = raw.split('-').pop() || raw;
  return tail.replace(/Neural$/i, '').replace(/Multilingual$/i, '') || raw;
};

const summarizeSessionSpecs = session => {
  const specs = Array.isArray(session?.requestedSpecs) ? session.requestedSpecs : [];
  const decks = [...new Set(specs.map(spec => String(spec?.bookId || '').trim()).filter(Boolean))];
  const voices = [...new Set(specs.map(spec => compactVoiceLabel(spec?.voiceId || spec?.requiredVoiceId)).filter(value => value && value !== '—'))];
  const parts = [...new Set(specs.map(spec => String(spec?.part || '').trim().toUpperCase()).filter(Boolean))];
  return {
    deck: decks.length === 1 ? decks[0] : decks.length > 1 ? `${decks[0]} +${decks.length - 1}` : 'Current deck',
    voice: voices.length === 1 ? voices[0] : voices.length > 1 ? voices.join(' + ') : '—',
    parts: parts.length <= 3 ? parts.join(', ') : `${parts.slice(0, 3).join(', ')} +${parts.length - 3}`
  };
};

const ToggleRow = ({ checked, disabled = false, onClick, children, tone = 'blue' }) => {
  const activeClass = tone === 'violet'
    ? 'text-violet-700 dark:text-violet-300'
    : 'text-blue-700 dark:text-blue-300';
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`flex min-w-0 items-center gap-1.5 text-left text-xs font-semibold ${checked ? activeClass : 'text-slate-400 dark:text-slate-500'} ${disabled ? 'cursor-not-allowed opacity-40' : 'hover:opacity-85'}`}
    >
      {disabled ? <Lock className="h-3.5 w-3.5 flex-shrink-0" /> : checked ? <CheckSquare className="h-4 w-4 flex-shrink-0" /> : <Square className="h-4 w-4 flex-shrink-0" />}
      <span className="truncate">{children}</span>
    </button>
  );
};

export const BatchPopup = ({
  batchPanelRef,
  mode,
  setIsBatchOpen,
  isBatchDownloading,
  batchConfig,
  setBatchConfig,
  generatorEngine,
  edgeVoices = initialEdgeVoices,
  edgeVoice = null,
  edgeIndonesianVoice = null,
  aiVoiceName = null,
  advancedDatasetStats,
  runBatchDownload,
  isBatchStopping,
  batchStatusText,
  tableCoverage = null,
  structuredTextBatch = null,
  DownloadCloudIcon,
  inline = false,
  showClose = true,
  batchSessions = [],
  stagingRecords = [],
  stagingSummary = null,
  allStagingSummary = null,
  batchAvailabilityById = {},
  onExportCurrentMp3 = null,
  onExportCurrentZip = null,
  onExportBatchSessions = null,
  onClearBatchStaging = null,
  onClearAllStaging = null,
  onDeleteBatchHistory = null,
  directMp3Limit = 10
}) => {
  const [redownloadConfirmOpen, setRedownloadConfirmOpen] = React.useState(false);
  const [selectedSessionIds, setSelectedSessionIds] = React.useState([]);
  const [sessionConfirm, setSessionConfirm] = React.useState(null);
  const [libraryOpen, setLibraryOpen] = React.useState(false);
  const [clearAllStagingConfirmOpen, setClearAllStagingConfirmOpen] = React.useState(false);
  const [directMp3ConfirmOpen, setDirectMp3ConfirmOpen] = React.useState(false);
  const [consolidatedZipConfirmOpen, setConsolidatedZipConfirmOpen] = React.useState(false);
  const liveBatchTelemetry = React.useSyncExternalStore(
    subscribeTableBatchTelemetry,
    getTableBatchTelemetrySnapshot,
    getTableBatchTelemetrySnapshot
  );
  const expEn = getExpressionSelection(batchConfig, 'en');
  const expIdn = getExpressionSelection(batchConfig, 'idn');
  const isStructuredTextBatch = mode === 'text' && Boolean(structuredTextBatch);
  const isGemini = !isStructuredTextBatch && generatorEngine === 'gemini';
  const tableDownloadVoiceEn = isGemini ? aiVoiceName : edgeVoice;
  const tableDownloadVoiceId = isGemini ? null : edgeIndonesianVoice;
  const tableSlots = Array.isArray(tableCoverage?.slots) ? tableCoverage.slots : null;
  const tableMissingUnavailableVoices = !isStructuredTextBatch && mode === 'table' && !isGemini
    ? resolveTableBatchUnavailableVoices({
      batchConfig,
      generatorEngine,
      edgeVoice: tableDownloadVoiceEn,
      edgeIndonesianVoice: tableDownloadVoiceId,
      edgeVoices,
      slots: tableSlots,
      missingOnly: true
    })
    : [];
  const exactBlocked = !isStructuredTextBatch && mode === 'table' && !isGemini &&
    resolveTableBatchUnavailableVoices({ batchConfig, generatorEngine, edgeVoice:tableDownloadVoiceEn,
      edgeIndonesianVoice:tableDownloadVoiceId, edgeVoices, slots:tableSlots, missingOnly:true, exactOnly:true }).length > 0;
  const tableRedownloadUnavailableVoices = !isStructuredTextBatch && mode === 'table' && !isGemini
    ? resolveTableBatchUnavailableVoices({
      batchConfig,
      generatorEngine,
      edgeVoice: tableDownloadVoiceEn,
      edgeIndonesianVoice: tableDownloadVoiceId,
      edgeVoices,
      slots: tableSlots,
      missingOnly: false
    })
    : [];
  const tableUnavailableVoices = [...new Set([...tableMissingUnavailableVoices, ...tableRedownloadUnavailableVoices])];
  const hasTableMissingUnavailableVoice = tableMissingUnavailableVoices.length > 0;
  const hasTableRedownloadUnavailableVoice = tableRedownloadUnavailableVoices.length > 0;
  const hasTableUnavailableVoice = tableUnavailableVoices.length > 0;
  const coverage = isStructuredTextBatch ? structuredTextBatch?.coverage : tableCoverage?.counts;
  const activeStagingById = React.useMemo(() => new Map((stagingRecords || []).filter(record => record?.hasBlob).map(record => [record.id, record])), [stagingRecords]);
  const selectedSessionReadyCount = selectedSessionIds.reduce((sum, id) => sum + Number(batchAvailabilityById?.[id]?.ready || 0), 0);
  const toggleSessionSelection = id => setSelectedSessionIds(prev => prev.includes(id) ? prev.filter(value => value !== id) : [...prev, id]);
  const rangeMax = Math.max(1, Number(advancedDatasetStats?.maxAudioNo || 1));
  const clampRangeValue = value => clampBatchRangeNumber(value, rangeMax);
  const updateTableRange = (field, rawValue, commit = false) => {
    if (!commit && rawValue === '') {
      setBatchConfig(prev => ({ ...prev, [field]: '' }));
      return;
    }
    setBatchConfig(prev => resolveBatchRangeConfig({
      batchConfig: prev,
      field,
      value: rawValue === '' ? prev?.[field] : rawValue,
      max: rangeMax
    }));
  };

  // Truthful measurable progress (0–100%) from incremental telemetry counters only
  const liveTotal = Number(liveBatchTelemetry?.total || 0);
  const liveProcessed = Number(liveBatchTelemetry?.processed || 0);
  const livePercent = liveTotal > 0 ? liveBatchTelemetry.percent : null;
  const packagingStatus = liveBatchTelemetry?.packaging?.status || 'idle';
  const liveRunning = String(liveBatchTelemetry?.status || '').startsWith('running');
  const liveHasIssues = Number(liveBatchTelemetry?.failed || 0) > 0
    || Number(liveBatchTelemetry?.cancelled || 0) > 0
    || ['failed', 'cancelled', 'stopped', 'interrupted', 'partial', 'completed-with-issues'].includes(String(liveBatchTelemetry?.status || ''));
  const liveStatusText = (() => {
    const s = String(liveBatchTelemetry?.status || 'idle');
    if (s === 'running') return 'Generating';
    if (s === 'running-storage') return 'Saving locally';
    if (s === 'running-packaging') return 'Packaging ZIP';
    if (s === 'completed-with-issues' || s === 'partial') return 'Completed with issues';
    if (s === 'cancelled' || s === 'stopped') return 'Stopped';
    if (s === 'completed') return 'Completed';
    return s.replaceAll('-', ' ');
  })();
  const liveCardClasses = liveRunning
    ? 'border-indigo-200/90 dark:border-indigo-800/80 bg-indigo-50/50 dark:bg-indigo-950/25'
    : liveHasIssues
      ? 'border-amber-200/90 dark:border-amber-800/80 bg-amber-50/55 dark:bg-amber-950/25'
      : 'border-emerald-200/90 dark:border-emerald-800/80 bg-emerald-50/55 dark:bg-emerald-950/25';
  const liveBarClasses = liveRunning
    ? 'bg-indigo-600 dark:bg-indigo-400'
    : liveHasIssues
      ? 'bg-amber-500 dark:bg-amber-400'
      : 'bg-emerald-600 dark:bg-emerald-400';

  const panelClass = inline
    ? 'w-full bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden flex flex-col animate-in fade-in duration-150'
    : 'absolute top-full left-0 mt-2 w-72 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-2xl rounded-2xl z-[100] overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-200';

  return (
    <div ref={batchPanelRef} className={panelClass}>
      <div className="border-b border-slate-200/90 dark:border-slate-800 bg-slate-50/85 dark:bg-slate-950/60 px-4 py-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
            Batch Audio Download
          </span>
          <span className={`rounded-md px-2 py-0.5 text-[10px] font-semibold shrink-0 ${isGemini ? 'bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-200' : 'bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-200'}`}>
            {isStructuredTextBatch ? 'Edge Profile' : isGemini ? 'Gemini · EN only' : 'Edge · EN + ID'}
          </span>
        </div>
        {showClose && (
          <button
            type="button"
            onClick={() => setIsBatchOpen(false)}
            className={`h-8 w-8 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 ${SHARED_CONTROL_TOKENS.focusRing}`}
            aria-label="Close Batch Download"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="p-3.5 sm:p-4 space-y-3.5">
        {isStructuredTextBatch ? (
          <>
            <div className="grid gap-2">
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Global Edge EN download
                <select disabled={structuredTextBatch?.running} value={structuredTextBatch?.preferences?.edgeTextVoiceId || ''} onChange={e => structuredTextBatch?.onPreferencesChange?.({ edgeTextVoiceId: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 text-xs dark:text-white">
                  {structuredTextBatch?.preferences?.edgeTextVoiceId && !(structuredTextBatch?.voices || []).some(v => v.id === structuredTextBatch.preferences.edgeTextVoiceId) && <option value={structuredTextBatch.preferences.edgeTextVoiceId} disabled>Unavailable · {structuredTextBatch.preferences.edgeTextVoiceId}</option>}
                  <EdgeVoiceOptgroups voices={structuredTextBatch?.voices} context="main" />
                </select>
              </label>
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Global Edge ID / Meaning download
                <select disabled={structuredTextBatch?.running} value={structuredTextBatch?.preferences?.edgeMeaningVoiceId || ''} onChange={e => structuredTextBatch?.onPreferencesChange?.({ edgeMeaningVoiceId: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 text-xs dark:text-white">
                  {structuredTextBatch?.preferences?.edgeMeaningVoiceId && !(structuredTextBatch?.voices || []).some(v => v.id === structuredTextBatch.preferences.edgeMeaningVoiceId) && <option value={structuredTextBatch.preferences.edgeMeaningVoiceId} disabled>Unavailable · {structuredTextBatch.preferences.edgeMeaningVoiceId}</option>}
                  <EdgeVoiceOptgroups voices={structuredTextBatch?.voices} context="meaning" />
                </select>
              </label>
            </div>
            <div className="flex gap-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-950/40 p-2.5">
              <ToggleRow checked={structuredTextBatch?.preferences?.generateText !== false} disabled={structuredTextBatch?.running} onClick={() => structuredTextBatch?.onPreferencesChange?.({ generateText: structuredTextBatch?.preferences?.generateText === false })} tone="blue">English (EN)</ToggleRow>
              <ToggleRow checked={structuredTextBatch?.preferences?.generateMeaning !== false} disabled={structuredTextBatch?.running} onClick={() => structuredTextBatch?.onPreferencesChange?.({ generateMeaning: structuredTextBatch?.preferences?.generateMeaning === false })} tone="violet">Indonesian (ID)</ToggleRow>
            </div>
            <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-950/40 p-3 text-xs" data-audio-coverage-summary="text">
              <div className="flex justify-between font-bold text-slate-800 dark:text-slate-100">
                <span>Audio Coverage</span>
                <span className="tabular-nums">{coverage?.covered || 0}/{coverage?.total || 0}</span>
              </div>
              <div className="mt-1.5 grid grid-cols-2 gap-1 text-[11px] text-slate-600 dark:text-slate-400">
                <span>Ready: {coverage?.ready || 0}</span>
                <span>Exported history*: {coverage?.downloaded || 0}</span>
                <span>Other voice: {coverage?.otherVoice || 0}</span>
                <span>Stale: {coverage?.stale || 0}</span>
                <span>Missing: {coverage?.missing || 0}</span>
                <span className="font-bold text-amber-700 dark:text-amber-300">Need generation: {coverage?.needDownload || 0}</span>
              </div>
            </div>
            {structuredTextBatch?.running ? (
              <button type="button" onClick={structuredTextBatch?.cancel} className="w-full min-h-10 rounded-lg bg-red-600 hover:bg-red-700 text-xs font-semibold text-white">
                <Loader2 className="mr-1.5 inline h-3.5 w-3.5 animate-spin" />{structuredTextBatch?.statusText || 'Stop Batch'}
              </button>
            ) : (
              <div className="space-y-2">
                <button type="button" disabled={!(coverage?.needDownload || 0)} onClick={structuredTextBatch?.downloadMissing} className="w-full min-h-10 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-xs font-semibold text-white disabled:opacity-35">
                  <DownloadCloudIcon className="mr-1.5 inline h-3.5 w-3.5" />Download Missing ({coverage?.needDownload || 0})
                </button>
                <button type="button" disabled={!(coverage?.total || 0)} onClick={structuredTextBatch?.redownloadAll} className="w-full min-h-9 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 disabled:opacity-35">
                  Regenerate All ({coverage?.total || 0})
                </button>
              </div>
            )}
          </>
        ) : mode === 'table' ? (
          <>
            {/* Active Download Voices */}
            <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-950/40 px-3 py-2.5 text-[11px] space-y-1">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-bold text-slate-800 dark:text-slate-100">Active generator voices</span>
                <span className="text-slate-600 dark:text-slate-300">EN: <strong className="text-blue-700 dark:text-blue-300">{compactVoiceLabel(tableDownloadVoiceEn)}</strong></span>
                <span className="text-slate-600 dark:text-slate-300">ID: <strong className="text-violet-700 dark:text-violet-300">{isGemini ? 'Locked' : compactVoiceLabel(tableDownloadVoiceId)}</strong></span>
              </div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                Changing generator voices or speed/pitch recalculates exact-match eligibility; previous recordings remain stored and playable.
              </p>
            </div>

            {/* Part Selection */}
            <div className="grid grid-cols-2 gap-x-3 gap-y-2 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-950/40 p-3">
              <ToggleRow checked={batchConfig.doWord} disabled={isBatchDownloading} onClick={() => setBatchConfig(p => ({ ...p, doWord: !p.doWord }))} tone="blue">Word (EN)</ToggleRow>
              <ToggleRow checked={batchConfig.doWordTranslation} disabled={isBatchDownloading || isGemini} onClick={() => setBatchConfig(p => ({ ...p, doWordTranslation: !p.doWordTranslation }))} tone="violet">Meaning (ID)</ToggleRow>
              <ToggleRow checked={batchConfig.doSentence} disabled={isBatchDownloading} onClick={() => setBatchConfig(p => ({ ...p, doSentence: !p.doSentence }))} tone="blue">Sentence (EN)</ToggleRow>
              <ToggleRow checked={batchConfig.doMeaning} disabled={isBatchDownloading || isGemini} onClick={() => setBatchConfig(p => ({ ...p, doMeaning: !p.doMeaning }))} tone="violet">Translation (ID)</ToggleRow>
            </div>

            {advancedDatasetStats.hasAdvanced && (
              <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-950/40 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">Advanced Expressions</span>
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold">
                    <button type="button" disabled={isBatchDownloading} onClick={() => setAllExpressions(setBatchConfig, 'en', !expEn.every(Boolean))} className="rounded-md border border-blue-200 dark:border-blue-800 px-2 py-0.5 text-blue-700 dark:text-blue-300 disabled:opacity-40">
                      {expEn.every(Boolean) ? 'EN none' : 'EN all'}
                    </button>
                    <button type="button" disabled={isBatchDownloading || isGemini} onClick={() => setAllExpressions(setBatchConfig, 'idn', !expIdn.every(Boolean))} className="rounded-md border border-violet-200 dark:border-violet-800 px-2 py-0.5 text-violet-700 dark:text-violet-300 disabled:opacity-40">
                      {isGemini ? 'ID locked' : expIdn.every(Boolean) ? 'ID none' : 'ID all'}
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
                  {[0, 1, 2, 3, 4].map(index => (
                    <React.Fragment key={index}>
                      <ToggleRow checked={expEn[index]} disabled={isBatchDownloading} onClick={() => toggleExpression(setBatchConfig, 'en', index)} tone="blue">EXP{index + 1} (EN)</ToggleRow>
                      <ToggleRow checked={expIdn[index]} disabled={isBatchDownloading || isGemini} onClick={() => toggleExpression(setBatchConfig, 'idn', index)} tone="violet">EXP{index + 1} (ID)</ToggleRow>
                    </React.Fragment>
                  ))}
                </div>
                {isGemini && (
                  <p className="text-[10px] text-amber-700 dark:text-amber-300">
                    Gemini generates English audio only. Indonesian fields are locked and excluded from the batch.
                  </p>
                )}
              </div>
            )}
          </>
        ) : (
          <div className="text-xs text-slate-500 italic">Legacy Text batch.</div>
        )}

        {/* Truthful 0–100% Live Telemetry & Progress Bar */}
        {!isStructuredTextBatch && mode === 'table' && liveBatchTelemetry?.sessionId && (
          <div className={`rounded-xl border p-3 space-y-2 ${liveCardClasses}`} data-live-batch-telemetry="table">
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-1.5 min-w-0" role="status">
                {liveRunning && <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin text-indigo-600 dark:text-indigo-300 shrink-0" />}
                <span className="font-bold text-slate-900 dark:text-slate-100">
                  {tableJobLabel(liveBatchTelemetry)} &middot; {liveStatusText}
                </span>
                {packagingStatus && !['idle', 'not-requested'].includes(packagingStatus) && (
                  <span className="rounded bg-white/85 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700 dark:text-indigo-300">
                    ZIP: {packagingStatus}
                  </span>
                )}
              </div>
              <span className="font-mono text-xs font-bold tabular-nums text-slate-800 dark:text-slate-100 shrink-0">
                {livePercent !== null ? `${livePercent}%` : '—'} ({liveProcessed}/{liveTotal})
              </span>
            </div>

            {livePercent !== null && (
              <div
                role="progressbar"
                aria-label="Batch download progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={livePercent}
                className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800"
              >
                <div
                  className={`h-full rounded-full transition-[width] duration-200 ${liveBarClasses}`}
                  style={{ width: `${livePercent}%` }}
                />
              </div>
            )}

            {(liveBatchTelemetry.currentDisplayId != null || liveBatchTelemetry.currentLabel) && (
              <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                Current target: <span className="font-semibold text-slate-800 dark:text-slate-100">{liveBatchTelemetry.currentDisplayId != null ? `#${liveBatchTelemetry.currentDisplayId}` : ''} {liveBatchTelemetry.currentLabel || ''}</span>
              </p>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px] tabular-nums">
              <div className="rounded-lg bg-white/85 dark:bg-slate-900/60 px-2 py-1">
                <span className="text-slate-500 dark:text-slate-400">Generated:</span> <strong className="text-emerald-700 dark:text-emerald-300">{liveBatchTelemetry.generated || 0}</strong>
              </div>
              <div className="rounded-lg bg-white/85 dark:bg-slate-900/60 px-2 py-1">
                <span className="text-slate-500 dark:text-slate-400">Already ready:</span> <strong className="text-slate-800 dark:text-slate-100">{liveBatchTelemetry.skippedReady || 0}</strong>
              </div>
              <div className="rounded-lg bg-white/85 dark:bg-slate-900/60 px-2 py-1">
                <span className="text-slate-500 dark:text-slate-400">Failed:</span> <strong className={liveBatchTelemetry.failed ? 'text-rose-600 dark:text-rose-400' : 'text-slate-800 dark:text-slate-100'}>{liveBatchTelemetry.failed || 0}</strong>
              </div>
              <div className="rounded-lg bg-white/85 dark:bg-slate-900/60 px-2 py-1">
                <span className="text-slate-500 dark:text-slate-400">Remaining:</span> <strong className="text-slate-800 dark:text-slate-100">{liveBatchTelemetry.remaining || 0}</strong>
              </div>
            </div>

            {((liveBatchTelemetry.cancelled || 0) > 0 || (liveBatchTelemetry.inFlight || 0) > 0 || (liveBatchTelemetry.unstarted || 0) > 0) && (
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                Cancelled: {liveBatchTelemetry.cancelled || 0} &middot; Pending: {liveBatchTelemetry.unstarted || 0} &middot; In flight: {liveBatchTelemetry.inFlight || 0}
              </p>
            )}
          </div>
        )}

        {/* Coverage & Range */}
        {!isStructuredTextBatch && mode === 'table' && (
          <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-950/40 p-3 space-y-2.5" data-audio-coverage-summary="table">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-800 dark:text-slate-100">
                Exact Coverage ({coverage?.covered || 0}/{coverage?.total || 0})
              </span>
              <span className="font-semibold text-amber-700 dark:text-amber-300 tabular-nums">
                Generator calls for Missing: {coverage?.requests ?? coverage?.needDownload ?? 0}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px] text-slate-600 dark:text-slate-400 tabular-nums">
              <span>Ready: <strong className="text-slate-800 dark:text-slate-100">{coverage?.ready || 0}</strong></span>
              <span>Exported*: <strong className="text-slate-800 dark:text-slate-100">{coverage?.downloaded || 0}</strong></span>
              <span>Other voice: <strong className="text-slate-800 dark:text-slate-100">{coverage?.otherVoice || 0}</strong></span>
              <span>No exact match: <strong className="text-slate-800 dark:text-slate-100">{coverage?.needDownload || 0}</strong></span>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-200/70 dark:border-slate-800 text-xs">
              <span className="font-semibold text-slate-600 dark:text-slate-300">Card range:</span>
              <input
                type="number"
                aria-label="Start card number"
                className="w-16 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs font-mono text-slate-900 dark:text-white"
                min={1}
                max={rangeMax}
                step={1}
                inputMode="numeric"
                value={batchConfig.start}
                onChange={e => updateTableRange('start', e.target.value)}
                onBlur={e => updateTableRange('start', e.target.value, true)}
                onWheel={e => e.currentTarget.blur()}
                disabled={isBatchDownloading}
              />
              <span className="text-slate-400">to</span>
              <input
                type="number"
                aria-label="End card number"
                className="w-16 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs font-mono text-slate-900 dark:text-white"
                min={1}
                max={rangeMax}
                step={1}
                inputMode="numeric"
                value={batchConfig.end}
                onChange={e => updateTableRange('end', e.target.value)}
                onBlur={e => updateTableRange('end', e.target.value, true)}
                onWheel={e => e.currentTarget.blur()}
                disabled={isBatchDownloading}
              />
              <span className="ml-auto text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">1–{rangeMax}</span>
            </div>
          </div>
        )}

        {/* Export & Staging Options */}
        {!isStructuredTextBatch && mode === 'table' && (
          <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-950/40 p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <ToggleRow checked={batchConfig?.autoExportZip !== false} disabled={isBatchDownloading} onClick={() => setBatchConfig(prev => ({ ...prev, autoExportZip: prev?.autoExportZip === false }))} tone="blue">
                Auto Export ZIP after batch
              </ToggleRow>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Deck staged: {stagingSummary?.count || 0} ({formatBytes(stagingSummary?.bytes || 0)})
              </span>
            </div>
            <p className="text-[10px] leading-relaxed text-slate-500 dark:text-slate-400">
              Browser ZIP export retains staged copies until you release them. Low storage pauses generation safely.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                disabled={isBatchDownloading || !onExportCurrentMp3 || !(coverage?.ready > 0)}
                onClick={() => setDirectMp3ConfirmOpen(true)}
                className="min-h-9 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-800 px-3 text-xs font-semibold text-emerald-700 dark:text-emerald-300 disabled:opacity-35 inline-flex items-center justify-center gap-1.5"
              >
                <Music className="h-3.5 w-3.5" /> Export Ready MP3 ({coverage?.ready || 0})
              </button>
              <button
                type="button"
                disabled={isBatchDownloading || !onExportCurrentZip || !(coverage?.total > 0) || coverage?.ready !== coverage?.total}
                onClick={() => setConsolidatedZipConfirmOpen(true)}
                className="min-h-9 rounded-lg border border-sky-200 dark:border-sky-800 bg-white dark:bg-slate-800 px-3 text-xs font-semibold text-sky-700 dark:text-sky-300 disabled:opacity-35 inline-flex items-center justify-center gap-1.5"
              >
                <FileArchive className="h-3.5 w-3.5" />
                {coverage?.ready === coverage?.total && coverage?.total > 0
                  ? `Build Full ZIP (${coverage.ready}/${coverage.total})`
                  : `Full ZIP (${coverage?.needDownload || 0} missing)`}
              </button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/50 px-2.5 py-2 text-[11px]">
              <span className="text-slate-600 dark:text-slate-300">
                <HardDrive className="mr-1 inline h-3.5 w-3.5 text-slate-400" />
                All Table staged: <strong>{allStagingSummary?.count || 0}</strong> ({formatBytes(allStagingSummary?.bytes || 0)})
              </span>
              <button
                type="button"
                disabled={isBatchDownloading || !onClearAllStaging || !(allStagingSummary?.count > 0)}
                onClick={() => setClearAllStagingConfirmOpen(true)}
                className="rounded-md border border-rose-200 dark:border-rose-900 px-2 py-1 text-[10px] font-semibold text-rose-700 dark:text-rose-300 disabled:opacity-35"
              >
                Release Standalone
              </button>
            </div>
          </div>
        )}

        {!isStructuredTextBatch && hasTableUnavailableVoice && (
          <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-xs font-semibold text-amber-800 dark:text-amber-200" role="alert" data-table-batch-unavailable-warning="true">
            Unavailable Edge voice selected ({tableUnavailableVoices.map(id => formatEdgeVoiceLabel(id, { edgeVoices })).join(', ')}).{' '}
            {hasTableMissingUnavailableVoice
              ? 'Switch to an available voice before generating (no silent substitution).'
              : 'Download Missing can reuse this voice. Choose an available voice for new generation.'}
          </div>
        )}

        {/* Primary Action Buttons */}
        {!isStructuredTextBatch && (
          <div className="space-y-2">
            {coverage?.legacy > 0 && !isBatchDownloading && (
              <div className="space-y-1 text-xs">
                <p>Approved library matches for selected voices: {coverage.legacy}. Missing reuses them. Exact also checks rate and pitch.</p>
                <button type="button" className="w-full min-h-9 rounded-lg border border-indigo-400 font-semibold"
                  disabled={exactBlocked}
                  onClick={()=>runBatchDownload?.({ missingOnly:true, exactOnly:true })}>
                  Generate exact settings ({coverage.needDownload})
                </button>
              </div>
            )}
            <button
              type="button"
              disabled={!isBatchDownloading && (hasTableMissingUnavailableVoice || !(coverage?.missingTargets ?? coverage?.needDownload))}
              onClick={isBatchDownloading ? runBatchDownload : () => runBatchDownload?.({ missingOnly: true })}
              className={`w-full min-h-10 rounded-xl text-xs font-bold flex items-center justify-center gap-2 text-white transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${
                isBatchStopping
                  ? 'bg-slate-400 cursor-not-allowed'
                  : isBatchDownloading
                    ? 'bg-red-600 hover:bg-red-700'
                    : !hasTableMissingUnavailableVoice && (coverage?.missingTargets ?? coverage?.needDownload)
                      ? 'bg-indigo-600 hover:bg-indigo-700'
                      : 'bg-slate-300 dark:bg-slate-700 text-slate-500 cursor-not-allowed opacity-60'
              }`}
            >
              {isBatchDownloading ? (
                <>
                  {isBatchStopping ? <XCircle className="w-4 h-4" /> : <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{isBatchStopping ? 'Stopping batch…' : (batchStatusText || 'Stop Batch')}</span>
                </>
              ) : (
                <>
                  <DownloadCloudIcon className="w-4 h-4" />
                  <span>Download Missing ({coverage?.missingTargets ?? coverage?.needDownload ?? '—'})</span>
                </>
              )}
            </button>
            {mode === 'table' && !isBatchDownloading && (
              <button
                type="button"
                disabled={hasTableRedownloadUnavailableVoice || !(coverage?.total || 0)}
                onClick={() => setRedownloadConfirmOpen(true)}
                className="w-full min-h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-300 disabled:opacity-35"
              >
                Regenerate Selected ({coverage?.total || 0})
              </button>
            )}
          </div>
        )}

        {/* Batch Library Disclosure */}
        {!isStructuredTextBatch && mode === 'table' && (
          <button
            type="button"
            aria-expanded={libraryOpen}
            onClick={() => setLibraryOpen(prev => !prev)}
            className="w-full rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/45 px-3 py-2.5 flex items-center justify-between gap-3 text-left hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors"
          >
            <span className="min-w-0">
              <span className="block text-xs font-bold text-slate-800 dark:text-slate-100">
                <History className="mr-1.5 inline h-3.5 w-3.5 text-slate-400" />
                Batch Library &amp; Recovery
              </span>
              <span className="mt-0.5 block text-[10px] text-slate-500 dark:text-slate-400">
                Retry failed/remaining items, re-export ZIPs, or release job-owned audio.
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-1.5">
              <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-bold text-white tabular-nums">
                {batchSessions?.length || 0}
              </span>
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {libraryOpen ? 'Hide' : 'Show'}
              </span>
            </span>
          </button>
        )}

        {!isStructuredTextBatch && mode === 'table' && libraryOpen && (
          <section className="overflow-hidden rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/50">
            <header className="flex items-center justify-between gap-3 border-b border-slate-200/80 dark:border-slate-800 px-3 py-2.5 bg-slate-50/75 dark:bg-slate-950/40">
              <div>
                <div className="text-xs font-bold text-slate-800 dark:text-white">
                  <Database className="mr-1.5 inline h-3.5 w-3.5 text-slate-400" />
                  Batch History (Current Deck)
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400">
                  Interrupted or failed jobs can be retried without automatic paid regeneration.
                </div>
              </div>
            </header>
            <div className="max-h-[300px] overflow-y-auto custom-scrollbar divide-y divide-slate-200/80 dark:divide-slate-800">
              {(batchSessions || []).length ? (batchSessions || []).map(session => {
                const audioIds = Array.isArray(session?.audioIds) ? session.audioIds : [];
                const available = audioIds.filter(id => activeStagingById.has(id));
                const bytes = available.reduce((sum, id) => sum + Number(activeStagingById.get(id)?.size || 0), 0);
                const availability = batchAvailabilityById?.[session.id] || null;
                const selected = selectedSessionIds.includes(session.id);
                const summary = summarizeSessionSpecs(session);
                const readyCount = Number(availability?.ready || 0);
                const hasRemaining = Boolean(session.outcomes?.some(row => ['unstarted', 'cancelled', 'inFlight'].includes(row.state)));
                return (
                  <div key={session.id} className="px-3 py-3 text-[11px] space-y-2">
                    <div className="flex items-start gap-2">
                      <button type="button" disabled={isBatchDownloading} onClick={() => toggleSessionSelection(session.id)} className="mt-0.5 text-indigo-600 dark:text-indigo-400 disabled:opacity-40">
                        {selected ? <CheckSquare className="h-4 w-4" /> : <Square className="h-4 w-4" />}
                      </button>
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-bold text-slate-800 dark:text-slate-100">
                          {summary.deck} &middot; #{sessionRangeLabel(session)} &middot; {summary.voice}
                        </div>
                        <div className="mt-0.5 truncate text-[10px] font-semibold text-indigo-600 dark:text-indigo-300">
                          {summary.parts || 'Audio selection'}
                        </div>
                        <div className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">
                          Ready {readyCount}/{availability?.total ?? audioIds.length ?? session.requestedCount ?? 0} &middot; Staged {availability?.staged ?? available.length} &middot; External {availability?.external ?? 0} &middot; Unavailable {availability?.unavailable ?? 0} &middot; {formatBytes(bytes)} &middot; Failed {session.failedCount || 0} &middot; ZIP* {session.exportedZipCount || session.manualZipExportCount || 0}
                        </div>
                      </div>
                    </div>

                    {session.outcomes && ((session.failedCount || 0) > 0 || hasRemaining) && (
                      <div className="flex flex-wrap gap-1.5 pl-6">
                        {(session.failedCount || 0) > 0 && (
                          <button
                            type="button"
                            disabled={isBatchDownloading}
                            onClick={() => runBatchDownload({ retry: { session, kind: 'failed' } })}
                            className="min-h-7 rounded-md border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/35 px-2.5 text-[11px] font-semibold text-amber-800 dark:text-amber-200 inline-flex items-center gap-1 disabled:opacity-40"
                          >
                            <RotateCcw className="w-3 h-3" /> Retry failed ({session.failedCount})
                          </button>
                        )}
                        {hasRemaining && (
                          <button
                            type="button"
                            disabled={isBatchDownloading}
                            onClick={() => runBatchDownload({ retry: { session, kind: 'remaining' } })}
                            className="min-h-7 rounded-md border border-indigo-300 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/35 px-2.5 text-[11px] font-semibold text-indigo-700 dark:text-indigo-200 inline-flex items-center gap-1 disabled:opacity-40"
                          >
                            <Play className="w-3 h-3" /> Continue remaining
                          </button>
                        )}
                      </div>
                    )}

                    <div className="grid grid-cols-3 gap-1.5 pl-6">
                      <button type="button" disabled={isBatchDownloading || !readyCount} onClick={() => onExportBatchSessions?.([session.id])} className="min-h-8 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-800 px-2 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 disabled:opacity-30">
                        <FileArchive className="mr-1 inline h-3 w-3" />Retry ZIP
                      </button>
                      <button type="button" disabled={isBatchDownloading || !available.length} onClick={() => setSessionConfirm({ type: 'release', id: session.id, available: available.length })} className="min-h-8 rounded-lg border border-amber-200 dark:border-amber-800 bg-white dark:bg-slate-800 px-2 text-[11px] font-semibold text-amber-700 dark:text-amber-300 disabled:opacity-30">
                        Release
                      </button>
                      <button type="button" disabled={isBatchDownloading} onClick={() => setSessionConfirm({ type: 'delete', id: session.id })} className="min-h-8 rounded-lg border border-rose-200 dark:border-rose-900 bg-white dark:bg-slate-800 px-2 text-[11px] font-semibold text-rose-700 dark:text-rose-300 disabled:opacity-30">
                        <Trash2 className="mr-1 inline h-3 w-3" />History
                      </button>
                    </div>
                  </div>
                );
              }) : (
                <div className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  No batch sessions recorded for this deck yet.
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2 border-t border-slate-200/80 dark:border-slate-800 p-3 bg-slate-50/60 dark:bg-slate-950/30">
              <button type="button" disabled={isBatchDownloading || !selectedSessionIds.length || !selectedSessionReadyCount} onClick={() => onExportBatchSessions?.(selectedSessionIds)} className="min-h-8 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-xs font-semibold text-white disabled:opacity-35">
                Export Selected ZIP
              </button>
              <button type="button" disabled={isBatchDownloading || !selectedSessionIds.length} onClick={() => setSelectedSessionIds([])} className="min-h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300 disabled:opacity-35">
                Clear Selection
              </button>
            </div>
          </section>
        )}

        <SafetyConfirmDialog
          open={consolidatedZipConfirmOpen}
          title="Build consolidated ZIP from ready sources?"
          message={`Range ${clampRangeValue(batchConfig?.start)}–${clampRangeValue(batchConfig?.end)} · Ready ${coverage?.ready || 0}/${coverage?.total || 0} · EN ${compactVoiceLabel(tableDownloadVoiceEn)} · ID ${isGemini ? 'locked' : compactVoiceLabel(tableDownloadVoiceId)}. ProLingo will package exact current-voice recordings from Staging, Folder, and ZIP sources without modifying existing files or generating new audio.`}
          confirmLabel="Build Full ZIP"
          onCancel={() => setConsolidatedZipConfirmOpen(false)}
          onConfirm={() => { setConsolidatedZipConfirmOpen(false); onExportCurrentZip?.(); }}
        />
        <SafetyConfirmDialog
          open={directMp3ConfirmOpen}
          title="Export all ready recordings as MP3?"
          message={`Range ${clampRangeValue(batchConfig?.start)}–${clampRangeValue(batchConfig?.end)} · Ready ${coverage?.ready || 0}/${coverage?.total || 0} · EN ${compactVoiceLabel(tableDownloadVoiceEn)} · ID ${isGemini ? 'locked' : compactVoiceLabel(tableDownloadVoiceId)}. Ready recordings will dispatch in browser download waves of up to ${directMp3Limit} files. Missing parts are skipped and never generated.`}
          confirmLabel={`Export ${coverage?.ready || 0} MP3`}
          onCancel={() => setDirectMp3ConfirmOpen(false)}
          onConfirm={() => { setDirectMp3ConfirmOpen(false); onExportCurrentMp3?.(); }}
        />
        <SafetyConfirmDialog
          open={!isStructuredTextBatch && mode === 'table' && redownloadConfirmOpen}
          title="Regenerate selected audio slots?"
          message={`Range ${clampRangeValue(batchConfig?.start)}–${clampRangeValue(batchConfig?.end)} will regenerate ${coverage?.total || 0} selected audio slot(s) into a new batch. External Folder and ZIP files are never overwritten or deleted.`}
          confirmLabel="Regenerate"
          onCancel={() => setRedownloadConfirmOpen(false)}
          onConfirm={() => { setRedownloadConfirmOpen(false); runBatchDownload?.({ missingOnly: false }); }}
        />
        <SafetyConfirmDialog
          open={sessionConfirm?.type === 'release'}
          title="Release staged audio for this batch?"
          message="Releases only recordings owned by this batch session. Shared, unverified, and protected recordings stay in staging. Confirm you have saved the files you need."
          confirmLabel="Release Staging"
          onCancel={() => setSessionConfirm(null)}
          onConfirm={() => { const id = sessionConfirm?.id; setSessionConfirm(null); onClearBatchStaging?.(id); }}
        />
        <SafetyConfirmDialog
          open={sessionConfirm?.type === 'delete'}
          title="Remove batch history entry?"
          message="Removes only this history entry. Staged audio binaries remain stored safely so ready recordings are not lost."
          confirmLabel="Remove History"
          onCancel={() => setSessionConfirm(null)}
          onConfirm={() => { const id = sessionConfirm?.id; setSessionConfirm(null); setSelectedSessionIds(prev => prev.filter(value => value !== id)); onDeleteBatchHistory?.(id); }}
        />
        <SafetyConfirmDialog
          open={clearAllStagingConfirmOpen}
          title="Release standalone Table recordings?"
          message="Only standalone generated recordings without active Batch references will be released. External files and unverified legacy recordings stay intact."
          confirmLabel="Release Standalone"
          onCancel={() => setClearAllStagingConfirmOpen(false)}
          onConfirm={() => { setClearAllStagingConfirmOpen(false); onClearAllStaging?.(); }}
        />
      </div>
    </div>
  );
};

export default BatchPopup;

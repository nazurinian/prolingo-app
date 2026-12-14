import React from 'react';
import { X, CheckSquare, Square, XCircle, Loader2, Lock, FileArchive, Music, Trash2, Database, History, HardDrive } from 'lucide-react';
import { SafetyConfirmDialog } from '../modals/ConfirmDialog';
import { clampBatchRangeNumber, resolveBatchRangeConfig } from '../../domain/audio/batchRangeDomain.js';
import { resolveTableBatchUnavailableVoices } from '../../domain/audio/audioDownloadCoverageDomain.js';
import { getTableBatchTelemetrySnapshot, subscribeTableBatchTelemetry } from '../../services/audio/audioBatchTelemetryService.js';
import { EdgeVoiceOptgroups } from '../common/GroupedVoiceSelect';
import { initialEdgeVoices } from '../../constants/voiceConstants';
import { formatEdgeVoiceLabel } from '../../domain/audio/voicePresentationDomain';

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
  const books = [...new Set(specs.map(spec => String(spec?.bookId || '').trim()).filter(Boolean))];
  const voices = [...new Set(specs.map(spec => compactVoiceLabel(spec?.voiceId || spec?.requiredVoiceId)).filter(value => value && value !== '—'))];
  const parts = [...new Set(specs.map(spec => String(spec?.part || '').trim().toUpperCase()).filter(Boolean))];
  return {
    book: books.length === 1 ? books[0] : books.length > 1 ? `${books[0]} +${books.length - 1}` : 'Current book',
    voice: voices.length === 1 ? voices[0] : voices.length > 1 ? voices.join(' + ') : '—',
    parts: parts.length <= 3 ? parts.join(', ') : `${parts.slice(0, 3).join(', ')} +${parts.length - 3}`
  };
};

const ToggleRow = ({ checked, disabled = false, onClick, children, tone = 'indigo' }) => {
  const activeClass = tone === 'amber'
    ? 'text-amber-600 dark:text-amber-400'
    : tone === 'violet'
      ? 'text-violet-600 dark:text-violet-400'
      : 'text-indigo-600 dark:text-indigo-400';
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`flex min-w-0 items-center gap-1.5 text-left text-[11px] font-semibold ${checked ? activeClass : 'text-slate-400 dark:text-slate-500'} ${disabled ? 'cursor-not-allowed opacity-40' : 'hover:opacity-80'}`}
    >
      {disabled ? <Lock className="h-3.5 w-3.5 flex-shrink-0"/> : checked ? <CheckSquare className="h-4 w-4 flex-shrink-0"/> : <Square className="h-4 w-4 flex-shrink-0"/>}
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
  handleBatchRangeBlur,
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
  const panelClass = inline
    ? 'w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden flex flex-col animate-in fade-in duration-150'
    : 'absolute top-full left-0 mt-2 w-64 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-2xl rounded-xl z-[100] overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-200';

  return (
    <div ref={batchPanelRef} className={panelClass}>
      <div className="bg-slate-800 text-white px-3 py-2 text-xs font-bold flex items-center justify-between gap-2">
        <span>Batch Download ({isStructuredTextBatch ? 'Structured Text' : mode})</span>
        <span className={`ml-auto rounded-full px-2 py-0.5 text-[8px] font-black uppercase ${isGemini ? 'bg-purple-500/25 text-purple-100' : 'bg-teal-500/25 text-teal-100'}`}>{isStructuredTextBatch ? 'Edge Download Profile' : isGemini ? 'Gemini • EN only' : 'Edge • EN + IDN'}</span>
        {showClose && <button type="button" onClick={() => setIsBatchOpen(false)} className="rounded p-1 hover:bg-white/10" aria-label="Close batch"><X className="w-3.5 h-3.5"/></button>}
      </div>

      <div className="p-3 space-y-3">
        {isStructuredTextBatch ? (
          <>
            <div className="grid gap-2">
              <label className="text-[9px] font-bold text-slate-500">Global Edge EN download
                <select disabled={structuredTextBatch?.running} value={structuredTextBatch?.preferences?.edgeTextVoiceId || ''} onChange={e => structuredTextBatch?.onPreferencesChange?.({ edgeTextVoiceId: e.target.value })} className="mt-1 w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 text-xs dark:text-white">
                  {structuredTextBatch?.preferences?.edgeTextVoiceId && !(structuredTextBatch?.voices || []).some(v => v.id === structuredTextBatch.preferences.edgeTextVoiceId) && <option value={structuredTextBatch.preferences.edgeTextVoiceId} disabled>Unavailable · {structuredTextBatch.preferences.edgeTextVoiceId}</option>}
                  <EdgeVoiceOptgroups voices={structuredTextBatch?.voices} context="main" />
                </select>
              </label>
              <label className="text-[9px] font-bold text-slate-500">Global Edge ID / Meaning download
                <select disabled={structuredTextBatch?.running} value={structuredTextBatch?.preferences?.edgeMeaningVoiceId || ''} onChange={e => structuredTextBatch?.onPreferencesChange?.({ edgeMeaningVoiceId: e.target.value })} className="mt-1 w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 text-xs dark:text-white">
                  {structuredTextBatch?.preferences?.edgeMeaningVoiceId && !(structuredTextBatch?.voices || []).some(v => v.id === structuredTextBatch.preferences.edgeMeaningVoiceId) && <option value={structuredTextBatch.preferences.edgeMeaningVoiceId} disabled>Unavailable · {structuredTextBatch.preferences.edgeMeaningVoiceId}</option>}
                  <EdgeVoiceOptgroups voices={structuredTextBatch?.voices} context="meaning" />
                </select>
              </label>
            </div>
            <div className="flex gap-3 rounded-lg border border-slate-100 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/30 p-2.5">
              <ToggleRow checked={structuredTextBatch?.preferences?.generateText !== false} disabled={structuredTextBatch?.running} onClick={() => structuredTextBatch?.onPreferencesChange?.({ generateText: structuredTextBatch?.preferences?.generateText === false })}>EN</ToggleRow>
              <ToggleRow checked={structuredTextBatch?.preferences?.generateMeaning !== false} disabled={structuredTextBatch?.running} onClick={() => structuredTextBatch?.onPreferencesChange?.({ generateMeaning: structuredTextBatch?.preferences?.generateMeaning === false })} tone="amber">ID</ToggleRow>
            </div>
            <div className="rounded-lg border border-violet-100 dark:border-violet-900 bg-violet-50/50 dark:bg-violet-950/15 p-2.5 text-[9px]" data-audio-coverage-summary="text">
              <div className="flex justify-between font-black text-violet-700 dark:text-violet-300"><span>Audio Coverage</span><span>{coverage?.covered || 0}/{coverage?.total || 0}</span></div>
              <div className="mt-1 grid grid-cols-2 gap-1 text-slate-500 dark:text-slate-400">
                <span>Ready: {coverage?.ready || 0}</span><span>Exported history*: {coverage?.downloaded || 0}</span>
                <span>Other voice: {coverage?.otherVoice || 0}</span><span>Stale: {coverage?.stale || 0}</span>
                <span>Missing: {coverage?.missing || 0}</span><span className="font-black text-amber-600 dark:text-amber-300">Need: {coverage?.needDownload || 0}</span>
              </div>
              <p className="mt-1.5 text-[8px] text-slate-400">Downloaded* = delivery history; reconnect/scan local files to verify them.</p>
            </div>
            {structuredTextBatch?.running ? <button type="button" onClick={structuredTextBatch?.cancel} className="w-full rounded bg-red-500 py-2 text-xs font-bold text-white"><Loader2 className="mr-1 inline h-3 w-3 animate-spin"/>{structuredTextBatch?.statusText || 'STOP BATCH'}</button> : <>
              <button type="button" disabled={!(coverage?.needDownload || 0)} onClick={structuredTextBatch?.downloadMissing} className="w-full rounded bg-indigo-600 py-2 text-xs font-bold text-white disabled:opacity-35"><DownloadCloudIcon className="mr-1 inline h-3 w-3"/>DOWNLOAD MISSING ({coverage?.needDownload || 0})</button>
              <button type="button" disabled={!(coverage?.total || 0)} onClick={structuredTextBatch?.redownloadAll} className="w-full rounded border border-slate-200 dark:border-slate-700 py-2 text-[10px] font-bold text-slate-600 dark:text-slate-300 disabled:opacity-35">REDOWNLOAD ALL ({coverage?.total || 0})</button>
            </>}
          </>
        ) : mode === 'table' ? (
          <>
            <div className="rounded-lg border border-cyan-100 dark:border-cyan-900 bg-cyan-50/50 dark:bg-cyan-950/15 px-2.5 py-2 text-[9px]">
              <div className="font-black uppercase tracking-wide text-cyan-700 dark:text-cyan-300">Current download voices</div>
              <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-slate-500 dark:text-slate-400">
                <span><strong className="text-slate-700 dark:text-slate-200">EN:</strong> {compactVoiceLabel(tableDownloadVoiceEn)}</span>
                <span><strong className="text-slate-700 dark:text-slate-200">ID:</strong> {isGemini ? 'locked' : compactVoiceLabel(tableDownloadVoiceId)}</span>
              </div>
              <p className="mt-1 text-[8px] text-slate-400">Changing the System download voice recalculates Ready/Missing for that voice; older voice variants remain stored.</p>
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-2 rounded-lg border border-slate-100 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/30 p-2.5">
              <ToggleRow checked={batchConfig.doWord} disabled={isBatchDownloading} onClick={() => setBatchConfig(p => ({ ...p, doWord: !p.doWord }))}>Word EN</ToggleRow>
              <ToggleRow checked={batchConfig.doWordTranslation} disabled={isBatchDownloading || isGemini} onClick={() => setBatchConfig(p => ({ ...p, doWordTranslation: !p.doWordTranslation }))} tone="amber">Word IDN</ToggleRow>
              <ToggleRow checked={batchConfig.doSentence} disabled={isBatchDownloading} onClick={() => setBatchConfig(p => ({ ...p, doSentence: !p.doSentence }))}>Sentence EN</ToggleRow>
              <ToggleRow checked={batchConfig.doMeaning} disabled={isBatchDownloading || isGemini} onClick={() => setBatchConfig(p => ({ ...p, doMeaning: !p.doMeaning }))} tone="amber">Meaning IDN</ToggleRow>
            </div>

            {advancedDatasetStats.hasAdvanced && (
              <div className="rounded-lg border border-violet-100 dark:border-violet-900 bg-violet-50/40 dark:bg-violet-950/10 p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[9px] font-black uppercase tracking-wider text-violet-600 dark:text-violet-300">Expressions</span>
                  <div className="flex items-center gap-1.5 text-[9px] font-bold">
                    <button type="button" disabled={isBatchDownloading} onClick={() => setAllExpressions(setBatchConfig, 'en', !expEn.every(Boolean))} className="rounded border border-violet-200 dark:border-violet-800 px-1.5 py-0.5 text-violet-600 dark:text-violet-300 disabled:opacity-40">{expEn.every(Boolean) ? 'EN none' : 'EN all'}</button>
                    <button type="button" disabled={isBatchDownloading || isGemini} onClick={() => setAllExpressions(setBatchConfig, 'idn', !expIdn.every(Boolean))} className="rounded border border-amber-200 dark:border-amber-800 px-1.5 py-0.5 text-amber-600 dark:text-amber-300 disabled:opacity-40">{isGemini ? 'IDN locked' : expIdn.every(Boolean) ? 'IDN none' : 'IDN all'}</button>
                  </div>
                </div>
                <div className="grid grid-cols-[1fr_1fr] gap-x-3 gap-y-1.5">
                  {[0, 1, 2, 3, 4].map(index => (
                    <React.Fragment key={index}>
                      <ToggleRow checked={expEn[index]} disabled={isBatchDownloading} onClick={() => toggleExpression(setBatchConfig, 'en', index)} tone="violet">EXP{index + 1} EN</ToggleRow>
                      <ToggleRow checked={expIdn[index]} disabled={isBatchDownloading || isGemini} onClick={() => toggleExpression(setBatchConfig, 'idn', index)} tone="amber">EXP{index + 1} IDN</ToggleRow>
                    </React.Fragment>
                  ))}
                </div>
                {isGemini && <p className="text-[9px] leading-relaxed text-purple-500 dark:text-purple-300">Gemini hanya menghasilkan audio English. Semua field IDN dikunci dan tidak ikut batch.</p>}
              </div>
            )}
          </>
        ) : (
          <div className="text-xs text-slate-400 italic">Legacy Text batch.</div>
        )}

        {!isStructuredTextBatch && mode === 'table' && liveBatchTelemetry?.sessionId && <div className="rounded-lg border border-cyan-100 dark:border-cyan-900 bg-cyan-50/60 dark:bg-cyan-950/15 p-2.5 text-[9px]" data-live-batch-telemetry="table">
          <div className="flex items-center justify-between gap-2 font-black text-cyan-700 dark:text-cyan-300"><span>Live Batch • {String(liveBatchTelemetry.status || 'idle').replaceAll('-', ' ')}</span><span>{liveBatchTelemetry.processed || 0}/{liveBatchTelemetry.total || 0}</span></div>
          <div className="mt-1 grid grid-cols-2 gap-1 text-slate-500 dark:text-slate-400"><span>Ready est.: {liveBatchTelemetry.readyEstimate || 0}</span><span>Need est.: {liveBatchTelemetry.missingEstimate || 0}</span><span>Generated: {liveBatchTelemetry.generated || 0}</span><span>Skipped Ready: {liveBatchTelemetry.skippedReady || 0}</span><span>Failed: {liveBatchTelemetry.failed || 0}</span><span>Remaining: {liveBatchTelemetry.remaining || 0}</span></div>
          <p className="mt-1 text-[8px] text-cyan-600/80 dark:text-cyan-300/80">Cancelled {liveBatchTelemetry.cancelled || 0} / Pending {liveBatchTelemetry.unstarted || 0} / In flight {liveBatchTelemetry.inFlight || 0} / ZIP {liveBatchTelemetry.packaging/.status || 'idle'}</p>
        </div>}

        {!isStructuredTextBatch && mode === 'table' && <div className="rounded-lg border border-indigo-100 dark:border-indigo-900 bg-indigo-50/50 dark:bg-indigo-950/15 p-2.5 text-[9px]" data-audio-coverage-summary="table">
          <div className="flex justify-between font-black text-indigo-700 dark:text-indigo-300"><span>Audio Coverage</span><span>{coverage?.covered || 0}/{coverage?.total || 0}</span></div>
          <div className="mt-1 grid grid-cols-2 gap-1 text-slate-500 dark:text-slate-400"><span>Ready: {coverage?.ready || 0}</span><span>Exported history*: {coverage?.downloaded || 0}</span><span>Other voice: {coverage?.otherVoice || 0}</span><span>Missing: {coverage?.missing || 0}</span></div>
          <p className="mt-1 font-black text-amber-600 dark:text-amber-300">Need source/current voice: {coverage?.needDownload || 0}</p>
        </div>}

        {!isStructuredTextBatch && <div className="flex gap-2 items-center text-xs">
          <span className="text-slate-500">Range:</span>
          <input
            type="number"
            className="w-14 border rounded p-1 dark:bg-slate-700 dark:border-slate-600 dark:text-white"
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
          <span className="dark:text-slate-400">-</span>
          <input
            type="number"
            className="w-14 border rounded p-1 dark:bg-slate-700 dark:border-slate-600 dark:text-white"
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
          {mode === 'table' && <span className="ml-auto text-[9px] font-bold text-slate-400">1–{rangeMax}</span>}
        </div>}

        {!isStructuredTextBatch && mode === 'table' && <div className="rounded-lg border border-emerald-100 dark:border-emerald-900 bg-emerald-50/50 dark:bg-emerald-950/15 p-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <ToggleRow checked={batchConfig?.autoExportZip !== false} disabled={isBatchDownloading} onClick={() => setBatchConfig(prev => ({ ...prev, autoExportZip: prev?.autoExportZip === false }))}>Auto Export ZIP</ToggleRow>
            <span className="text-[8px] font-bold text-slate-400">Dataset staged {stagingSummary?.count || 0} • {formatBytes(stagingSummary?.bytes || 0)}</span>
          </div>
          <p className="text-[8px] leading-relaxed text-slate-400">OFF = hasil batch tetap di IndexedDB untuk testing. Jika storage pressure terjadi, batch berhenti aman; ON dapat safety-export range aktif lalu melepas binary yang sudah diexport.</p>
          <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-100 dark:border-emerald-900 bg-white/65 dark:bg-slate-900/30 px-2 py-2 text-[8px]">
            <span className="min-w-0 text-slate-500 dark:text-slate-400"><HardDrive className="mr-1 inline h-3 w-3"/>All Table: <strong>{allStagingSummary?.count || 0}</strong> • {formatBytes(allStagingSummary?.bytes || 0)}</span>
            <button type="button" disabled={isBatchDownloading || !onClearAllStaging || !(allStagingSummary?.count > 0)} onClick={() => setClearAllStagingConfirmOpen(true)} className="shrink-0 rounded border border-rose-200 dark:border-rose-900 px-2 py-1 font-black text-rose-700 dark:text-rose-300 disabled:opacity-35">CLEAR STAGING</button>
          </div>
          <button type="button" disabled={isBatchDownloading || !onExportCurrentMp3 || !(coverage?.ready > 0)} onClick={() => setDirectMp3ConfirmOpen(true)} className="w-full rounded border border-emerald-200 dark:border-emerald-800 py-2 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 disabled:opacity-35"><Music className="mr-1 inline h-3 w-3"/>EXPORT READY MP3 • {coverage?.ready || 0} available</button>
          <p className="text-[8px] leading-relaxed text-slate-400">Uses the current Batch range, selected audio types, and active download voices. All Ready files are exported; browser downloads are throttled in waves of max {directMp3Limit}.</p>
          <button type="button" disabled={isBatchDownloading || !onExportCurrentZip || !(coverage?.total > 0) || coverage?.ready !== coverage?.total} onClick={() => setConsolidatedZipConfirmOpen(true)} className="w-full rounded border border-sky-200 dark:border-sky-800 py-2 text-[10px] font-bold text-sky-700 dark:text-sky-300 disabled:opacity-35"><FileArchive className="mr-1 inline h-3 w-3"/>{coverage?.ready === coverage?.total && coverage?.total > 0 ? `BUILD CONSOLIDATED ZIP • ${coverage.ready}/${coverage.total} Ready` : `FULL ZIP PENDING • ${coverage?.needDownload || 0} need source`}</button>
          <p className="text-[8px] leading-relaxed text-slate-400">Only exact generated recordings qualify. Attached files remain available for playback. Full export unlocks only when every selected slot is truly Ready now.</p>
        </div>}

        {!isStructuredTextBatch && hasTableUnavailableVoice && (
          <div className="rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-2 text-[9px] font-bold text-amber-800 dark:text-amber-200" role="alert" data-table-batch-unavailable-warning="true">
            Unavailable Edge voice selected ({tableUnavailableVoices.map(id => formatEdgeVoiceLabel(id, { edgeVoices })).join(', ')}). {hasTableMissingUnavailableVoice ? 'Switch to an available voice before downloading (no silent substitution).' : 'Download Missing does not require this voice; switch before re-downloading Ready slots.'}
          </div>
        )}

        {!isStructuredTextBatch && <button
          type="button"
          disabled={!isBatchDownloading && (hasTableMissingUnavailableVoice || !(coverage?.needDownload || 0))}
          onClick={isBatchDownloading ? runBatchDownload : () => runBatchDownload?.({ missingOnly: true })}
          className={`w-full py-2 rounded text-xs font-bold flex items-center justify-center gap-2 text-white transition-colors
            ${isBatchStopping ? 'bg-slate-300 text-slate-500 cursor-not-allowed' : ''}
            ${isBatchDownloading && !isBatchStopping ? 'bg-red-500 hover:bg-red-600' : ''}
            ${!isBatchDownloading && !isBatchStopping && !hasTableMissingUnavailableVoice && (coverage?.needDownload || 0) ? 'bg-indigo-600 hover:bg-indigo-700' : ''}
            ${!isBatchDownloading && (hasTableMissingUnavailableVoice || !(coverage?.needDownload || 0)) ? 'bg-slate-300 dark:bg-slate-700 text-slate-500 cursor-not-allowed opacity-60' : ''}
          `}
        >
          {isBatchDownloading ? (
            <>
              {isBatchStopping ? <XCircle className="w-3 h-3"/> : <Loader2 className="w-3 h-3 animate-spin"/>}
              {isBatchStopping ? 'Stopping...' : (batchStatusText || 'STOP BATCH')}
            </>
          ) : (
            <><DownloadCloudIcon className="w-3 h-3"/>DOWNLOAD MISSING ({coverage?.needDownload ?? '—'})</>
          )}
        </button>}
        {!isStructuredTextBatch && mode === 'table' && !isBatchDownloading && <button type="button" disabled={hasTableRedownloadUnavailableVoice || !(coverage?.total || 0)} onClick={() => setRedownloadConfirmOpen(true)} className="w-full rounded border border-slate-200 dark:border-slate-700 py-2 text-[10px] font-bold text-slate-600 dark:text-slate-300 disabled:opacity-35">REDOWNLOAD SELECTED ({coverage?.total || 0})</button>}

        {!isStructuredTextBatch && mode === 'table' && <button type="button" onClick={() => setLibraryOpen(prev => !prev)} className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/40 px-3 py-2.5 flex items-center justify-between gap-3 text-left hover:border-indigo-300 dark:hover:border-indigo-700">
          <span className="min-w-0"><span className="block text-[10px] font-black text-slate-700 dark:text-slate-200"><History className="mr-1 inline h-3.5 w-3.5"/>Batch Library</span><span className="mt-0.5 block text-[8px] text-slate-400">History, re-export, merge selection, release staged binary.</span></span>
          <span className="flex shrink-0 items-center gap-1"><span className="rounded-full bg-indigo-600 px-2 py-0.5 text-[9px] font-black text-white">{batchSessions?.length || 0}</span><span className="text-[9px] font-black text-slate-400">{libraryOpen ? 'HIDE' : 'SHOW'}</span></span>
        </button>}

        {!isStructuredTextBatch && mode === 'table' && libraryOpen && <section className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/25">
              <header className="flex items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-700 px-3 py-2.5"><div><div className="text-[10px] font-black text-slate-800 dark:text-white"><Database className="mr-1 inline h-3.5 w-3.5"/>Batch Library</div><div className="text-[8px] text-slate-400">Shows up to ~3 sessions before scrolling • current book</div></div></header>
              <div className="max-h-[300px] overflow-y-auto custom-scrollbar">
                {(batchSessions || []).length ? (batchSessions || []).map(session => {
                  const audioIds = Array.isArray(session?.audioIds) ? session.audioIds : [];
                  const available = audioIds.filter(id => activeStagingById.has(id));
                  const bytes = available.reduce((sum, id) => sum + Number(activeStagingById.get(id)?.size || 0), 0);
                  const availability = batchAvailabilityById?.[session.id] || null;
                  const selected = selectedSessionIds.includes(session.id);
                  const summary = summarizeSessionSpecs(session);
                  const readyCount = Number(availability?.ready || 0);
                  return <div key={session.id} className="border-b border-slate-100 dark:border-slate-700 px-3 py-3 text-[9px] last:border-b-0">
                    <div className="flex items-start gap-2">
                      <button type="button" disabled={isBatchDownloading} onClick={() => toggleSessionSelection(session.id)} className="mt-0.5 text-indigo-600 disabled:opacity-40">{selected ? <CheckSquare className="h-4 w-4"/> : <Square className="h-4 w-4"/>}</button>
                      <div className="min-w-0 flex-1"><div className="truncate font-black text-slate-700 dark:text-slate-200">{summary.book} • {sessionRangeLabel(session)} • {summary.voice}</div><div className="mt-0.5 truncate text-[8px] font-bold text-indigo-500 dark:text-indigo-300">{summary.parts || 'Audio selection'}</div><div className="mt-1 text-slate-400">Ready {readyCount}/{availability?.total ?? audioIds.length ?? session.requestedCount ?? 0} • Staged {availability?.staged ?? available.length} • External {availability?.external ?? 0} • Unavailable {availability?.unavailable ?? 0} • {formatBytes(bytes)} • Failed {session.failedCount || 0} • Exported ZIP* {session.exportedZipCount || session.manualZipExportCount || 0}</div></div>
                    </div>
                    {session.outcomes && <div className="flex gap-3">
                      {session.failedCount > 0 && <button type="button" disabled={isBatchDownloading}
                        onClick={() => runBatchDownload({ retry: { session, kind: 'failed' } })}>Retry failed</button>}
                      {session.outcomes.some(row => ['unstarted', 'cancelled', 'inFlight'].includes(row.state)) &&
                        <button type="button" disabled={isBatchDownloading}
                          onClick={() => runBatchDownload({ retry: { session, kind: 'remaining' } })}>Continue remaining</button>}
                    </div>}
                    <div className="mt-2 grid grid-cols-3 gap-1.5"><button type="button" disabled={isBatchDownloading || !readyCount} onClick={() => onExportBatchSessions?.([session.id])} className="rounded border border-indigo-200 dark:border-indigo-800 px-1 py-2 font-bold text-indigo-700 dark:text-indigo-300 disabled:opacity-30"><FileArchive className="mr-0.5 inline h-3 w-3"/>ZIP</button><button type="button" disabled={isBatchDownloading || !available.length} onClick={() => setSessionConfirm({ type: 'release', id: session.id, available: available.length })} className="rounded border border-amber-200 dark:border-amber-800 px-1 py-2 font-bold text-amber-700 dark:text-amber-300 disabled:opacity-30">Release</button><button type="button" disabled={isBatchDownloading} onClick={() => setSessionConfirm({ type: 'delete', id: session.id })} className="rounded border border-rose-200 dark:border-rose-900 px-1 py-2 font-bold text-rose-700 dark:text-rose-300 disabled:opacity-30"><Trash2 className="mr-0.5 inline h-3 w-3"/>History</button></div>
                  </div>;
                }) : <div className="px-4 py-8 text-center text-[10px] italic text-slate-400">No batch session yet.</div>}
              </div>
              <div className="grid grid-cols-2 gap-2 border-t border-slate-100 dark:border-slate-700 p-3"><button type="button" disabled={isBatchDownloading || !selectedSessionIds.length || !selectedSessionReadyCount} onClick={() => onExportBatchSessions?.(selectedSessionIds)} className="rounded bg-indigo-600 py-2 text-[9px] font-black text-white disabled:opacity-35">EXPORT SELECTED ZIP</button><button type="button" disabled={isBatchDownloading || !selectedSessionIds.length} onClick={() => setSelectedSessionIds([])} className="rounded border border-slate-200 dark:border-slate-700 py-2 text-[9px] font-bold text-slate-500 dark:text-slate-300 disabled:opacity-35">CLEAR SELECT</button></div>
            </section>
        }

        <SafetyConfirmDialog
          open={consolidatedZipConfirmOpen}
          title="Build consolidated ZIP from all Ready sources?"
          message={`Range ${clampRangeValue(batchConfig?.start)}–${clampRangeValue(batchConfig?.end)} • Ready ${coverage?.ready || 0}/${coverage?.total || 0} • EN ${compactVoiceLabel(tableDownloadVoiceEn)} • ID ${isGemini ? 'locked' : compactVoiceLabel(tableDownloadVoiceId)}. ProLingo will read the exact current-voice binaries from Staging, Folder, and mounted ZIP sources, then build fresh complete ZIP group(s). Existing ZIP files are not modified and no TTS is generated.`}
          confirmLabel="Build Full ZIP"
          onCancel={() => setConsolidatedZipConfirmOpen(false)}
          onConfirm={() => { setConsolidatedZipConfirmOpen(false); onExportCurrentZip?.(); }}
        />
        <SafetyConfirmDialog
          open={directMp3ConfirmOpen}
          title="Export all Ready audio as direct MP3?"
          message={`Range ${clampRangeValue(batchConfig?.start)}–${clampRangeValue(batchConfig?.end)} • Ready ${coverage?.ready || 0}/${coverage?.total || 0} • EN ${compactVoiceLabel(tableDownloadVoiceEn)} • ID ${isGemini ? 'locked' : compactVoiceLabel(tableDownloadVoiceId)}. Semua audio Ready pada jenis yang dipilih akan di-download langsung dalam gelombang maksimal ${directMp3Limit} file. Missing audio dilewati dan tidak akan di-generate.`}
          confirmLabel={`Export ${coverage?.ready || 0} MP3`}
          onCancel={() => setDirectMp3ConfirmOpen(false)}
          onConfirm={() => { setDirectMp3ConfirmOpen(false); onExportCurrentMp3?.(); }}
        />
        <SafetyConfirmDialog
          open={!isStructuredTextBatch && mode === 'table' && redownloadConfirmOpen}
          title="Redownload selected audio?"
          message={`Range ${clampRangeValue(batchConfig?.start)}–${clampRangeValue(batchConfig?.end)} akan dibuat ulang untuk ${coverage?.total || 0} slot audio yang dipilih. File lama di folder/ZIP tidak dihapus; hasil baru dikirim sebagai batch baru.`}
          confirmLabel="Redownload"
          onCancel={() => setRedownloadConfirmOpen(false)}
          onConfirm={() => { setRedownloadConfirmOpen(false); runBatchDownload?.({ missingOnly: false }); }}
        />
        <SafetyConfirmDialog
          open={sessionConfirm?.type === 'release'}
          title="Release staged audio for this batch?"
          message={`Menghapus ${sessionConfirm?.available || 0} binary audio yang masih Staged dari IndexedDB untuk session ini. Metadata Batch/Export tetap disimpan; Folder/ZIP dan file download tidak dihapus.`}
          confirmLabel="Release Staging"
          onCancel={() => setSessionConfirm(null)}
          onConfirm={() => { const id = sessionConfirm?.id; setSessionConfirm(null); onClearBatchStaging?.(id); }}
        />
        <SafetyConfirmDialog
          open={sessionConfirm?.type === 'delete'}
          title="Delete Batch history?"
          message="Hanya catatan Batch Session ini yang dihapus. Binary Staging tidak ikut dihapus supaya audio yang masih Ready tidak hilang tanpa sengaja."
          confirmLabel="Delete History"
          onCancel={() => setSessionConfirm(null)}
          onConfirm={() => { const id = sessionConfirm?.id; setSessionConfirm(null); setSelectedSessionIds(prev => prev.filter(value => value !== id)); onDeleteBatchHistory?.(id); }}
        />
        <SafetyConfirmDialog
          open={clearAllStagingConfirmOpen}
          title="Release standalone Table recordings?"
          message="All datasets. Only standalone generated recordings without Batch references will be released. External files and unverified audio are preserved."
          confirmLabel="Clear Staging"
          onCancel={() => setClearAllStagingConfirmOpen(false)}
          onConfirm={() => { setClearAllStagingConfirmOpen(false); onClearAllStaging?.(); }}
        />
      </div>
    </div>
  );
};

export default BatchPopup;

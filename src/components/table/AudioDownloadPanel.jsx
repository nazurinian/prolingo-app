import { getTableBatchTelemetrySnapshot, subscribeTableBatchTelemetry, tableJobLabel } from '../../services/audio/audioBatchTelemetryService.js';
import { spokenKey } from '../../domain/audio/tableRecording.js';
import React from 'react';
import { createPortal } from 'react-dom';
import { Download, FileArchive, FileAudio, Loader2, Lock, RefreshCw, Trash2, X } from 'lucide-react';
import { getAdvancedExpressionPairs, getItemPartText, isIndonesianAudioPart } from '../../utils/audioUtils';
import { capitalizeDisplayText } from '../../utils/displayTextUtils';
import { SafetyConfirmDialog } from '../modals/ConfirmDialog';
import { SHARED_CONTROL_TOKENS } from '../text/presentation/sharedDesignTokens.js';
import { OVERLAY_SOURCES, announcePresentationOverlayOpen } from '../text/presentation/sharedOverlayCoordinator.js';

const formatJobStatusLabel = status => {
  const clean = String(status || 'idle').trim();
  if (clean === 'running') return 'Generating';
  if (clean === 'running-storage') return 'Saving locally';
  if (clean === 'running-packaging') return 'Packaging ZIP';
  if (clean === 'completed-with-issues' || clean === 'partial') return 'Completed with issues';
  if (clean === 'cancelled' || clean === 'stopped') return 'Stopped';
  if (clean === 'completed') return 'Completed';
  return clean.replaceAll('-', ' ');
};

const resolveJobCardTone = (status, failed, cancelled) => {
  const s = String(status || 'idle');
  if (s.startsWith('running')) {
    return {
      card: 'border-indigo-200/90 dark:border-indigo-800/80 bg-indigo-50/55 dark:bg-indigo-950/25',
      title: 'text-indigo-900 dark:text-indigo-100',
      pct: 'text-indigo-700 dark:text-indigo-200',
      track: 'bg-indigo-100 dark:bg-slate-800',
      bar: 'bg-indigo-600 dark:bg-indigo-400'
    };
  }
  if (failed > 0 || cancelled > 0 || s === 'failed' || s === 'cancelled' || s === 'stopped' || s === 'interrupted' || s === 'partial' || s === 'completed-with-issues') {
    return {
      card: 'border-amber-200/90 dark:border-amber-800/80 bg-amber-50/55 dark:bg-amber-950/25',
      title: 'text-amber-900 dark:text-amber-100',
      pct: 'text-amber-700 dark:text-amber-200',
      track: 'bg-amber-100 dark:bg-slate-800',
      bar: 'bg-amber-500 dark:bg-amber-400'
    };
  }
  return {
    card: 'border-emerald-200/90 dark:border-emerald-800/80 bg-emerald-50/55 dark:bg-emerald-950/25',
    title: 'text-emerald-900 dark:text-emerald-100',
    pct: 'text-emerald-700 dark:text-emerald-200',
    track: 'bg-emerald-100 dark:bg-slate-800',
    bar: 'bg-emerald-600 dark:bg-emerald-400'
  };
};

const SOURCE_LABEL = Object.freeze({
  staging: 'IndexedDB Staging',
  folder: 'Audio Folder',
  zip: 'Audio ZIP',
  generated: 'Runtime generated',
  legacy: 'Legacy local'
});

const parseActionState = value => Object.fromEntries(String(value || '').split('|').filter(Boolean).map(entry => {
  const [part, sourceType, mp3, zip, voiceId] = entry.split(':');
  return [part, { sourceType, mp3Exported: mp3 === '1', zipExported: zip === '1', voiceId: voiceId || null }];
}));

const playbackKeyForAudioPart = part => {
  if (part === 'word') return 'word_en';
  if (part === 'word_idn') return 'word_idn';
  if (part === 'sentence') return 'sentence_en';
  if (part === 'meaning') return 'sentence_idn';
  return part;
};

const compactVoiceLabel = value => {
  const raw = String(value || '').trim();
  if (!raw) return '—';
  const tail = raw.split('-').pop() || raw;
  return tail.replace(/Neural$/i, '').replace(/Multilingual$/i, '') || raw;
};

const AudioCellButton = ({ item, part, loaded, generatorEngine, isSystemBusy, aiLoadingId, generateAIAudio, onRequestAction, learnEnabled = true }) => {
  const text = String(getItemPartText(item, part) || '').trim();
  const languageLocked = generatorEngine === 'gemini' && isIndonesianAudioPart(part);
  const loading = aiLoadingId === `${item.id}-${part}`;
  const learnOff = /^exp[1-5]_(en|idn)$/i.test(part) && learnEnabled === false;
  const disabled = isSystemBusy || !text || languageLocked;
  const title = languageLocked
    ? 'Gemini generates English audio only'
    : !text
      ? 'No text available for this part'
      : loaded
        ? `${learnOff ? 'Learn playback off · ' : ''}Open export, regenerate, or release actions`
        : `${learnOff ? 'Learn playback off · ' : ''}Generate recording locally`;

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={(event) => {
        event.stopPropagation();
        if (loaded) onRequestAction?.(part);
        else generateAIAudio(item, part, { deferBrowserDownload: true });
      }}
      className={`h-10 w-full rounded-xl border flex flex-col items-center justify-center gap-0.5 transition-colors active:scale-[0.98] ${SHARED_CONTROL_TOKENS.focusRing} ${
        languageLocked
          ? 'border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/50 text-slate-400 cursor-not-allowed'
          : loaded
            ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/80 dark:bg-emerald-950/35 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100/70'
            : generatorEngine === 'edge'
              ? 'border-teal-200 dark:border-teal-800 bg-teal-50/75 dark:bg-teal-950/30 text-teal-700 dark:text-teal-300 hover:bg-teal-100/70'
              : 'border-indigo-200 dark:border-indigo-800 bg-indigo-50/75 dark:bg-indigo-950/30 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100/70'
      } ${disabled && !languageLocked ? 'opacity-35 cursor-not-allowed' : ''}`}
      title={title}
      aria-label={title}
    >
      {languageLocked ? <Lock className="h-4 w-4" /> : loading ? <Loader2 className="h-4 w-4 animate-spin" /> : loaded ? <FileAudio className="h-4 w-4" /> : <Download className="h-4 w-4" />}
      {learnOff && <span className="text-[7px] font-bold tracking-wide text-amber-600 dark:text-amber-300">SEQ OFF</span>}
    </button>
  );
};

export default function AudioDownloadPanel(props) {
  return props.open && props.item && typeof document !== 'undefined' ? <OpenAudioDownloadPanel {...props} /> : null;
}

function OpenAudioDownloadPanel({
  onClose,
  item,
  generatorEngine,
  isSystemBusy,
  isBatchDownloading = false,
  aiLoadingId,
  generateAIAudio,
  loadedAudioParts = '',
  audioActionParts = '',
  playbackSequence = [],
  downloadVoiceEn = null,
  downloadVoiceId = null,
  exportAudioMp3 = null,
  exportCardMp3 = null,
  exportCardZip = null,
  removeStagedAudio = null,
  cancelActiveGeneration = null
}) {
  const [actionPart, setActionPart] = React.useState(null);
  const [actionBusy, setActionBusy] = React.useState(null);
  const [bulkBusy, setBulkBusy] = React.useState(false);

  const [cardExportConfirm, setCardExportConfirm] = React.useState(null);
  const [cardExportBusy, setCardExportBusy] = React.useState(null);
  const runOwnedGeneration = generateAIAudio;

  React.useEffect(() => {
    announcePresentationOverlayOpen(OVERLAY_SOURCES.CARD_AUDIO);
  }, []);

  const loadedSet = new Set(String(loadedAudioParts || '').split('|').filter(Boolean));
  const actionState = parseActionState(audioActionParts);
  const selectedState = actionPart ? (actionState[actionPart] || {}) : null;
  const learnEnabledByKey = Object.fromEntries((Array.isArray(playbackSequence) ? playbackSequence : []).map(entry => [String(entry?.key || ''), Boolean(entry?.enabled)]));
  const expressions = getAdvancedExpressionPairs(item).filter(pair => pair.en.trim() || pair.idn.trim());
  const rows = [
    { key: 'word', label: 'Word', enPart: 'word', idnPart: 'word_idn' },
    { key: 'sentence', label: 'Sentence', enPart: 'sentence', idnPart: 'meaning' },
    ...expressions.map(pair => ({ key: `exp${pair.number}`, label: `EXP${pair.number}`, enPart: `exp${pair.number}_en`, idnPart: `exp${pair.number}_idn` }))
  ];
  const engineLabel = generatorEngine === 'edge' ? 'Edge TTS' : 'Gemini';
  const job = React.useSyncExternalStore(subscribeTableBatchTelemetry, getTableBatchTelemetrySnapshot);
  const ownsCard = React.useMemo(() => job.card && job.card.id === item.id &&
    job.card.targets.every(target => spokenKey(item, target.part) === target.speech), [job.card, item]);
  const tableJobActive = isBatchDownloading && job.status.startsWith('running');
  const jobPackagingStatus = job?.packaging?.status || 'idle';
  const showJobPackaging = Boolean(jobPackagingStatus && !['idle', 'not-requested'].includes(jobPackagingStatus));
  const jobTone = resolveJobCardTone(job?.status, Number(job?.failed || 0), Number(job?.cancelled || 0));
  const allParts = rows.flatMap(row => [row.enPart, row.idnPart]).filter(Boolean);
  const readyParts = allParts.filter(part => loadedSet.has(part));
  const exactMissing = allParts.filter(part => {
    const text = String(getItemPartText(item, part) || '').trim();
    const languageLocked = generatorEngine === 'gemini' && isIndonesianAudioPart(part);
    return text && !languageLocked && !loadedSet.has(part);
  });

  const stageableMissingParts = exactMissing.filter(part=>actionState[part]?.sourceType !== 'library');
  const hasLibrary = stageableMissingParts.length < exactMissing.length;

  const runAction = async (key, fn) => {
    if (!fn || actionBusy) return;
    setActionBusy(key);
    try { await fn(); }
    finally { setActionBusy(null); }
  };

  const stageMissingAll = async (targets = stageableMissingParts) => {
    if (bulkBusy || isSystemBusy || !targets.length) return;
    setBulkBusy(true);
    try {
      await generateAIAudio(item, targets);
    } finally { setBulkBusy(false); }
  };

  const stopCardGeneration = () => {
    if (ownsCard && tableJobActive && job.sessionId === getTableBatchTelemetrySnapshot().sessionId) cancelActiveGeneration?.();
  };

  const runCardExport = async type => {
    if (cardExportBusy || isSystemBusy || !readyParts.length) return;
    setCardExportConfirm(null);
    setCardExportBusy(type);
    try {
      if (type === 'zip') await exportCardZip?.(item);
      else await exportCardMp3?.(item);
    } finally {
      setCardExportBusy(null);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[95] pointer-events-none md:flex md:items-center md:justify-center" onClick={(event) => event.stopPropagation()}>
      <button
        type="button"
        aria-label="Close card audio panel"
        onClick={onClose}
        className="pointer-events-auto fixed inset-x-0 top-0 bg-slate-950/50 backdrop-blur-xs"
        style={{ height: '100lvh' }}
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Card Audio"
        className="pointer-events-auto fixed inset-x-0 bottom-0 z-10 w-full rounded-t-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl md:relative md:inset-auto md:w-[520px] md:rounded-2xl overflow-hidden flex flex-col pb-[env(safe-area-inset-bottom,0px)]"
        style={{ maxHeight: 'min(86dvh, 100dvh)' }}
      >
        <header className="flex items-center justify-between gap-3 border-b border-slate-200/80 dark:border-slate-800 px-4 py-3 flex-shrink-0 bg-slate-50/75 dark:bg-slate-950/50">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-slate-900 dark:text-white">
              <Download className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <h3 className="text-sm font-bold">Card Audio</h3>
              <span className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${generatorEngine === 'edge' ? 'bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300' : 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'}`}>
                {engineLabel}
              </span>
              {tableJobActive && (
                <span className="rounded-md bg-amber-100 dark:bg-amber-950/60 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-200">
                  {ownsCard ? 'Running' : tableJobLabel(job) + ' running'}
                </span>
              )}
            </div>
            <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
              {capitalizeDisplayText(item.word || item.text || 'Card')} &middot; Click missing to generate, or ready to export/manage
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {tableJobActive && ownsCard && !bulkBusy && (
              <button type="button" onClick={stopCardGeneration} className="h-8 rounded-lg bg-red-600 hover:bg-red-700 px-2.5 text-[11px] font-semibold text-white">
                Stop job
              </button>
            )}
            <button
              type="button"
              aria-label="Close card audio panel"
              onClick={onClose}
              className={`h-9 w-9 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>
        {ownsCard && job.sessionId && (
          <div className="px-3.5 md:px-4 pt-3 flex-shrink-0" data-card-job={job.sessionId}>
            <div className={`rounded-xl border p-3 space-y-2 text-xs tabular-nums ${jobTone.card}`}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5 min-w-0" role="status">
                  {tableJobActive && <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin text-indigo-600 dark:text-indigo-300 shrink-0" />}
                  <span className={`font-bold ${jobTone.title}`}>
                    {tableJobLabel(job)} &middot; {formatJobStatusLabel(job.status)}
                  </span>
                  {showJobPackaging && (
                    <span className="rounded bg-white/85 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700 dark:text-indigo-300">
                      ZIP: {jobPackagingStatus}
                    </span>
                  )}
                </div>
                <span className={`font-mono text-xs font-bold shrink-0 ${jobTone.pct}`}>
                  {job.total > 0 ? `${job.percent}%` : '—'} ({job.processed}/{job.total})
                </span>
              </div>

              {job.total > 0 && (
                <div
                  role="progressbar"
                  aria-label="Card audio generation progress"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={job.percent}
                  className={`h-2 w-full overflow-hidden rounded-full ${jobTone.track}`}
                >
                  <div
                    className={`h-full rounded-full transition-[width] duration-200 ${jobTone.bar}`}
                    style={{ width: `${job.percent}%` }}
                  />
                </div>
              )}

              {job.currentLabel && (
                <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                  Current target: <span className="font-semibold text-slate-800 dark:text-slate-100">{job.currentLabel}</span>
                </p>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px]">
                <div className="rounded-lg bg-white/85 dark:bg-slate-900/60 px-2 py-1">
                  <span className="text-slate-500 dark:text-slate-400">Generated:</span> <strong className="text-emerald-700 dark:text-emerald-300">{job.generated || 0}</strong>
                </div>
                <div className="rounded-lg bg-white/85 dark:bg-slate-900/60 px-2 py-1">
                  <span className="text-slate-500 dark:text-slate-400">Already ready:</span> <strong className="text-slate-800 dark:text-slate-100">{job.skippedReady || 0}</strong>
                </div>
                <div className="rounded-lg bg-white/85 dark:bg-slate-900/60 px-2 py-1">
                  <span className="text-slate-500 dark:text-slate-400">Failed:</span> <strong className={job.failed ? 'text-rose-600 dark:text-rose-400' : 'text-slate-800 dark:text-slate-100'}>{job.failed || 0}</strong>
                </div>
                <div className="rounded-lg bg-white/85 dark:bg-slate-900/60 px-2 py-1">
                  <span className="text-slate-500 dark:text-slate-400">Remaining:</span> <strong className="text-slate-800 dark:text-slate-100">{job.remaining || 0}</strong>
                </div>
              </div>

              {((job.cancelled || 0) > 0 || (job.inFlight || 0) > 0 || (job.unstarted || 0) > 0) && (
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  Cancelled: {job.cancelled || 0} &middot; Pending: {job.unstarted || 0} &middot; In flight: {job.inFlight || 0}
                </p>
              )}
            </div>
          </div>
        )}

        {!ownsCard && tableJobActive && (
          <div className="px-3.5 md:px-4 pt-3 flex-shrink-0" data-card-other-job={job.sessionId || 'active'}>
            <div role="status" className="rounded-xl border border-amber-200/90 dark:border-amber-800/80 bg-amber-50/65 dark:bg-amber-950/30 px-3 py-2 text-[11px] text-amber-900 dark:text-amber-200 flex items-center gap-2">
              <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin shrink-0 text-amber-600 dark:text-amber-300" />
              <span>
                <strong>{tableJobLabel(job)}</strong> is currently running. This card&apos;s audio generation unlocks when that job finishes or is stopped.
              </span>
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto overscroll-contain custom-scrollbar p-3.5 md:p-4 space-y-3">
          {actionPart && (
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/75 dark:bg-emerald-950/25 p-3 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                    {actionPart.toUpperCase()} &middot; {SOURCE_LABEL[selectedState?.sourceType] || selectedState?.sourceType || 'Local audio'}
                  </div>
                  <div className="mt-0.5 text-[10px] text-slate-600 dark:text-slate-400">
                    {selectedState?.voiceId ? `Voice: ${selectedState.voiceId} · ` : ''}
                    MP3 exported*: {selectedState?.mp3Exported ? 'yes' : 'no'} &middot; ZIP exported*: {selectedState?.zipExported ? 'yes' : 'no'}
                  </div>
                </div>
                <button type="button" aria-label="Close part actions" onClick={() => setActionPart(null)} className="rounded p-1 text-slate-400 hover:bg-white/60 dark:hover:bg-slate-800">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className={`grid gap-2 ${selectedState?.sourceType === 'staging' ? 'grid-cols-3' : 'grid-cols-2'}`}>
                <button type="button" disabled={isSystemBusy || actionBusy} onClick={() => runAction('mp3', () => exportAudioMp3?.(item, actionPart))} className="min-h-8 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-2 text-xs font-semibold text-white disabled:opacity-40">
                  {actionBusy === 'mp3' ? <Loader2 className="mr-1 inline h-3 w-3 animate-spin" /> : <Download className="mr-1 inline h-3 w-3" />}MP3
                </button>
                <button type="button" disabled={isSystemBusy || actionBusy} onClick={() => runAction('regen', async () => { await runOwnedGeneration(item, actionPart, { skipReplaceConfirm: true, deferBrowserDownload: true }); setActionPart(null); })} className="min-h-8 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-800 px-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300 disabled:opacity-40">
                  {actionBusy === 'regen' ? <Loader2 className="mr-1 inline h-3 w-3 animate-spin" /> : <RefreshCw className="mr-1 inline h-3 w-3" />}Regenerate
                </button>
                {selectedState?.sourceType === 'staging' && (
                  <button type="button" disabled={isSystemBusy || actionBusy} onClick={() => runAction('release', async () => { await removeStagedAudio?.(item, actionPart); setActionPart(null); })} className="min-h-8 rounded-lg border border-rose-200 dark:border-rose-900 bg-white dark:bg-slate-800 px-2 text-xs font-semibold text-rose-700 dark:text-rose-300 disabled:opacity-40">
                    {actionBusy === 'release' ? <Loader2 className="mr-1 inline h-3 w-3 animate-spin" /> : <Trash2 className="mr-1 inline h-3 w-3" />}Release
                  </button>
                )}
              </div>
              <p className="text-[10px] leading-relaxed text-slate-500 dark:text-slate-400">
                MP3 export reuses the current local recording. Regenerating saves a new staged version without altering external Folder or ZIP files.
              </p>
            </div>
          )}

          {generatorEngine === 'gemini' && (
            <div className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/30 px-3 py-2 text-[11px] font-semibold text-amber-800 dark:text-amber-200">
              Gemini generates English audio only. Indonesian parts are locked.
            </div>
          )}

          <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/45 px-3 py-2.5 text-[11px] text-slate-600 dark:text-slate-300 space-y-1">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-bold text-slate-800 dark:text-slate-100">Active generator voices</span>
              <span>EN: <strong className="text-blue-700 dark:text-blue-300">{compactVoiceLabel(downloadVoiceEn)}</strong></span>
              <span>ID: <strong className="text-violet-700 dark:text-violet-300">{generatorEngine === 'gemini' ? 'Locked' : compactVoiceLabel(downloadVoiceId)}</strong></span>
            </div>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">
              Ready badges reflect exact voice, rate, and pitch matches. Playback-compatible recordings from other voices or speeds remain playable and exportable in Table Data → Audio.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/45 p-3 flex flex-col justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-slate-800 dark:text-slate-100">Generate Missing</div>
                <p className="mt-0.5 text-[10px] leading-snug text-slate-500 dark:text-slate-400">
                  {hasLibrary ? 'Skips approved library recordings. Exact uses generator settings.' : 'Saves missing parts for this card into local staging.'}
                </p>
              </div>
              <button
                type="button"
                disabled={!bulkBusy && (isSystemBusy || !stageableMissingParts.length)}
                onClick={bulkBusy ? stopCardGeneration : () => stageMissingAll()}
                className={`min-h-8 w-full rounded-lg px-3 text-xs font-semibold text-white disabled:opacity-40 transition-colors ${bulkBusy ? 'bg-red-600 hover:bg-red-700' : 'bg-indigo-600 hover:bg-indigo-700'}`}
              >
                {bulkBusy ? <X className="mr-1 inline h-3.5 w-3.5" /> : <Download className="mr-1 inline h-3.5 w-3.5" />}
                {bulkBusy ? 'Stop' : stageableMissingParts.length ? `Generate ${stageableMissingParts.length} Missing` : hasLibrary ? 'All parts playable' : 'All Exact Ready'}
              </button>
              {hasLibrary && !bulkBusy && <button disabled={isSystemBusy} type="button"
                className="min-h-8 text-xs font-semibold text-indigo-600 dark:text-indigo-300"
                onClick={()=>stageMissingAll(exactMissing)}>Generate exact settings ({exactMissing.length})</button>}
            </div>

            <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/45 p-3 flex flex-col justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  Export Ready ({readyParts.length}/{allParts.length})
                </div>
                <p className="mt-0.5 text-[10px] leading-snug text-slate-500 dark:text-slate-400">
                  Exports exact-match parts only; missing parts are skipped.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button type="button" disabled={isSystemBusy || cardExportBusy || !readyParts.length || !exportCardMp3} onClick={() => setCardExportConfirm('mp3')} className="min-h-8 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-2 text-[11px] font-semibold text-white disabled:opacity-35">
                  {cardExportBusy === 'mp3' ? <Loader2 className="mr-1 inline h-3 w-3 animate-spin" /> : <Download className="mr-1 inline h-3 w-3" />}All MP3
                </button>
                <button type="button" disabled={isSystemBusy || cardExportBusy || !readyParts.length || !exportCardZip} onClick={() => setCardExportConfirm('zip')} className="min-h-8 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-slate-800 px-2 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 disabled:opacity-35">
                  {cardExportBusy === 'zip' ? <Loader2 className="mr-1 inline h-3 w-3 animate-spin" /> : <FileArchive className="mr-1 inline h-3 w-3" />}Card ZIP
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-[minmax(76px,1fr)_92px_92px] items-center gap-2 text-xs">
            <div className="px-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">Part</div>
            <div className="text-center text-[11px] font-bold text-blue-700 dark:text-blue-300">English</div>
            <div className="text-center text-[11px] font-bold text-violet-700 dark:text-violet-300">Indonesian</div>
            {rows.map(row => (
              <React.Fragment key={row.key}>
                <div className={`h-10 rounded-xl border px-2.5 flex items-center text-xs font-semibold ${row.key.startsWith('exp') ? 'border-violet-200/80 dark:border-violet-900 bg-violet-50/50 dark:bg-violet-950/20 text-violet-700 dark:text-violet-300' : 'border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/40 text-slate-700 dark:text-slate-200'}`}>
                  {row.label}
                </div>
                <AudioCellButton item={item} part={row.enPart} loaded={loadedSet.has(row.enPart)} generatorEngine={generatorEngine} isSystemBusy={isSystemBusy} aiLoadingId={aiLoadingId} generateAIAudio={runOwnedGeneration} onRequestAction={setActionPart} learnEnabled={learnEnabledByKey[playbackKeyForAudioPart(row.enPart)] !== false} />
                <AudioCellButton item={item} part={row.idnPart} loaded={loadedSet.has(row.idnPart)} generatorEngine={generatorEngine} isSystemBusy={isSystemBusy} aiLoadingId={aiLoadingId} generateAIAudio={runOwnedGeneration} onRequestAction={setActionPart} learnEnabled={learnEnabledByKey[playbackKeyForAudioPart(row.idnPart)] !== false} />
              </React.Fragment>
            ))}
          </div>
        </div>

        <SafetyConfirmDialog
          open={cardExportConfirm === 'mp3'}
          title="Export all ready card recordings as MP3?"
          message={`Ready ${readyParts.length}/${allParts.length} recordings · EN ${compactVoiceLabel(downloadVoiceEn)} · ID ${generatorEngine === 'gemini' ? 'locked' : compactVoiceLabel(downloadVoiceId)}. Browser downloads will dispatch in waves of up to 10 files. Missing parts are skipped and never generated.`}
          confirmLabel={`Export ${readyParts.length} MP3`}
          onCancel={() => setCardExportConfirm(null)}
          onConfirm={() => runCardExport('mp3')}
        />
        <SafetyConfirmDialog
          open={cardExportConfirm === 'zip'}
          title="Export ready card recordings to ZIP?"
          message={`Ready ${readyParts.length}/${allParts.length} recordings · EN ${compactVoiceLabel(downloadVoiceEn)} · ID ${generatorEngine === 'gemini' ? 'locked' : compactVoiceLabel(downloadVoiceId)}. Only currently available binaries from Staging, Folder, or ZIP are packaged; missing parts are skipped.`}
          confirmLabel="Export Card ZIP"
          onCancel={() => setCardExportConfirm(null)}
          onConfirm={() => runCardExport('zip')}
        />
      </section>
    </div>,
    document.body
  );
}

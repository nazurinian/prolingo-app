import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive, Headphones, Upload, Download, CheckCircle2, AlertTriangle, RefreshCcw, XCircle, Loader2, ShieldCheck
} from 'lucide-react';
import { buildBookAudioArchiveFilename } from '../../../domain/text/textFilenameDomain.js';
import { triggerBrowserDownload } from '../../../utils/audioUtils.js';
import { BookQaCoverageTable } from '../BookQaCoverageTable.jsx';
import { SHARED_CONTROL_TOKENS } from '../presentation/sharedDesignTokens.js';
import { formatBookQaError } from './bookQaAudioUiUtils.js';

const SELECT_CLASS = `w-full min-h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`;

const countsBy = (items, getKey) => Object.entries((items || []).reduce((counts, item) => {
  const key = getKey(item);
  counts[key] = (counts[key] ?? 0) + 1;
  return counts;
}, {})).map(([key, count]) => `${key.replaceAll('-', ' ')}: ${count}`).join(', ');

const listeningRepresentation = representation => (
  representation.endsWith('-heading')
    ? 'heading'
    : representation.startsWith('full-')
      ? 'full'
      : representation
);

const PORTABLE_LABELS = Object.freeze({
  'main-title': 'Main Title',
  'paragraph-heading': 'Paragraph Heading',
  'scene-heading': 'Conversation Heading',
  split: 'Split Sentences',
  'full-paragraph': 'Full Paragraph Cards',
  'full-conversation': 'Full Conversation Cards'
});

const LISTENING_REPRESENTATIONS = Object.freeze([
  { id: 'main-title', label: 'Main Title' },
  { id: 'heading', label: 'Headings' },
  { id: 'full', label: 'Full Cards' },
  { id: 'unit', label: 'Full Section / Turn (1× WAV)' },
  { id: 'split', label: 'Split Sentences' }
]);

const formatTransferProfileLabel = ({ voiceId, engine, language, rate, pitch, rendererVersion, codecProfile, derivationVersion }) => (
  [engine?.toUpperCase(), voiceId, language, `render ${rate}% / ${pitch} Hz`, rendererVersion, codecProfile, derivationVersion]
    .filter(Boolean)
    .join(' · ')
);

export default function BookQaTransferSection({
  connection,
  workspace,
  sessionState,
  preferences,
  onBookQaRefresh,
  bookQaRefreshing = false
}) {
  const [scope, setScope] = useState(workspace ? 'workspace' : 'library');
  const [portableAlternates, setPortableAlternates] = useState(true);
  const [listeningProfile, setListeningProfile] = useState('current');
  const [channel, setChannel] = useState('both');
  const [representations, setRepresentations] = useState(['main-title', 'heading', 'full', 'unit', 'split']);
  const [files, setFiles] = useState([]);
  const [preview, setPreview] = useState(null);
  const [busyMode, setBusyMode] = useState(null); // null | 'preview' | 'export' | 'normal' | 'import'
  const [statusMessage, setStatusMessage] = useState('');
  const [errorState, setErrorState] = useState(null);
  const [portableDetails, setPortableDetails] = useState(null);
  const [importDetails, setImportDetails] = useState(null);
  const [listeningDetails, setListeningDetails] = useState(null);
  const operationRef = useRef(null);
  const lastTimestampRef = useRef(0);

  useEffect(() => () => {
    operationRef.current?.abort();
  }, [connection]);

  const effectiveScope = workspace ? scope : 'library';
  const workspaceId = effectiveScope === 'workspace' ? workspace?.id ?? null : null;
  const scopeLabel = workspaceId ? `Workspace · ${workspace.title}` : 'Connected Library';
  const channels = useMemo(() => (channel === 'both' ? ['text', 'meaning'] : [channel]), [channel]);

  const currentSnapshot = connection?.session?.getSnapshot ? connection.session.getSnapshot() : null;
  const verified = preview && preview.workspaceId === workspaceId && preview.snapshot === currentSnapshot && preview.preferences === preferences
    ? preview
    : null;

  const profiles = useMemo(() => (
    (verified?.report?.profiles ?? []).filter(profile => (
      profile.channels.some(value => channels.includes(value))
      && profile.representations.some(value => representations.includes(listeningRepresentation(value)))
    ))
  ), [verified, channels, representations]);

  const exactProfile = profiles.find(profile => profile.key === listeningProfile) || null;
  const unavailableProfile = !['current', 'alternate'].includes(listeningProfile) && !exactProfile;
  const busy = Boolean(busyMode);
  const controlsDisabled = Boolean(busy || sessionState?.pending || sessionState?.disposed);

  const runOperation = async direction => {
    if (!connection?.audio || operationRef.current || (direction === 'normal' && unavailableProfile)) return;
    if (direction === 'import' && !files.length) return;
    const controller = new AbortController();
    operationRef.current = controller;
    setBusyMode(direction);
    setErrorState(null);
    setStatusMessage(
      direction === 'import'
        ? 'Checking archive manifests and audio bytes…'
        : direction === 'preview'
          ? 'Verifying scoped coverage and recording profiles…'
          : direction === 'normal'
            ? 'Preparing Listening Audio ZIP (1× contract)…'
            : 'Preparing Portable Audio ZIP (manifest v3)…'
    );
    const baseOptions = { workspaceId, preferences, signal: controller.signal };
    try {
      if (direction === 'preview') {
        const report = await connection.audio.verifyCoverage(baseOptions);
        if (controller.signal.aborted) return;
        setPreview({ workspaceId, snapshot: connection.session.getSnapshot(), report, preferences });
        setStatusMessage('Coverage and compatible recording profiles verified.');
      } else if (direction === 'export') {
        const { blob, report } = await connection.audio.exportPortable({
          ...baseOptions,
          includeAlternate: portableAlternates
        });
        if (controller.signal.aborted) {
          setStatusMessage('Portable Audio export was cancelled.');
          return;
        }
        setPortableDetails(report);
        setStatusMessage(
          blob
            ? `Exported Portable Audio ZIP: ${report.physical} verified asset${report.physical === 1 ? '' : 's'} and ${report.logical} reference${report.logical === 1 ? '' : 's'}.`
            : 'No verified audio recordings available to export in this scope.'
        );
        if (blob) {
          const url = URL.createObjectURL(blob);
          try {
            lastTimestampRef.current = Math.max(Date.now(), lastTimestampRef.current + 1);
            triggerBrowserDownload(url, buildBookAudioArchiveFilename({
              title: workspaceId ? workspace.title : undefined,
              listening: false,
              createdAt: lastTimestampRef.current
            }));
          } finally {
            setTimeout(() => URL.revokeObjectURL(url), 5000);
          }
        }
      } else if (direction === 'normal') {
        const { blob, report } = await connection.audio.exportNormal({
          ...baseOptions,
          includeAlternate: listeningProfile === 'alternate',
          profileKey: exactProfile?.key ?? null,
          channels,
          representations,
          onProgress: progress => {
            if (!controller.signal.aborted) {
              setStatusMessage(`Checked ${progress.completed} listening occurrences…`);
            }
          }
        });
        if (controller.signal.aborted) {
          setStatusMessage('Listening Audio export was cancelled.');
          return;
        }
        setListeningDetails(report);
        setStatusMessage(
          blob
            ? `Exported Listening Audio ZIP: ${report.logical} occurrence${report.logical === 1 ? '' : 's'} (${report.persisted} persisted, ${report.composed} 1× Unit WAV${report.composed === 1 ? '' : 's'}).`
            : 'No eligible listening audio available to export for the selected filters.'
        );
        if (blob) {
          const url = URL.createObjectURL(blob);
          try {
            lastTimestampRef.current = Math.max(Date.now(), lastTimestampRef.current + 1);
            triggerBrowserDownload(url, buildBookAudioArchiveFilename({
              title: workspaceId ? workspace.title : undefined,
              listening: true,
              createdAt: lastTimestampRef.current
            }));
          } finally {
            setTimeout(() => URL.revokeObjectURL(url), 5000);
          }
        }
      } else if (direction === 'import') {
        const report = await connection.audio.importPortable(files, {
          ...baseOptions,
          onProgress: progress => {
            if (!controller.signal.aborted) {
              setStatusMessage(`Batch ${progress.batches} complete · ${progress.committed} reference${progress.committed === 1 ? '' : 's'} committed.`);
            }
          }
        });
        setImportDetails(report);
        if (report.stopped) {
          const formatted = formatBookQaError(report.stopped);
          setErrorState({
            ...formatted,
            reloadRequired: Boolean(report.stopped.reloadRequired || formatted.reloadRequired)
          });
          setStatusMessage(`Stopped after ${report.logicalCommitted} committed reference${report.logicalCommitted === 1 ? '' : 's'}.`);
        } else {
          setStatusMessage(
            `Additive import complete: ${report.logicalCommitted} committed, ${report.alreadyAvailable} already available`
            + `${report.physicalRepaired ? `, ${report.physicalRepaired} repaired` : ''}.`
          );
        }
      }
    } catch (error) {
      if (error?.code === 'AUDIO_CANCELLED') {
        setStatusMessage('Transfer operation was cancelled.');
      } else {
        setErrorState(formatBookQaError(error));
      }
    } finally {
      operationRef.current = null;
      setBusyMode(null);
    }
  };

  if (!connection?.audio) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
        Connect to an isolated Book QA library to export or import audio archives.
      </div>
    );
  }

  return (
    <div data-book-qa-transfer-section="true" className="space-y-4">
      {/* Shared Scope & Coverage Check Header */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/75 p-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-black text-slate-900 dark:text-white">
              Audio Transfer · Portable Recovery &amp; Listening Export
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Choose whether to back up/restore exact library audio (Portable ZIP) or export ordered listening tracks for external players (Listening ZIP).
            </p>
          </div>
          {busy && (
            <button
              type="button"
              data-book-qa-transfer-cancel="true"
              onClick={() => operationRef.current?.abort()}
              className={`min-h-8 rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 px-3 text-xs font-bold text-red-700 dark:text-red-200 inline-flex items-center gap-1.5 ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cancel Transfer</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-end gap-2.5">
          <label className="min-w-[200px] flex-1 max-w-xs space-y-1">
            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Transfer Scope</span>
            <select
              aria-label="Transfer scope"
              data-book-qa-transfer-scope="true"
              disabled={controlsDisabled}
              value={effectiveScope}
              onChange={e => {
                setScope(e.target.value);
                setListeningProfile('current');
                setPortableDetails(null);
                setListeningDetails(null);
              }}
              className={SELECT_CLASS}
            >
              {workspace && <option value="workspace">Selected Workspace ({workspace.title})</option>}
              <option value="library">Connected Library (All Workspaces)</option>
            </select>
          </label>

          <button
            type="button"
            disabled={controlsDisabled}
            data-book-qa-transfer-verify="true"
            onClick={() => runOperation('preview')}
            className={`min-h-9 rounded-lg border border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/40 hover:bg-indigo-100 px-3 text-xs font-bold text-indigo-800 dark:text-indigo-200 inline-flex items-center gap-1.5 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
          >
            {busyMode === 'preview' ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />}
            <span>Check Coverage &amp; Profiles</span>
          </button>
        </div>

        {/* Status & Error Banners */}
        {errorState && (
          <div
            role="alert"
            data-book-qa-transfer-error={errorState.code || 'ERROR'}
            className="rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/35 p-3 text-xs text-red-800 dark:text-red-200 flex flex-wrap items-center justify-between gap-2"
          >
            <div className="flex items-start gap-2 min-w-0">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-bold">{errorState.code || 'Transfer Error'}</p>
                <p>{errorState.message}</p>
              </div>
            </div>
            {errorState.reloadRequired && typeof onBookQaRefresh === 'function' && (
              <button
                type="button"
                disabled={bookQaRefreshing}
                onClick={() => {
                  setErrorState(null);
                  void onBookQaRefresh().catch(() => {});
                }}
                className={`min-h-8 rounded-lg bg-red-700 hover:bg-red-800 text-white px-3 text-xs font-bold inline-flex items-center gap-1.5 ${SHARED_CONTROL_TOKENS.focusRing}`}
              >
                <RefreshCcw className={`w-3.5 h-3.5 ${bookQaRefreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>Refresh Library</span>
              </button>
            )}
          </div>
        )}

        {statusMessage && (
          <p
            role="status"
            data-book-qa-transfer-status="true"
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5"
          >
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-500 shrink-0" aria-hidden="true" /> : <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />}
            <span>{statusMessage}</span>
          </p>
        )}

        {verified && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 p-3">
            <BookQaCoverageTable report={verified.report} scope={scopeLabel} />
          </div>
        )}
      </section>

      {/* Two-Card Transfer Architecture */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        {/* Card 1: Portable Audio ZIP (PL_PORTABLE) */}
        <section
          aria-label="Portable Audio ZIP backup and additive import"
          data-book-qa-transfer-card="portable"
          className="rounded-2xl border border-indigo-200/80 dark:border-indigo-900/70 bg-white dark:bg-slate-800/75 p-4 space-y-3.5"
        >
          <header className="space-y-1 border-b border-slate-100 dark:border-slate-700/80 pb-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-black text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                <Archive className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                <span>Portable Audio ZIP</span>
              </h4>
              <span className="rounded bg-indigo-100 dark:bg-indigo-950/60 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:text-indigo-200">
                PL_PORTABLE · Manifest v3
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Full library recovery archive preserving exact SHA-256 recording identities, multiple voice profiles, and additive re-import without overwriting existing recordings.
            </p>
          </header>

          {/* Portable Export */}
          <div className="space-y-2.5">
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                data-book-qa-portable-alternates="true"
                disabled={controlsDisabled}
                checked={portableAlternates}
                onChange={e => setPortableAlternates(e.target.checked)}
              />
              <span>Include alternate recorded profiles in Portable export</span>
            </label>

            <button
              type="button"
              disabled={controlsDisabled}
              data-book-qa-portable-export-btn="true"
              onClick={() => runOperation('export')}
              className={`min-h-9 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              {busyMode === 'export' ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <Download className="w-3.5 h-3.5" aria-hidden="true" />}
              <span>Export Portable Audio</span>
            </button>

            {portableDetails && (
              <div
                data-book-qa-portable-export-report="true"
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 p-2.5 space-y-1 text-[11px] text-slate-700 dark:text-slate-200"
              >
                <p className="font-semibold">
                  Assets: {portableDetails.physical} · References: {portableDetails.logical} · Alternates: {portableDetails.alternate} · Omitted: {portableDetails.omissions?.length ?? 0}
                </p>
                {portableDetails.omissions?.length > 0 && (
                  <p className="text-slate-500 dark:text-slate-400">
                    Omission reasons: {countsBy(portableDetails.omissions, row => row.status)}
                  </p>
                )}
                {portableDetails.coverage?.length > 0 && (
                  <ul className="pt-1 space-y-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                    {portableDetails.coverage.map(({ representation, channel: ch, expected, available, exported, alternateExported }) => (
                      <li key={`${representation}|${ch}`}>
                        {PORTABLE_LABELS[representation] || representation} ({ch === 'text' ? 'EN' : 'ID'}): {available}/{expected} ready · {exported} exported
                        {alternateExported > 0 ? ` · ${alternateExported} alternate` : ''}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          {/* Portable Additive Import */}
          <div className="pt-3 border-t border-slate-200/80 dark:border-slate-700/80 space-y-2.5">
            <h5 className="text-xs font-bold text-slate-800 dark:text-slate-100">
              Additive Portable Import
            </h5>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Select a Portable Audio ZIP (or canonical audio files) to verify, repair missing bytes, and merge additively. Re-importing already available recordings is idempotent.
            </p>
            <input
              type="file"
              aria-label="Portable ZIP packages or canonical audio files"
              data-book-qa-portable-import-input="true"
              accept=".zip,.mp3,.wav,application/zip"
              multiple
              disabled={controlsDisabled}
              onChange={e => setFiles([...(e.target.files || [])])}
              className="block w-full text-xs text-slate-600 dark:text-slate-300 file:mr-2.5 file:min-h-8 file:rounded-lg file:border file:border-slate-300 dark:file:border-slate-600 file:bg-slate-50 dark:file:bg-slate-800 file:px-2.5 file:text-xs file:font-semibold"
            />
            <button
              type="button"
              disabled={controlsDisabled || !files.length}
              data-book-qa-portable-import-btn="true"
              onClick={() => runOperation('import')}
              className={`min-h-9 rounded-lg border border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/40 hover:bg-indigo-100 px-3.5 text-xs font-bold text-indigo-800 dark:text-indigo-200 inline-flex items-center gap-1.5 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              {busyMode === 'import' ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <Upload className="w-3.5 h-3.5" aria-hidden="true" />}
              <span>Import Selected Files ({files.length})</span>
            </button>

            {importDetails && (
              <div
                data-book-qa-portable-import-report="true"
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 p-2.5 space-y-1 text-[11px] text-slate-700 dark:text-slate-200"
              >
                <p className="font-semibold">
                  Committed: {importDetails.logicalCommitted} · Already available: {importDetails.alreadyAvailable} · Repaired: {importDetails.physicalRepaired}
                </p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  Assets discovered: {importDetails.physicalDiscovered} · Validated: {importDetails.physicalValidated} · Stored: {importDetails.physicalStored} · Reused: {importDetails.physicalReused} · Other profiles: {importDetails.otherProfile}
                </p>
                {importDetails.issues?.length > 0 && (
                  <p className="text-[10px] text-amber-700 dark:text-amber-300">
                    Issues: {countsBy(importDetails.issues, row => row.status)}
                  </p>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Card 2: Listening Audio ZIP (PL_LISTENING) */}
        <section
          aria-label="Listening Audio ZIP export for external players"
          data-book-qa-transfer-card="listening"
          className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/75 p-4 space-y-3.5"
        >
          <header className="space-y-1 border-b border-slate-100 dark:border-slate-700/80 pb-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-black text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                <Headphones className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                <span>Listening Audio ZIP</span>
              </h4>
              <span className="rounded bg-emerald-100 dark:bg-emerald-950/60 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:text-emerald-200">
                PL_LISTENING · 1× WAV Contract
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Exports human-readable authored folders for phones, cars, and external music players. Derived Full Section / Turn WAV tracks strictly follow the <strong>1.0×</strong> Listening export contract.
            </p>
          </header>

          <div className="space-y-2.5">
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Listening Profiles</span>
              <select
                aria-label="Listening profiles"
                data-book-qa-listening-profile="true"
                disabled={controlsDisabled}
                value={listeningProfile}
                onChange={e => setListeningProfile(e.target.value)}
                className={SELECT_CLASS}
              >
                <option value="current">Current Profiles Only</option>
                <option value="alternate">Include compatible alternate profiles</option>
                {unavailableProfile && (
                  <option value={listeningProfile}>Selected exact profile unavailable in this view</option>
                )}
                {profiles.length > 0 && (
                  <optgroup label="Exact verified Edge profiles">
                    {profiles.map(profile => (
                      <option key={profile.key} value={profile.key}>
                        {formatTransferProfileLabel(profile.descriptor)}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Channels</span>
              <select
                aria-label="Listening channels"
                data-book-qa-listening-channels="true"
                disabled={controlsDisabled}
                value={channel}
                onChange={e => setChannel(e.target.value)}
                className={SELECT_CLASS}
              >
                <option value="both">EN + ID (Bilingual)</option>
                <option value="text">EN only</option>
                <option value="meaning">ID only</option>
              </select>
            </label>

            <fieldset className="space-y-1.5">
              <legend className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Include Representations</legend>
              <div className="flex flex-wrap gap-1.5">
                {LISTENING_REPRESENTATIONS.map(rep => {
                  const checked = representations.includes(rep.id);
                  const unitDisabled = rep.id === 'unit' && Boolean(exactProfile);
                  return (
                    <label
                      key={rep.id}
                      className={`min-h-8 rounded-lg border px-2 text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer select-none ${
                        checked
                          ? 'border-emerald-300 bg-emerald-50/70 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-200'
                          : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      } ${unitDisabled ? 'opacity-45' : ''}`}
                    >
                      <input
                        type="checkbox"
                        data-book-qa-listening-rep={rep.id}
                        disabled={controlsDisabled || unitDisabled}
                        checked={checked}
                        onChange={e => setRepresentations(prev => (
                          e.target.checked
                            ? Array.from(new Set([...prev, rep.id]))
                            : prev.filter(item => item !== rep.id)
                        ))}
                      />
                      <span>{rep.label}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {exactProfile
                ? 'Exact profile selection exports matching Edge recordings only.'
                : 'Full Section and Turn WAV tracks are composed at 1× from current Split recordings. Non-1× speeds remain supported in runtime playback.'}
            </p>

            <button
              type="button"
              disabled={controlsDisabled || unavailableProfile || !representations.length}
              data-book-qa-listening-export-btn="true"
              onClick={() => runOperation('normal')}
              className={`min-h-9 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              {busyMode === 'normal' ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <Download className="w-3.5 h-3.5" aria-hidden="true" />}
              <span>Export Listening Audio</span>
            </button>

            {listeningDetails && (
              <div
                data-book-qa-listening-export-report="true"
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 p-2.5 space-y-1 text-[11px] text-slate-700 dark:text-slate-200"
              >
                <p className="font-semibold">
                  Persisted occurrences: {listeningDetails.persisted} · Export-only 1× Unit WAVs: {listeningDetails.composed}
                </p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  Listening omissions: {countsBy(listeningDetails.omissions, row => row.status) || 'none'}
                </p>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  Archive, Headphones, Upload, Download, CheckCircle2, AlertTriangle, RefreshCcw, XCircle, Loader2, ShieldCheck, Package, FileJson
} from 'lucide-react';
import { buildBookAudioArchiveFilename } from '../../../domain/text/textFilenameDomain.js';
import { readBookAudioPackages } from '../../../domain/text/bookQaAudioPackageDomain.js';
import { BOOK_PACKAGE_COMPANION_FILENAME } from '../../../domain/text/bookPortablePackageDomain.js';
import { isBookQaWorkspace } from '../../../domain/text/bookQaCapabilities.js';
import { triggerBrowserDownload } from '../../../utils/audioUtils.js';
import { BookQaCoverageTable } from '../BookQaCoverageTable.jsx';
import { SHARED_CONTROL_TOKENS } from '../presentation/sharedDesignTokens.js';
import { formatBookQaError } from './bookQaAudioUiUtils.js';

const NOOP_SUBSCRIBE = () => () => {};
const ZERO_SNAPSHOT = () => 0;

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
  activeAudioPackage = null,
  preferences,
  onBookQaRefresh,
  bookQaRefreshing = false,
  arrivalTarget = null,
  onConsumeArrivalTarget,
  onTransferState,
  onInventoryChanged
}) {
  const workspacePackages = useMemo(() => (workspace ? readBookAudioPackages(workspace) : []), [workspace]);
  const [scope, setScope] = useState(workspace ? 'workspace' : 'library');
  const [backupMode, setBackupMode] = useState(() => (
    arrivalTarget === 'import' ? 'audio' : (workspace && workspacePackages.length > 0 ? 'package' : 'audio')
  ));
  const [importHighlighted, setImportHighlighted] = useState(() => arrivalTarget === 'import');
  const [prevArrivalTarget, setPrevArrivalTarget] = useState(arrivalTarget);
  if (arrivalTarget !== prevArrivalTarget) {
    setPrevArrivalTarget(arrivalTarget);
    if (arrivalTarget === 'import') {
      setBackupMode('audio');
      setImportHighlighted(true);
    }
  }
  const importDestinationRef = useRef(null);
  const importInputRef = useRef(null);

  useEffect(() => {
    if (arrivalTarget !== 'import') return undefined;
    const frame = requestAnimationFrame(() => {
      importDestinationRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
      try { importInputRef.current?.focus?.({ preventScroll: true }); } catch { /* ignore */ }
      onConsumeArrivalTarget?.();
    });
    return () => cancelAnimationFrame(frame);
  }, [arrivalTarget, onConsumeArrivalTarget]);
  const [portableAlternates, setPortableAlternates] = useState(true);

  const [listeningOverride, setListeningOverride] = useState(null);
  const [listeningPkgAlternates, setListeningPkgAlternates] = useState(false);
  const [listeningProfile, setListeningProfile] = useState('current');
  const [channel, setChannel] = useState('both');
  const [representations, setRepresentations] = useState(['main-title', 'heading', 'full', 'unit', 'split']);
  const [files, setFiles] = useState([]);
  const [preview, setPreview] = useState(null);
  const [busyMode, setBusyMode] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorState, setErrorState] = useState(null);
  const [portableDetails, setPortableDetails] = useState(null);
  const [importDetails, setImportDetails] = useState(null);
  const [listeningDetails, setListeningDetails] = useState(null);
  const operationRef = useRef(null);
  const lastTimestampRef = useRef(0);

  const canPackageTransfer = Boolean(
    connection?.packages?.exportPortable
    && connection?.packages?.previewPortableImport
    && connection?.packages?.confirmPortableImport
  );
  const subscribeSession = useCallback(
    listener => (connection?.session?.subscribe ? connection.session.subscribe(listener) : NOOP_SUBSCRIBE()),
    [connection]
  );
  const getSessionRevision = useCallback(
    () => (connection?.session?.getState ? connection.session.getState().revision : 0),
    [connection]
  );
  const sessionRevision = useSyncExternalStore(subscribeSession, getSessionRevision, ZERO_SNAPSHOT);

  const subscribeCoverage = useCallback(
    listener => (connection?.audio?.subscribeCoverage ? connection.audio.subscribeCoverage(listener) : NOOP_SUBSCRIBE()),
    [connection]
  );
  const getCoverageRevision = useCallback(
    () => (connection?.audio?.getCoverageRevision ? connection.audio.getCoverageRevision() : 0),
    [connection]
  );
  const coverageRevision = useSyncExternalStore(subscribeCoverage, getCoverageRevision, ZERO_SNAPSHOT);

  const [selectedExportPkgIds, setSelectedExportPkgIds] = useState([]);
  const [pkgExportIncludeAudio, setPkgExportIncludeAudio] = useState(true);
  const [pkgExportIncludeAlternates, setPkgExportIncludeAlternates] = useState(false);
  const [pkgExportReport, setPkgExportReport] = useState(null);

  const [pkgImportFile, setPkgImportFile] = useState(null);
  const [pkgImportPreview, setPkgImportPreview] = useState(null);
  const [pkgImportSelectedIds, setPkgImportSelectedIds] = useState([]);
  const [pkgImportAllowPartial, setPkgImportAllowPartial] = useState(false);
  const [pkgImportAudio, setPkgImportAudio] = useState(true);
  const [pkgImportOutcome, setPkgImportOutcome] = useState(null);
  const pkgImportPreviewHandleRef = useRef(null);
  const pkgImportContextRef = useRef(null);

  // Retain selected packages when the workspace snapshot is refreshed.
  useEffect(() => {
    setSelectedExportPkgIds(prev => {
      const valid = prev.filter(id => workspacePackages.some(p => p.packageId === id));
      return valid.length ? valid : workspacePackages.map(p => p.packageId);
    });
  }, [workspacePackages]);

  useEffect(() => {
    pkgImportPreviewHandleRef.current = null;
    pkgImportContextRef.current = null;
    setPkgImportPreview(null);
    setPkgImportSelectedIds([]);
    setPkgImportAllowPartial(false);
  }, [workspace?.uid, connection]);

  const bookWorkspaces = useMemo(() => (
    (connection?.session?.getSnapshot?.()?.documents || []).filter(isBookQaWorkspace)
  ), [connection, sessionRevision]);

  const effectiveScope = workspace ? scope : 'library';
  const workspaceId = effectiveScope === 'workspace' ? workspace?.id ?? null : null;
  const scopeLabel = workspaceId ? `Workspace · ${workspace.title}` : 'Connected Library';
  const channels = useMemo(() => (channel === 'both' ? ['text', 'meaning'] : [channel]), [channel]);

  const effectiveBackupMode = canPackageTransfer && workspace && effectiveScope === 'workspace' ? backupMode : 'audio';

  const listeningAuthorityChoice = effectiveScope !== 'workspace' ? 'standard'
    : listeningOverride?.workspaceUid === workspace?.uid ? listeningOverride?.value ?? 'standard'
      : activeAudioPackage ? `pkg:${activeAudioPackage.packageId}` : 'standard';
  const selectedListeningPackage = listeningAuthorityChoice.startsWith('pkg:')
    ? workspacePackages.find(p => p.packageId === listeningAuthorityChoice.slice(4)) ?? null : null;
  const unavailableListeningPackage = listeningAuthorityChoice.startsWith('pkg:') && !selectedListeningPackage;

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

  const exactProfile = !selectedListeningPackage
    ? (profiles.find(profile => profile.key === listeningProfile) || null)
    : null;
  const unavailableProfile = !selectedListeningPackage && !['current', 'alternate'].includes(listeningProfile) && !exactProfile;
  const busy = Boolean(busyMode);
  const reviewingImport = Boolean(files.length || pkgImportPreview || pkgImportFile);
  useLayoutEffect(() => {
    onTransferState?.({ busy, reviewingImport });
    return () => onTransferState?.(null);
  }, [busy, reviewingImport, onTransferState, files, pkgImportPreview, pkgImportFile]);
  const controlsDisabled = Boolean(busy || sessionState?.pending || sessionState?.disposed);

  const handleExportPackagePortable = async () => {
    if (!canPackageTransfer || !workspace || operationRef.current) return;
    const chosen = workspacePackages
      .filter(p => selectedExportPkgIds.includes(p.packageId))
      .map(p => ({ packageId: p.packageId, revision: p.revision }));
    if (!chosen.length) return;
    const controller = new AbortController();
    operationRef.current = controller;
    setBusyMode('pkg-export');
    setErrorState(null);
    setStatusMessage(
      pkgExportIncludeAudio
        ? 'Preparing Portable Package Backup ZIP (Audio Packages + verified recordings)…'
        : 'Preparing Packages-Only Backup ZIP (0 audio files)…'
    );
    try {
      const { blob, manifest, companion, report } = await connection.packages.exportPortable({
        scope: { workspaceId: workspace.id, workspaceUid: workspace.uid },
        packages: chosen,
        includeAudio: pkgExportIncludeAudio,
        includeAlternates: pkgExportIncludeAudio ? pkgExportIncludeAlternates : false,
        preferences,
        signal: controller.signal
      });
      if (controller.signal.aborted) {
        setStatusMessage('Portable Package backup was cancelled.');
        return;
      }
      const filesIncluded = [
        BOOK_PACKAGE_COMPANION_FILENAME,
        ...(manifest ? ['manifest.json', 'AUDIO_INDEX.csv', `${report.physical} audio asset${report.physical === 1 ? '' : 's'}`] : [])
      ];
      setPkgExportReport({ report, manifest, companion, filesIncluded });
      setStatusMessage(
        manifest
          ? `Exported Portable Package ZIP: ${report.recipes} package${report.recipes === 1 ? '' : 's'}, ${report.physical} verified asset${report.physical === 1 ? '' : 's'}.`
          : `Exported Packages-Only ZIP: ${report.recipes} package${report.recipes === 1 ? '' : 's'} (0 audio assets).`
      );
      if (blob) {
        const url = URL.createObjectURL(blob);
        try {
          lastTimestampRef.current = Math.max(Date.now(), lastTimestampRef.current + 1);
          const baseName = buildBookAudioArchiveFilename({
            title: workspace.title,
            listening: false,
            createdAt: lastTimestampRef.current
          }).replace(/\.zip$/i, '');
          triggerBrowserDownload(url, `${baseName}-packages.zip`);
        } finally {
          setTimeout(() => URL.revokeObjectURL(url), 5000);
        }
      }
    } catch (error) {
      if (error?.code === 'AUDIO_CANCELLED') setStatusMessage('Portable Package backup was cancelled.');
      else setErrorState(formatBookQaError(error));
    } finally {
      operationRef.current = null;
      setBusyMode(null);
    }
  };

  const handlePreviewPackageImport = async () => {
    if (!canPackageTransfer || !workspace || !pkgImportFile || operationRef.current) return;
    const controller = new AbortController();
    operationRef.current = controller;
    setBusyMode('pkg-import-preview');
    setErrorState(null);
    setPkgImportOutcome(null);
    pkgImportPreviewHandleRef.current = null;
    setPkgImportPreview(null);
    setStatusMessage('Validating Portable Package backup and remapping owner identities…');

    const dest = { workspaceId: workspace.id, workspaceUid: workspace.uid };
    const ctxToken = { file: pkgImportFile, workspaceId: dest.workspaceId, workspaceUid: dest.workspaceUid, connection };
    pkgImportContextRef.current = ctxToken;
    const isCurrent = () => (
      pkgImportContextRef.current === ctxToken
      && connection?.session?.getState?.().view?.selection?.workspaceId === dest.workspaceId
    );
    try {
      const previewResult = await connection.packages.previewPortableImport({
        file: pkgImportFile,
        destination: dest,
        expectedRevision: sessionRevision,
        expectedCoverageRevision: coverageRevision,
        isCurrent,
        signal: controller.signal
      });
      if (controller.signal.aborted) return;
      pkgImportPreviewHandleRef.current = previewResult;
      setPkgImportPreview(previewResult);
      setPkgImportSelectedIds((previewResult.recipes || []).map(r => r.sourcePackageId));
      setPkgImportAllowPartial(false);
      setPkgImportAudio((previewResult.assets?.declared ?? 0) > 0);
      setStatusMessage(
        `Preview ready: ${previewResult.recipes?.length ?? 0} package${previewResult.recipes?.length === 1 ? '' : 's'}, ${previewResult.assets?.declared ?? 0} declared audio asset${previewResult.assets?.declared === 1 ? '' : 's'}.`
      );
    } catch (error) {
      if (error?.code === 'AUDIO_CANCELLED') setStatusMessage('Package import preview was cancelled.');
      else setErrorState(formatBookQaError(error));
    } finally {
      operationRef.current = null;
      setBusyMode(null);
    }
  };

  const handleConfirmPackageImport = async () => {
    const handle = pkgImportPreviewHandleRef.current;
    if (!canPackageTransfer || !handle || !pkgImportSelectedIds.length || operationRef.current) return;
    const controller = new AbortController();
    operationRef.current = controller;
    setBusyMode('pkg-import-confirm');
    setErrorState(null);
    setStatusMessage('Importing verified audio assets and saving selected Audio Packages…');
    try {
      pkgImportPreviewHandleRef.current = null;
      const result = await connection.packages.confirmPortableImport(handle, {
        packageIds: pkgImportSelectedIds,
        allowPartial: pkgImportAllowPartial,
        importAudio: pkgImportAudio,
        signal: controller.signal,
        onProgress: progress => {
          if (!controller.signal.aborted) {
            setStatusMessage(`Asset batch ${progress.batches} complete · ${progress.committed} reference${progress.committed === 1 ? '' : 's'} committed.`);
          }
        }
      });
      setPkgImportPreview(null);
      setPkgImportOutcome(result);
      onInventoryChanged?.();
      const stopped = result?.recipes?.stopped || result?.assets?.stopped || null;
      if (stopped) {
        const formatted = formatBookQaError(stopped);
        setErrorState({
          ...formatted,
          reloadRequired: Boolean(stopped.reloadRequired || formatted.reloadRequired)
        });
        setStatusMessage(`Import stopped during ${stopped.phase || 'transfer'}. Review independent Asset and Package outcomes below.`);
      } else {
        setStatusMessage(
          `Package import complete: ${result.recipes?.imported?.length ?? 0} package${result.recipes?.imported?.length === 1 ? '' : 's'} imported (not auto-activated)`
          + `${result.assets ? ` · ${result.assets.logicalCommitted} audio ref${result.assets.logicalCommitted === 1 ? '' : 's'} committed` : ''}.`
        );
      }
    } catch (error) {
      if (error?.code === 'AUDIO_CANCELLED') setStatusMessage('Package import was cancelled.');
      else setErrorState(formatBookQaError(error));
    } finally {
      operationRef.current = null;
      setBusyMode(null);
    }
  };

  const selectedPreviewRecipes = useMemo(
    () => (pkgImportPreview?.recipes || []).filter(r => pkgImportSelectedIds.includes(r.sourcePackageId)),
    [pkgImportPreview, pkgImportSelectedIds]
  );
  const selectedHaveUnresolved = selectedPreviewRecipes.some(r => (r.unresolved?.length ?? 0) > 0);

  useEffect(() => () => {
    operationRef.current?.abort();
  }, [connection, workspace?.uid]);

  const runOperation = async direction => {
    if (!connection?.audio || operationRef.current || (direction === 'normal' && (unavailableProfile || unavailableListeningPackage))) return;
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
            ? (selectedListeningPackage
              ? `Preparing Listening Audio ZIP from Audio Package "${selectedListeningPackage.name}"…`
              : 'Preparing Listening Audio ZIP (1× contract)…')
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
        const pkgCtx = selectedListeningPackage
          ? {
            workspaceUid: workspace.uid,
            packageId: selectedListeningPackage.packageId,
            revision: selectedListeningPackage.revision
          }
          : null;
        const { blob, report } = await connection.audio.exportNormal({
          ...baseOptions,
          packageContext: pkgCtx,
          includeAlternate: pkgCtx ? listeningPkgAlternates : listeningProfile === 'alternate',
          profileKey: pkgCtx ? null : (exactProfile?.key ?? null),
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
        const authLabel = report?.authority?.mode === 'package'
          ? `Audio Package "${report.authority.packageName}" (v${report.authority.revision})`
          : 'Standard Workspace Defaults';
        setStatusMessage(
          blob
            ? `Exported Listening Audio ZIP (${authLabel}): ${report.logical} occurrence${report.logical === 1 ? '' : 's'} (${report.persisted} persisted, ${report.composed} 1× Unit WAV${report.composed === 1 ? '' : 's'}).`
            : `No eligible listening audio available to export for ${authLabel}.`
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
        onInventoryChanged?.();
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
        Connect to an isolated Book QA library to export or restore audio archives.
      </div>
    );
  }

  return (
    <div data-book-qa-transfer-section="true" className="space-y-4">
      {/* Shared Scope & Status Bar */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/75 p-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-black text-slate-900 dark:text-white">
              Export &amp; Backup
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Back up Audio Packages and recordings for another ProLingo device, or export organized listening folders for phones, cars, and music players.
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
              <span>Cancel</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-end gap-2.5">
          <label className="min-w-[200px] flex-1 max-w-xs space-y-1">
            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Scope</span>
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

      {/* ====================================================================
          INTENT CARD 1: BACK UP & SHARE FOR PROLINGO (Portable ZIP)
         ==================================================================== */}
      <section
        aria-label="Back Up and Share for ProLingo"
        data-book-qa-transfer-card={effectiveBackupMode === 'package' ? 'portable-package' : 'portable'}
        data-book-qa-transfer-intent="backup"
        className="rounded-2xl border border-indigo-200/90 dark:border-indigo-900/70 bg-white dark:bg-slate-800/75 p-4 space-y-4"
      >
        <header className="space-y-2 border-b border-slate-100 dark:border-slate-700/80 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-black text-slate-900 dark:text-white inline-flex items-center gap-1.5">
              {effectiveBackupMode === 'package'
                ? <Package className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                : <Archive className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />}
              <span>1. Back Up &amp; Share for ProLingo (Portable ZIP)</span>
            </h4>
            {canPackageTransfer && workspace && effectiveScope === 'workspace' && (
              <div
                role="tablist"
                aria-label="Portable backup contents"
                className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-900/70 p-0.5 border border-slate-200 dark:border-slate-700"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={effectiveBackupMode === 'package'}
                  data-book-qa-backup-mode="package"
                  onClick={() => setBackupMode('package')}
                  className={`min-h-7 rounded-md px-2.5 text-[11px] font-bold transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${
                    effectiveBackupMode === 'package'
                      ? 'bg-white dark:bg-slate-700 text-indigo-700 dark:text-indigo-200 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  Audio Packages + Audio
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={effectiveBackupMode === 'audio'}
                  data-book-qa-backup-mode="audio"
                  onClick={() => setBackupMode('audio')}
                  className={`min-h-7 rounded-md px-2.5 text-[11px] font-bold transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${
                    effectiveBackupMode === 'audio'
                      ? 'bg-white dark:bg-slate-700 text-indigo-700 dark:text-indigo-200 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  Audio Files Only
                </button>
              </div>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {effectiveBackupMode === 'package'
              ? 'Save selected Audio Packages (with or without verified recordings) and restore them safely on another device without overwriting existing packages.'
              : 'Full additive audio backup preserving exact SHA-256 recording identities across profiles without re-synthesizing.'}
          </p>
        </header>

        {effectiveBackupMode === 'package' && canPackageTransfer && workspace ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
            {/* Package Export */}
            <div className="space-y-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/40 p-3">
              <h5 className="text-xs font-black text-slate-900 dark:text-white">
                Export Backup ({workspace.title})
              </h5>
              {workspacePackages.length === 0 ? (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  No saved Audio Packages in this Workspace yet. Create one in <strong>Packages &amp; Library</strong>, or switch to <strong>Audio Files Only</strong> above.
                </p>
              ) : (
                <>
                  <ul className="space-y-1 max-h-36 overflow-y-auto overscroll-contain">
                    {workspacePackages.map(pkg => {
                      const checked = selectedExportPkgIds.includes(pkg.packageId);
                      return (
                        <li key={pkg.packageId}>
                          <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs cursor-pointer">
                            <span className="inline-flex items-center gap-2 min-w-0">
                              <input
                                type="checkbox"
                                data-book-qa-pkg-export-choice={pkg.packageId}
                                disabled={controlsDisabled}
                                checked={checked}
                                onChange={e => setSelectedExportPkgIds(prev => (
                                  e.target.checked
                                    ? Array.from(new Set([...prev, pkg.packageId]))
                                    : prev.filter(id => id !== pkg.packageId)
                                ))}
                              />
                              <span className="font-semibold truncate">{pkg.name}</span>
                            </span>
                            <span className="font-mono text-[10px] text-slate-500 shrink-0">v{pkg.revision}</span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>

                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      data-book-qa-pkg-export-include-audio="true"
                      disabled={controlsDisabled}
                      checked={pkgExportIncludeAudio}
                      onChange={e => setPkgExportIncludeAudio(e.target.checked)}
                    />
                    <span>Include verified package recordings (uncheck for Packages-Only ZIP)</span>
                  </label>

                  <label className={`flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer ${!pkgExportIncludeAudio ? 'opacity-45' : ''}`}>
                    <input
                      type="checkbox"
                      data-book-qa-pkg-export-include-alts="true"
                      disabled={controlsDisabled || !pkgExportIncludeAudio}
                      checked={pkgExportIncludeAudio && pkgExportIncludeAlternates}
                      onChange={e => setPkgExportIncludeAlternates(e.target.checked)}
                    />
                    <span>Include optional alternative local recordings</span>
                  </label>

                  <button
                    type="button"
                    disabled={controlsDisabled || selectedExportPkgIds.length === 0}
                    data-book-qa-pkg-export-btn="true"
                    onClick={() => { void handleExportPackagePortable(); }}
                    className={`min-h-9 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    {busyMode === 'pkg-export' ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <Download className="w-3.5 h-3.5" aria-hidden="true" />}
                    <span>{pkgExportIncludeAudio ? 'Export Package + Audio ZIP' : 'Export Packages-Only ZIP'}</span>
                  </button>

                  {pkgExportReport && (
                    <div
                      data-book-qa-pkg-export-report="true"
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 space-y-1 text-[11px]"
                    >
                      <p className="font-bold text-slate-800 dark:text-slate-100">
                        Packages: {pkgExportReport.report.recipes} · Audio Assets: {pkgExportReport.report.physical} · Alternates: {pkgExportReport.report.alternate} · Omitted: {pkgExportReport.report.omissions?.length ?? 0}
                      </p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        Files in archive: {pkgExportReport.filesIncluded.join(', ')}
                      </p>
                      {pkgExportReport.report.omissions?.length > 0 && (
                        <p className="text-[10px] text-amber-700 dark:text-amber-300">
                          Omitted slots: {countsBy(pkgExportReport.report.omissions, row => row.status)}
                        </p>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Package Import */}
            <div className="space-y-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/40 p-3">
              <h5 className="text-xs font-black text-slate-900 dark:text-white">
                Restore / Import Package ZIP
              </h5>
              <label className="block space-y-1">
                <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                  Destination Workspace
                </span>
                <select
                  aria-label="Package import destination workspace"
                  data-book-qa-pkg-import-dest="true"
                  disabled={controlsDisabled}
                  value={workspace.id}
                  onChange={e => {
                    const nextId = e.target.value;
                    if (nextId && nextId !== workspace.id) {
                      connection?.session?.navigate?.({ workspaceId: nextId });
                    }
                  }}
                  className={SELECT_CLASS}
                >
                  {bookWorkspaces.map(doc => (
                    <option key={doc.id} value={doc.id}>
                      {doc.title}{doc.id === workspace.id ? ' (Selected)' : ''}
                    </option>
                  ))}
                </select>
              </label>

              <input
                type="file"
                aria-label="Portable Package ZIP file"
                data-book-qa-pkg-import-input="true"
                accept=".zip,application/zip"
                disabled={controlsDisabled}
                onChange={e => {
                  const file = e.target.files?.[0] || null;
                  setPkgImportFile(file);
                  pkgImportPreviewHandleRef.current = null;
                  setPkgImportPreview(null);
                  setPkgImportOutcome(null);
                }}
                className="block w-full text-xs text-slate-600 dark:text-slate-300 file:mr-2.5 file:min-h-8 file:rounded-lg file:border file:border-slate-300 dark:file:border-slate-600 file:bg-white dark:file:bg-slate-800 file:px-2.5 file:text-xs file:font-semibold"
              />

              <button
                type="button"
                disabled={controlsDisabled || !pkgImportFile}
                data-book-qa-pkg-import-preview-btn="true"
                onClick={() => { void handlePreviewPackageImport(); }}
                className={`min-h-9 rounded-lg border border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/40 hover:bg-indigo-100 px-3 text-xs font-bold text-indigo-800 dark:text-indigo-200 inline-flex items-center gap-1.5 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
              >
                {busyMode === 'pkg-import-preview' ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />}
                <span>Preview Package Import</span>
              </button>

              {pkgImportPreview && (
                <div
                  data-book-qa-pkg-import-preview="true"
                  className="rounded-lg border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-900 p-2.5 space-y-2 text-[11px]"
                >
                  <p className="font-bold text-slate-800 dark:text-slate-100">
                    Declared Audio Assets: {pkgImportPreview.assets?.declared ?? 0} ({pkgImportPreview.assets?.references ?? 0} refs)
                  </p>
                  <ul className="space-y-1">
                    {(pkgImportPreview.recipes || []).map(row => {
                      const checked = pkgImportSelectedIds.includes(row.sourcePackageId);
                      return (
                        <li key={row.sourcePackageId} className="rounded border border-slate-200 dark:border-slate-700 p-2 space-y-1">
                          <label className="flex items-center justify-between gap-2 cursor-pointer">
                            <span className="inline-flex items-center gap-1.5 font-bold">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={e => setPkgImportSelectedIds(prev => (
                                  e.target.checked
                                    ? Array.from(new Set([...prev, row.sourcePackageId]))
                                    : prev.filter(id => id !== row.sourcePackageId)
                                ))}
                              />
                              <span>{row.recipe?.name || row.sourcePackageId}</span>
                            </span>
                            <span className="font-mono text-[10px] text-slate-500">src v{row.sourceRevision}</span>
                          </label>
                          {row.unresolved?.length > 0 && (
                            <p
                              data-book-qa-pkg-import-unresolved="true"
                              className="text-[10px] font-semibold text-amber-700 dark:text-amber-300"
                            >
                              Unresolved mappings ({row.unresolved.length}): {countsBy(row.unresolved, u => `${u.kind}:${u.reason}`)}
                            </p>
                          )}
                        </li>
                      );
                    })}
                  </ul>

                  {selectedHaveUnresolved && (
                    <label className="flex items-start gap-2 rounded-md border border-amber-300 dark:border-amber-700 bg-amber-50/70 dark:bg-amber-950/30 p-2 text-[11px] font-semibold text-amber-900 dark:text-amber-200 cursor-pointer">
                      <input
                        type="checkbox"
                        data-book-qa-pkg-import-allow-partial="true"
                        checked={pkgImportAllowPartial}
                        onChange={e => setPkgImportAllowPartial(e.target.checked)}
                      />
                      <span>Approve partial package import (skip unresolved owners/speakers without guessing by name)</span>
                    </label>
                  )}

                  {(pkgImportPreview.assets?.declared ?? 0) > 0 && (
                    <label className="flex items-center gap-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        data-book-qa-pkg-import-audio-toggle="true"
                        checked={pkgImportAudio}
                        onChange={e => setPkgImportAudio(e.target.checked)}
                      />
                      <span>Import verified audio assets additively</span>
                    </label>
                  )}

                  <button
                    type="button"
                    disabled={controlsDisabled || !pkgImportSelectedIds.length || (selectedHaveUnresolved && !pkgImportAllowPartial)}
                    data-book-qa-pkg-import-confirm-btn="true"
                    onClick={() => { void handleConfirmPackageImport(); }}
                    className={`min-h-8 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    {busyMode === 'pkg-import-confirm' ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <Upload className="w-3.5 h-3.5" aria-hidden="true" />}
                    <span>Confirm Package Import ({pkgImportSelectedIds.length})</span>
                  </button>
                </div>
              )}

              {pkgImportOutcome && (
                <div
                  data-book-qa-pkg-import-outcome="true"
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 space-y-1.5 text-[11px]"
                >
                  <div data-book-qa-pkg-import-assets-outcome="true">
                    <p className="font-bold text-slate-800 dark:text-slate-100">Asset Outcome:</p>
                    {pkgImportOutcome.assets ? (
                      <p className="text-[10px] text-slate-600 dark:text-slate-300">
                        Committed: {pkgImportOutcome.assets.logicalCommitted} · Already available: {pkgImportOutcome.assets.alreadyAvailable} · Repaired: {pkgImportOutcome.assets.physicalRepaired}
                        {pkgImportOutcome.assets.stopped ? ` · Stopped (${pkgImportOutcome.assets.stopped.code})` : ''}
                      </p>
                    ) : (
                      <p className="text-[10px] text-slate-500">No audio assets imported (packages-only or skipped).</p>
                    )}
                  </div>
                  <div data-book-qa-pkg-import-recipes-outcome="true" className="pt-1 border-t border-slate-100 dark:border-slate-800">
                    <p className="font-bold text-slate-800 dark:text-slate-100">Package Outcome:</p>
                    <p className="text-[10px] text-slate-600 dark:text-slate-300">
                      Imported: {pkgImportOutcome.recipes?.imported?.length ?? 0} (inactive, fresh IDs) · Unresolved skipped: {pkgImportOutcome.recipes?.unresolved?.length ?? 0}
                    </p>
                    {pkgImportOutcome.recipes?.pending && (
                      <p
                        data-book-qa-pkg-import-pending="true"
                        className="mt-1 rounded bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 px-2 py-1 text-[10px] font-semibold text-amber-900 dark:text-amber-200"
                      >
                        Pending Package ID: <code>{pkgImportOutcome.recipes.pending.packageId}</code>. Refresh the library to reconcile whether this package saved before retrying.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
            {/* Audio-Only Portable Export */}
            <div className="space-y-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/40 p-3">
              <h5 className="text-xs font-black text-slate-900 dark:text-white">
                Export Portable Audio ZIP ({scopeLabel})
              </h5>
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  data-book-qa-portable-alternates="true"
                  disabled={controlsDisabled}
                  checked={portableAlternates}
                  onChange={e => setPortableAlternates(e.target.checked)}
                />
                <span>Include alternate recorded profiles</span>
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
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 space-y-1 text-[11px] text-slate-700 dark:text-slate-200"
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

            {/* Audio-Only Additive Import */}
            <div
              ref={importDestinationRef}
              data-book-qa-import-destination="true"
              className={`space-y-2.5 rounded-xl border p-3 transition-colors ${
                importHighlighted
                  ? 'border-indigo-400 dark:border-indigo-500 ring-2 ring-indigo-500/20 bg-indigo-50/40 dark:bg-indigo-950/30'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/40'
              }`}
            >
              <h5 className="text-xs font-black text-slate-900 dark:text-white">
                Additive Audio Import
              </h5>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Select a Portable Audio ZIP (or canonical audio files) to verify, repair missing bytes, and merge additively.
              </p>
              <input
                ref={importInputRef}
                type="file"
                aria-label="Portable ZIP packages or canonical audio files"
                data-book-qa-portable-import-input="true"
                accept=".zip,.mp3,.wav,application/zip"
                multiple
                disabled={controlsDisabled}
                onChange={e => setFiles([...(e.target.files || [])])}
                className="block w-full text-xs text-slate-600 dark:text-slate-300 file:mr-2.5 file:min-h-8 file:rounded-lg file:border file:border-slate-300 dark:file:border-slate-600 file:bg-white dark:file:bg-slate-800 file:px-2.5 file:text-xs file:font-semibold"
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
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 space-y-1 text-[11px] text-slate-700 dark:text-slate-200"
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
          </div>
        )}
      </section>

      {/* ====================================================================
          INTENT CARD 2: EXPORT FOR PHONE, CAR & MUSIC PLAYERS (Listening ZIP — D5 Package-Aware!)
         ==================================================================== */}
      <section
        aria-label="Export for Phone, Car and Music Players"
        data-book-qa-transfer-card="listening"
        data-book-qa-transfer-intent="listening"
        className="rounded-2xl border border-emerald-200/90 dark:border-emerald-900/70 bg-white dark:bg-slate-800/75 p-4 space-y-3.5"
      >
        <header className="space-y-1 border-b border-slate-100 dark:border-slate-700/80 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-black text-slate-900 dark:text-white inline-flex items-center gap-1.5">
              <Headphones className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <span>2. Export for Phone, Car &amp; Music Players (Listening ZIP)</span>
            </h4>
            <span className="rounded bg-emerald-100 dark:bg-emerald-950/60 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:text-emerald-200">
              1× WAV Contract
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Creates human-readable folders organized by Card, Section, and Turn for external music players.
          </p>
          <p className="text-xs font-medium text-emerald-800 dark:text-emerald-300" data-book-qa-listening-authority="true">
            {unavailableListeningPackage
              ? 'The selected Audio Package is unavailable. Choose a Voice Source to export.'
              : selectedListeningPackage
              ? `Using Audio Package "${selectedListeningPackage.name}" (v${selectedListeningPackage.revision}) for individual clips and 1× Full Section / Turn WAVs.`
              : 'Using Standard Mode recording defaults (or an exact verified profile below) for this export.'}
          </p>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* Voice Source / Authority Selector (D5) */}
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Voice Source</span>
            <select
              aria-label="Listening ZIP voice source"
              data-book-qa-listening-authority-select="true"
              disabled={controlsDisabled}
              value={listeningAuthorityChoice}
              onChange={e => {
                setListeningOverride({ workspaceUid: workspace?.uid, value: e.target.value });
                setListeningDetails(null);
              }}
              className={SELECT_CLASS}
            >
              {unavailableListeningPackage && <option value={listeningAuthorityChoice} disabled>Selected Audio Package unavailable</option>}
              {effectiveScope === 'workspace' && workspacePackages.length > 0 && (
                <optgroup label="Audio Packages (Selected Workspace)">
                  {workspacePackages.map(pkg => (
                    <option key={pkg.packageId} value={`pkg:${pkg.packageId}`}>
                      Audio Package: {pkg.name} (v{pkg.revision}){pkg.packageId === activeAudioPackage?.packageId ? ' · Active' : ''}
                    </option>
                  ))}
                </optgroup>
              )}
              <option value="standard">
                {effectiveScope === 'workspace' ? 'Standard Mode (Workspace Defaults)' : 'Standard Mode (All Connected Workspaces)'}
              </option>
            </select>
          </label>

          {/* Channels */}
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
        </div>

        {/* Profile / Alternates Option (Adapts cleanly to Package vs Standard Mode) */}
        {selectedListeningPackage ? (
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              data-book-qa-listening-include-alts="true"
              disabled={controlsDisabled}
              checked={listeningPkgAlternates}
              onChange={e => setListeningPkgAlternates(e.target.checked)}
            />
            <span>Also include this Audio Package’s ordered Alternative Local Recordings</span>
          </label>
        ) : (
          <label className="block space-y-1 max-w-md">
            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Standard Profile Selection</span>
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
        )}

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

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button
            type="button"
            disabled={controlsDisabled || unavailableProfile || unavailableListeningPackage || !representations.length}
            data-book-qa-listening-export-btn="true"
            onClick={() => runOperation('normal')}
            className={`min-h-9 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-4 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
          >
            {busyMode === 'normal' ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <Download className="w-3.5 h-3.5" aria-hidden="true" />}
            <span>
              {selectedListeningPackage
                ? `Export Listening ZIP (${selectedListeningPackage.name})`
                : 'Export Listening Audio'}
            </span>
          </button>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            {exactProfile
              ? 'Exact profile selection exports individual recordings only.'
              : 'Full Section / Turn WAV tracks are composed at 1× from verified Split recordings.'}
          </span>
        </div>

        {listeningDetails && (
          <div
            data-book-qa-listening-export-report="true"
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 p-3 space-y-1 text-[11px] text-slate-700 dark:text-slate-200"
          >
            <p className="font-bold text-emerald-800 dark:text-emerald-300" data-book-qa-listening-report-authority={listeningDetails.authority?.mode || 'workspace-default'}>
              Source: {listeningDetails.authority?.mode === 'package'
                ? `Audio Package "${listeningDetails.authority.packageName}" (v${listeningDetails.authority.revision})`
                : 'Standard Workspace Defaults'}
            </p>
            <p className="font-semibold">
              Persisted occurrences: {listeningDetails.persisted} · Export-only 1× Unit WAVs: {listeningDetails.composed}
            </p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">
              Listening omissions: {countsBy(listeningDetails.omissions, row => row.status) || 'none'}
            </p>
          </div>
        )}
      </section>

      {/* Subtle Footer Note: Text-Only Book Data JSON */}
      <p
        data-book-qa-transfer-card="book-json-notice"
        className="flex items-center gap-1.5 px-1 text-[11px] text-slate-500 dark:text-slate-400"
      >
        <FileJson className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>
          Need text-only backup (cards &amp; speakers without audio or Audio Packages)? Export Book JSON from <strong>Book Data</strong>.
        </span>
      </p>
    </div>
  );
}

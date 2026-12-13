import React from 'react';
import { Settings, FolderOpen, RotateCcw, Layers, Terminal, FileArchive, X } from 'lucide-react';
import { GroupedVoiceSelect } from '../common/GroupedVoiceSelect';
import CommitOnReleaseRange from '../common/CommitOnReleaseRange';
import { isEdgeVoiceUnavailable } from '../../constants/voiceConstants';
import { formatEdgeVoiceLabel } from '../../domain/audio/voicePresentationDomain';
import StorageManagerPanel from '../progress/StorageManagerPanel';
import { SafetyConfirmDialog } from '../modals/ConfirmDialog';
import {
  getTextSystemBoundarySummary,
  hasActiveLegacyAudioFolder,
  isLegacyAudioFolderSupported,
  isTableGeneratorSystemSupported,
  isTableStorageSystemSupported
} from '../../domain/view/dataSystemBoundaryDomain';
import { TextSystemAudioCard, TextSystemStorageCard } from './TextSystemBoundaryInfo';
import StartupPreferenceControl from '../common/StartupPreferenceControl.jsx';
import StorageMonitorSection from '../common/StorageMonitorSection.jsx';

export default function MobileSystemControls({
  generatorEngine, setGeneratorEngine, isSystemBusy, aiVoiceName, setAiVoiceName, aiVoices,
  userApiKey, onUserApiKeyChange, geminiOwnerConfigured, geminiOwnerUnlocked, onGeminiOwnerUnlock, onGeminiOwnerLock,
  geminiByokAvailable, geminiByokRegistered, onGeminiByokRegister, onGeminiByokClear, edgeVoices, edgeVoice, setEdgeVoice,
  edgeIndonesianVoice, setEdgeIndonesianVoice, edgeRate, setEdgeRate, edgePitch, setEdgePitch,
  testEdgeBackend, edgeHealth, folderInputRef, currentMapCount, legacyTextAudioCount = null, mode, activeTextEditorModel = null, isBatchDownloading,
  batchSessions, isBatchOpen, setIsBatchOpen, showLogs, setShowLogs, systemLogs, logContainerRef,
  storageRefreshToken, onDatasetCacheCleared, onMasteryReset, onStudyTrackingReset,
  masteryByVocabId, activityByVocabId, currentVocabIds, onProgressRestored
}) {
  const [clearZipConfirmOpen, setClearZipConfirmOpen] = React.useState(false);
  const [detachFolderConfirmOpen, setDetachFolderConfirmOpen] = React.useState(false);
  const [resetCoverageConfirmOpen, setResetCoverageConfirmOpen] = React.useState(false);
  const [clearGeneratedRamConfirmOpen, setClearGeneratedRamConfirmOpen] = React.useState(false);
  const [previewEdgeRate, setPreviewEdgeRate] = React.useState(null);
  const [previewEdgePitch, setPreviewEdgePitch] = React.useState(null);
  const displayEdgeRate = previewEdgeRate === null ? edgeRate : previewEdgeRate;
  const displayEdgePitch = previewEdgePitch === null ? edgePitch : previewEdgePitch;
  const legacyAudioFolderSupported = isLegacyAudioFolderSupported({ mode, activeTextEditorModel });
  const hasActiveAudioFolder = hasActiveLegacyAudioFolder({
    mode,
    activeTextEditorModel,
    tableAudioFolderActive: Boolean(folderInputRef?.tableAudioFolderSummary?.active),
    legacyTextAudioCount: Number.isFinite(legacyTextAudioCount) ? legacyTextAudioCount : currentMapCount
  });
  const tableGeneratorSupported = isTableGeneratorSystemSupported({ mode });
  const tableStorageSupported = isTableStorageSystemSupported({ mode });
  const textSystemSummary = getTextSystemBoundarySummary({ mode, activeTextEditorModel });
  return (
    <>
              <div className="bg-white dark:bg-slate-900/80 p-3 rounded-xl border border-slate-200/90 dark:border-slate-700/80 shadow-xs">
                <StartupPreferenceControl compact />
              </div>

              <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-xs transition-colors">
                  <h3 className="text-sm font-bold text-slate-800 dark:text-white mb-3 flex items-center gap-2"><Settings className="w-4 h-4"/> {tableGeneratorSupported ? 'System & TTS' : 'Text System'}</h3>
                  {tableGeneratorSupported ? (
                    <>
                      <div className="grid grid-cols-2 bg-slate-100 dark:bg-slate-700 p-1 rounded-lg mb-3"><button disabled={isSystemBusy} onClick={() => setGeneratorEngine('gemini')} className={`px-2 py-1.5 rounded text-xs font-bold ${generatorEngine === 'gemini' ? 'bg-white dark:bg-slate-600 text-purple-600 dark:text-purple-400 shadow-sm' : 'text-slate-500'}`}>Gemini</button><button disabled={isSystemBusy} onClick={() => setGeneratorEngine('edge')} className={`px-2 py-1.5 rounded text-xs font-bold ${generatorEngine === 'edge' ? 'bg-white dark:bg-slate-600 text-teal-600 dark:text-teal-400 shadow-sm' : 'text-slate-500'}`}>Edge</button></div>
                      {generatorEngine === 'gemini' ? <div className="space-y-2"><select disabled={isSystemBusy} className="w-full text-xs p-2 border rounded bg-white dark:bg-slate-700 dark:border-slate-600 dark:text-white" onChange={e => setAiVoiceName(e.target.value)} value={aiVoiceName}>{aiVoices.map(v => <option key={v.id} value={v.id}>{v.label}</option>)}</select><input type="password" autoComplete="off" placeholder={geminiOwnerUnlocked ? "Owner Key Active (server)" : geminiByokRegistered ? "Your API key is registered" : "Your Gemini API Key"} className={`text-xs border border-slate-300 dark:border-slate-600 rounded px-3 py-2 w-full dark:bg-slate-700 dark:text-white ${geminiOwnerUnlocked ? 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800 text-green-700 dark:text-green-400' : ''}`} value={geminiOwnerUnlocked || geminiByokRegistered ? "" : userApiKey} disabled={geminiOwnerUnlocked || geminiByokRegistered || !geminiByokAvailable} onChange={onUserApiKeyChange} /><p className={`text-[9px] text-right font-bold ${geminiOwnerUnlocked ? 'text-green-600' : geminiByokRegistered ? 'text-purple-600' : 'text-amber-600'}`}>{geminiOwnerUnlocked ? 'OWNER • server key protected' : geminiByokRegistered ? 'BYOK • protected on this device' : 'LOCKED • API key required'}</p>{!geminiOwnerUnlocked && !geminiByokRegistered && geminiByokAvailable && <button type="button" disabled={isSystemBusy || !userApiKey.trim()} onClick={onGeminiByokRegister} className="w-full py-2 rounded border border-indigo-200 dark:border-indigo-800 text-xs font-bold text-indigo-700 dark:text-indigo-300 disabled:opacity-50">Save My API Key</button>}{!geminiOwnerUnlocked && geminiByokRegistered && <button type="button" disabled={isSystemBusy} onClick={onGeminiByokClear} className="w-full py-2 rounded border border-slate-200 dark:border-slate-600 text-xs font-bold text-slate-600 dark:text-slate-300 disabled:opacity-50">Remove My API Key</button>}{!geminiOwnerUnlocked && geminiOwnerConfigured && <button type="button" disabled={isSystemBusy} onClick={onGeminiOwnerUnlock} className="w-full py-2 rounded border border-purple-200 dark:border-purple-800 text-xs font-bold text-purple-700 dark:text-purple-300">Owner Unlock</button>}{geminiOwnerUnlocked && <button type="button" disabled={isSystemBusy} onClick={onGeminiOwnerLock} className="w-full py-2 rounded border border-slate-200 dark:border-slate-600 text-xs font-bold text-slate-600 dark:text-slate-300">Owner Lock</button>}{!geminiByokAvailable && !geminiOwnerUnlocked && <p className="text-[9px] text-amber-600">BYOK vault is not configured on this server.</p>}</div> : <div className="space-y-2"><GroupedVoiceSelect voices={edgeVoices} selectedValue={edgeVoice} onChange={e => setEdgeVoice(e.target.value)} disabled={isSystemBusy} className="w-full text-xs p-2 border rounded bg-white dark:bg-slate-700 dark:border-slate-600 dark:text-white" context="main"/><GroupedVoiceSelect voices={edgeVoices} selectedValue={edgeIndonesianVoice} onChange={e => setEdgeIndonesianVoice(e.target.value)} disabled={isSystemBusy} className="w-full text-xs p-2 border rounded bg-white dark:bg-slate-700 dark:border-slate-600 dark:text-white" context="meaning"/>{(isEdgeVoiceUnavailable(edgeVoice, edgeVoices) || isEdgeVoiceUnavailable(edgeIndonesianVoice, edgeVoices)) && <div className="rounded border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-2 py-1.5 text-[9px] font-bold text-amber-800 dark:text-amber-200" role="alert" data-table-edge-unavailable-warning="mobile">Unavailable Edge voice selected ({[edgeVoice, edgeIndonesianVoice].filter(voiceId => isEdgeVoiceUnavailable(voiceId, edgeVoices)).map(voiceId => formatEdgeVoiceLabel(voiceId, { edgeVoices })).join(', ')}). Switch voice before generating.</div>}<div className="grid grid-cols-2 gap-2"><label className="text-[9px] text-slate-500">Rate ({displayEdgeRate > 0 ? '+' : ''}{displayEdgeRate}%)<CommitOnReleaseRange disabled={isSystemBusy} min={-50} max={50} step={10} value={edgeRate} onPreview={setPreviewEdgeRate} onCommit={next => setEdgeRate(parseInt(next, 10))} className="w-full accent-teal-600" aria-label="Rate"/></label><label className="text-[9px] text-slate-500">Pitch ({displayEdgePitch > 0 ? '+' : ''}{displayEdgePitch}Hz)<CommitOnReleaseRange disabled={isSystemBusy} min={-20} max={20} step={5} value={edgePitch} onPreview={setPreviewEdgePitch} onCommit={next => setEdgePitch(parseInt(next, 10))} className="w-full accent-teal-600" aria-label="Pitch"/></label></div><button onClick={testEdgeBackend} className="w-full py-2 rounded border border-teal-200 dark:border-teal-800 text-xs font-bold text-teal-700 dark:text-teal-300">Backend: {edgeHealth.status.toUpperCase()} • Test</button></div>}
                      {mode === 'table' && <button
                          type="button"
                          disabled={isSystemBusy && !isBatchDownloading}
                          onClick={() => { const next = !isBatchOpen; setIsBatchOpen(next); if (next) setShowLogs(false); }}
                          className={`mt-3 w-full min-h-10 rounded-lg border text-[10px] font-black flex items-center justify-center gap-1.5 disabled:opacity-50 ${isBatchOpen ? 'bg-purple-600 border-purple-600 text-white' : 'bg-purple-50/70 dark:bg-purple-950/20 border-purple-200 dark:border-purple-800 text-purple-700 dark:text-purple-300'}`}
                      ><Layers className="w-3.5 h-3.5"/> {isBatchDownloading ? 'Batch • Running' : 'Batch'}{(batchSessions?.length || 0) > 0 && <span className={`ml-0.5 inline-flex min-w-4 items-center justify-center rounded-full px-1 text-[8px] ${isBatchOpen ? 'bg-white/20 text-white' : 'bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-200'}`}>{batchSessions.length}</span>}</button>}
                    </>
                  ) : (
                    <TextSystemAudioCard summary={textSystemSummary} />
                  )}
                  {legacyAudioFolderSupported ? (
                    hasActiveAudioFolder ? (
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <button disabled={isSystemBusy} onClick={() => folderInputRef.refreshAudioFolder?.() ?? folderInputRef.current?.click()} className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-md text-xs font-bold transition border bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300 border-green-200 dark:border-green-800 disabled:opacity-50"><RotateCcw className="w-3.5 h-3.5"/> Refresh</button>
                        <button disabled={isSystemBusy} onClick={() => folderInputRef.openAudioFolder?.({ forcePicker: true }) ?? folderInputRef.current?.click()} className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-md text-xs font-bold transition border bg-green-600 text-white border-green-700 disabled:opacity-50"><FolderOpen className="w-3.5 h-3.5"/> Change</button>
                      </div>
                    ) : (
                      <button disabled={isSystemBusy} onClick={() => folderInputRef.openAudioFolder?.({ forcePicker: false }) ?? folderInputRef.current?.click()} className="mt-3 w-full flex items-center justify-center gap-2 px-3 py-2 rounded-md text-xs font-bold transition border bg-slate-800 dark:bg-slate-700 text-white border-slate-900 dark:border-slate-600 disabled:opacity-50"><FolderOpen className="w-3.5 h-3.5"/> Load Audio Folder</button>
                    )
                  ) : activeTextEditorModel === 'structured-v1' ? (
                    <div data-structured-text-audio-folder-notice="mobile" className="mt-3 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/40 px-2.5 py-2 text-[10px] text-slate-500 dark:text-slate-400">
                      Structured Text manages audio in the <span className="font-bold text-slate-700 dark:text-slate-200">Audio</span> tab (Staging, Audio Library &amp; Portable ZIP). Legacy Audio Folder is not used here.
                    </div>
                  ) : (
                    <div data-legacy-audio-folder-pending="mobile" className="mt-3 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/40 px-2.5 py-2 text-[10px] text-slate-500 dark:text-slate-400">
                      Audio Folder is available for Table and Legacy Text documents.
                    </div>
                  )}
                  {mode === 'table' && folderInputRef?.tableAudioFolderSummary?.active && <button disabled={isSystemBusy} onClick={() => setDetachFolderConfirmOpen(true)} className="mt-2 w-full flex items-center justify-center gap-1.5 rounded border border-amber-200 dark:border-amber-800 px-2 py-2 text-[10px] font-bold text-amber-700 dark:text-amber-300 disabled:opacity-35"><X className="h-3.5 w-3.5"/> Detach Audio Folder</button>}
                  {mode === 'table' && <div className="mt-2 rounded-lg border border-indigo-100 dark:border-indigo-900 bg-indigo-50/50 dark:bg-indigo-950/15 p-2">
                    <div className="flex items-center justify-between gap-2 mb-1.5"><span className="text-[9px] font-black uppercase text-indigo-600 dark:text-indigo-300">Audio ZIP</span>{(folderInputRef?.tableAudioZipSummary?.archiveCount || 0) > 0 && <span className="text-[8px] text-slate-400">{folderInputRef.tableAudioZipSummary.archiveCount} ZIP • {folderInputRef.tableAudioZipSummary.matchedCount} matched</span>}</div>
                    <div className="grid grid-cols-2 gap-2"><button disabled={isSystemBusy} onClick={() => folderInputRef.openAudioZip?.()} className="flex items-center justify-center gap-1.5 rounded bg-indigo-600 px-2 py-2 text-[10px] font-bold text-white disabled:opacity-50"><FileArchive className="h-3.5 w-3.5"/> Add ZIP</button><button disabled={isSystemBusy || !(folderInputRef?.tableAudioZipSummary?.archiveCount > 0)} onClick={() => setClearZipConfirmOpen(true)} className="flex items-center justify-center gap-1.5 rounded border border-slate-200 dark:border-slate-700 px-2 py-2 text-[10px] font-bold text-slate-600 dark:text-slate-300 disabled:opacity-35"><X className="h-3.5 w-3.5"/> Clear ZIP</button></div>
                    <p className="mt-1.5 text-[8px] text-slate-400">Folder stays active; ZIP is indexed and read lazily per audio.</p>
                  </div>}
                  {mode === 'table' && <div className="mt-2 grid grid-cols-2 gap-2"><button disabled={isSystemBusy} onClick={() => setResetCoverageConfirmOpen(true)} title="Reset Audio Coverage Memory" aria-label="Reset Audio Coverage Memory" className="flex items-center justify-center gap-1 rounded border border-sky-200 dark:border-sky-800 px-1.5 py-2 text-[9px] font-bold text-sky-700 dark:text-sky-300 disabled:opacity-35"><RotateCcw className="h-3 w-3"/> Coverage</button><button disabled={isSystemBusy} onClick={() => setClearGeneratedRamConfirmOpen(true)} title="Clear RAM" aria-label="Clear RAM" className="flex items-center justify-center gap-1 rounded border border-violet-200 dark:border-violet-900 px-1.5 py-2 text-[9px] font-bold text-violet-700 dark:text-violet-300 disabled:opacity-35"><X className="h-3 w-3"/> RAM</button></div>}
              </div>

              {tableStorageSupported ? (
                <>
                  <StorageMonitorSection scope="table" includeOrigin compact title="Table Storage Monitor" />
                  <StorageManagerPanel
                    refreshToken={storageRefreshToken}
                    onDatasetCacheCleared={onDatasetCacheCleared}
                    onMasteryReset={onMasteryReset}
                    onStudyTrackingReset={onStudyTrackingReset}
                    masteryByVocabId={masteryByVocabId}
                    activityByVocabId={activityByVocabId}
                    currentVocabIds={currentVocabIds}
                    onProgressRestored={onProgressRestored}
                  />
                </>
              ) : (
                <TextSystemStorageCard summary={textSystemSummary} />
              )}

              <div className="bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-xs">
                  <button
                      type="button"
                      onClick={() => { const next = !showLogs; setShowLogs(next); if (next) setIsBatchOpen(false); }}
                      className={`w-full min-h-10 rounded-lg border text-[10px] font-black flex items-center justify-center gap-1.5 ${showLogs ? 'bg-slate-800 dark:bg-slate-600 border-slate-800 dark:border-slate-500 text-white' : 'border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-300'}`}
                  ><Terminal className="w-3.5 h-3.5"/> Logs</button>
                  {showLogs && (
                      <div ref={logContainerRef} className="mt-3 max-h-44 overflow-y-auto rounded-xl bg-slate-950 p-2.5 font-mono text-[9px] text-slate-300 custom-scrollbar">
                          {systemLogs?.length ? systemLogs.slice(-16).map((log, index) => (
                              <div key={`${log.time}-${index}`} className="border-b border-slate-800/80 py-1 last:border-b-0">
                                  <span className="text-slate-500">[{log.time}]</span>{' '}
                                  <span className={log.type === 'Error' ? 'text-red-400' : log.type === 'Warn' ? 'text-yellow-400' : 'text-blue-400'}>{log.type}</span>: {log.message}
                              </div>
                          )) : <div className="py-2 text-center italic text-slate-500">No logs available.</div>}
                      </div>
                  )}
              </div>
      <SafetyConfirmDialog
        open={tableStorageSupported && detachFolderConfirmOpen}
        title="Detach Table audio folder?"
        message="Detaches the Table audio folder from ProLingo and clears cached Table audio links. Original files in your folder are never deleted. Any loaded ZIP archives remain active."
        confirmLabel="Detach Folder"
        onCancel={() => setDetachFolderConfirmOpen(false)}
        onConfirm={() => { setDetachFolderConfirmOpen(false); folderInputRef.detachAudioFolder?.(); }}
      />
      <SafetyConfirmDialog
        open={tableStorageSupported && clearZipConfirmOpen}
        title="Clear loaded ZIP archives?"
        message={`Detaches ${folderInputRef?.tableAudioZipSummary?.archiveCount || 0} loaded ZIP archive(s) from this ProLingo session. Original ZIP files are untouched, your Audio Folder remains active, and coverage will be recalculated from active sources.`}
        confirmLabel="Clear ZIP"
        onCancel={() => setClearZipConfirmOpen(false)}
        onConfirm={() => { setClearZipConfirmOpen(false); folderInputRef.clearAudioZip?.(); }}
      />
      <SafetyConfirmDialog
        open={tableStorageSupported && clearGeneratedRamConfirmOpen}
        title="Clear runtime audio cache?"
        message="Releases temporary runtime ObjectURLs and playback memory only. Blobs stored in Audio Staging IndexedDB, folders, ZIPs, CSV data, and export history remain untouched."
        confirmLabel="Clear Audio RAM"
        onCancel={() => setClearGeneratedRamConfirmOpen(false)}
        onConfirm={() => { setClearGeneratedRamConfirmOpen(false); folderInputRef.clearGeneratedAudioRam?.(); }}
      />
      <SafetyConfirmDialog
        open={tableStorageSupported && resetCoverageConfirmOpen}
        title="Reset Table audio coverage memory?"
        message="Clears Table exported/downloaded coverage history only. Audio Staging IndexedDB, loaded Folder/ZIP sources, and CSV data remain untouched."
        confirmLabel="Reset Coverage"
        onCancel={() => setResetCoverageConfirmOpen(false)}
        onConfirm={() => { setResetCoverageConfirmOpen(false); folderInputRef.resetAudioCoverageMemory?.(); }}
      />
    </>
  );
}

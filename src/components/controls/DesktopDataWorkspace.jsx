import { APP_DATA_MANAGER_RELEASE_NOTE } from '../../constants/appMetadata';
import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRightToLine, BookOpen, Lock, Unlock, Layers, Upload, X, FileDown, History, RotateCcw } from 'lucide-react';
import { V510_SOURCE_KEYS, V510_SOURCE_LABELS } from '../../constants/datasetConstants';
import DataFormatGuide from './DataFormatGuide.jsx';
import TextLibraryShell from '../text/TextLibraryShell.jsx';
import TextStructuredEditor from '../text/TextStructuredEditor.jsx';
import { getTextWorkspaceBadge, getTextWorkspaceLabel } from '../../domain/text/textWorkspaceTaxonomyDomain.js';

export default function DesktopDataWorkspace({
  mode, textareaRef, isSystemBusy, isLocked, textContent, handleInputContentChange, handleInsertTab,
  bookQaMode = false, onCreateBookQaSample, onOpenTableData = null,
  setLockedStates, isMultiSourceMode, dirtySourceKeys, isCsvDirty, openFullPackPicker,
  sourceDiagnostics, sourceChangeSummaries, sourcePack, openSourcePicker, removeSourceLayer,
  saveUpdatedSource, exportMergedDataset, csvChangeSummary, setIsChangeReviewOpen, undoStack,
  undoLastDataChange, lastDraftAutoSaveAt, textLibraryCatalog, activeTextDocument, activeTextDocumentTree,
  activeTextDocumentId, activeTextEditorModel, textLibraryCommandBusy, textLibraryCommandError,
  handleTextLibrarySelectDocument, handleTextLibraryCreateDocument, handleTextLibraryCreateCollection, handleTextLibraryRenameDocument,
  handleTextLibraryMoveDocument, handleTextLibraryDeleteDocument, handleTextLibraryRenameCollection, handleTextLibraryDeleteCollection,
  handleTextLibraryStructuredCommand, structuredTextAudioCoverageMap
}) {
  const [textWorkspaceOpen, setTextWorkspaceOpen] = useState(false);
  const [textDataSection, setTextDataSection] = useState('library');
  const textModeLabel = getTextWorkspaceLabel(activeTextDocument, activeTextEditorModel);
  const textModeBadge = getTextWorkspaceBadge(activeTextDocument, activeTextEditorModel);
  const textBlockCount = activeTextDocumentTree?.blocks?.length || 0;
  const textSegmentCount = useMemo(() => (activeTextDocumentTree?.blocks || []).reduce((sum, block) => sum + (block.segments?.length || 0), 0), [activeTextDocumentTree]);
  const textSourceCount = activeTextDocumentTree?.__packActions?.sourceAttachments?.length || 0;
  return (
    mode === 'text' ? (
              <div className="flex-1 p-3 bg-white dark:bg-slate-800">
                <section className="rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/45 dark:bg-indigo-950/20 p-3 space-y-3" data-text-data-mini="true">
                  <div className="flex items-start gap-2">
                    <BookOpen className="w-4 h-4 text-indigo-600 dark:text-indigo-300 mt-0.5"/>
                    <div className="min-w-0 flex-1">
                      <p className="text-[10px] font-black text-slate-700 dark:text-slate-200">Text Data</p>
                      <p className="mt-0.5 text-[8px] text-slate-400 truncate">{textModeLabel} • {activeTextDocument?.title || 'No active Workspace'}</p>
                    </div>
                    <span className="px-1.5 py-1 rounded-md bg-white dark:bg-slate-800 border border-indigo-100 dark:border-indigo-900 text-[8px] font-black text-indigo-600 dark:text-indigo-300">{textModeBadge}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 text-center">
                    <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/30 p-2"><p className="text-sm font-black text-slate-700 dark:text-slate-200">{textBlockCount}</p><p className="text-[7px] font-black uppercase text-slate-400">{activeTextEditorModel === 'legacy-line-v1' ? 'Lines' : 'Cards'}</p></div>
                    <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/30 p-2"><p className="text-sm font-black text-slate-700 dark:text-slate-200">{textSegmentCount}</p><p className="text-[7px] font-black uppercase text-slate-400">{activeTextEditorModel === 'legacy-line-v1' ? 'Playable' : 'Segments'}</p></div>
                  </div>
                  <p className="text-[8px] text-slate-400">Sources {textSourceCount} • Library / Create / Manage / Transfer</p>
                  <button type="button" onClick={() => setTextWorkspaceOpen(true)} className="w-full min-h-11 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-black transition active:scale-[0.99]">OPEN DATA WORKSPACE</button>
                </section>

                {typeof document !== 'undefined' && textWorkspaceOpen && createPortal(<div className="fixed inset-0 z-[150] flex items-center justify-center p-2 md:p-4 overflow-hidden" data-text-data-workspace="true">
                  <button type="button" aria-label="Close Text Data workspace" onClick={() => setTextWorkspaceOpen(false)} className="absolute inset-0 bg-slate-950/60 backdrop-blur-[1px]"/>
                  <section className="relative z-10 w-full max-w-6xl h-[calc(100dvh-1rem)] md:h-[calc(100dvh-2rem)] max-h-[960px] min-h-0 min-w-0 overflow-hidden rounded-2xl border border-indigo-200 dark:border-indigo-900 bg-white dark:bg-slate-900 shadow-2xl flex flex-col">
                    <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
                      <BookOpen className="w-5 h-5 text-indigo-600 dark:text-indigo-300"/>
                      <div className="min-w-0 flex-1"><h2 className="text-sm font-black text-slate-800 dark:text-white">Text Data Workspace</h2><p className="text-[9px] text-slate-400">Library • Create • Manage • Transfer • content editor stays inside Library</p></div>
                      <button type="button" onClick={() => setTextWorkspaceOpen(false)} className="w-10 h-10 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500"><X className="w-4 h-4"/></button>
                    </div>
                    <div className="flex-1 min-h-0 min-w-0 overflow-y-auto overflow-x-hidden overscroll-contain custom-scrollbar p-3 md:p-4 space-y-3">
                      <TextLibraryShell
                        catalog={textLibraryCatalog}
                        activeDocument={activeTextDocument}
                        activeDocumentTree={activeTextDocumentTree}
                        activeDocumentId={activeTextDocumentId}
                        isBusy={textLibraryCommandBusy}
                        error={textLibraryCommandError}
                        onSelectDocument={handleTextLibrarySelectDocument}
                        onCreateDocument={handleTextLibraryCreateDocument}
                        onCreateCollection={handleTextLibraryCreateCollection}
                        onRenameDocument={handleTextLibraryRenameDocument}
                        onMoveDocument={handleTextLibraryMoveDocument}
                        onDeleteDocument={handleTextLibraryDeleteDocument}
                        onRenameCollection={handleTextLibraryRenameCollection}
                        onDeleteCollection={handleTextLibraryDeleteCollection}
                        onStructuredCommand={handleTextLibraryStructuredCommand}
                        onSectionChange={setTextDataSection}
                        bookQaMode={bookQaMode}
                        onCreateBookQaSample={onCreateBookQaSample}
                      />
                      {bookQaMode && textDataSection === 'transfer' && <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[10px] text-amber-800 dark:border-amber-900 dark:bg-amber-950/20 dark:text-amber-200" role="note">Use Portable Audio ZIP in the Reader for scoped recording transfers. Document transfer, backup/restore and filesystem attachment remain disabled in Book QA.</p>}
                      {textDataSection === 'library' && (activeTextEditorModel === 'legacy-line-v1' ? <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50/40 dark:bg-amber-950/10 p-3 space-y-2" data-text-library-content-editor="legacy">
                        <div><p className="text-[10px] font-black text-amber-700 dark:text-amber-300">Legacy pronunciation sandbox</p><p className="text-[8px] text-slate-400">One word, phrase, or sentence per line. Global Player uses browser TTS for fast pronunciation practice; no Paragraph/Conversation Card setup is required.</p></div>
                        <textarea ref={textareaRef} disabled={isSystemBusy || textLibraryCommandBusy} readOnly={isLocked || isSystemBusy || textLibraryCommandBusy} className={`w-full min-h-[220px] text-xs font-mono p-3 border rounded-lg resize-y focus:outline-indigo-500 transition-colors shadow-inner ${isLocked || isSystemBusy || textLibraryCommandBusy ? 'bg-slate-100 dark:bg-slate-950 text-slate-500' : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-white'} dark:border-slate-700`} placeholder="Type a word, phrase, or sentence to practise pronunciation" value={textContent} onChange={(e) => handleInputContentChange(e.target.value)} />
                        <div className="flex justify-end items-center gap-2"><button disabled={isLocked || isSystemBusy || textLibraryCommandBusy} onClick={handleInsertTab} className="text-[9px] px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-slate-500"><ArrowRightToLine className="w-3 h-3 inline mr-1"/>Add Tab</button><button disabled={isSystemBusy || textLibraryCommandBusy} onClick={() => setLockedStates(prev => ({ ...prev, [mode]: !prev[mode] }))} className="text-[9px] px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-slate-500">{isLocked ? <><Lock className="w-3 h-3 inline mr-1"/>Locked</> : <><Unlock className="w-3 h-3 inline mr-1"/>Unlocked</>}</button></div>
                      </div> : <div className="space-y-2" data-text-library-content-editor="structured"><div className="px-1 text-[8px] font-bold uppercase tracking-wide text-emerald-600 dark:text-emerald-400">Workspace Content • Card/Segment editor</div>{bookQaMode && <p className="rounded border border-amber-200 bg-amber-50 px-2 py-1.5 text-[8px] text-amber-800 dark:border-amber-900 dark:bg-amber-950/20 dark:text-amber-200">Direct content editing is read-only in A1a. Use the transactional v2 sample actions in CREATE to verify native content commands; full editor parity is A3.</p>}<TextStructuredEditor documentTree={activeTextDocumentTree} isBusy={textLibraryCommandBusy || isSystemBusy || bookQaMode} error={textLibraryCommandError} onCommand={handleTextLibraryStructuredCommand} audioCoverageMap={structuredTextAudioCoverageMap}/></div>)}
                    </div>
                  </section>
                </div>, document.body)}
              </div>
            ) : (
              <div className="flex-1 p-3.5 bg-transparent flex flex-col gap-3">
                {typeof onOpenTableData === 'function' ? (
                  <section className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/55 p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Layers className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">Table Data Manager</span>
                      </div>
                      <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${isMultiSourceMode ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-200' : 'bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}>
                        {isMultiSourceMode ? `Multi${dirtySourceKeys.length ? ` · ${dirtySourceKeys.length}` : ''}` : 'Single'}
                      </span>
                    </div>
                    <p className="text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                      Manage saved decks, multi-source layers, CSV templates, demos, and retained recordings in one view.
                    </p>
                    <button
                      type="button"
                      onClick={() => onOpenTableData('library')}
                      className="w-full min-h-9 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors"
                    >
                      Open Table Data Manager
                    </button>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button type="button" onClick={() => onOpenTableData('import')} className="min-h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-300">
                        Sources &amp; Format
                      </button>
                      <button type="button" onClick={() => onOpenTableData('audio')} className="min-h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-300">
                        Audio &amp; Legacy
                      </button>
                      <button type="button" onClick={() => onOpenTableData('demo')} className="min-h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-300">
                        Demos
                      </button>
                      <button type="button" onClick={() => onOpenTableData('info')} className="min-h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-300">
                        Information
                      </button>
                    </div>
                  </section>
                ) : (
                  <DataFormatGuide environment="table" />
                )}

                {isCsvDirty && (
                  <div className="rounded-xl border border-amber-200/90 dark:border-amber-800/80 bg-amber-50/75 dark:bg-amber-950/30 p-3 space-y-2">
                    <div className="grid grid-cols-3 gap-1.5 text-center">
                      <div className="rounded-lg bg-white/80 dark:bg-slate-900/50 p-1.5"><div className="text-sm font-bold text-emerald-600 dark:text-emerald-400">+{csvChangeSummary.added}</div><div className="text-[10px] text-slate-500">New</div></div>
                      <div className="rounded-lg bg-white/80 dark:bg-slate-900/50 p-1.5"><div className="text-sm font-bold text-amber-600 dark:text-amber-400">~{csvChangeSummary.modified}</div><div className="text-[10px] text-slate-500">Edited</div></div>
                      <div className="rounded-lg bg-white/80 dark:bg-slate-900/50 p-1.5"><div className="text-sm font-bold text-rose-600 dark:text-rose-400">-{csvChangeSummary.deleted}</div><div className="text-[10px] text-slate-500">Deleted</div></div>
                    </div>
                    {lastDraftAutoSaveAt && <p className="text-[10px] text-center text-slate-500 dark:text-slate-400">Draft autosaved at {new Date(lastDraftAutoSaveAt).toLocaleTimeString()}</p>}
                  </div>
                )}
              </div>
            )
  );
}

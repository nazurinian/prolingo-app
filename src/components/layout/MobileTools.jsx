import React, { useEffect, useRef, useState } from 'react';
import { Volume2, ToggleRight, ToggleLeft } from 'lucide-react';
import PlayerBrowserTtsControls from '../controls/PlayerBrowserTtsControls';
import TextStructuredAudioControls from '../text/TextStructuredAudioControls.jsx';
import MobileLearnControls from '../controls/MobileLearnControls';
import MobileDataControls from '../controls/MobileDataControls';
import MobileSystemControls from '../controls/MobileSystemControls';
import TableLocalAudioVoiceControls from '../controls/TableLocalAudioVoiceControls';

const MobileTools = ({
  dataCommands,
  sidebarSection, bookQaMode = false, handleCreateBookQaSample,
  bookQaMobileDrawerSlot = null,
  renderControlSectionTabs,
  currentMapCount,
  mode,
  renderStatusBadge,
  tableAudioVoiceOptions = [],
  tableLocalAudioVoiceMode = 'auto',
  setTableLocalAudioVoiceMode,
  tableAudioVoicePriority = [],
  moveTableLocalAudioVoicePriority,
  preferLocalAudio,
  setPreferLocalAudio,
  isSystemBusy,
  voices,
  selectedVoice,
  setSelectedVoice,
  indonesianVoices,
  selectedIndonesianVoice,
  setSelectedIndonesianVoice,
  showIndonesianBrowserVoice = mode === 'table',
  rate,
  setRate,
  meaningRate,
  setMeaningRate,
  ratesLinked,
  setRatesLinked,
  structuredTextModeActive = false,
  textStructuredPreferences = {},
  defaultStructuredTextVoiceId = null,
  defaultStructuredMeaningVoiceId = null,
  handleStructuredTextDocumentVoiceChange,
  handleStructuredTextSpeakerVoiceChange,
  handleStructuredTextDisplayModeChange,
  handleStructuredTextPlaybackChannelModeChange,
  handleStructuredTextPlaybackFeelChange,
  structuredTextAudioSidebarControls = null,
  renderPlaybackSequenceBuilder,
  isMemoryMode,
  setIsMemoryMode,
  memorySettings,
  setMemorySettings,
  advancedDatasetStats,
  isMultiSourceMode,
  dirtySourceKeys,
  isCsvDirty,
  openFullPackPicker,
  sourceDiagnostics,
  sourceChangeSummaries,
  sourcePack,
  openSourcePicker,
  removeSourceLayer,
  saveUpdatedSource,
  exportMergedDataset,
  savedDecks,
  selectedDeckId,
  handleLoadDeck,
  currentDeckName,
  setCurrentDeckName,
  handleSaveDeck,
  handleDeleteDeckInit,
  csvInputRef,
  openManualAdd,
  playlist,
  tableViewMode,
  exportTableCSV,
  setIsClearDialogOpen,
  csvChangeSummary,
  setIsChangeReviewOpen,
  undoStack,
  undoLastDataChange,
  saveUpdatedCSV,
  generatorEngine,
  setGeneratorEngine,
  aiVoiceName,
  setAiVoiceName,
  aiVoices,
  userApiKey,
  onUserApiKeyChange,
  geminiOwnerConfigured,
  geminiOwnerUnlocked,
  onGeminiOwnerUnlock,
  onGeminiOwnerLock,
  geminiByokAvailable,
  geminiByokRegistered,
  onGeminiByokRegister,
  onGeminiByokClear,
  edgeVoices,
  edgeVoice,
  setEdgeVoice,
  edgeIndonesianVoice,
  setEdgeIndonesianVoice,
  edgeRate,
  setEdgeRate,
  edgePitch,
  setEdgePitch,
  testEdgeBackend,
  edgeHealth,
  folderInputRef,
  isBatchDownloading,
  isBatchStopping,
  batchStatusText,
  batchConfig,
  setBatchConfig,
  runBatchDownload,
  tableCoverage,
  structuredTextBatch,
  batchSessions = [],
  stagingRecords = [],
  stagingSummary = null,
  batchAvailabilityById = {},
  onExportCurrentMp3 = null,
  onExportBatchSessions = null,
  onClearBatchStaging = null,
  onDeleteBatchHistory = null,
  directMp3Limit = 10,
  DownloadCloudIcon,
  isBatchOpen,
  setIsBatchOpen,
  showLogs,
  setShowLogs,
  systemLogs,
  logContainerRef,
  storageRefreshToken,
  onDatasetCacheCleared,
  onMasteryReset,
  onStudyTrackingReset,
  masteryByVocabId,
  activityByVocabId,
  currentVocabIds,
  onProgressRestored,
  textLibraryCatalog, activeTextDocument, activeTextDocumentTree, activeTextDocumentId, activeTextEditorModel = null, legacyTextAudioCount = null,
  textLibraryCommandBusy, textLibraryCommandError, handleTextLibrarySelectDocument, handleTextLibraryCreateDocument,
  handleTextLibraryCreateCollection, handleTextLibraryRenameDocument, handleTextLibraryMoveDocument, handleTextLibraryDeleteDocument, handleTextLibraryRenameCollection, handleTextLibraryDeleteCollection, handleTextLibraryStructuredCommand,
  structuredTextAudioCoverageMap,
}) => {
  const rootRef = useRef(null);
  const lastScrollTopRef = useRef(0);
  const directionRef = useRef(0);
  const directionDistanceRef = useRef(0);
  const rafRef = useRef(0);
  const [controlTabsVisible, setControlTabsVisible] = useState(true);

  useEffect(() => {
    const scrollHost = rootRef.current?.parentElement;
    if (!scrollHost) return undefined;

    lastScrollTopRef.current = Math.max(0, scrollHost.scrollTop || 0);
    directionRef.current = 0;
    directionDistanceRef.current = 0;

    const updateFromScroll = () => {
      rafRef.current = 0;
      const nextTop = Math.max(0, scrollHost.scrollTop || 0);
      const delta = nextTop - lastScrollTopRef.current;
      lastScrollTopRef.current = nextTop;

      if (nextTop <= 12) {
        directionRef.current = 0;
        directionDistanceRef.current = 0;
        setControlTabsVisible(true);
        return;
      }

      if (Math.abs(delta) < 1) return;
      const nextDirection = delta > 0 ? 1 : -1;
      if (directionRef.current !== nextDirection) {
        directionRef.current = nextDirection;
        directionDistanceRef.current = 0;
      }
      directionDistanceRef.current += Math.abs(delta);

      if (nextDirection > 0 && nextTop > 96 && directionDistanceRef.current >= 14) {
        setControlTabsVisible(false);
        directionDistanceRef.current = 0;
      } else if (nextDirection < 0 && directionDistanceRef.current >= 8) {
        setControlTabsVisible(true);
        directionDistanceRef.current = 0;
      }
    };

    const handleScroll = () => {
      if (rafRef.current) return;
      rafRef.current = window.requestAnimationFrame(updateFromScroll);
    };

    scrollHost.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      scrollHost.removeEventListener('scroll', handleScroll);
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    };
  }, []);

  useEffect(() => {
    setControlTabsVisible(true);
    directionRef.current = 0;
    directionDistanceRef.current = 0;
  }, [sidebarSection]);

  if (bookQaMode && bookQaMobileDrawerSlot) {
    return (
      <div ref={rootRef} className="min-h-full">
        {bookQaMobileDrawerSlot}
      </div>
    );
  }

  return (
      <div ref={rootRef} className="p-4 space-y-4">
          <div
              className={`sticky top-0 z-20 -mx-1 pt-1 pb-2 bg-slate-50/95 dark:bg-slate-900/95 backdrop-blur-sm transition-[transform,opacity] duration-200 ease-out motion-reduce:transition-none will-change-transform ${controlTabsVisible ? 'translate-y-0 opacity-100' : '-translate-y-full opacity-0 pointer-events-none'}`}
              onFocusCapture={() => setControlTabsVisible(true)}
          >
              <div className="flex items-center justify-between px-1 mb-2">
                  <div>
                      <p className="text-[9px] font-black uppercase tracking-[0.18em] text-indigo-600 dark:text-indigo-400">Control Center</p>
                      <p className="text-[9px] text-slate-400">Same sections as desktop sidebar.</p>
                  </div>
                  <span className="text-[8px] font-black px-2 py-1 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400">{sidebarSection.toUpperCase()}</span>
              </div>
              {renderControlSectionTabs(true)}
          </div>

          {sidebarSection === 'player' && mode === 'table' && <>
              <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm transition-colors">
                  <h3 className="text-sm font-bold text-slate-800 dark:text-white mb-3 flex items-center gap-2"><Volume2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400"/> Player</h3>
                  <div className={`p-3 rounded-lg border mb-3 ${currentMapCount > 0 ? 'bg-indigo-50 dark:bg-indigo-900/20 border-indigo-100 dark:border-indigo-800' : 'bg-slate-50 dark:bg-slate-700 border-slate-100 dark:border-slate-600'}`}>
                      <div className="flex justify-between items-center mb-1"><p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">Audio Source ({mode})</p>{renderStatusBadge()}</div>
                      <button onClick={() => currentMapCount > 0 && setPreferLocalAudio(!preferLocalAudio)} disabled={currentMapCount === 0 || isSystemBusy} className={`w-full flex items-center justify-between px-2 py-1.5 rounded text-xs font-bold transition-all ${currentMapCount === 0 || isSystemBusy ? 'opacity-50 cursor-not-allowed' : 'hover:bg-white dark:hover:bg-slate-600 hover:shadow-sm'}`}>
                          <span className={preferLocalAudio ? "text-indigo-700 dark:text-indigo-300" : "text-slate-500 dark:text-slate-400"}>{preferLocalAudio ? "Source: Local/Generated" : "Source: Browser TTS"}</span>
                          {preferLocalAudio ? <ToggleRight className="w-5 h-5 text-indigo-600 dark:text-indigo-400"/> : <ToggleLeft className="w-5 h-5 text-slate-400"/>}
                      </button>
                      <TableLocalAudioVoiceControls
                          mode={mode}
                          voiceOptions={tableAudioVoiceOptions}
                          voiceMode={tableLocalAudioVoiceMode}
                          onVoiceModeChange={setTableLocalAudioVoiceMode}
                          voicePriority={tableAudioVoicePriority}
                          onMovePriority={moveTableLocalAudioVoicePriority}
                          slotCount={currentMapCount}
                          disabled={isSystemBusy}
                      />
                  </div>
                  <PlayerBrowserTtsControls
                    voices={voices}
                    selectedVoice={selectedVoice}
                    setSelectedVoice={setSelectedVoice}
                    isSystemBusy={isSystemBusy}
                    mode={mode}
                    indonesianVoices={indonesianVoices}
                    selectedIndonesianVoice={selectedIndonesianVoice}
                    setSelectedIndonesianVoice={setSelectedIndonesianVoice}
                    showIndonesianVoice={showIndonesianBrowserVoice}
                    structuredTextModeActive={structuredTextModeActive}
                    rate={rate}
                    setRate={setRate}
                    meaningRate={meaningRate}
                    setMeaningRate={setMeaningRate}
                    ratesLinked={ratesLinked}
                    setRatesLinked={setRatesLinked}
                  />
              </div>
          </>}

          {bookQaMode && ['audio', 'system'].includes(sidebarSection) && <p role="note" data-book-qa-tools-limit="true" className="p-3 text-xs">Use Body audio in the Reader to configure and generate audio for this Book QA library.</p>}
          {!bookQaMode && sidebarSection === 'audio' && mode === 'text' && <div className="space-y-3">
              {structuredTextModeActive ? <TextStructuredAudioControls {...structuredTextAudioSidebarControls}/> : <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm">
                <p className="text-[10px] font-black uppercase text-indigo-700 dark:text-indigo-300">Legacy Audio</p>
                <p className="text-[8px] text-slate-400 mb-2">EN-only voice and speed.</p>
                <PlayerBrowserTtsControls voices={voices} selectedVoice={selectedVoice} setSelectedVoice={setSelectedVoice} isSystemBusy={isSystemBusy} mode="text" indonesianVoices={[]} selectedIndonesianVoice={null} setSelectedIndonesianVoice={() => {}} showIndonesianVoice={false} structuredTextModeActive={false} rate={rate} setRate={setRate}/>
              </div>}
          </div>}

          {!bookQaMode && sidebarSection === 'learn' && <MobileLearnControls
              mode={mode}
              renderPlaybackSequenceBuilder={renderPlaybackSequenceBuilder}
              isMemoryMode={isMemoryMode}
              setIsMemoryMode={setIsMemoryMode}
              memorySettings={memorySettings}
              setMemorySettings={setMemorySettings}
              advancedDatasetStats={advancedDatasetStats}
          />}

          {sidebarSection === 'data' && dataCommands}
          {sidebarSection === 'data' && <MobileDataControls
              bookQaMode={bookQaMode}
              onCreateBookQaSample={handleCreateBookQaSample}
              mode={mode}
              isMultiSourceMode={isMultiSourceMode}
              dirtySourceKeys={dirtySourceKeys}
              isSystemBusy={isSystemBusy}
              isCsvDirty={isCsvDirty}
              openFullPackPicker={openFullPackPicker}
              sourceDiagnostics={sourceDiagnostics}
              sourceChangeSummaries={sourceChangeSummaries}
              sourcePack={sourcePack}
              openSourcePicker={openSourcePicker}
              removeSourceLayer={removeSourceLayer}
              saveUpdatedSource={saveUpdatedSource}
              exportMergedDataset={exportMergedDataset}
              savedDecks={savedDecks}
              selectedDeckId={selectedDeckId}
              handleLoadDeck={handleLoadDeck}
              currentDeckName={currentDeckName}
              setCurrentDeckName={setCurrentDeckName}
              handleSaveDeck={handleSaveDeck}
              handleDeleteDeckInit={handleDeleteDeckInit}
              csvInputRef={csvInputRef}
              openManualAdd={openManualAdd}
              playlist={playlist}
              tableViewMode={tableViewMode}
              exportTableCSV={exportTableCSV}
              setIsClearDialogOpen={setIsClearDialogOpen}
              csvChangeSummary={csvChangeSummary}
              setIsChangeReviewOpen={setIsChangeReviewOpen}
              undoStack={undoStack}
              undoLastDataChange={undoLastDataChange}
              saveUpdatedCSV={saveUpdatedCSV}
              textLibraryCatalog={textLibraryCatalog}
              activeTextDocument={activeTextDocument}
              activeTextDocumentTree={activeTextDocumentTree}
              activeTextDocumentId={activeTextDocumentId}
              textLibraryCommandBusy={textLibraryCommandBusy}
              textLibraryCommandError={textLibraryCommandError}
              handleTextLibrarySelectDocument={handleTextLibrarySelectDocument}
              handleTextLibraryCreateDocument={handleTextLibraryCreateDocument}
              handleTextLibraryCreateCollection={handleTextLibraryCreateCollection}
              handleTextLibraryRenameDocument={handleTextLibraryRenameDocument}
              handleTextLibraryMoveDocument={handleTextLibraryMoveDocument}
              handleTextLibraryDeleteDocument={handleTextLibraryDeleteDocument}
              handleTextLibraryRenameCollection={handleTextLibraryRenameCollection}
              handleTextLibraryDeleteCollection={handleTextLibraryDeleteCollection}
              handleTextLibraryStructuredCommand={handleTextLibraryStructuredCommand}
              structuredTextAudioCoverageMap={structuredTextAudioCoverageMap}
              activeTextEditorModel={activeTextEditorModel}
              legacyTextAudioCount={legacyTextAudioCount}
              isBatchOpen={isBatchOpen}
              setIsBatchOpen={setIsBatchOpen}
              isBatchDownloading={isBatchDownloading}
          />}

          {!bookQaMode && sidebarSection === 'system' && <MobileSystemControls
              generatorEngine={generatorEngine}
              setGeneratorEngine={setGeneratorEngine}
              isSystemBusy={isSystemBusy}
              aiVoiceName={aiVoiceName}
              setAiVoiceName={setAiVoiceName}
              aiVoices={aiVoices}
              userApiKey={userApiKey}
              onUserApiKeyChange={onUserApiKeyChange}
              geminiOwnerConfigured={geminiOwnerConfigured}
              geminiOwnerUnlocked={geminiOwnerUnlocked}
              onGeminiOwnerUnlock={onGeminiOwnerUnlock}
              onGeminiOwnerLock={onGeminiOwnerLock}
              geminiByokAvailable={geminiByokAvailable}
              geminiByokRegistered={geminiByokRegistered}
              onGeminiByokRegister={onGeminiByokRegister}
              onGeminiByokClear={onGeminiByokClear}
              edgeVoices={edgeVoices}
              edgeVoice={edgeVoice}
              setEdgeVoice={setEdgeVoice}
              edgeIndonesianVoice={edgeIndonesianVoice}
              setEdgeIndonesianVoice={setEdgeIndonesianVoice}
              edgeRate={edgeRate}
              setEdgeRate={setEdgeRate}
              edgePitch={edgePitch}
              setEdgePitch={setEdgePitch}
              testEdgeBackend={testEdgeBackend}
              edgeHealth={edgeHealth}
              folderInputRef={folderInputRef}
              currentMapCount={currentMapCount}
              mode={mode}
              isBatchDownloading={isBatchDownloading}
              isBatchStopping={isBatchStopping}
              batchStatusText={batchStatusText}
              batchConfig={batchConfig}
              setBatchConfig={setBatchConfig}
              advancedDatasetStats={advancedDatasetStats}
              runBatchDownload={runBatchDownload}
              tableCoverage={tableCoverage}
              structuredTextBatch={structuredTextBatch}
              batchSessions={batchSessions}
              stagingRecords={stagingRecords}
              stagingSummary={stagingSummary}
              batchAvailabilityById={batchAvailabilityById}
              onExportCurrentMp3={onExportCurrentMp3}
              onExportBatchSessions={onExportBatchSessions}
              onClearBatchStaging={onClearBatchStaging}
              onDeleteBatchHistory={onDeleteBatchHistory}
              directMp3Limit={directMp3Limit}
              DownloadCloudIcon={DownloadCloudIcon}
              activeTextEditorModel={activeTextEditorModel}
              legacyTextAudioCount={legacyTextAudioCount}
              isBatchOpen={isBatchOpen}
              setIsBatchOpen={setIsBatchOpen}
              showLogs={showLogs}
              setShowLogs={setShowLogs}
              systemLogs={systemLogs}
              logContainerRef={logContainerRef}
              storageRefreshToken={storageRefreshToken}
              onDatasetCacheCleared={onDatasetCacheCleared}
              onMasteryReset={onMasteryReset}
              onStudyTrackingReset={onStudyTrackingReset}
              masteryByVocabId={masteryByVocabId}
              activityByVocabId={activityByVocabId}
              currentVocabIds={currentVocabIds}
              onProgressRestored={onProgressRestored}
          />}
      </div>
  );
};

export default MobileTools;

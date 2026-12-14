import { tableJobLabel, getTableBatchTelemetrySnapshot, subscribeTableBatchTelemetry } from '../../services/audio/audioBatchTelemetryService.js';
import React, { useRef } from 'react';
import { createPortal } from 'react-dom';
import { SlidersHorizontal } from 'lucide-react';
import Header from './Header';
import { SHARED_CONTROL_TOKENS } from '../text/presentation/sharedDesignTokens.js';
import BottomPlayerBar from './BottomPlayerBar';
import SidebarShell from './SidebarShell';
import SidebarTopControls from './SidebarTopControls';
import PlayerAudioSourceControls from '../controls/PlayerAudioSourceControls';
import PlayerBrowserTtsControls from '../controls/PlayerBrowserTtsControls';
import TextStructuredAudioControls from '../text/TextStructuredAudioControls.jsx';
import DesktopLearnControls from '../controls/DesktopLearnControls';
import DesktopDataActions from '../controls/DesktopDataActions';
import DesktopDataWorkspace from '../controls/DesktopDataWorkspace';
import DesktopSystemControls from '../controls/DesktopSystemControls';
import ChangeReviewModal from '../modals/ChangeReviewModal';
import ManualEditorModal from '../modals/ManualEditorModal';
import { RevertAllConfirmModal, DeleteVocabularyModal, ClearViewModal, DeleteDeckModal } from '../modals/ConfirmDialog';
import TableDataManagerModal from '../table/TableDataManagerModal.jsx';
import { createEmptySourcePack } from '../../utils/multiSourceUtils';
import { MOBILE_AUX_TOP_OFFSET, MOBILE_BOTTOM_PLAYER_RESERVE_CSS, getMobilePlayerTopOffset } from '../../constants/layoutConstants';
import { isSurfaceTop } from '../../services/navigation/appNavigation.js';
import { usePresentationOverlayFocus } from '../text/presentation/usePresentationOverlayFocus.js';

const MobileToolsSurface = ({ open, onClose, children, unified, extraTop = 0 }) => {
  const panelRef = useRef(null);
  usePresentationOverlayFocus({
    open, panelRef, onClose, kind: 'tools', contain: false,
    focusOnly: unified ? () => isSurfaceTop('sidebar') : false,
    returnFocus: () => document.querySelector('[data-mobile-controls-toggle]')
  });
  return (
    <div
      ref={panelRef}
      tabIndex={-1}
      role="region"
      aria-label="Mobile Tools"
      data-mobile-tools-surface="true"
      hidden={!open}
      className="fixed inset-0 z-40 overflow-y-auto overscroll-contain bg-slate-50 dark:bg-slate-900 md:hidden"
      style={{ paddingTop: `${MOBILE_AUX_TOP_OFFSET + extraTop}px`, paddingBottom: MOBILE_BOTTOM_PLAYER_RESERVE_CSS }}
    >
      {children}
    </div>
  );
};
import { getTextWorkspaceBadge } from '../../domain/text/textWorkspaceTaxonomyDomain';

export const renderMainAppShellView = (props) => {
  const {
    isMobile, showAppBar, isSidebarOpen, setIsSidebarOpen, goHome, navigationWarning, isSystemBusy,
    bookQaMode = false, bookQaDatabaseName = '', bookQaRefreshing = false, bookQaPending = false, onBookQaRefresh = null, onOpenBookQaData = null, onOpenTableData = null, tableDataOpen = false, tableDataTab = 'library', onCloseTableData = null, tablePendingFolderCount = 0, bookQaRefreshError = null, handleCreateBookQaSample, uatTabSlot, uatTable, productionBook = false,
    playerDetails, setPlayerDetails, dataCommands, tableData = null, detachTable, savedDecks, selectedDeckId, handleLoadDeck, handleDeleteDeckInit, currentDeckName, setCurrentDeckName,
    handleSaveDeck, mode, isCsvDirty, csvChangeSummary, saveUpdatedCSV, folderInputRef, audioZipInputRef,
    sourceInputRef, fullPackInputRef, handleFolderSelect, handleAudioZipSelect, handleSourceUpload, handleFullPackUpload, mobileTab,
    handleMobileTabSwitch, renderWorkspaceTabs, theme, setTheme, handleModeSwitch, sidebarSection, setSidebarSection,
    renderControlSectionTabs, currentMapCount, legacyTextAudioCount = null, renderStatusBadge, tableAudioVoiceOptions, tableLocalAudioVoiceMode, setTableLocalAudioVoiceMode, tableAudioVoicePriority, moveTableLocalAudioVoicePriority, preferLocalAudio, setPreferLocalAudio, generatorEngine,
    setGeneratorEngine, aiVoiceName, setAiVoiceName, aiVoices, edgeVoices, edgeVoice,
    setEdgeVoice, edgeIndonesianVoice, setEdgeIndonesianVoice, edgeRate, setEdgeRate, edgePitch,
    setEdgePitch, edgeHealth, testEdgeBackend, userApiKey, onUserApiKeyChange,
    geminiOwnerConfigured, geminiOwnerUnlocked, onGeminiOwnerUnlock, onGeminiOwnerLock, geminiByokAvailable, geminiByokRegistered, onGeminiByokRegister, onGeminiByokClear,
    batchButtonRef, stopTableJob, isBatchDownloading, setIsBatchOpen, isBatchOpen, renderBatchPopup, debugButtonRef,
    setShowLogs, showLogs, logContainerRef, systemLogs, voices, selectedVoice,
    setSelectedVoice, indonesianVoices, selectedIndonesianVoice, setSelectedIndonesianVoice, rate, setRate, meaningRate, setMeaningRate, ratesLinked, setRatesLinked, showIndonesianBrowserVoice,
    textStructuredPreferences, defaultStructuredTextVoiceId, defaultStructuredMeaningVoiceId, handleStructuredTextDocumentVoiceChange, handleStructuredTextSpeakerVoiceChange, handleStructuredTextDisplayModeChange, handleStructuredTextPlaybackChannelModeChange, handleStructuredTextPlaybackFeelChange,
    renderPlaybackSequenceBuilder, isMemoryMode, setIsMemoryMode, memorySettings, setMemorySettings, advancedDatasetStats,
    csvInputRef, handleCSVUpload, openManualAdd, playlist, tableViewMode, exportTableCSV, rangeInput, setRangeInput, handleRangeAdd,
    setIsClearDialogOpen, setIsChangeReviewOpen, undoStack, undoLastDataChange, isMultiSourceMode, textareaRef,
    isLocked, textContent, handleInputContentChange, handleInsertTab, setLockedStates, dirtySourceKeys,
    openFullPackPicker, sourceDiagnostics, sourceChangeSummaries, sourcePack, openSourcePicker, removeSourceLayer,
    saveUpdatedSource, exportMergedDataset, lastDraftAutoSaveAt, renderMobileTools, renderPlaylist, readGlobalPlayer,
    handleSmartNav, handleGlobalPlay, forceStopAll,
    playbackMode, cyclePlaybackMode, setPlaybackMode, setShowAppBar, structuredTextModeActive, textPlaybackRepresentationMode, textPlaybackOrder, textPlaybackChannelMode, onTextPlaybackRepresentationModeChange, onOpenTextPlayer, isChangeReviewOpen,
    applyChangeRevert, setIsRevertAllConfirmOpen, isRevertAllConfirmOpen, revertAllChanges, isManualEditorOpen, closeManualEditor,
    manualEditingId, importedRowCount, sequenceHighWater, manualForm, setManualForm, manualAdvancedOpen,
    setManualAdvancedOpen, saveManualVocabulary, isClearDialogOpen, setTableContent, setCsvBaselineContent, setSourcePack,
    setSequenceHighWater, setManualIdHighWater, setImportedRowCount, setUndoStack, setMasterSearch, setMasterFilter,
    setLocalAudioMapTable, setAudioStatusTable, setTextContent, setLocalAudioMapText, setAudioStatusText, resetFullState, resetTextState, pendingDeleteItem,
    setPendingDeleteItem, confirmDeleteStructuredItem, isDeleteDialogOpen, setIsDeleteDialogOpen, confirmDeleteDeck,
    storageRefreshToken, onDatasetCacheCleared, onMasteryReset, onStudyTrackingReset,
    masteryByVocabId, activityByVocabId, currentVocabIds, onProgressRestored,
    textLibraryCatalog, activeTextDocument, activeTextDocumentTree, activeTextDocumentId, activeTextEditorModel,
    textLibraryCommandBusy, textLibraryCommandError, handleTextLibrarySelectDocument, handleTextLibraryCreateDocument,
    handleTextLibraryCreateCollection, handleTextLibraryRenameDocument, handleTextLibraryMoveDocument, handleTextLibraryDeleteDocument, handleTextLibraryRenameCollection, handleTextLibraryDeleteCollection, handleTextLibraryStructuredCommand,
    structuredTextAudioSidebarControls, structuredTextAudioLibraryControls, structuredTextAudioCoverageMap,
    hideMobileTextDocumentStrip = false,
    bookQaSidebarSlot = null,
    bookQaQuickAudioSlot = null,
    bookQaAudioStudioSlot = null,
    bookQaQuickAudioOpen = false,
    onToggleBookQaQuickAudio = null,
    bookQaQuickAudioSpeedLabel = '1.0×',
    onOpenBookQaAudioStudio = null
  } = props;
  const uatTabHeight = uatTabSlot ? 36 : 0;

  const showWorkspaceControls = !productionBook || mode === 'table' || bookQaMode;
  const mobileTextDocuments = mode === 'text' ? [
    ...(textLibraryCatalog?.rootDocuments || []),
    ...(textLibraryCatalog?.collections || []).flatMap(collection => (collection.documents || []).map(document => ({ ...document, collectionTitle: collection.title })))
  ] : [];

  return (
    <div className={`bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200 font-sans flex flex-col relative transition-colors ${isMobile ? 'min-h-[100dvh] overflow-x-hidden' : 'h-screen overflow-hidden'}`}>
      
      {/* --- UNIFIED MOBILE HEADER GROUP --- */}
      <Header
        isMobile={isMobile}
        showAppBar={showAppBar}
        isSidebarOpen={isSidebarOpen}
        setIsSidebarOpen={setIsSidebarOpen}
        goHome={goHome}
        isSystemBusy={isSystemBusy}
        savedDecks={savedDecks}
        selectedDeckId={selectedDeckId}
        handleLoadDeck={handleLoadDeck}
        handleDeleteDeckInit={handleDeleteDeckInit}
        currentDeckName={currentDeckName}
        setCurrentDeckName={setCurrentDeckName}
        handleSaveDeck={handleSaveDeck}
        mode={mode}
        bookQaMode={bookQaMode}
        productionBook={productionBook}
        bookQaDatabaseName={bookQaDatabaseName}
        bookQaRefreshing={bookQaRefreshing}
        bookQaPending={bookQaPending}
        onOpenBookQaData={onOpenBookQaData}
        onOpenTableData={onOpenTableData || (() => {
          setSidebarSection?.('data');
          if (isMobile) handleMobileTabSwitch?.('tools');
          else setIsSidebarOpen?.(true);
        })}
        tablePendingFolderCount={tablePendingFolderCount}
        uatTabSlot={uatTabSlot}
        uatTable={uatTable}
        onBookQaRefresh={onBookQaRefresh}
        isCsvDirty={isCsvDirty}
        csvChangeSummary={csvChangeSummary}
        saveUpdatedCSV={saveUpdatedCSV}
        folderInputRef={folderInputRef}
        audioZipInputRef={audioZipInputRef}
        csvInputRef={csvInputRef}
        handleCSVUpload={handleCSVUpload}
        sourceInputRef={sourceInputRef}
        fullPackInputRef={fullPackInputRef}
        handleFolderSelect={handleFolderSelect}
        handleAudioZipSelect={handleAudioZipSelect}
        handleSourceUpload={handleSourceUpload}
        handleFullPackUpload={handleFullPackUpload}
        mobileTab={mobileTab}
        handleMobileTabSwitch={handleMobileTabSwitch}
        handleModeSwitch={handleModeSwitch}
        renderWorkspaceTabs={renderWorkspaceTabs}
        textLibraryCatalog={textLibraryCatalog}
        activeTextDocument={activeTextDocument}
        activeTextDocumentId={activeTextDocumentId}
        textLibraryCommandBusy={textLibraryCommandBusy || isSystemBusy}
        handleTextLibrarySelectDocument={handleTextLibrarySelectDocument}
        tableViewMode={tableViewMode}
        rangeInput={rangeInput}
        setRangeInput={setRangeInput}
        handleRangeAdd={handleRangeAdd}
        theme={theme}
        setTheme={setTheme}
        setSidebarSection={setSidebarSection}
        bookQaQuickAudioOpen={bookQaQuickAudioOpen}
        onToggleBookQaQuickAudio={onToggleBookQaQuickAudio}
        bookQaQuickAudioSpeedLabel={bookQaQuickAudioSpeedLabel}
        onOpenBookQaAudioStudio={onOpenBookQaAudioStudio}
      />

      {navigationWarning && <p role="alert" className="fixed bottom-24 left-3 right-3 z-[60] bg-amber-50 text-amber-900 p-2 text-xs">{navigationWarning}</p>}
      {bookQaRefreshError && <p role="alert" data-book-qa-refresh-error={bookQaRefreshError.code} className="fixed bottom-24 left-3 right-3 z-[60] rounded border border-amber-400 bg-amber-50 p-2 text-xs text-amber-900 md:absolute md:bottom-20">
        {bookQaRefreshError.code}: {bookQaRefreshError.message}
      </p>}

      <div className="flex-1 flex overflow-hidden relative z-0">
        
        {showWorkspaceControls && <SidebarShell
          isMobile={isMobile}
          isSidebarOpen={isSidebarOpen}
          setIsSidebarOpen={setIsSidebarOpen}
          mode={mode}
          mobileTab={mobileTab}
          bookQaMode={bookQaMode}
        >
          {bookQaMode && bookQaSidebarSlot ? bookQaSidebarSlot : (
          <div className="flex flex-col h-full min-w-0 w-72 overflow-y-auto overscroll-contain custom-scrollbar pb-6" style={{ scrollbarGutter: 'stable' }}> 
             <div className="p-3.5 border-b border-slate-200/80 dark:border-slate-800 space-y-3.5 flex-shrink-0">
              
              <SidebarTopControls
                productionBook={productionBook}
                uatTable={uatTable}
                theme={theme}
                setTheme={setTheme}
                isSystemBusy={isSystemBusy}
                mode={mode}
                bookQaMode={bookQaMode}
                handleModeSwitch={handleModeSwitch}
                sidebarSection={sidebarSection}
                renderControlSectionTabs={renderControlSectionTabs}
              />

              {sidebarSection === 'player' && mode === 'table' && <>
              <PlayerAudioSourceControls
                currentMapCount={currentMapCount}
                mode={mode}
                renderStatusBadge={renderStatusBadge}
                preferLocalAudio={preferLocalAudio}
                setPreferLocalAudio={setPreferLocalAudio}
                isSystemBusy={isSystemBusy}
                tableAudioVoiceOptions={tableAudioVoiceOptions}
                tableLocalAudioVoiceMode={tableLocalAudioVoiceMode}
                setTableLocalAudioVoiceMode={setTableLocalAudioVoiceMode}
                tableAudioVoicePriority={tableAudioVoicePriority}
                moveTableLocalAudioVoicePriority={moveTableLocalAudioVoicePriority}
                pendingFolder={tableData?.pendingFolder || null}
                onApprovePendingFolder={tableData?.approveFolder || null}
              />

              </>}

              {sidebarSection === 'system' && bookQaMode && <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[9px] text-amber-800 dark:border-amber-900 dark:bg-amber-950/20 dark:text-amber-200">Use Body audio or Title and Heading audio in the Reader for scoped generation. Shared system maintenance is disabled in Book QA.</p>}
              {sidebarSection === 'system' && !bookQaMode && <DesktopSystemControls
                generatorEngine={generatorEngine}
                setGeneratorEngine={setGeneratorEngine}
                isSystemBusy={isSystemBusy}
                aiVoiceName={aiVoiceName}
                setAiVoiceName={setAiVoiceName}
                aiVoices={aiVoices}
                edgeVoices={edgeVoices}
                edgeVoice={edgeVoice}
                setEdgeVoice={setEdgeVoice}
                edgeIndonesianVoice={edgeIndonesianVoice}
                setEdgeIndonesianVoice={setEdgeIndonesianVoice}
                edgeRate={edgeRate}
                setEdgeRate={setEdgeRate}
                edgePitch={edgePitch}
                setEdgePitch={setEdgePitch}
                edgeHealth={edgeHealth}
                testEdgeBackend={testEdgeBackend}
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
                folderInputRef={folderInputRef}
                currentMapCount={currentMapCount}
                mode={mode}
                batchButtonRef={batchButtonRef}
                isBatchDownloading={isBatchDownloading}
                activeTextEditorModel={activeTextEditorModel}
                legacyTextAudioCount={legacyTextAudioCount}
                setIsBatchOpen={setIsBatchOpen}
                isBatchOpen={isBatchOpen}
                debugButtonRef={debugButtonRef}
                setShowLogs={setShowLogs}
                showLogs={showLogs}
                logContainerRef={logContainerRef}
                systemLogs={systemLogs}
                storageRefreshToken={storageRefreshToken}
                onDatasetCacheCleared={onDatasetCacheCleared}
                onMasteryReset={onMasteryReset}
                onStudyTrackingReset={onStudyTrackingReset}
                masteryByVocabId={masteryByVocabId}
                activityByVocabId={activityByVocabId}
                currentVocabIds={currentVocabIds}
                onProgressRestored={onProgressRestored}
                pendingFolder={tableData?.pendingFolder || null}
                onApprovePendingFolder={tableData?.approveFolder || null}
              />}

              {sidebarSection === 'player' && mode === 'table' && <>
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

              </>}

              {sidebarSection === 'audio' && mode === 'text' && bookQaMode && <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[9px] text-amber-800 dark:border-amber-900 dark:bg-amber-950/20 dark:text-amber-200">Use Body audio in the Reader to configure and generate audio for this Book QA library.</p>}
              {sidebarSection === 'audio' && mode === 'text' && !bookQaMode && <div className="space-y-3">
                {structuredTextModeActive ? <TextStructuredAudioControls {...structuredTextAudioSidebarControls}/> : <>
                  <div className="rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/40 dark:bg-indigo-950/15 p-3">
                    <p className="text-[10px] font-black uppercase text-indigo-700 dark:text-indigo-300">Legacy Audio</p>
                    <p className="text-[8px] text-slate-400 mb-2">Legacy is EN-only: choose Browser TTS voice and speed here.</p>
                    <PlayerBrowserTtsControls voices={voices} selectedVoice={selectedVoice} setSelectedVoice={setSelectedVoice} isSystemBusy={isSystemBusy} mode="text" indonesianVoices={[]} selectedIndonesianVoice={null} setSelectedIndonesianVoice={() => {}} showIndonesianVoice={false} structuredTextModeActive={false} rate={rate} setRate={setRate}/>
                  </div>
                </>}
              </div>}

              {sidebarSection === 'learn' && bookQaMode && <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[9px] text-amber-800 dark:border-amber-900 dark:bg-amber-950/20 dark:text-amber-200">Table learning controls are not part of the Book QA host.</p>}
              {sidebarSection === 'learn' && !bookQaMode && <DesktopLearnControls
                  mode={mode}
                  renderPlaybackSequenceBuilder={renderPlaybackSequenceBuilder}
                  isMemoryMode={isMemoryMode}
                  setIsMemoryMode={setIsMemoryMode}
                  memorySettings={memorySettings}
                  setMemorySettings={setMemorySettings}
                  advancedDatasetStats={advancedDatasetStats}
              />}

              {sidebarSection === 'data' && bookQaMode && <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/20 dark:text-amber-200">Open Book Data in the AppBar to manage this library, edit Book content or transfer JSON.</p>}
              {sidebarSection === 'data' && dataCommands}
              {sidebarSection === 'data' && !bookQaMode && <DesktopDataActions
                mode={mode}
                isSystemBusy={isSystemBusy}
                csvInputRef={csvInputRef}
                handleCSVUpload={handleCSVUpload}
                openManualAdd={openManualAdd}
                playlist={playlist}
                tableViewMode={tableViewMode}
                exportTableCSV={exportTableCSV}
                setIsClearDialogOpen={setIsClearDialogOpen}
                isCsvDirty={isCsvDirty}
                csvChangeSummary={csvChangeSummary}
                setIsChangeReviewOpen={setIsChangeReviewOpen}
                undoStack={undoStack}
                undoLastDataChange={undoLastDataChange}
                saveUpdatedCSV={saveUpdatedCSV}
                isMultiSourceMode={isMultiSourceMode}
                activeTextEditorModel={activeTextEditorModel}
                isBatchOpen={isBatchOpen}
                setIsBatchOpen={setIsBatchOpen}
                isBatchDownloading={isBatchDownloading}
              />}
            </div>
            
            {sidebarSection === 'data' && <DesktopDataWorkspace
              onCreateBookQaSample={handleCreateBookQaSample}
              onOpenTableData={mode === 'table' ? onOpenTableData : null}
              mode={mode}
              bookQaMode={bookQaMode}
              textareaRef={textareaRef}
              isSystemBusy={isSystemBusy}
              isLocked={isLocked}
              textContent={textContent}
              handleInputContentChange={handleInputContentChange}
              handleInsertTab={handleInsertTab}
              setLockedStates={setLockedStates}
              isMultiSourceMode={isMultiSourceMode}
              dirtySourceKeys={dirtySourceKeys}
              isCsvDirty={isCsvDirty}
              openFullPackPicker={openFullPackPicker}
              sourceDiagnostics={sourceDiagnostics}
              sourceChangeSummaries={sourceChangeSummaries}
              sourcePack={sourcePack}
              openSourcePicker={openSourcePicker}
              removeSourceLayer={removeSourceLayer}
              saveUpdatedSource={saveUpdatedSource}
              exportMergedDataset={exportMergedDataset}
              csvChangeSummary={csvChangeSummary}
              setIsChangeReviewOpen={setIsChangeReviewOpen}
              undoStack={undoStack}
              undoLastDataChange={undoLastDataChange}
              lastDraftAutoSaveAt={lastDraftAutoSaveAt}
              textLibraryCatalog={textLibraryCatalog}
              activeTextDocument={activeTextDocument}
              activeTextDocumentTree={activeTextDocumentTree}
              activeTextDocumentId={activeTextDocumentId}
              activeTextEditorModel={activeTextEditorModel}
              textLibraryCommandBusy={textLibraryCommandBusy || isSystemBusy}
              textLibraryCommandError={textLibraryCommandError}
              handleTextLibrarySelectDocument={handleTextLibrarySelectDocument}
              handleTextLibraryCreateDocument={handleTextLibraryCreateDocument}
              handleTextLibraryCreateCollection={handleTextLibraryCreateCollection}
              handleTextLibraryRenameDocument={handleTextLibraryRenameDocument}
              handleTextLibraryDeleteDocument={handleTextLibraryDeleteDocument}
              handleTextLibraryMoveDocument={handleTextLibraryMoveDocument}
              handleTextLibraryRenameCollection={handleTextLibraryRenameCollection}
              handleTextLibraryDeleteCollection={handleTextLibraryDeleteCollection}
              handleTextLibraryStructuredCommand={handleTextLibraryStructuredCommand}
              structuredTextAudioCoverageMap={structuredTextAudioCoverageMap}
            />}
          </div>
          )}
        </SidebarShell>}

        {mode === 'table' && isBatchDownloading && !isBatchOpen &&
          <RunningJob isMobile={isMobile} open={() => setIsBatchOpen(true)} stop={stopTableJob} />}
        {isBatchOpen && typeof document !== 'undefined' && (() => {
          const batchPopupNode = renderBatchPopup({ inline: true, showClose: true });
          if (!batchPopupNode) return null;
          return createPortal(
            <div className="fixed inset-0 z-[120] flex items-end justify-center md:items-center md:p-5">
              <button
                type="button"
                aria-label="Close Batch workspace"
                onClick={() => setIsBatchOpen(false)}
                className="absolute inset-0 bg-slate-950/55 backdrop-blur-[1px]"
              />
              <section
                className="relative z-10 w-full max-w-2xl overflow-y-auto rounded-t-2xl md:rounded-2xl shadow-2xl custom-scrollbar pb-[env(safe-area-inset-bottom,0px)]"
                style={{ maxHeight: 'min(88dvh, 820px)' }}
                aria-label="Batch workspace"
              >
                {batchPopupNode}
              </section>
            </div>,
            document.body
          );
        })()}

        {/* MAIN BODY AREA */}
        <main data-learning-environment={mode}
          aria-label={mode === 'table' ? 'Table workspace' : mode === 'text' ? 'Book workspace' : 'Legacy workspace'}
          className={`flex-1 bg-slate-50 dark:bg-slate-950 ${mode === 'text' ? 'min-w-0' : ''} ${isMobile ? '' : 'overflow-hidden relative flex flex-col'}`}
        >
            
            {/* 4. TABLE WORKSPACE SHELL (Desktop) */}
            {!isMobile && mode === 'table' && renderWorkspaceTabs(false)}

            {showWorkspaceControls && <MobileToolsSurface unified={productionBook}
              extraTop={uatTabHeight}
              open={isMobile && mobileTab === 'tools'}
              onClose={() => handleMobileTabSwitch?.('player')}
            >
              {renderMobileTools()}
            </MobileToolsSurface>}

            <div className={`${mobileTab === 'player' ? 'block' : 'hidden'} md:block ${isMobile ? '' : 'flex-1 overflow-hidden p-0'}`}>
                 {/* 5. SPACER OTOMATIS */}
                 <div className={`${!isMobile && (mode === 'table' || (bookQaMode && mode === 'text' && structuredTextModeActive)) ? 'h-full w-full' : `max-w-4xl mx-auto px-2 md:px-4 ${isMobile ? 'h-auto' : 'h-full pt-2 md:pt-4'}`}`}
                      style={{ 
                          paddingTop: isMobile ? `${getMobilePlayerTopOffset(mode) + uatTabHeight}px` : '0'
                      }}
                 >
                    {showWorkspaceControls && !bookQaMode && isMobile && mode === 'text' && !hideMobileTextDocumentStrip && <div className="mb-1.5 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 px-1.5 py-1 shadow-xs" data-mobile-text-document-strip="true">
                      <div className="flex items-center gap-1 overflow-x-auto overscroll-x-contain custom-scrollbar">
                        {mobileTextDocuments.map(document => <button key={document.id} type="button" aria-busy={textLibraryCommandBusy || undefined} onClick={() => { if (!textLibraryCommandBusy) handleTextLibrarySelectDocument?.(document.id); }} className={`shrink-0 min-h-9 max-w-[200px] rounded-lg border px-2.5 py-1 text-left inline-flex items-center gap-1.5 transition-colors ${document.id === activeTextDocumentId ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200'}`}>
                          <span className="truncate text-[11px] font-bold">{document.title}</span><span className={`shrink-0 rounded px-1 py-0.5 text-[8px] font-bold uppercase ${document.id === activeTextDocumentId ? 'bg-indigo-500/70 text-indigo-50' : 'bg-slate-200/80 dark:bg-slate-700 text-slate-500 dark:text-slate-300'}`}>{getTextWorkspaceBadge(document)}</span>
                        </button>)}
                        {!mobileTextDocuments.length && <span className="shrink-0 px-2 text-[11px] text-slate-400">No Text data yet</span>}
                        <button type="button" onClick={() => { setSidebarSection?.('data'); handleMobileTabSwitch?.('tools'); }} className="shrink-0 min-h-9 rounded-lg border border-indigo-200 dark:border-indigo-800 px-2.5 text-[10px] font-bold text-indigo-700 dark:text-indigo-300">DATA</button>
                      </div>
                    </div>}
                    {renderPlaylist()}
                 </div>
            </div>

        </main>
      </div>

      {/* BOTTOM BAR - FIXED BOTTOM */}
      {showWorkspaceControls && <BottomPlayerBar expanded={playerDetails} setExpanded={setPlayerDetails} tableMode={mode === 'table'}
        isMobile={isMobile}
        readPlayer={readGlobalPlayer}
        handleSmartNav={handleSmartNav}
        handleGlobalPlay={handleGlobalPlay}
        forceStopAll={forceStopAll}
        playbackMode={playbackMode}
        cyclePlaybackMode={cyclePlaybackMode}
        setPlaybackMode={setPlaybackMode}
        structuredTextModeActive={structuredTextModeActive}
        textPlaybackRepresentationMode={textPlaybackRepresentationMode}
        textPlaybackOrder={textPlaybackOrder}
        textPlaybackChannelMode={textPlaybackChannelMode}
        onTextPlaybackRepresentationModeChange={onTextPlaybackRepresentationModeChange}
        onOpenTextPlayer={onOpenTextPlayer}
        bookQaMode={bookQaMode}
      />}
      {isChangeReviewOpen && (
        <ChangeReviewModal
          setIsChangeReviewOpen={setIsChangeReviewOpen}
          isCsvDirty={isCsvDirty}
          csvChangeSummary={csvChangeSummary}
          applyChangeRevert={applyChangeRevert}
          undoStack={undoStack}
          undoLastDataChange={undoLastDataChange}
          setIsRevertAllConfirmOpen={setIsRevertAllConfirmOpen}
          saveUpdatedCSV={saveUpdatedCSV}
          isMultiSourceMode={isMultiSourceMode}
        />
      )}

      <RevertAllConfirmModal
        isRevertAllConfirmOpen={isRevertAllConfirmOpen}
        setIsRevertAllConfirmOpen={setIsRevertAllConfirmOpen}
        revertAllChanges={revertAllChanges}
      />

      <ManualEditorModal
        isManualEditorOpen={isManualEditorOpen}
        closeManualEditor={closeManualEditor}
        manualEditingId={manualEditingId}
        importedRowCount={importedRowCount}
        sequenceHighWater={sequenceHighWater}
        manualForm={manualForm}
        setManualForm={setManualForm}
        manualAdvancedOpen={manualAdvancedOpen}
        setManualAdvancedOpen={setManualAdvancedOpen}
        saveManualVocabulary={saveManualVocabulary}
      />

      {isClearDialogOpen && (
        <ClearViewModal
          onCancel={() => setIsClearDialogOpen(false)}
          onConfirm={() => {
            if (mode === 'table') {
              if (!detachTable()) return;
                setTableContent(''); setCsvBaselineContent(''); setSourcePack(createEmptySourcePack());
              setSequenceHighWater(0); setManualIdHighWater(0); setImportedRowCount(0); setUndoStack([]);
              setMasterSearch(''); setMasterFilter('all'); setLocalAudioMapTable({}); setAudioStatusTable('idle');
              setLockedStates(p => ({...p, table: false}));
              setIsClearDialogOpen(false);
              resetFullState();
              return;
            }
            setTextContent('');
            setLockedStates(p => ({...p, text: false}));
            setIsClearDialogOpen(false);
            resetTextState();
          }}
        />
      )}

      <DeleteVocabularyModal
        pendingDeleteItem={pendingDeleteItem}
        setPendingDeleteItem={setPendingDeleteItem}
        confirmDeleteStructuredItem={confirmDeleteStructuredItem}
      />

      {isDeleteDialogOpen && (
        <DeleteDeckModal
          onCancel={() => setIsDeleteDialogOpen(false)}
          onConfirm={confirmDeleteDeck}
        />
      )}

      {mode === 'table' && tableDataOpen && tableData && (
        <TableDataManagerModal
          open={Boolean(tableDataOpen)}
          initialTab={tableDataTab}
          onClose={onCloseTableData}
          tableData={tableData}
          savedDecks={savedDecks}
          selectedDeckId={selectedDeckId}
          currentDeckName={currentDeckName}
          setCurrentDeckName={setCurrentDeckName}
          handleSaveDeck={handleSaveDeck}
          isSystemBusy={isSystemBusy}
          playlist={playlist}
          tableViewMode={tableViewMode}
          isCsvDirty={isCsvDirty}
          csvChangeSummary={csvChangeSummary}
          saveUpdatedCSV={saveUpdatedCSV}
          setIsChangeReviewOpen={setIsChangeReviewOpen}
          undoStack={undoStack}
          undoLastDataChange={undoLastDataChange}
          isMultiSourceMode={isMultiSourceMode}
          dirtySourceKeys={dirtySourceKeys}
          sourcePack={sourcePack}
          sourceDiagnostics={sourceDiagnostics}
          sourceChangeSummaries={sourceChangeSummaries}
          openFullPackPicker={openFullPackPicker}
          openSourcePicker={openSourcePicker}
          removeSourceLayer={removeSourceLayer}
          saveUpdatedSource={saveUpdatedSource}
          exportMergedDataset={exportMergedDataset}
          folderInputRef={folderInputRef}
          lastDraftAutoSaveAt={lastDraftAutoSaveAt}
        />
      )}

      {bookQaMode && mode === 'text' && typeof onToggleBookQaQuickAudio === 'function' && (!isMobile || mobileTab === 'player') && !playerDetails && (
        <button
          type="button"
          onClick={onToggleBookQaQuickAudio}
          aria-label="Quick Audio"
          title={bookQaQuickAudioSpeedLabel === 'Choose audio' ? 'Quick Audio — Choose audio' : `Quick Audio (${bookQaQuickAudioSpeedLabel})`}
          aria-expanded={bookQaQuickAudioOpen}
          data-book-qa-quick-audio-trigger={isMobile ? 'mobile' : 'desktop'}
          style={{
            bottom: isMobile
              ? 'calc(var(--prolingo-player-height, 108px) + 10px)'
              : 'calc(var(--prolingo-player-height, 74px) + 14px)'
          }}
          className={`fixed z-30 h-11 w-11 rounded-full border inline-flex items-center justify-center shadow-lg transition-colors motion-reduce:transition-none ${SHARED_CONTROL_TOKENS.focusRing} ${
            isMobile ? 'right-3.5' : 'right-5'
          } ${
            bookQaQuickAudioOpen
              ? 'border-indigo-600 bg-indigo-600 text-white'
              : 'border-slate-200/95 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 text-indigo-600 dark:text-indigo-300 hover:border-indigo-400 dark:hover:border-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 backdrop-blur-sm'
          }`}
        >
          <SlidersHorizontal aria-hidden="true" className="h-5 w-5" />
        </button>
      )}
      {bookQaMode && bookQaQuickAudioSlot}
      {bookQaAudioStudioSlot}
    </div>
  );
};

function RunningJob({ isMobile = false, open, stop }) {
  const job = React.useSyncExternalStore(subscribeTableBatchTelemetry, getTableBatchTelemetrySnapshot);
  const total = Number(job?.total || 0);
  const processed = Number(job?.processed || 0);
  const percent = Number(job?.percent || 0);
  const packaging = job?.packaging?.status;
  const phaseLabel = packaging === 'packing'
    ? 'Packaging ZIP'
    : job?.status === 'running-storage'
      ? 'Saving locally'
      : job?.status === 'running'
        ? 'Generating'
        : String(job?.status || 'running').replaceAll('-', ' ');
  return (
    <div
      role="status"
      data-table-running-job-chip="true"
      className={`fixed right-3 z-[90] flex items-center gap-2.5 max-w-[calc(100vw-1.5rem)] rounded-xl border border-slate-200/95 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 px-3 py-2 text-xs text-slate-900 dark:text-white shadow-xl backdrop-blur-sm ${
        isMobile ? 'top-[54px]' : 'top-[70px]'
      }`}
    >
      <button
        type="button"
        onClick={open}
        title="Open Batch Download panel"
        className={`flex flex-col items-start gap-1 min-w-0 text-left rounded-md hover:text-indigo-700 dark:hover:text-indigo-200 transition-colors ${SHARED_CONTROL_TOKENS.focusRing}`}
      >
        <span className="font-semibold tabular-nums truncate max-w-[200px] sm:max-w-[260px]">
          {tableJobLabel(job)} {percent}% &middot; <span className="text-slate-500 dark:text-slate-300 font-medium">{phaseLabel}</span>
          {total > 0 ? ` (${processed}/${total})` : ''}
        </span>
        <span className="h-1.5 w-36 sm:w-44 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
          <span className="block h-full rounded-full bg-indigo-600 dark:bg-indigo-400 transition-[width] duration-200" style={{ width: `${percent}%` }} />
        </span>
      </button>
      <button
        type="button"
        onClick={stop}
        aria-label={`Stop ${tableJobLabel(job)}`}
        className={`min-h-8 rounded-lg bg-red-600 hover:bg-red-700 px-2.5 text-[11px] font-semibold text-white transition-colors shrink-0 ${SHARED_CONTROL_TOKENS.focusRing}`}
      >
        Stop
      </button>
    </div>
  );
}

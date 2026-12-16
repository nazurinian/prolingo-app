import { useTableLibrary } from './hooks/useTableLibrary.js';
import { libraryInventory, emptyCatalog, projectPriorReceipts } from './domain/audio/tableCompatibility.js';
import { libraryUrl, clearLibraryUrls } from './services/persistence/tableLibrary.js';
import { recoverTransfer } from './services/persistence/tableTransfer.js';
import BookDemos from './components/text/management/BookDemos.jsx';
import { resolveTableSpeech } from './domain/audio/browserTtsVoiceDecisionDomain.js';
import TableDataCommands from './components/table/TableDataCommands.jsx';
import { useTableViewport } from './hooks/useTableViewport.js';
import { attachToRows, playableInventory, recordingIntent } from './domain/audio/tableRecording.js';
import { tableBusy, tableOperation, withTableMedia } from './services/audio/tableOperation.js';
import { navigationId } from './services/navigation/navigationPath.js';
import { storageMonitor } from './services/persistence/storageMonitor.js';
import { useWorkOwner } from './hooks/useWorkOwner.js';
import { prepareDeparture } from './services/navigation/departure.js';
import { requestVisit, useAppNavigation, useNavigationLayer, useUnloadGuard } from './services/navigation/appNavigation.js';
import { freeDeckName, useTableDeckWriter } from './hooks/useTableDeckWriter.js';
/* ProLingo - Modular Application Shell */
/* eslint-disable no-control-regex */
// eslint-disable-next-line no-unused-vars
import React, { useState, useEffect, useRef, memo, useMemo, useCallback, useLayoutEffect, useSyncExternalStore } from 'react';
import { useMainAppPrimaryState } from './hooks/useMainAppPrimaryState';
import { useMainAppRuntimeRefs } from './hooks/useMainAppRuntimeRefs';
import { useDeckProgress, DeckProgress } from './hooks/useDeckProgress.js';
import { initializeDecks } from './services/progress/deckProgress.js';
import { withTableWriter } from './services/persistence/tableWriter.js';
import DeckDialog from './components/table/DeckDialog.jsx';
import { useMasteryFilterState } from './hooks/useMasteryFilterState';
import { 
  Play, Pause, RotateCcw, Volume2, Settings, Trash2, List, Mic, Globe, 
  CheckCircle, Save, Upload, Table, SkipBack, SkipForward, X, 
  Wand2, Download, Loader2, FolderOpen, Database, Shuffle, Repeat, Repeat1, FileText,
  ToggleLeft, ToggleRight, AlertCircle, PanelLeftClose, PanelLeftOpen, Lock, Unlock,
  Hash, Music, Bot, AlertTriangle, Terminal, XCircle, ChevronDown, Layers, Smartphone,
  Monitor, Cpu, CheckSquare, Square, ChevronRight, MoreHorizontal, ArrowRightToLine,
  Languages, Eye, EyeOff, Brain, BookOpen, Plus, Send, ListPlus, MinusCircle, Eraser,
  ChevronsUp, MoreVertical, LayoutTemplate, ArrowRight, Server, CloudLightning,
  Edit3, FileDown, Search, History, AlignLeft
} from 'lucide-react';
import {
  recordStartupEnvironmentActivity,
  resolveInitialStartupState,
  writeSessionNavigation
} from './services/persistence/startupPreferenceService.js';
import { GroupedVoiceSelect } from './components/common/GroupedVoiceSelect';
import { HighlightedText } from './components/common/HighlightedText';
import { LandingPage } from './components/landing/LandingPage';
import Header from './components/layout/Header';
import MobileTools from './components/layout/MobileTools';
import SidebarShell from './components/layout/SidebarShell';
import SidebarTopControls from './components/layout/SidebarTopControls';
import { renderMainAppShellView } from './components/layout/MainAppShellView';
import { renderBatchPopupView, renderControlSectionTabsView, renderMasterDataToolbarView, renderMobileToolsView, renderWorkspaceTabsView } from './components/layout/MainAppAuxiliaryViews';
import PlayerAudioSourceControls from './components/controls/PlayerAudioSourceControls';
import PlayerBrowserTtsControls from './components/controls/PlayerBrowserTtsControls';
import DesktopLearnControls from './components/controls/DesktopLearnControls';
import { renderPlaybackSequenceBuilderView } from './components/controls/PlaybackSequenceBuilderView';
import DesktopDataActions from './components/controls/DesktopDataActions';
import DesktopDataWorkspace from './components/controls/DesktopDataWorkspace';
import DesktopSystemControls from './components/controls/DesktopSystemControls';
import WorkspaceTabs from './components/table/WorkspaceTabs';
import MasterDataToolbar from './components/table/MasterDataToolbar';
import BatchPopup from './components/table/BatchPopup';
import ChangeReviewModal from './components/modals/ChangeReviewModal';
import ManualEditorModal from './components/modals/ManualEditorModal';
import { RevertAllConfirmModal, DeleteVocabularyModal, ClearViewModal, DeleteDeckModal } from './components/modals/ConfirmDialog';
import { MemoizedRow } from './components/table/MemoizedRow';
import { MemoizedTextRow } from './components/table/MemoizedTextRow';
import { TextHydrationGate } from './components/text/TextHydrationGate.jsx';
import { TextStructuredPlayer } from './components/text/TextStructuredPlayer.jsx';
import { getBookFullPlaybackRequests, getBookSplitPlaybackRequests, projectBookBodyAudioDocument, resolveBookFullCardMediaRate, resolveBookOrdinaryListeningRate } from './domain/text/bookQaBodyAudioDomain.js';
import { getBookPresetSourceType, readBookScopedLocalRate, readRememberedBookPreset, resolveBookPackageSlot, resolveBookPackageTts } from './domain/text/bookQaAudioPackageDomain.js';
import { BOOK_EXPLICIT_OVERRIDE, bookPresetPlaybackOrder, bookPresetSlotKey, readBookPresetOverride,
  resolveBookPresetSpeech } from './domain/text/bookQaPresetPlaybackDomain.js';
import { getBookRecordedProfileFromDescriptor } from './domain/text/bookQaRecordedProfileDomain.js';
import { applyBookGlobalAudioChange } from './domain/text/bookQaGlobalAudioDomain.js';
import { readBookOrdinaryRuntime, resolveBookOrdinaryLive } from './domain/text/bookQaOrdinaryPlaybackDomain.js';
import { bookHeadingBoundarySteps, planBookAtomicPlayback } from './domain/text/bookQaHeadingAudioDomain.js';
import { BOOK_HEADING_DEFAULTS } from './domain/text/textBookHeadingDomain.js';
import { canStartVerifiedBookAudio, findBookBodyRuntime, prepareBookFullPlayback } from './services/audio/bookQaBodyAudioService.js';
import { useBookQaBodyCoverage } from './hooks/useBookQaBodyCoverage.js';
import useBookQaPlaybackReadiness from './hooks/useBookQaPlaybackReadiness.js';
import TextMainReaderControl from './components/text/presentation/TextMainReaderControl.jsx';
import BookConfirmationDialog from './components/text/book/BookConfirmationDialog.jsx';
import { isBookQaNativeCommand, isBookQaWorkspace } from './domain/text/bookQaCapabilities.js';
import { createBookQaSample } from './domain/text/bookQaSampleDomain.js';
import { selectTextMainReaderPresentation } from './domain/text/textMainReaderDomain.js';
import { normalizeBookReading, resolveBookReading } from './domain/text/bookReadingPreferencesDomain.js';
import { resolveNowPlayingReaderCursor } from './domain/text/textCardPresentationCursorDomain.js';
import {
  TEXT_WORKSPACE_STYLE_SCOPES,
  loadTextMainReaderPreference, persistTextMainReaderPreference,
  normalizeTextMainReaderPreference,
  normalizeTextWorkspacePreferenceKey,
  resetTextMainReaderWorkspaceStyle,
  resolveTextMainReaderWorkspaceStyle,
  saveTextMainReaderPreference,
  updateTextMainReaderWorkspaceStyle
} from './services/persistence/textMainReaderPreferenceService.js';
import { renderPlaylistViewport } from './components/table/PlaylistViewport';
import { DEFAULT_ROW_HEIGHT_MOBILE, DEFAULT_ROW_HEIGHT_PC, OVERSCAN, V510_SOURCE_KEYS, V510_SOURCE_LABELS, V58_CANONICAL_HEADERS } from './constants/datasetConstants';
import { V5116_CONTROL_SECTIONS, V5116_CONTROL_SECTION_KEYS, V511_DEFAULT_DELAYS, V511_DELAY_OPTIONS, V511_PLAYBACK_PARTS, V511_PLAYBACK_PRESETS } from './constants/playbackConstants';
import { applyEdgeVoiceCompatibilityResult, getEdgeVoiceDiagnostic, isEdgeVoiceUnavailable } from './constants/voiceConstants';
import { downloadTextFile, encodeWAV, formatVoiceLabel, getAdvancedContentCount, getAdvancedExpressionPairs, getAudioFilenameIdentity, getItemPartText, getRecordAudioNo, getStableAudioIdentity, getVocabIdentity, groupVoicesByRegion, hasAdvancedContent, isIndonesianAudioPart, sanitizeFilename, triggerBrowserDownload, writeString } from './utils/audioUtils';
import { canonicalizeTableContent, createEmptyManualForm, csvEscape, detectDelimiter, getMaxAssignedNoFromRecords, getMaxManualIdFromRecords, getNextManualVocabId, getRecordSignature, getTableChangeSummary, normalizeHeaderKey, normalizeVocabId, parseDelimitedText, parseTableRecords, serializeTableRecords, validateTableRecords } from './utils/csvUtils';
import { createEmptySourcePack, detectV510SourceKey, getDuplicateSourceIds, getSourceChangeSummary, getSourceDiagnostics, mergeSourcePackBaselines, normalizeDeckEntry, normalizeSourcePack, parseLayerSourceRecords, readV510FileText, serializeLayerSourceRecords, serializeMainSourceRecords, serializeSourceFromMerged } from './utils/multiSourceUtils';
import { createDefaultPlaybackSequence, createEmptyVocabularyOrder, createPlaybackPresetSequence, formatPlaybackDelay, getPlaybackItemId, getPlaybackListSignature, normalizePlaybackDelays, normalizePlaybackSequence, playbackConfigSignature, reorderPlaybackListByIds } from './utils/playbackSequenceUtils';
import { movePlaybackSequencePartState, setPlaybackDelayState, setPlaybackSequencePartRepeatState, shufflePlaybackSequenceState, togglePlaybackSequencePartState } from './domain/playback/playbackSequenceDomain';
import { resolveVocabularyPlaybackOrderState } from './domain/playback/vocabularyPlaybackOrderDomain';
import { resolvePlaybackAdvanceState, resolvePlaybackRequestedId, resolvePlaybackSessionContextState, resolvePlaybackStartIndex } from './domain/playback/playbackSessionDomain';
import { resolvePlaybackNavigationReferenceState, resolvePlaybackNavigationTargetState } from './domain/playback/playbackNavigationDomain';
import { resolveGlobalPlayControlAction, resolveGlobalPlayFreshStartState, resolveGlobalPlayResumeItem, resolveGlobalPlayTargetContext, shouldAttemptGlobalPlayResume } from './domain/playback/globalPlaybackControlDomain';
import { resolveIndependentPlaybackContext, resolveIndependentPlaybackControlAction, resolveNextPlaybackMode, shouldPausePlayback, shouldResumePlayback } from './domain/playback/playbackControlDomain';
import { resolveSingleChangeRevertState } from './domain/dataset/changeRevertDomain';
import { resolveManualVocabularySaveState } from './domain/dataset/manualVocabularySaveDomain';
import { resolveCsvImportState } from './domain/dataset/csvImportStateDomain';
import { resolveCsvSaveMetadata } from './domain/dataset/csvSaveMetadataDomain';
import { resolveDraftCacheMetadata } from './domain/dataset/draftCacheMetadataDomain';
import { resolveExportSourceMetadata, resolveSavedSourceMetadata } from './domain/dataset/exportSourceMetadataDomain';
import { resolveFullPackImportState, resolveSingleSourceImportState } from './domain/dataset/sourceImportStateDomain';
import { resolveManualAddForm, resolveManualAddNextNo, resolveManualEditAdvancedOpen, resolveManualEditForm } from './domain/dataset/manualEditorStateDomain';
import { resolveAdvancedDatasetStats, resolveCurrentPlayerList, resolveMasterFilteredPlaylist, resolveSourceChangeSummaries } from './domain/view/mainAppDerivedStateDomain';
import { resolveMasteryProgressStatistics } from './domain/progress/masteryStatisticsDomain';
import { resolveStudyActivityStatistics } from './domain/progress/studyTrackingDomain.js';
import { resolveAudioFallbackVoice, resolveLocalAudioUrl } from './domain/audio/audioSourceRoutingDomain';
import { resolveGeneratedAudioMapKey, shouldIgnoreLocalAudioFailure, shouldResolveLocalAudioFailure } from './domain/audio/audioTtsCompletionFailureDomain';
import { executeAudioGenerationService, executeEdgeBackendHealthService, executeGeminiByokClearService, executeGeminiByokRegisterService, executeGeminiOwnerLockService, executeGeminiOwnerStatusService, executeGeminiOwnerUnlockService } from './services/audio/audioTtsSideEffectService';
import { executeAudioBatchDownloadService } from './services/audio/audioBatchDownloadService';
import { buildTableAudioBatchCoverage, resolveTableBatchUnavailableVoices } from './domain/audio/audioDownloadCoverageDomain.js';
import { buildTableAudioGeneratedVariantInventory, buildTableAudioPresenceMap, buildTableAudioVoiceOptions, mergeTableAudioVariantInventories, reconcileTableAudioVoicePriority, resolveTableAudioPlaybackVariant, summarizeTableAudioVariantInventory, tableAudioVariantsFromRecords } from './domain/audio/tableAudioVariantInventoryDomain.js';
import { buildTableAudioStagingVariantInventory, filterTableAudioBatchSessionsForPlaylist, filterTableAudioStagingRecordsForPlaylist, filterTableAudioVariantInventoryForPlaylist, isTableAudioScopeMatch, resolveBatchSessionAvailability, resolveTableAudioBookId, summarizeAudioStagingRecords } from './domain/audio/audioStagingDomain.js';
import { clearTableAudioFolderRuntimeCache, executeAudioFolderSelectService, executeRememberedAudioFolderOpenService, executeRememberedAudioFolderRestoreService, forgetRememberedAudioFolderHandle, getTableAudioFolderVariantObjectUrl } from './services/audio/audioFolderLifecycleService';
import { clearTableAudioZipRuntimeCache, getTableAudioZipVariantObjectUrl, readTableAudioZipVariantBlob, scanTableAudioZipFiles } from './services/audio/tableAudioZipArchiveService.js';
import { executeAudioSourcePlaybackService, executeBrowserTtsPlaybackService, isBrowserTtsSpeechSupported } from './services/audio/audioPlaybackSideEffectService';
import { executeBrowserTtsVoiceLifecycleEffect, executeSilentAudioAnchorEffect, readBrowserVoices, waitForBrowserVoices } from './services/audio/audioRuntimeLifecycleService';
import { executeGlobalPlaybackSessionService } from './services/playback/globalPlaybackSessionService';
import { bindNowPlayingRuntime, captureLastStartedClock, matchesStructuredPlaybackControl, readBookTargetIdentity, readOwnedNowPlaying, readOwnedNowPlayingMedia, seekOwnedNowPlayingMedia } from './domain/playback/nowPlayingDomain.js';
import { PlaybackViewport, usePlaybackViewport } from './hooks/usePlaybackViewport.js';
import { playerEvidence } from './domain/playback/nowPlayingDomain.js';
import { resolveGlobalPlayerTransport } from './domain/playback/globalPlayerPresentationDomain.js';
import { NowPlayingContext } from './components/playback/NowPlayingContext.js';
import { OVERLAY_SOURCES, announcePresentationOverlayOpen, subscribeOtherPresentationOverlayOpen } from './components/text/presentation/sharedOverlayCoordinator.js';
import { executeMediaSessionLifecycleService } from './services/playback/mediaSessionLifecycleService';
import { executeForceStopPlaybackService, executeGlobalPlayInteraction, executeIndependentPlaybackInteraction, executeManualRowPlaybackInteraction, executeSmartPlaybackNavigation, stopPlaybackStep } from './services/playback/playbackInteractionService';
import { executeMobileTabSwitch, executeModeSwitch, executeTableViewTabSwitch } from './services/navigation/viewNavigationService';
import { buildLegacyTextAudioDatasetSignature, getBatchScopeKey, isBatchPopupAllowed, isLegacyAudioFolderSupported, isLegacyTextMode, isMatchingAudioFolderScope, resolveGuardedBatchOpenValue, shouldClearLegacyTextAudioOnDocumentState } from './domain/view/dataSystemBoundaryDomain';
import { executeMobileHeaderScroll, executePendingScrollRestoration } from './services/navigation/scrollViewportService';
import { executeActiveRowAutoFollowEffect, executeBodyScrollLockEffect, executeBodyThemeBackgroundEffect, executeLogAutoScrollEffect, executeMobileHeaderScrollListenerEffect, executeMobileWindowScrollEffect, executeResponsiveViewportLifecycleEffect, executeSidebarHeaderVisibilityEffect, executeUnsavedCsvBeforeUnloadEffect } from './services/navigation/appWindowLifecycleService';
import { executeApplyChangeRevert, executeBatchRangeBlur, executeConfirmDeleteStructuredItem, executeRevertAllChanges, executeSaveManualVocabulary, executeStudyRangeAdd, executeToggleCellReveal, executeUndoLastDataChange } from './services/dataset/datasetInteractionService';
import { executePlaylistContentSyncEffect, executeResetFullState, executeResetTextState, executeSystemLogAppend } from './services/app/mainAppStateLifecycleService';
import { executeAddTextItem, executeCloseManualEditor, executeDeleteStructuredItemPrompt, executeDeleteTextItem, executeInsertTab, executeMenuToggle, executeOpenManualAdd, executeOpenManualEdit, executeToggleStudyItem } from './services/dataset/manualTextStudyInteractionService';
import { executePausePlayback, executeResumePlayback, executeSafePlayTransition, executeSettlePlaybackPromise, executeWaitPlaybackDelay, executeWaitWhilePaused, navigateOwnedPlayback, readOwnedPlaybackSession } from './services/playback/playbackRuntimeControlService';
import { createManagedBookSampleAuditionHost, INITIAL_SAMPLE_AUDITION_STATE } from './services/playback/bookSampleAuditionService.js';
import { getBookContentStamp, getBookUnitSettingsStamp, normalizeBookInteraction, normalizeBookTiming, presentBookPlaybackOutcome, resolveBookPlaybackIntent, resolveBookTextClick } from './domain/text/bookPlaybackDomain.js';
import { executeApplyPlaybackPreset, executeChangeVocabularyPlayOrder, executeMovePlaybackSequencePart, executeResetPlaybackDelays, executeResetPlaybackSequence, executeReshuffleVocabularyPlayback, executeSetPlaybackDelay, executeSetPlaybackSequencePartRepeat, executeShufflePlaybackSequence, executeTogglePlaybackSequencePart, resolvePlaybackSequencePartAvailable } from './services/playback/playbackConfigurationService';
import { executeCsvImportFileService, executeFullPackImportService, executeSourceLayerImportService } from './services/persistence/datasetImportFileService';
import { buildSavedEntry, exportSavedCsv, executeRemoveSourceLayerService } from './services/persistence/datasetPersistenceService';
import { buildProLingoDemoDeckEntry, executeDeleteDeckCacheService, executeLoadDeckCacheService, executeStartupRestoreEffect } from './services/persistence/deckCacheLifecycleService';
import { executeControlSectionPersistenceEffect, executePlaybackDelaysPersistenceEffect, executePlaybackSequencePersistenceEffect, executeVocabularyPlayOrderPersistenceEffect, loadControlSectionPreference, loadPlaybackDelaysPreference, loadPlaybackSequencePreference, loadVocabularyPlayOrderPreference } from './services/persistence/preferencePersistenceService';
import { executeCycleMasteryState } from './services/progress/masteryInteractionService';
import { executeRecordStudyActivity } from './services/progress/studyTrackingInteractionService.js';
import { reconcileTextIdentityState } from './domain/text/textIdentityDomain';
import { resolveTextLibraryCatalog, resolveTextLibraryDocumentTree } from './domain/text/textLibraryDomain.js';
import { TEXT_STRUCTURED_PLAYBACK_CONTEXT, TEXT_STRUCTURED_PLAYBACK_SCOPES, resolveScopedStructuredTextPlaybackSourceStatus, resolveStructuredTextNavigationTarget, resolveStructuredTextSmartNavigationContext, resolveStructuredTextPlaybackList } from './domain/text/textStructuredPlaybackDomain.js';
import { hasStructuredTextPlayableChannel, normalizeTextStructuredPreferences, resolveStructuredTextPlaybackChannelOrder, resolveTextStructuredManualPlaybackProfile, resolveTextStructuredPlaybackRate, TEXT_STRUCTURED_AUDIO_SOURCE_MODES, TEXT_STRUCTURED_ORDER_MODES, TEXT_STRUCTURED_PLAYBACK_CHANNEL_MODES, TEXT_STRUCTURED_PLAYBACK_REPRESENTATION_MODES, TEXT_STRUCTURED_RESUME_MODES } from './domain/text/textStructuredPlaybackPreferenceDomain.js';
import { resolveTextStructuredBrowserVoiceState, resolveTextStructuredVoicePreferencePatch } from './domain/text/textStructuredVoiceDomain.js';
import { buildTextStructuredRuntimeAudioKey, buildTextStructuredRuntimeAudioStatusMap, resolveTextStructuredRuntimeAudio } from './domain/text/textStructuredAudioRuntimeDomain.js';
import { summarizeTextStructuredAudioRuntimeInventory } from './domain/text/textStructuredAudioInventoryDomain.js';
import { buildTextStructuredAudioCoverageMap, summarizeTextStructuredAudioCoverage, shouldDownloadTextStructuredCoverageSlot } from './domain/text/textStructuredAudioCoverageDomain.js';
import { buildTextStructuredAudioDownloadProfileMetadata, getTextStructuredTreeFollowPlayerUsage, getTextStructuredTreesFollowPlayerUsage, resolveTextStructuredEffectiveDownloadVoice } from './domain/text/textStructuredAudioDownloadProfileDomain.js';
import { buildTextStructuredAudioPlaybackOrderMetadata, buildTextStructuredGlobalAudioPlaybackOrderPreference, getTextStructuredGlobalAudioPlaybackOrder, resolveTextStructuredEffectivePlaybackOrder, resolveTextStructuredEffectiveTtsOnly } from './domain/text/textStructuredAudioPlaybackOrderDomain.js';
import { buildTextStructuredGeneratedFilename, buildTextStructuredGenerationJobs, normalizeTextStructuredAudioGenerationPreferences, resolveTextStructuredGenerationVoiceState } from './domain/text/textStructuredAudioGenerationDomain.js';
import { getTextStructuredSpeakerVoiceMap } from './domain/text/textStructuredSpeakerVoiceProfileDomain.js';
import { buildTextStructuredSpeakerVoiceProfileV2Metadata, collectTextStructuredConversationSpeakerIdentities } from './domain/text/textStructuredSpeakerIdentityDomain.js';
import { buildTextStructuredAudioContentFingerprint } from './domain/text/textStructuredAudioIdentityDomain.js';
import { buildTextStructuredAudioRenderFingerprint, TEXT_AUDIO_CODEC_PROFILE, TEXT_AUDIO_RENDERER_PROFILE_VERSION } from './domain/text/textStructuredAudioRenderFingerprintDomain.js';
import { buildTextStructuredAudioRequirementsForSnapshot } from './domain/text/textStructuredAudioRequirementDomain.js';
import { buildTextStructuredBatchWorkspaceSelection, normalizeTextStructuredBatchScope, resolveTextStructuredBatchTargetWorkspaceIds } from './domain/text/textStructuredBatchDomain.js';
import { buildTextStructuredBulkGenerationPlan, buildTextStructuredCardMissingFullRequirements, selectTextStructuredBulkGenerationRequirements, summarizeTextStructuredBulkPhysicalWork, TEXT_STRUCTURED_BULK_REPRESENTATIONS, TEXT_STRUCTURED_BULK_REQUIREMENT_STATUS } from './domain/text/textStructuredBulkGenerationDomain.js';
import { buildTextStructuredBulkExportPlan, TEXT_STRUCTURED_BULK_EXPORT_FORMATS } from './domain/text/textStructuredBulkExportDomain.js';
import { publishTextStructuredBatchTelemetry, publishTextStructuredBatchTelemetryThrottled, resetTextStructuredBatchTelemetry } from './services/audio/textStructuredBatchTelemetryService.js';
import { buildTextStructuredVoiceOverrideMetadata, resolveTextStructuredBrowserVoiceResolution } from './domain/text/textStructuredVoiceAssignmentDomain.js';
import { buildTextStructuredPlaybackRateProfileMetadata, getTextStructuredPlaybackRateProfile, resolveTextStructuredEffectivePlaybackRate } from './domain/text/textStructuredPlaybackRateProfileDomain.js';
import { buildTextStructuredLocalAudioProfileMetadata, collectTextStructuredAvailableLocalVoices, resolveTextStructuredEffectiveCustomLocalVoice } from './domain/text/textStructuredLocalAudioProfileDomain.js';
import { buildTextStructuredAudioSyncProfileMetadata, getTextStructuredAudioSyncProfile } from './domain/text/textStructuredAudioSyncProfileDomain.js';
import { buildTextStructuredBlockRuntimePlaybackPlan, TEXT_STRUCTURED_RUNTIME_PLAYBACK_STEP_TYPES } from './domain/text/textStructuredRuntimePlaybackPlanDomain.js';
import { TEXT_LIBRARY_COMMAND_TYPES } from './domain/text/textLibraryCommandDomain.js';
import { resolveTextLibrarySearchActionTarget, resolveTextLibrarySearchResults, TEXT_LIBRARY_SEARCH_ACTIONS } from './domain/text/textLibrarySearchDomain.js';
import { executeTextLibraryBootstrapEffect, executeTextLibraryCompatibilityPersistenceEffect } from './services/persistence/textLibraryLifecycleService';
import { executeTextLibraryCreateCollection, executeTextLibraryCreateDocument, executeTextLibraryDeleteCollection, executeTextLibraryDeleteDocument, executeTextLibraryMoveDocument, executeTextLibraryRenameCollection, executeTextLibraryRenameDocument, executeTextLibrarySelectDocument, executeTextLibraryStructuredCommand, resolveTextLibraryActiveProjection } from './services/persistence/textLibraryWorkspaceService.js';
import { executeProLingoTextPackExport, executeProLingoTextPackFileAttachOrSync, executeProLingoTextPackFileImportCopy, executeTextSourceDetach, readTextSourceAttachments } from './services/persistence/textPackJsonService.js';
import { executeProLingoTextExternalJsonFileDecision, executeProLingoTextExternalJsonFileInitialImport, inspectProLingoTextExternalJsonFile } from './services/persistence/textExternalJsonService.js';
import { executeProLingoTextDatabaseBackupExport, executeProLingoTextDatabaseReplaceRestore, readProLingoTextDatabaseBackupFile } from './services/persistence/textDatabaseBackupService.js';
import { executeTextAudioVariantBulkUpsert, executeTextFullAudioArtifactBulkUpsert } from './services/persistence/textLibraryCommandService.js';
import { readTextLibrarySnapshot, syncLegacyTextProjectionToDatabase } from './services/persistence/textLibraryIndexedDbService.js';
import { APP_CHECKPOINT_ID, APP_VERSION } from './constants/appMetadata.js';
import { executeStructuredTextPlaybackSessionService } from './services/playback/textStructuredPlaybackSessionService.js';
import { executeStructuredTextRuntimeAudioPlaybackService } from './services/playback/textStructuredAudioRuntimeService.js';
import {
  canExecuteTextStructuredReset,
  TEXT_STRUCTURED_RESET_SCOPES
} from './domain/text/textStructuredResetDomain.js';
import { executeTextStructuredPreferencePersistenceEffect, resetTextStructuredPreferences } from './services/persistence/textStructuredPreferenceService.js';
import { executeTextStructuredAudioGenerationPreferencePersistenceEffect, loadTextStructuredAudioGenerationPreferences, resetTextStructuredAudioGenerationPreferences } from './services/persistence/textStructuredAudioGenerationPreferenceService.js';
import { AUDIO_DOWNLOAD_HISTORY_KEY, readDeliveryHistory, updateDeliveryHistory } from './services/persistence/audioDownloadHistoryService.js';
import { executeTextStructuredAudioGenerationRequest } from './services/audio/textStructuredAudioGenerationService.js';
import { buildCanonicalTextFullArtifactFilename } from './domain/text/textFilenameDomain.js';
import { buildProLingoTextAudioManifest, TEXT_AUDIO_MANIFEST_FILENAME } from './domain/text/textAudioManifestDomain.js';
import { buildTextAudioIndexCsv, TEXT_AUDIO_INDEX_FILENAME } from './domain/text/textAudioIndexDomain.js';
import { buildTextStructuredFullArtifactRecord, getTextStructuredFullAudioArtifacts } from './domain/text/textStructuredSplitFullDomain.js';
import { triggerBrowserZipDownload } from './services/audio/browserZipService.js';
import { dispatchTableZip, DIRECT_MP3_BATCH_LIMIT } from './services/audio/audioBatchExportService.js';
import { currentTableSelection, observeTableRelease, releaseReviewedTableAudio, clearAudioStagingExportHistoryForMode, clearAudioStagingRuntimeCacheForMode, deleteAudioBatchSession, getAudioStagingBlob, getAudioStagingObjectUrl, listAudioBatchSessions, listAudioStagingMetadata, markAudioStagingExported, putAudioStagingBlob, recoverInterruptedAudioBatchSessions, releaseAudioStagingBlobs, requestPersistentAudioStorage, saveAudioBatchSession } from './services/persistence/audioStagingIndexedDbService.js';
import { executeTextStructuredEdgeHealthCheck } from './services/audio/textStructuredEdgeAudioDownloadService.js';
import {
  executeStructuredTextBatchConsolidatedZipExport,
  executeStructuredTextBatchReadyMp3Export,
  executeStructuredTextCardZipExport,
  executeStructuredTextFullCardAudioExport,
  TEXT_MULTI_PART_ZIP_WAVE_DELAY_MS
} from './services/audio/textStructuredCardExportService.js';
import { clearTextStructuredAudioFolderRuntimeCache, executeTextStructuredAudioFolderChoose, executeTextStructuredAudioFolderReconnect, executeTextStructuredAudioFolderRestore, getTextStructuredAudioFolderRuntimeObjectUrl, readTextStructuredAudioFolderFiles, readTextStructuredAudioFolderRuntimeBlob, scanTextStructuredAudioFolderFiles, writeTextStructuredAudioFile } from './services/audio/textStructuredAudioFolderService.js';
import { clearTextStructuredAudioZipRuntimeCache, getTextStructuredAudioZipRuntimeObjectUrl, readTextStructuredAudioZipRuntimeBlob } from './services/audio/textStructuredAudioZipArchiveService.js';
import {
  createTextStructuredAudioZipImportCoordinator,
  executeTextStructuredAudioZipImport,
  mergeTextLibraryZipMetadataCommitIntoSnapshot,
  rollbackCompletedTextStructuredAudioZipImport
} from './services/audio/textStructuredAudioZipImportService.js';
import { clearTextAudioStagingRuntimeCache, getTextAudioStagingBlob, getTextAudioStagingObjectUrl, listTextAudioStagingMetadata, putTextAudioStagingBlob, putTextFullAudioStagingBlob, reconcileTextAudioStagingRuntimeBindings, releaseTextAudioStaging, releaseTextAudioStagingRecords, TEXT_AUDIO_STAGING_ZIP_MAX_BYTES } from './services/persistence/textAudioStagingService.js';
import { executeTextAudioStagingGarbageCollection } from './services/persistence/textAudioStagingGcService.js';


const TABLE_LOCAL_AUDIO_PLAYBACK_PREF_KEY = 'prolingo_table_local_audio_playback_v1';
const TEXT_BATCH_RUNTIME_FLUSH_INTERVAL = 256;
const TEXT_BATCH_STATUS_RENDER_INTERVAL = 10;
const EMPTY_STRUCTURED_MAP = Object.freeze({});
const emptyPackagePlayback = () => null;
const subscribePackageNoop = () => () => {};
const EMPTY_STRUCTURED_LIST = Object.freeze([]);
const EMPTY_STRUCTURED_LOCAL_VOICES = Object.freeze({
  channels: Object.freeze({ text: EMPTY_STRUCTURED_LIST, meaning: EMPTY_STRUCTURED_LIST }),
  segments: EMPTY_STRUCTURED_MAP,
  speakerIds: EMPTY_STRUCTURED_MAP
});
const EMPTY_STRUCTURED_DOCUMENT_COVERAGE = Object.freeze({
  total: 0, ready: 0, downloaded: 0, metadataOnly: 0, legacyUnverified: 0,
  otherVoice: 0, otherProfile: 0, stale: 0, missing: 0, needDownload: 0, covered: 0
});

const resolveStructuredTextBatchTargetTreesList = ({ snapshot, targetIds, activeTree }) => {
  if (!snapshot || !Array.isArray(targetIds) || !targetIds.length) return EMPTY_STRUCTURED_LIST;
  if (activeTree && targetIds.length === 1 && targetIds[0] === activeTree.id) return [activeTree];
  return targetIds
    .map(documentId => (activeTree && documentId === activeTree.id ? activeTree : resolveTextLibraryDocumentTree(snapshot, documentId)))
    .filter(documentTree => documentTree?.editorModel === 'structured-v1');
};

const buildStructuredTextBatchScopeSelection = ({ targetTrees, activeDocumentId, scopeMode, cardId }) => ({
  documents: (Array.isArray(targetTrees) ? targetTrees : [])
    .filter(tree => Boolean(tree?.id))
    .map(tree => ({
      id: tree.id,
      title: tree.title || 'Text Workspace',
      scope: normalizeTextStructuredBatchScope({
        documentTree: tree,
        scope: tree.id === activeDocumentId && (scopeMode || 'workspace') === 'card'
          ? { cardId: cardId || null }
          : null
      })
    }))
});
const compactVoiceFilenameLabel = value => {
  const raw = String(value || '').trim();
  if (!raw) return 'Voice';
  const tail = raw.split('-').pop() || raw;
  return sanitizeFilename(tail.replace(/Neural$/i, '').replace(/Multilingual$/i, '') || raw);
};

const buildTextBulkAudioOnlyFilename = (entry, index = 0) => {
  const reference = entry?.references?.[0] || {};
  const seq = String(index + 1).padStart(3, '0');
  const channel = entry?.channel === 'meaning' ? 'ID' : 'EN';
  const voice = compactVoiceFilenameLabel(entry?.voiceId);
  const card = sanitizeFilename(reference?.cardTitle || reference?.cardId || 'Card');
  const segment = sanitizeFilename(reference?.segmentId || 'Segment');
  const ext = String(entry?.canonicalFilename || '').split('.').pop()?.toLowerCase() || (String(entry?.mimeType || '').includes('wav') ? 'wav' : 'mp3');
  if (entry?.representation === 'full') return `${seq}_${card}_FULL_${channel}_${voice}.${ext}`;
  return `${seq}_${card}_${segment}_${channel}_${voice}.${ext}`;
};

const buildTextBulkArchiveFilename = ({ kind = 'portable', scopeLabel = 'Text', partNo = null } = {}) => {
  const safe = sanitizeFilename(scopeLabel || 'Text');
  const prefix = kind === 'audio-only' ? 'ProLingo_Audio_Only' : 'ProLingo_Text_Audio_Portable';
  return `${prefix}_${safe}${partNo ? `_PART_${String(partNo).padStart(2, '0')}` : ''}.zip`;
};

const loadTableLocalAudioPlaybackPreference = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(TABLE_LOCAL_AUDIO_PLAYBACK_PREF_KEY) || '{}');
    return {
      voiceMode: String(parsed?.voiceMode || 'auto'),
      voicePriority: Array.isArray(parsed?.voicePriority) ? parsed.voicePriority.map(String).filter(Boolean) : []
    };
  } catch {
    return { voiceMode: 'auto', voicePriority: [] };
  }
};

const subscribeNoBookQaSession = () => () => {};
const getEmptyBookQaSessionSnapshot = () => null;
const rejectBookQaLocalSnapshotWrite = () => {
  throw new Error('Book QA projections are session-owned; local Text snapshots cannot be written.');
};
// --- MAIN COMPONENT ---
const bookReaderStorage = { storageKey: 'prolingo_book_reader_ui_v1' };
const bookInteractionKey = 'prolingo_book_interaction_v1';

function readBookInteractionSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(bookInteractionKey));
    return { interaction: normalizeBookInteraction(saved?.interaction), timing: normalizeBookTiming(saved?.timing) };
  } catch { return {}; }
}

const MainApp = ({
  goHome, theme, setTheme, appVisible = true, resumeMode, showApp,
  initialMode = null,
  bookQaConnection = null,
  BookQaSidebarComponent = null,
  BookQaMobileDrawerComponent = null,
  BookQaQuickAudioPopoverComponent = null,
  BookQaAudioStudioComponent = null,
  onBookQaRefresh = null,
  onOpenBookQaData = null,
  bookQaRefreshing = false,
  bookQaRefreshError = null,
  uatTabSlot = null,
  uatTable = false,
  productionBook = false,
  requestBook,
  bookStartupStatus = null
}) => {
  const isolatedBook = !productionBook && Boolean(bookQaConnection?.session);
  const [initialBookSettings] = useState(() => productionBook ? readBookInteractionSettings() : {});
  const skipLegacyText = productionBook || isolatedBook || uatTable;
  const [bookSampleRequest, setBookSampleRequest] = useState(null);
  const bookQaSession = bookQaConnection?.session || null;
  const bookQaSnapshot = useSyncExternalStore(
    bookQaSession?.subscribe || subscribeNoBookQaSession,
    bookQaSession?.getSnapshot || getEmptyBookQaSessionSnapshot,
    getEmptyBookQaSessionSnapshot
  );
  const bookQaSessionState = useSyncExternalStore(
    bookQaSession?.subscribe || subscribeNoBookQaSession,
    bookQaSession?.getState || getEmptyBookQaSessionSnapshot,
    getEmptyBookQaSessionSnapshot
  );
  const {
    mode, setMode, tableViewMode, setTableViewMode,
    rangeInput, setRangeInput, tableContent, setTableContent, textContent, setTextContent, textIdentityState, setTextIdentityState,
    legacyTextBootstrapState, activeTextDocumentId: localActiveTextDocumentId, setActiveTextDocumentId: setLocalActiveTextDocumentId,
    textLibrarySnapshot: localTextLibrarySnapshot, setTextLibrarySnapshot: setLocalTextLibrarySnapshot,
    textDatabaseStatus: localTextDatabaseStatus, setTextDatabaseStatus, textDatabaseError: localTextDatabaseError, setTextDatabaseError,
    textStructuredPreferences, setTextStructuredPreferences, playlist, setPlaylist, newTextItem, setNewTextItem, csvBaselineContent, setCsvBaselineContent,
    pendingDeleteItem, setPendingDeleteItem, masterSearch, setMasterSearch, masterFilter, setMasterFilter,
    isChangeReviewOpen, setIsChangeReviewOpen, isRevertAllConfirmOpen, setIsRevertAllConfirmOpen, undoStack, setUndoStack,
    lastDraftAutoSaveAt, setLastDraftAutoSaveAt, sourcePack, setSourcePack, sourceUploadKey, setSourceUploadKey,
    isManualEditorOpen, setIsManualEditorOpen, manualEditingId, setManualEditingId, manualForm, setManualForm,
    manualAdvancedOpen, setManualAdvancedOpen, currentIndex, setCurrentIndex, savedIndices, setSavedIndices,
    viewScrollPosRef, pendingScrollRestoration, masterIndex, setMasterIndex, studyIndex, setStudyIndex,
    playingIndex, setPlayingIndex, playingContext, setPlayingContext, tableViewModeRef, justSwitchedTab,
    prevCurrentIndex, savedDecks, setSavedDecks, selectedDeckId, setSelectedDeckId, currentDeckName,
    setCurrentDeckName, sequenceHighWater, setSequenceHighWater, manualIdHighWater, setManualIdHighWater, importedRowCount,
    setImportedRowCount, voices, setVoices, indonesianVoices, setIndonesianVoices, selectedVoice,
    setSelectedVoice, selectedIndonesianVoice, setSelectedIndonesianVoice, selectedVoiceRef, selectedIndonesianVoiceRef, rate,
    setRate, pitch, setPitch, playbackSequence, setPlaybackSequence, playbackDelays,
    setPlaybackDelays, vocabularyPlayOrder, setVocabularyPlayOrder, activeVocabularyOrder, setActiveVocabularyOrder, expandedAdvancedId,
    setExpandedAdvancedId, preferLocalAudio, setPreferLocalAudio, isPlaying, setIsPlaying, isPaused,
    setIsPaused, speakingPart, setSpeakingPart, playbackMode, setPlaybackMode, independentPlayingId,
    setIndependentPlayingId, isClearDialogOpen, setIsClearDialogOpen, isDeleteDialogOpen, setIsDeleteDialogOpen, lockedStates,
    setLockedStates, isSidebarOpen, setIsSidebarOpen, sidebarSection, setSidebarSection, showLogs,
    setShowLogs, mobileTab: localMobileTab, setMobileTab, isBatchOpen, setIsBatchOpen, batchConfig,
    setBatchConfig, isBatchDownloading, setIsBatchDownloading, batchStatusText, setBatchStatusText, isBatchStopping,
    setIsBatchStopping, isMemoryMode, setIsMemoryMode, revealedCells, setRevealedCells, memorySettings,
    setMemorySettings, activeMenuId, setActiveMenuId, isLocked, userApiKey, setUserApiKey,
    geminiOwnerState, setGeminiOwnerState,
    aiVoiceName, setAiVoiceName, aiLoadingId, setAiLoadingId, systemLogs, setSystemLogs,
    generatorEngine, setGeneratorEngine, edgeVoices, setEdgeVoices, edgeVoice, setEdgeVoice,
    edgeIndonesianVoice, setEdgeIndonesianVoice, edgeRate, setEdgeRate, edgePitch, setEdgePitch,
    edgeHealth, setEdgeHealth, localAudioMapTable, setLocalAudioMapTable, localAudioMapText, setLocalAudioMapText,
    audioStatusTable, setAudioStatusTable, audioStatusText, setAudioStatusText, listContainerRef, scrollTop,
    setScrollTop, containerHeight, setContainerHeight, rowHeights, setRowHeights, isMobile,
    setIsMobile, showAppBar, setShowAppBar, lastScrollY, isAutoScrolling, isSystemBusy,
    silentAudioRef, silentWavUrlRef,
  } = useMainAppPrimaryState({ initialMode: isolatedBook ? 'text' : (initialMode || 'table'), sessionOnly: isolatedBook, skipText: skipLegacyText, unifiedNavigation: productionBook, initialTiming: initialBookSettings.timing });
  const mobileTab = productionBook ? (isMobile && isSidebarOpen ? 'tools' : 'player') : localMobileTab;
  const [navigationWarning, setNavigationWarning] = useState('');
  const sidebarScroll = useRef({});
  const navigationState = {
    searchQuery: useState(''), systemOpen: useState(false), logsOpen: useState(false)
  };
  useEffect(() => {
    if (!appVisible || isolatedBook || uatTable) return;
    writeSessionNavigation({ view: 'app', mode });
    if (mode === 'table' || mode === 'text') recordStartupEnvironmentActivity(mode);
  }, [appVisible, isolatedBook, uatTable, mode]);
  useEffect(() => {
    if (productionBook && mode === 'text') requestBook?.();
  }, [mode, productionBook, requestBook]);
  const bookQaMode = isolatedBook || (productionBook && mode === 'text' && Boolean(bookQaConnection?.session));

  const activeTextDocumentId = bookQaMode ? (bookQaSessionState?.view?.selection?.workspaceId || null) : localActiveTextDocumentId;
  const textLibrarySnapshot = bookQaMode ? bookQaSnapshot : localTextLibrarySnapshot;
  const textDatabaseStatus = bookQaMode ? (bookQaSessionState?.disposed ? 'error' : 'ready') : localTextDatabaseStatus;
  const textDatabaseError = bookQaMode ? bookQaSessionState?.error || null : localTextDatabaseError;
  const setTextLibrarySnapshot = bookQaMode ? rejectBookQaLocalSnapshotWrite : setLocalTextLibrarySnapshot;
  const setActiveTextDocumentId = bookQaMode ? rejectBookQaLocalSnapshotWrite : setLocalActiveTextDocumentId;

  const progress = useDeckProgress(!isolatedBook, selectedDeckId, savedDecks);
  const { masteryByVocabId, setMasteryByVocabId, activityByVocabId, setActivityByVocabId,
    queue: studyQueue, setStudyQueue } = progress;
  const { masteryFilter, setMasteryFilter } = useMasteryFilterState();
  const [deckDialog, setDeckDialog] = useState(null);
  // UI-only session metadata so loaded audio can show its provider without changing URL-only playback maps.
  const [generatedAudioMeta, setGeneratedAudioMeta] = useState({});
  // Final Text C2: canonical JSON source attachments live in Text IndexedDB META.
  const [textSourceAttachments, setTextSourceAttachments] = useState([]);
  // Final Text C4: advanced structured playback controls live in a root Text Player workspace opened from the bottom player.
  const [textPlayerWorkspaceOpen, setTextPlayerWorkspaceOpen] = useState(false);
  // C3.4.1 Table-only: Folder remains the stable source; ZIP archives are an
  // additive lazy source. Voice variants are tracked independently per audio slot.
  const [tableAudioFolderVariantInventory, setTableAudioFolderVariantInventory] = useState({});
  const [tableAudioZipVariantInventory, setTableAudioZipVariantInventory] = useState({});
  const [tableAudioZipSources, setTableAudioZipSources] = useState([]);
  const [tableLocalAudioPlaybackPreference, setTableLocalAudioPlaybackPreference] = useState(() => bookQaMode ? { voiceMode: 'auto', voicePriority: [] } : loadTableLocalAudioPlaybackPreference());
  // C3.4: delivery history persists the fact that a browser download/package was
  // triggered even when mobile Chrome cannot re-open Downloads for verification.
  const [audioDownloadHistory, setAudioDownloadHistory] = useState({});
  useEffect(() => {
    if (isolatedBook) return;
    function sync(event) {
      if (event?.key && event.key !== AUDIO_DOWNLOAD_HISTORY_KEY) return;
      try { setAudioDownloadHistory(readDeliveryHistory(window.localStorage)); }
      catch (error) { console.warn('Delivery history unavailable', error); }
    }
    window.addEventListener('storage', sync);
    sync();
    return () => window.removeEventListener('storage', sync);
  }, [isolatedBook]);
  const changeDeliveryHistory = useCallback(async action => {
    if (isolatedBook) return false;
    try {
      setAudioDownloadHistory(await updateDeliveryHistory(window.localStorage, action));
      return true;
    } catch (error) {
      window.alert('Audio delivery history was not updated. ' + error.message);
      return false;
    }
  }, [isolatedBook]);
  const recordAudioDownloadHistoryDurably = useCallback(records =>
    changeDeliveryHistory({ type: 'record', records }), [changeDeliveryHistory]);
  // v5.13.0 / R2: generated Table audio lives in a separate IndexedDB staging
  // database. React keeps metadata only; binary Blobs are resolved lazily.
  const [deckStatus, setDeckStatus] = useState('loading');
  const [playerDetails, setPlayerDetails] = useState(false);
  const [pendingFolder, setPendingFolder] = useState(null);
  const [legacyAttachment, setLegacyAttachment] = useState({});
  const [tableAudioStagingRecords, setTableAudioStagingRecords] = useState([]);
  useEffect(() => observeTableRelease(ids => {
    setTableAudioStagingRecords(rows => rows.map(row => ids.has(row.id) ? { ...row, hasBlob: false } : row));
    setLegacyAttachment(prev => Object.fromEntries(Object.entries(prev)
      .map(([key, list]) => [key, list.filter(v => !ids.has(v.stagingId))])));
  }), []);
  const [tableAudioBatchSessions, setTableAudioBatchSessions] = useState([]);
  const tableAudioScrollFrameRef = useRef(null);
  const tableAudioPendingScrollTopRef = useRef(0);
  const activeRowFollowRuntimeRef = useRef({ rafId: null, startTimerId: null, unlockTimerId: null, hidden: false, resumePending: false });
  // P4-A4: Text Library UI command state belongs to Text only and never participates in Table busy state.
  const [textLibraryCommandBusy, setTextLibraryCommandBusy] = useState(false);
  const [textLibraryCommandError, setTextLibraryCommandError] = useState(null);
  // P4-A16: Text-only library search/focus state. Search never reuses Table masterSearch.
  const [textLibrarySearchQuery, setTextLibrarySearchQuery] = useState('');
  const [pendingTextLibrarySearchAction, setPendingTextLibrarySearchAction] = useState(null);
  const [textLibrarySearchFocusTarget, setTextLibrarySearchFocusTarget] = useState(null);
  const textLibrarySearchFocusNonceRef = useRef(0);
  const selectedVoiceExplicitRef = useRef(false);
  const selectedIndonesianVoiceExplicitRef = useRef(false);
  // P4-A10: session-only URLs for structured Text audio. IndexedDB stores metadata only.
  const [structuredTextAudioRuntimeUrls, setStructuredTextAudioRuntimeUrls] = useState({});
  // beta.8/P3: Full Audio Artifacts are block-level derived binaries, not Segment AudioVariants.
  // Keep their session runtime handles separate so existing Split pruning cannot discard them.
  const [structuredTextFullAudioRuntimeUrls, setStructuredTextFullAudioRuntimeUrls] = useState({});
  const [structuredTextPlaybackSourceStatus, setStructuredTextPlaybackSourceStatus] = useState(null);
  const [bookPlaybackOutcome, setBookPlaybackOutcome] = useState(null);
  const structuredTextAudioRuntimeUrlsRef = useRef({});
  const structuredTextFullAudioRuntimeUrlsRef = useRef({});
  // HF4-D: Text-only cursor and shuffled card order survive Stop, while
  // Table and other documents keep their independent navigation state.
  const structuredTextResumeCursorRef = useRef({ documentId: null, workspaceUid: null, segmentId: null, orderedList: null });
  const bookReadyRef = useRef(null);
  const [bookReplacementGrant, setBookReplacementGrant] = useState(null);
  const [bookSelection, setBookSelection] = useState(null);
  const [bookInteraction, setBookInteraction] = useState(() => normalizeBookInteraction(initialBookSettings.interaction));
  const [bookTimingExtras, setBookTimingExtras] = useState(() => {
    const { channelDelayMs, segmentDelayMs, ...extras } = initialBookSettings.timing ?? {};
    return extras;
  });
  const previousInteraction = useRef(null);
  useEffect(() => {
    if (!productionBook) return;
    const timing = normalizeBookTiming({ ...bookTimingExtras, channelDelayMs: textStructuredPreferences.channelDelayMs,
      segmentDelayMs: textStructuredPreferences.segmentDelayMs });
    const raw = JSON.stringify({ timing, interaction: bookInteraction });
    const previous = previousInteraction.current;
    previousInteraction.current = raw;
    if (!bookQaMode || previous === null || previous === raw) return;
    try { localStorage.setItem(bookInteractionKey, raw); }
    catch { addLog('Warn', 'Book interaction settings are available in this tab only.'); }
  }, [productionBook, bookQaMode, bookInteraction, bookTimingExtras,
    textStructuredPreferences.channelDelayMs, textStructuredPreferences.segmentDelayMs]);
  const bookStampCache = useRef(new WeakMap());
  const bookUnitSettingsCache = useRef(new WeakMap());
  const readBookContentStamp = useCallback(workspaceId => {
    const snapshot = bookQaSession?.getSnapshot();
    if (!snapshot || !workspaceId) return null;
    let cache = bookStampCache.current.get(snapshot);
    if (!cache) bookStampCache.current.set(snapshot, cache = new Map());
    if (!cache.has(workspaceId)) cache.set(workspaceId, getBookContentStamp(snapshot, workspaceId));
    return cache.get(workspaceId);
  }, [bookQaSession]);
  const readBookUnitSettingsStamp = (workspaceId, includeRate = true) => {
    const snapshot = bookQaSession?.getSnapshot();
    if (!snapshot) return null;
    let cache = bookUnitSettingsCache.current.get(snapshot);
    if (!cache) bookUnitSettingsCache.current.set(snapshot, cache = new Map());
    const key = JSON.stringify([workspaceId, includeRate]);
    if (!cache.has(key)) cache.set(key, getBookUnitSettingsStamp(snapshot, workspaceId, includeRate));
    return cache.get(key);
  };
  // Final Text C6: Text binary staging is separate from core Text DB and keeps Blob data out of React state.
  const [structuredTextAudioStagingSummary, setStructuredTextAudioStagingSummary] = useState({ count: 0, bytes: 0, voices: {} });
  const structuredTextAudioStagingSummaryRef = useRef({ count: 0, bytes: 0, voices: {} });
  const structuredTextAudioStagingRecordsRef = useRef(new Map());
  const structuredTextAudioPendingRuntimeRef = useRef(new Map());
  const structuredTextAudioPendingVariantRef = useRef(new Map());
  const structuredTextAudioPendingCountersRef = useRef(null);
  const structuredTextAudioStagingHydratedRef = useRef(false);
  const structuredTextAudioStagingHydrationTokenRef = useRef(0);
  // P4-A12: Text-owned generator/folder state. These preferences never read Table generator settings.
  const [structuredTextAudioGenerationPreferences, setStructuredTextAudioGenerationPreferences] = useState(() => skipLegacyText ? normalizeTextStructuredAudioGenerationPreferences(null) : loadTextStructuredAudioGenerationPreferences());
  const [structuredTextAudioGenerationState, setStructuredTextAudioGenerationState] = useState({ running: false, completed: 0, total: 0, current: null, failedJobs: [], lastStatus: null, processed: 0, generated: 0, skippedReady: 0, failed: 0, remaining: 0, readyEstimate: 0, missingEstimate: 0 });
  const [structuredTextBatchScope, setStructuredTextBatchScope] = useState({ scopeMode: 'collection', documentId: null, collectionId: null, selectedDocumentIds: [], cardId: null, startCard: 1, endCard: 1 });
  const [structuredTextEdgeHealth, setStructuredTextEdgeHealth] = useState({ status: 'idle', message: 'Not tested' });
  const [structuredTextAudioFolderState, setStructuredTextAudioFolderState] = useState({ status: 'deprecated-locked', name: null, matchedCount: 0, physicalAudioCount: 0, physicalRfCount: 0, orphanCount: 0, legacyCount: 0, aliasMatchedCount: 0, deprecated: true, locked: true });
  // beta.8/P4: Portable ZIP sources are additive imports into canonical Text Staging; Folder is deprecated/locked.
  // The archive itself is session-bound; only its index is kept in runtime state.
  const [structuredTextAudioZipState, setStructuredTextAudioZipState] = useState({ archives: [], matchedCount: 0, splitMatchedCount: 0, fullMatchedCount: 0, orphanCount: 0, legacyCount: 0, aliasMatchedCount: 0, unsupportedCount: 0, physicalImportedCount: 0 });
  const structuredTextAudioGenerationAbortRef = useRef(null);
  const structuredTextAudioBatchStopRef = useRef(false);
  // beta.8/P6: arm Auto Export as React state so export preflight runs only after
  // logical metadata + durable Staging reconciliation have produced a fresh export plan.
  const [structuredTextPendingAutoExport, setStructuredTextPendingAutoExport] = useState(null);
  const structuredTextAudioDirectoryHandleRef = useRef(null);
  const structuredTextAudioRememberedHandleRef = useRef(null);
  const structuredTextAudioFolderRestoreAttemptedRef = useRef(false);
  const textLibrarySnapshotRef = useRef(textLibrarySnapshot);
  const [structuredTextZipImportBusy, setStructuredTextZipImportBusy] = useState(false);
  const structuredTextZipImportPendingCountRef = useRef(0);
  const structuredTextZipImportCoordinatorRef = useRef(null);
  if (!structuredTextZipImportCoordinatorRef.current) {
    structuredTextZipImportCoordinatorRef.current = createTextStructuredAudioZipImportCoordinator();
  }

  useEffect(() => {
    textLibrarySnapshotRef.current = textLibrarySnapshot;
  }, [textLibrarySnapshot]);

  useEffect(() => () => {
    structuredTextZipImportCoordinatorRef.current?.cancelActive('Structured Text unmounted during Portable ZIP import.');
  }, []);

  useEffect(() => {
    structuredTextAudioRuntimeUrlsRef.current = structuredTextAudioRuntimeUrls;
  }, [structuredTextAudioRuntimeUrls]);

  useEffect(() => {
    structuredTextFullAudioRuntimeUrlsRef.current = structuredTextFullAudioRuntimeUrls;
  }, [structuredTextFullAudioRuntimeUrls]);

  useEffect(() => {
    if (skipLegacyText) return undefined;
    executeTextStructuredAudioGenerationPreferencePersistenceEffect(structuredTextAudioGenerationPreferences);
  }, [structuredTextAudioGenerationPreferences, skipLegacyText]);

  useEffect(() => {
    const validIds = new Set((textLibrarySnapshot?.audioVariants || []).map(item => item.id));
    setStructuredTextAudioRuntimeUrls(prev => {
      let changed = false;
      const next = {};
      Object.entries(prev || {}).forEach(([id, entry]) => {
        if (validIds.has(id)) next[id] = entry;
        else {
          changed = true;
          if (entry?.url) { try { URL.revokeObjectURL(entry.url); } catch {} }
        }
      });
      return changed ? next : prev;
    });
  }, [textLibrarySnapshot?.audioVariants]);


  useEffect(() => {
    const validFull = new Set();
    (textLibrarySnapshot?.blocks || []).forEach(block => {
      getTextStructuredFullAudioArtifacts(block).forEach(artifact => validFull.add(artifact.fullArtifactFingerprint));
    });
    setStructuredTextFullAudioRuntimeUrls(prev => {
      let changed = false;
      const next = {};
      Object.entries(prev || {}).forEach(([id, entry]) => {
        if (validFull.has(id)) next[id] = entry;
        else {
          changed = true;
          if (entry?.url) { try { URL.revokeObjectURL(entry.url); } catch {} }
        }
      });
      return changed ? next : prev;
    });
  }, [textLibrarySnapshot?.blocks]);

  useEffect(() => () => {
    Object.values(structuredTextAudioRuntimeUrlsRef.current || {}).forEach(entry => {
      if (entry?.url) { try { URL.revokeObjectURL(entry.url); } catch {} }
    });
    Object.values(structuredTextFullAudioRuntimeUrlsRef.current || {}).forEach(entry => {
      if (entry?.url) { try { URL.revokeObjectURL(entry.url); } catch {} }
    });
    clearTextStructuredAudioZipRuntimeCache();
    clearTextStructuredAudioFolderRuntimeCache();
    clearTextAudioStagingRuntimeCache();
  }, []);


  // UI-only: if Advanced is open on the currently playing vocabulary, keep the
  // reading panel attached to the next vocabulary as playback advances.
  const previousAdvancedPlaybackIdRef = useRef(playingIndex);
  useEffect(() => {
      const previousPlayingId = previousAdvancedPlaybackIdRef.current;
      if (playingIndex !== previousPlayingId) {
          if (playingIndex !== null && expandedAdvancedId !== null && expandedAdvancedId === previousPlayingId) {
              setExpandedAdvancedId(playingIndex);
          }
          previousAdvancedPlaybackIdRef.current = playingIndex;
      }
  }, [playingIndex, expandedAdvancedId, setExpandedAdvancedId]);

  // FIX 1: Lock Body Scroll when Sidebar is Open (Prevent background scrolling)
  useEffect(() => executeBodyScrollLockEffect({ isMobile, isSidebarOpen }), [isMobile, isSidebarOpen]);

  const {
    stopSignalRef, pauseStateRef, playbackSessionRef, playbackResolveRef, batchStopSignalRef, currentAudioObjRef,
    generationAbortControllerRef, generatedAudioMetaRef, edgeTestAbortControllerRef, playbackModeRef, rateRef, playbackSequenceRef, playbackDelaysRef, vocabularyPlayOrderRef,
    activeVocabularyOrderRef, playbackContextRef, currentUtteranceRef, ttsReplayRef, synth, folderInputRef, audioZipInputRef, csvInputRef, sourceInputRef,
    fullPackInputRef, sourceUploadKeyRef, logContainerRef, debugButtonRef, debugPanelRef, batchPanelRef,
    batchButtonRef, textareaRef, newItemTextareaRef,
  } = useMainAppRuntimeRefs({ playbackMode, playbackSequence, playbackDelays, vocabularyPlayOrder, activeVocabularyOrder, rate });

  const cycleMasteryState = useCallback((vocabId) => executeCycleMasteryState({
      vocabId, setMasteryByVocabId
  }), [setMasteryByVocabId]);

  const recordStudyActivity = useCallback((item) => executeRecordStudyActivity({
      item, setActivityByVocabId
  }), [setActivityByVocabId]);

  const storageRefreshToken = `${progress.id}:${studyQueue.length}:${Object.keys(savedDecks).length}:${Object.keys(masteryByVocabId).length}:${Object.keys(activityByVocabId).length}`;

  const handleStorageDatasetCacheCleared = useCallback(() => {
      forgetActiveDeck(selectedDeckId);
      setSavedDecks({});
      progress.activate('');
      setSelectedDeckId('');
  }, [setSavedDecks, setSelectedDeckId, selectedDeckId, progress.activate]);

  const currentProgressVocabIds = useMemo(() => playlist
      .filter(item => item?.isStructured && item?.vocabId)
      .map(item => item.vocabId), [playlist]);

  const studyQueueSet = useMemo(() => new Set(studyQueue), [studyQueue]);

  const csvChangeSummary = useMemo(
      () => getTableChangeSummary(csvBaselineContent, tableContent),
      [csvBaselineContent, tableContent]
  );
  const isCsvDirty = csvChangeSummary.isDirty;
  const draftRequiresSave = Boolean(tableContent && !selectedDeckId);
  const { manageDeck, commitDeck, selectDeck, canLeave } = useTableDeckWriter({
    enabled: !isolatedBook && deckStatus === 'available', selectedDeckId, tableContent, csvBaselineContent,
    sourcePack, savedDecks, setSavedDecks, sequenceHighWater, manualIdHighWater, importedRowCount,
    setLastDraftAutoSaveAt, activate: progress.activate, syncProgress: progress.sync,
    requestImportName: (existing, initial) => new Promise(resolve => setDeckDialog({ kind: 'import', initial, existing, resolve }))
  });
  const isMultiSourceMode = Boolean(sourcePack.main?.baselineContent);
  const sourceDiagnostics = useMemo(() => getSourceDiagnostics(sourcePack), [sourcePack]);
  const sourceChangeSummaries = useMemo(() => resolveSourceChangeSummaries({
      sourcePack, tableContent
  }), [sourcePack, tableContent]);
  const dirtySourceKeys = useMemo(() => V510_SOURCE_KEYS.filter(key => sourceChangeSummaries[key]?.isDirty), [sourceChangeSummaries]);

  const advancedDatasetStats = useMemo(() => resolveAdvancedDatasetStats({ playlist }), [playlist]);

  const masteryProgressStats = useMemo(() => resolveMasteryProgressStatistics({
      items: playlist.filter(item => item.isStructured), masteryByVocabId
  }), [playlist, masteryByVocabId]);

  const studyActivityStats = useMemo(() => resolveStudyActivityStatistics({
      items: playlist, activityByVocabId
  }), [playlist, activityByVocabId]);

  const masterFilteredPlaylist = useMemo(() => resolveMasterFilteredPlaylist({
      playlist, masterFilter, csvChangeSummary, masterSearch, masteryFilter, masteryByVocabId
  }), [playlist, masterFilter, masterSearch, csvChangeSummary.byId, masteryFilter, masteryByVocabId]);

  const currentPlayerList = useMemo(() => resolveCurrentPlayerList({
      mode, playlist, tableViewMode, studyQueueSet, masterFilteredPlaylist
  }), [playlist, mode, tableViewMode, studyQueueSet, masterFilteredPlaylist]);


  const viewportOwner = readOwnedPlaybackSession({ playbackContextRef, playbackSessionRef, stopSignalRef });
  const sessionActive = !!viewportOwner || isPlaying;
  useEffect(() => executeSidebarHeaderVisibilityEffect({
    isMobile, isSidebarOpen, isPlaying: sessionActive, isPaused, mobileTab, setShowAppBar
  }), [isSidebarOpen, isMobile, sessionActive, isPaused, mobileTab, setShowAppBar]);
  const viewport = usePlaybackViewport({
    owner: viewportOwner, mode, listContainerRef, isMobile, isAutoScrolling,
    visible: appVisible && (!isMobile || mobileTab === 'player') &&
      (mode === 'table' ? viewportOwner?.context === tableViewMode : bookQaMode && !!viewportOwner?.book),
    followRuntimeRef: activeRowFollowRuntimeRef, showAppBar, setShowAppBar
  });
  const activeRowId = playingIndex ?? viewportOwner?.lastStarted?.target?.item?.id;
  const audibleRow = mode === 'table' && viewport.visible && activeRowId != null
    ? currentPlayerList.findIndex(item => item.id === activeRowId) : -1;
  viewport.running = sessionActive && !isPaused;
  viewport.table = { listContainerRef, index: audibleRow, stride: rowHeights.table, isMobile, isAutoScrolling };
  const tableLayout = useTableViewport({
    active: mode === 'table' && appVisible && (!isMobile || mobileTab === 'player'),
    isMobile, listContainerRef, rowHeights, setRowHeights, setContainerHeight, setScrollTop,
    isAutoScrolling, tableViewMode, count: currentPlayerList.length,
    request: viewport.request, sessionId: viewport.id, followRuntimeRef: activeRowFollowRuntimeRef, paused: isPaused,
    activeIndex: viewport.browsing ? -1 : audibleRow
  });
  const unsavedDraft = draftRequiresSave || (Boolean(selectedDeckId) && savedDecks[selectedDeckId]?.content !== tableContent);
  useEffect(() => executeUnsavedCsvBeforeUnloadEffect({ isCsvDirty: unsavedDraft }), [unsavedDraft]);

  const aiVoices = [
    { id: "Kore", label: "Kore (F)", gender: "Female" },
    { id: "Zephyr", label: "Zephyr (F)", gender: "Female" },
    { id: "Puck", label: "Puck (M)", gender: "Male" },
    { id: "Fenrir", label: "Fenrir (M)", gender: "Male" },
    { id: "Charon", label: "Charon (M)", gender: "Male" }
  ];

  // --- NEW: SYNC BODY BACKGROUND WITH THEME (Fixes Mobile Bounce "White Layer" issue) ---


  // --- INITIALIZE SILENT AUDIO (ROBUST WAV) ---
  useEffect(() => executeSilentAudioAnchorEffect({
      silentWavUrlRef, silentAudioRef
  }), []);

  // --- SCROLL AUTO-HIDE LOGIC (UPDATED WITH FLAG & TAB CHECK) ---
  useEffect(() => executeMobileHeaderScrollListenerEffect({
      isMobile, isAutoScrolling, lastScrollY, mobileTab, setShowAppBar
  }), [isMobile, mobileTab]);

  // --- NEW: USELAYOUTEFFECT FOR INSTANT SCROLL RESTORATION ---
  useLayoutEffect(() => {
      executePendingScrollRestoration({
          pendingScrollRestoration, isAutoScrolling, isMobile, listContainerRef
      });
  }, [tableViewMode, mode, mobileTab, isMobile]); // Trigger immediately after mode changes trigger a re-render

  useEffect(() => executeResponsiveViewportLifecycleEffect({
      isMobile, listContainerRef, setIsMobile, setIsSidebarOpen: productionBook ? null : setIsSidebarOpen, setContainerHeight,
      setRowHeights, setActiveMenuId
  }), [isMobile, mobileTab]);
  
  useEffect(() => {
    tableViewModeRef.current = tableViewMode;
  }, [tableViewMode]);

  useEffect(() => {
    playbackModeRef.current = playbackMode;
  }, [playbackMode]);
  
  useEffect(() => executePlaybackSequencePersistenceEffect({
    playbackSequence,
    playbackSequenceRef, persist: !bookQaMode
  }), [playbackSequence, bookQaMode]);

  useEffect(() => executePlaybackDelaysPersistenceEffect({
    playbackDelays,
    playbackDelaysRef, persist: !bookQaMode
  }), [playbackDelays, bookQaMode]);

  useEffect(() => executeVocabularyPlayOrderPersistenceEffect({
    vocabularyPlayOrder,
    vocabularyPlayOrderRef,
    activeVocabularyOrderRef,
    setActiveVocabularyOrder, persist: !bookQaMode
  }), [vocabularyPlayOrder, bookQaMode]);

  useEffect(() => {
    if (!bookQaMode) executeControlSectionPersistenceEffect(sidebarSection);
  }, [sidebarSection, bookQaMode]);

  useEffect(() => {
    if (!skipLegacyText) executeTextStructuredPreferencePersistenceEffect(textStructuredPreferences);
  }, [textStructuredPreferences, skipLegacyText]);

  useEffect(() => {
    activeVocabularyOrderRef.current = activeVocabularyOrder;
  }, [activeVocabularyOrder]);

  useEffect(() => {
      selectedVoiceRef.current = selectedVoice;
  }, [selectedVoice]);
  
  useEffect(() => {
      selectedIndonesianVoiceRef.current = selectedIndonesianVoice;
  }, [selectedIndonesianVoice]);

  useEffect(() => {
    if (isolatedBook) return;
    let closed = false, cleanup;
    withTableWriter(async () => {
      await recoverTransfer();
      if (closed) return;
      progress.sync(initializeDecks(localStorage, parseTableRecords));
      setDeckStatus('available');
      cleanup = executeStartupRestoreEffect({
        setDeckStatus, setSavedDecks, setTableContent, setCsvBaselineContent, setSequenceHighWater,
        setManualIdHighWater, setImportedRowCount, setSourcePack, setSelectedDeckId,
        activate: progress.activate, setCurrentDeckName, setLockedStates, addLog, forceStopAll
      });
    }, { recovery:true }).catch(error => {
      if (!closed) {
        setDeckStatus('unavailable');
        addLog('Warn', 'Table unavailable. ' + error.message);
      }
    });
    return () => { closed = true; cleanup?.(); };
  }, [isolatedBook]);

  // --- VOICE PERSISTENCE (Browser TTS) ---
  useEffect(() => executeBrowserTtsVoiceLifecycleEffect({
    synth, selectedVoiceRef, selectedIndonesianVoiceRef, selectedVoiceExplicitRef,
    selectedIndonesianVoiceExplicitRef, setVoices, setSelectedVoice,
    setIndonesianVoices, setSelectedIndonesianVoice
  })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  , []);

  useEffect(() => mode === 'table' || bookQaMode || viewport.browsing ? undefined : executeActiveRowAutoFollowEffect({
      currentIndex, currentPlayerList, isPlaying, independentPlayingId, playingContext, mode,
      tableViewMode, prevCurrentIndex, justSwitchedTab, rowHeights, isMobile, isAutoScrolling,
      isSidebarOpen, mobileTab, setShowAppBar, listContainerRef, followRuntimeRef: activeRowFollowRuntimeRef, setScrollTop
  }), [viewport.browsing, currentIndex, mode, currentPlayerList, isPlaying, playingContext, tableViewMode, independentPlayingId, rowHeights, isMobile, isSidebarOpen, mobileTab, setScrollTop]);

  // --- MODIFIED SCROLL LISTENER FOR MOBILE (BLOCKER ADDED) ---
  useEffect(() => executeMobileWindowScrollEffect({
      isMobile, setScrollTop, setContainerHeight
  }), [isMobile]);

  useEffect(() => executeLogAutoScrollEffect({ logContainerRef }), [systemLogs, showLogs, mobileTab]);

  const addLog = useCallback((type, message) => executeSystemLogAppend({ type, message, setSystemLogs }), [setSystemLogs]);

  const rehydrateStructuredTextAudioStagingRuntime = useCallback(async (
    snapshot,
    { resetExisting = false, markHydrated = true } = {}
  ) => {
    if (bookQaMode) return null;
    if (!Array.isArray(snapshot?.audioVariants) || !Array.isArray(snapshot?.blocks)) return null;
    const hydrationToken = ++structuredTextAudioStagingHydrationTokenRef.current;
    if (markHydrated) structuredTextAudioStagingHydratedRef.current = true;
    try {
      if (resetExisting) clearTextAudioStagingRuntimeCache();
      const rows = await listTextAudioStagingMetadata({ includeReleased: false });
      if (hydrationToken !== structuredTextAudioStagingHydrationTokenRef.current) return null;
      const plan = reconcileTextAudioStagingRuntimeBindings({
        snapshot,
        activeRecords: rows || [],
        prevRuntimeAudioUrls: structuredTextAudioRuntimeUrlsRef.current,
        prevRuntimeFullAudioUrls: structuredTextFullAudioRuntimeUrlsRef.current,
        resetExisting
      });
      structuredTextAudioStagingRecordsRef.current = plan.stagingRecordsMap;
      structuredTextAudioStagingSummaryRef.current = plan.stagingSummary;
      setStructuredTextAudioStagingSummary(plan.stagingSummary);
      structuredTextAudioRuntimeUrlsRef.current = plan.runtimeAudioUrls;
      structuredTextFullAudioRuntimeUrlsRef.current = plan.runtimeFullAudioUrls;
      setStructuredTextAudioRuntimeUrls(plan.runtimeAudioUrls);
      setStructuredTextFullAudioRuntimeUrls(plan.runtimeFullAudioUrls);
      (plan.revokedUrls || []).forEach(url => {
        try { URL.revokeObjectURL(url); } catch { /* noop */ }
      });
      return plan;
    } catch (error) {
      if (hydrationToken === structuredTextAudioStagingHydrationTokenRef.current) {
        structuredTextAudioStagingHydratedRef.current = false;
      }
      addLog('Warn', `Text Staging restore failed: ${error?.message || error}`);
      return null;
    }
  }, [addLog, bookQaMode]);

  useEffect(() => {
    if (bookQaMode) return undefined;
    if (textDatabaseStatus !== 'ready' || structuredTextAudioStagingHydratedRef.current) return;
    if (!Array.isArray(textLibrarySnapshot?.audioVariants) || !Array.isArray(textLibrarySnapshot?.blocks)) return;
    rehydrateStructuredTextAudioStagingRuntime(textLibrarySnapshot, { resetExisting: false, markHydrated: true });
  }, [bookQaMode, textDatabaseStatus, textLibrarySnapshot, rehydrateStructuredTextAudioStagingRuntime]);


  const refreshTableAudioStaging = useCallback(async () => {
    if (bookQaMode) return null;
    try {
      const rows = await listAudioStagingMetadata({ mode: 'table', includeReleased: true });
      setTableAudioStagingRecords(rows);
      return rows;
    } catch (error) {
      addLog('Warn', `Audio Staging metadata refresh failed: ${error?.message || error}`);
      return [];
    }
  }, [addLog, bookQaMode]);

  const refreshTableAudioBatchSessions = useCallback(async () => {
    try {
      const rows = await listAudioBatchSessions({ mode: 'table' });
      setTableAudioBatchSessions(rows);
      return rows;
    } catch (error) {
      addLog('Warn', `Batch Session refresh failed: ${error?.message || error}`);
      return [];
    }
  }, [addLog]);

  useEffect(() => {
    if (isolatedBook) return undefined;
    let cancelled = false;
    Promise.all([
      listAudioStagingMetadata({ mode: 'table', includeReleased: true }),
      recoverInterruptedAudioBatchSessions({ mode: 'table' }),
      requestPersistentAudioStorage()
    ]).then(([staging, sessions]) => {
      if (cancelled) return;
      setTableAudioStagingRecords(staging || []);
      setTableAudioBatchSessions(sessions || []);
    }).catch(error => {
      if (!cancelled) addLog('Warn', `R2 Audio Staging restore: ${error?.message || error}`);
    });
    return () => { cancelled = true; };
  }, [addLog, isolatedBook]);

  useEffect(() => {
    if (mode !== 'table' || isolatedBook) return;
    const sync = async () => {
      if (document.hidden || tableBusy()) return;
      await recoverInterruptedAudioBatchSessions().catch(error => addLog('Warn', error.message));
      if (!tableBusy()) await Promise.all([refreshTableAudioStaging(), refreshTableAudioBatchSessions()]);
    };
    document.addEventListener('visibilitychange', sync);
    return () => document.removeEventListener('visibilitychange', sync);
  }, [mode, isolatedBook, refreshTableAudioStaging, refreshTableAudioBatchSessions, addLog]);

  // E: Gemini access is resolved by server-side OWNER/BYOK sessions.
  const geminiRequested = useRef(false);
  useEffect(() => {
    if (isolatedBook || geminiRequested.current || generatorEngine !== 'gemini') return;
    geminiRequested.current = true;
    void executeGeminiOwnerStatusService({ setGeminiOwnerState, addLog });
  }, [isolatedBook, generatorEngine, addLog]);

  const handleUserApiKeyChange = (eventOrValue) => {
    const nextValue = typeof eventOrValue === 'string' ? eventOrValue : eventOrValue?.target?.value || '';
    setUserApiKey(nextValue);
  };

  const handleGeminiByokRegister = async () => {
    if (bookQaMode) return null;
    const cleanKey = String(userApiKey || '').trim();
    if (!cleanKey) return;
    try {
      await executeGeminiByokRegisterService({ apiKey: cleanKey, setGeminiOwnerState, addLog });
      setUserApiKey('');
    } catch (error) {
      addLog('Error', `Gemini BYOK registration failed: ${error.message}`);
      alert(`API key tidak dapat disimpan: ${error.message}`);
    }
  };

  const handleGeminiOwnerLock = async () => {
    if (bookQaMode) return null;
    try {
      await executeGeminiOwnerLockService({ setGeminiOwnerState, addLog });
    } catch (error) {
      addLog('Error', `Gemini owner lock failed: ${error.message}`);
      alert(`Owner lock gagal: ${error.message}`);
    }
  };

  const handleGeminiByokClear = async () => {
    if (bookQaMode) return null;
    try {
      await executeGeminiByokClearService({ setGeminiOwnerState, addLog });
      setUserApiKey('');
    } catch (error) {
      addLog('Error', `Gemini BYOK removal failed: ${error.message}`);
      alert(`API key tidak dapat dihapus: ${error.message}`);
    }
  };

  const handleGeminiOwnerUnlock = async () => {
    if (bookQaMode) return null;
    const accessCode = window.prompt('Owner Access Code');
    if (!accessCode) return;
    try {
      await executeGeminiOwnerUnlockService({ accessCode, setGeminiOwnerState, addLog });
    } catch (error) {
      addLog('Error', `Gemini owner unlock failed: ${error.message}`);
      alert(`Owner unlock gagal: ${error.message}`);
    }
  };

  // P4-A2: bootstrap from isolated migration input. Visible Text state starts empty
  // until IndexedDB hydration completes, preventing stale/default line flash.
  useEffect(() => {
    if (skipLegacyText) return undefined;
    return executeTextLibraryBootstrapEffect({
    legacyState: legacyTextBootstrapState,
    setTextIdentityState, setTextContent, setActiveTextDocumentId, setTextLibrarySnapshot,
    setTextDatabaseStatus, setTextDatabaseError, addLog
    });
  }, [skipLegacyText, legacyTextBootstrapState, addLog, setTextIdentityState, setTextContent, setActiveTextDocumentId, setTextLibrarySnapshot, setTextDatabaseStatus, setTextDatabaseError]);

  useEffect(() => {
    if (skipLegacyText) return undefined;
    if (textDatabaseStatus !== 'hydrated' && textDatabaseStatus !== 'ready') return undefined;
    let cancelled = false;
    readTextSourceAttachments()
      .then(attachments => { if (!cancelled) setTextSourceAttachments(attachments); })
      .catch(error => { if (!cancelled) addLog('Error', `Text source registry load failed: ${error?.message || error}`); });
    return () => { cancelled = true; };
  }, [skipLegacyText, textDatabaseStatus, addLog]);

  useEffect(() => {
    setTextIdentityState(prev => reconcileTextIdentityState(prev, textContent));
  }, [textContent, setTextIdentityState]);

  const activeTextEditorModel = textLibrarySnapshot?.documents?.find(document => document.id === activeTextDocumentId)?.editorModel || null;
  const [textMainReaderPreference, setTextMainReaderPreference] = useState(() => productionBook
    ? loadTextMainReaderPreference(bookReaderStorage)
    : skipLegacyText ? normalizeTextMainReaderPreference(null) : loadTextMainReaderPreference());
  // Entering Book from an older Table tab must not publish stale defaults.
  const previousReader = useRef(textMainReaderPreference);
  useEffect(() => {
    const changed = previousReader.current !== textMainReaderPreference;
    previousReader.current = textMainReaderPreference;
    if (productionBook && bookQaMode && changed) {
      const saved = persistTextMainReaderPreference(textMainReaderPreference, bookReaderStorage);
      if (!saved.ok) addLog('Warn', 'Reader settings are available in this tab only.');
    }
  }, [productionBook, bookQaMode, textMainReaderPreference]);
  const [textWorkspaceStyleScope, setTextWorkspaceStyleScope] = useState(TEXT_WORKSPACE_STYLE_SCOPES.SHARED);
  const textMainReader = useMemo(
    () => selectTextMainReaderPresentation(textLibrarySnapshot, activeTextDocumentId),
    [textLibrarySnapshot, activeTextDocumentId]
  );
  const sharedTextReaderActive = Boolean(textDatabaseStatus === 'ready' && textMainReader.presentation
    && (productionBook || textMainReaderPreference.reader === 'shared'));
  const applyReaderPreference = skipLegacyText ? normalizeTextMainReaderPreference : saveTextMainReaderPreference;
  const updateTextMainReaderPreference = patch => setTextMainReaderPreference(previous => (
    applyReaderPreference({ ...previous, ...patch })
  ));
  const textLibraryCatalog = useMemo(() => {
    if (!textLibrarySnapshot) return { rootDocuments: [], collections: [] };
    const catalog = resolveTextLibraryCatalog(textLibrarySnapshot);
    if (!bookQaMode) return catalog;
    return {
      rootDocuments: catalog.rootDocuments.filter(isBookQaWorkspace),
      collections: catalog.collections.map(collection => ({ ...collection, documents: collection.documents.filter(isBookQaWorkspace) }))
    };
  }, [textLibrarySnapshot, bookQaMode]);
  const activeTextDocumentTree = useMemo(() => textLibrarySnapshot && activeTextDocumentId ? resolveTextLibraryDocumentTree(textLibrarySnapshot, activeTextDocumentId) : null, [textLibrarySnapshot, activeTextDocumentId]);
  const bookHeadingVisibility = bookQaMode && activeTextDocumentTree?.uid
    ? { ...BOOK_HEADING_DEFAULTS, ...textMainReaderPreference.workspaceHeadingVisibility?.[activeTextDocumentTree.uid] } : undefined;
  const setBookHeadingVisibility = (uid, key, visible) => setTextMainReaderPreference(previous => normalizeTextMainReaderPreference({
    ...previous, workspaceHeadingVisibility: {
      ...previous.workspaceHeadingVisibility, [uid]: { ...previous.workspaceHeadingVisibility?.[uid], [key]: visible }
    }
  }));
  const activeTextDocument = activeTextDocumentTree ? { ...activeTextDocumentTree, blocks: undefined } : null;
  const activeTextWorkspacePreferenceKey = useMemo(
    () => normalizeTextWorkspacePreferenceKey(textMainReader.presentation?.workspace || activeTextDocument || null),
    [textMainReader.presentation?.workspace, activeTextDocument]
  );
  const effectiveTextWorkspaceStyleScope = textWorkspaceStyleScope === TEXT_WORKSPACE_STYLE_SCOPES.WORKSPACE && activeTextWorkspacePreferenceKey
    ? TEXT_WORKSPACE_STYLE_SCOPES.WORKSPACE
    : TEXT_WORKSPACE_STYLE_SCOPES.SHARED;
  const activeTextWorkspaceStyleResolution = useMemo(
    () => resolveTextMainReaderWorkspaceStyle(
      textMainReaderPreference,
      activeTextWorkspacePreferenceKey
        ? { scope: TEXT_WORKSPACE_STYLE_SCOPES.WORKSPACE, workspaceKey: activeTextWorkspacePreferenceKey }
        : { scope: TEXT_WORKSPACE_STYLE_SCOPES.SHARED }
    ),
    [textMainReaderPreference, activeTextWorkspacePreferenceKey]
  );
  const sharedTextWorkspaceStyleResolution = useMemo(
    () => resolveTextMainReaderWorkspaceStyle(textMainReaderPreference, { scope: TEXT_WORKSPACE_STYLE_SCOPES.SHARED }),
    [textMainReaderPreference]
  );
  const updateTextMainReaderWorkspaceStylePreference = patch => {
    const target = effectiveTextWorkspaceStyleScope === TEXT_WORKSPACE_STYLE_SCOPES.WORKSPACE
      ? { scope: TEXT_WORKSPACE_STYLE_SCOPES.WORKSPACE, workspaceKey: activeTextWorkspacePreferenceKey }
      : { scope: TEXT_WORKSPACE_STYLE_SCOPES.SHARED };
    setTextMainReaderPreference(previous => applyReaderPreference(
      updateTextMainReaderWorkspaceStyle(previous, patch, target)
    ));
  };
  const resetTextMainReaderWorkspaceStylePreference = () => {
    const target = effectiveTextWorkspaceStyleScope === TEXT_WORKSPACE_STYLE_SCOPES.WORKSPACE
      ? { scope: TEXT_WORKSPACE_STYLE_SCOPES.WORKSPACE, workspaceKey: activeTextWorkspacePreferenceKey }
      : { scope: TEXT_WORKSPACE_STYLE_SCOPES.SHARED };
    setTextMainReaderPreference(previous => applyReaderPreference(
      resetTextMainReaderWorkspaceStyle(previous, target)
    ));
  };
  const textLibrarySearchResults = useMemo(
    () => resolveTextLibrarySearchResults(textLibrarySnapshot, textLibrarySearchQuery),
    [textLibrarySnapshot, textLibrarySearchQuery]
  );
  const structuredTextPlaybackList = useMemo(() => resolveStructuredTextPlaybackList(activeTextDocumentTree), [activeTextDocumentTree]);
  const structuredTextVoiceState = useMemo(() => resolveTextStructuredBrowserVoiceState({
    englishVoices: voices,
    indonesianVoices,
    preferences: textStructuredPreferences
  }), [voices, indonesianVoices, textStructuredPreferences.browserTextVoiceName, textStructuredPreferences.browserMeaningVoiceName]);
  const selectedTextBrowserVoice = structuredTextVoiceState.textVoice;
  const selectedTextIndonesianVoice = structuredTextVoiceState.meaningVoice;
  const structuredTextModeActive = mode === 'text' && activeTextEditorModel === 'structured-v1';
  const legacyTextModeActive = isLegacyTextMode(mode, activeTextEditorModel);
  const legacyTextAudioCount = legacyTextModeActive ? Object.keys(localAudioMapText || {}).length : 0;
  const batchScopeKey = getBatchScopeKey({ mode, activeTextEditorModel, activeTextDocumentId });
  const [openBatchScopeKey, setOpenBatchScopeKey] = useState(null);
  const previousBatchScopeKeyRef = useRef(batchScopeKey);
  const canOpenBatchPopup = isBatchPopupAllowed({ mode, activeTextEditorModel });
  const effectiveIsBatchOpen = Boolean(isBatchOpen && canOpenBatchPopup && openBatchScopeKey === batchScopeKey);
  const latestAudioFolderScopeRef = useRef({
    mode,
    activeTextEditorModel,
    activeTextDocumentId,
    batchScopeKey,
    effectiveIsBatchOpen
  });
  useLayoutEffect(() => {
    latestAudioFolderScopeRef.current = {
      mode,
      activeTextEditorModel,
      activeTextDocumentId,
      batchScopeKey,
      effectiveIsBatchOpen
    };
  });
  useEffect(() => { if (!structuredTextModeActive) setTextPlayerWorkspaceOpen(false); }, [structuredTextModeActive]);
  useEffect(() => {
    if (previousBatchScopeKeyRef.current !== batchScopeKey) {
      previousBatchScopeKeyRef.current = batchScopeKey;
      setIsBatchOpen(false);
      setOpenBatchScopeKey(null);
    }
  }, [batchScopeKey, setIsBatchOpen]);
  const setBatchOpenGuarded = useCallback((nextValue) => {
    if (bookQaMode) return;
    const currentScope = latestAudioFolderScopeRef.current;
    const resolved = resolveGuardedBatchOpenValue({
      nextValue,
      prevOpen: currentScope.effectiveIsBatchOpen,
      mode: currentScope.mode,
      activeTextEditorModel: currentScope.activeTextEditorModel
    });
    currentScope.effectiveIsBatchOpen = resolved;
    setOpenBatchScopeKey(resolved ? currentScope.batchScopeKey : null);
    setIsBatchOpen(resolved);
  }, [setIsBatchOpen, bookQaMode]);
  useEffect(() => {
    setStructuredTextPlaybackSourceStatus(null);
  }, [activeTextDocumentTree?.id, mode, activeTextEditorModel]);
  useEffect(() => {
    if (mode !== 'text' || activeTextEditorModel !== 'structured-v1') {
      structuredTextZipImportCoordinatorRef.current?.cancelActive('Left structured Text mode during Portable ZIP import.');
    }
  }, [mode, activeTextEditorModel]);
  // P4-A11: speaker profiles are document metadata, not audio identity. The requested
  // voice can differ per conversation speaker while SEGMENT_ID/TXTAUDIO identity stays stable.
  const structuredTextSpeakerVoiceMap = useMemo(
    () => getTextStructuredSpeakerVoiceMap(activeTextDocumentTree),
    [activeTextDocumentTree?.metadata]
  );
  const structuredTextAudioSyncProfile = useMemo(
    () => getTextStructuredAudioSyncProfile(activeTextDocumentTree),
    [activeTextDocumentTree?.metadata]
  );
  const structuredTextGlobalAudioPlaybackOrder = useMemo(
    () => getTextStructuredGlobalAudioPlaybackOrder(textStructuredPreferences),
    [textStructuredPreferences.globalAudioPlaybackOrderV1]
  );
  const structuredTextAudioPlaybackOrder = useMemo(() => ({
    ...structuredTextGlobalAudioPlaybackOrder,
    ttsOnly: textStructuredPreferences.audioSourceMode === TEXT_STRUCTURED_AUDIO_SOURCE_MODES.TTS_ONLY
  }), [structuredTextGlobalAudioPlaybackOrder, textStructuredPreferences.audioSourceMode]);
  const structuredTextConversationSpeakers = useMemo(
    () => collectTextStructuredConversationSpeakerIdentities(activeTextDocumentTree),
    [activeTextDocumentTree]
  );
  const defaultStructuredTextVoiceId = textStructuredPreferences.browserTextVoiceName || selectedTextBrowserVoice?.name || null;
  const defaultStructuredMeaningVoiceId = textStructuredPreferences.browserMeaningVoiceName || selectedTextIndonesianVoice?.name || null;
  const structuredTextSingleEdgePreferences = useMemo(() => ({
    defaultsVersion: structuredTextAudioGenerationPreferences.defaultsVersion,
    engine: structuredTextAudioGenerationPreferences.engine,
    edgeTextVoiceId: structuredTextAudioGenerationPreferences.edgeTextVoiceId,
    edgeMeaningVoiceId: structuredTextAudioGenerationPreferences.edgeMeaningVoiceId,
    geminiVoiceName: structuredTextAudioGenerationPreferences.geminiVoiceName,
    edgeRate: structuredTextAudioGenerationPreferences.edgeRate,
    edgePitch: structuredTextAudioGenerationPreferences.edgePitch
  }), [
    structuredTextAudioGenerationPreferences.defaultsVersion,
    structuredTextAudioGenerationPreferences.engine,
    structuredTextAudioGenerationPreferences.edgeTextVoiceId,
    structuredTextAudioGenerationPreferences.edgeMeaningVoiceId,
    structuredTextAudioGenerationPreferences.geminiVoiceName,
    structuredTextAudioGenerationPreferences.edgeRate,
    structuredTextAudioGenerationPreferences.edgePitch
  ]);
  const activeTreeFollowPlayerUsage = useMemo(
    () => (structuredTextModeActive && activeTextDocumentTree
      ? getTextStructuredTreeFollowPlayerUsage(activeTextDocumentTree)
      : { text: false, meaning: false, any: false }),
    [structuredTextModeActive, activeTextDocumentTree]
  );
  const resolvedStructuredFollowTextVoiceId = activeTreeFollowPlayerUsage.text ? defaultStructuredTextVoiceId : null;
  const resolvedStructuredFollowMeaningVoiceId = activeTreeFollowPlayerUsage.meaning ? defaultStructuredMeaningVoiceId : null;
  const resolvedStructuredFollowEdgeVoices = activeTreeFollowPlayerUsage.any ? edgeVoices : null;
  const structuredTextDownloadResolutionPreferences = useMemo(() => ({
    ...structuredTextSingleEdgePreferences,
    playbackTextVoiceName: resolvedStructuredFollowTextVoiceId,
    playbackMeaningVoiceName: resolvedStructuredFollowMeaningVoiceId,
    edgeVoices: resolvedStructuredFollowEdgeVoices
  }), [
    structuredTextSingleEdgePreferences,
    resolvedStructuredFollowTextVoiceId,
    resolvedStructuredFollowMeaningVoiceId,
    resolvedStructuredFollowEdgeVoices
  ]);
  const structuredTextFullDownloadResolutionPreferencesRef = useRef(null);
  structuredTextFullDownloadResolutionPreferencesRef.current = {
    ...structuredTextSingleEdgePreferences,
    generateText: structuredTextAudioGenerationPreferences.generateText,
    generateMeaning: structuredTextAudioGenerationPreferences.generateMeaning,
    playbackTextVoiceName: defaultStructuredTextVoiceId,
    playbackMeaningVoiceName: defaultStructuredMeaningVoiceId,
    edgeVoices
  };
  const packageApi = bookQaConnection?.packages;
  const packageWorkspaceUid = activeTextDocumentTree?.uid;
  const subscribePackagePlayback = useCallback(listener => packageApi?.subscribePlayback(listener) ?? subscribePackageNoop(),
    [packageApi]);
  const readPackagePlayback = useCallback(() => packageApi?.getPlayback(packageWorkspaceUid) ?? null, [packageApi, packageWorkspaceUid]);
  const packagePlaybackState = useSyncExternalStore(subscribePackagePlayback, readPackagePlayback, emptyPackagePlayback);
  const packagePlayback = packagePlaybackState?.value;
  const bookReading = productionBook && bookQaMode ? normalizeBookReading(packagePlayback?.reading, textStructuredPreferences) : null;
  const bookPlaybackPreferences = bookReading ? { ...textStructuredPreferences, bookReading,
    playbackChannelMode: bookReading.playback, playbackRepresentationMode: bookReading.representation } : textStructuredPreferences;
  const activeBookChannelMode = bookPlaybackPreferences.playbackChannelMode;
  const structuredTextActivePlaybackList = useMemo(
    () => structuredTextPlaybackList.filter(item => hasStructuredTextPlayableChannel(item, activeBookChannelMode)),
    [structuredTextPlaybackList, activeBookChannelMode]
  );
  const updateBookReading = useCallback((patch) => {
    if (!packageWorkspaceUid || !packageApi?.updateReading) return;
    void packageApi.updateReading(packageWorkspaceUid, patch, textStructuredPreferences)
      .catch(error => addLog('Book settings', error.message));
  }, [packageWorkspaceUid, packageApi, textStructuredPreferences, addLog]);
  const ordinaryBookPlayback = useMemo(() => readBookOrdinaryRuntime(packagePlayback?.ordinary, packagePlaybackState?.fresh),
    [packagePlayback?.ordinary, packagePlaybackState?.fresh]);
  const ordinaryBookAuthority = JSON.stringify(ordinaryBookPlayback);
  const activeAudioPackage = ordinaryBookPlayback || !packageApi ? null
    : packagePlayback?.source === 'tts-only'
      ? packageApi.list(packageWorkspaceUid).find(recipe => recipe.packageId === packagePlayback.packageId)
      : readRememberedBookPreset(activeTextDocumentTree, packagePlayback);
  useEffect(() => { if (packageWorkspaceUid) packageApi?.reconcilePlayback(packageWorkspaceUid); }, [packageApi, packageWorkspaceUid, activeAudioPackage]);
  const packageContext = useMemo(() => activeAudioPackage ? {
    workspaceUid: packageWorkspaceUid, packageId: activeAudioPackage.packageId, revision: activeAudioPackage.revision, playback: packagePlayback
  } : null, [packageWorkspaceUid, activeAudioPackage, packagePlayback]);
  const packageAuthorityKey = activeAudioPackage ? JSON.stringify([
    packageWorkspaceUid, activeAudioPackage.packageId, activeAudioPackage.revision, packagePlaybackState.epoch
  ]) : null;
  const readPackageAuthority = workspaceUid => {
    const current = packageApi?.getPlayback(workspaceUid);
    if (!current?.value.packageId || current.value.ordinary?.system) return null;
    const recipe = packageApi.list(workspaceUid).find(value => value.packageId === current.value.packageId);
    return recipe ? JSON.stringify([workspaceUid, recipe.packageId, recipe.revision, current.epoch]) : null;
  };
  const isCurrentBookPlayback = token => {
    const book = playbackContextRef.current?.book;
    return !stopSignalRef.current && playbackSessionRef.current === token
      && (book?.isAuthorityCurrent?.() ?? true);
  };
  const bookBodyOptionsForChannel = (channel, forPackage = false) => ({
    preferences: {
      ...structuredTextSingleEdgePreferences, playbackTextVoiceName: defaultStructuredTextVoiceId,
      playbackMeaningVoiceName: defaultStructuredMeaningVoiceId, edgeVoices
    },
    globalPlaybackOrder: structuredTextGlobalAudioPlaybackOrder,
    globalRecordedPins: bookQaMode ? textStructuredPreferences.bookRecordedPins : undefined,
    audioSourceMode: textStructuredPreferences.audioSourceMode,
    browserVoices: (channel === 'meaning' ? indonesianVoices : voices) || [],
    edgeVoices,
    browserVoiceName: channel === 'meaning' ? textStructuredPreferences.browserMeaningVoiceName : textStructuredPreferences.browserTextVoiceName,
    globalRate: resolveTextStructuredPlaybackRate(textStructuredPreferences, channel),
    ...(forPackage && packageContext ? { packageContext: { ...packageContext, playback: bookQaConnection?.presetAudio
      ? packageContext.playback : readPackagePlayback()?.value ?? packagePlayback } } : {})
  });
  const bookRuntimeOptions = (channel, forPackage = false) => ({
    ...bookBodyOptionsForChannel(channel, forPackage),
    ...(bookQaConnection?.presetAudio && ordinaryBookPlayback?.system === 'local' ? { ordinaryListening: packagePlayback } : {}),
    ...(ordinaryBookPlayback ? { ordinaryPlayback: ordinaryBookPlayback,
      audioSourceMode: ordinaryBookPlayback.system === 'browser' ? 'tts-only' : 'custom-local' } : {})
  });
  const bookBodyUsesBrowserOnly = block => ordinaryBookPlayback ? ordinaryBookPlayback.system === 'browser'
    : resolveTextStructuredEffectiveTtsOnly({
      documentTree: activeTextDocumentTree, block,
      globalTtsOnly: textStructuredPreferences.audioSourceMode === TEXT_STRUCTURED_AUDIO_SOURCE_MODES.TTS_ONLY
    }).enabled;
  const standardBookAuthority = bookQaMode ? JSON.stringify([
    structuredTextSingleEdgePreferences, structuredTextGlobalAudioPlaybackOrder, textStructuredPreferences.bookRecordedPins,
    textStructuredPreferences.audioSourceMode, textStructuredPreferences.browserTextVoiceName, textStructuredPreferences.browserMeaningVoiceName
  ]) : null;
  const bookEnvironment = useRef({ connection: bookQaConnection, standardBookAuthority });
  useLayoutEffect(() => { bookEnvironment.current = { connection: bookQaConnection, standardBookAuthority }; },
    [bookQaConnection, standardBookAuthority]);
  const unitPolicy = bookQaMode ? JSON.stringify([
    standardBookAuthority, ordinaryBookAuthority, textStructuredPreferences.browserTextRate, textStructuredPreferences.browserMeaningRate,
    defaultStructuredTextVoiceId, defaultStructuredMeaningVoiceId, edgeVoices
  ]) : null;
  const unitView = useMemo(() => ({ snapshot: textLibrarySnapshot, policy: unitPolicy }), [textLibrarySnapshot, unitPolicy]);
  const unitViewRef = useRef(unitView);
  useLayoutEffect(() => {
    unitViewRef.current = unitView;
    const work = playbackContextRef.current?.book?.unitWork;
    if (work && !work.isCurrent()) work.controller.abort();
  }, [unitView, playbackContextRef]);
  const resolveStructuredTextChannelVoiceState = useCallback((item, channel, options = {}) => {
    const normalizedChannel = channel === 'meaning' ? 'meaning' : 'text';
    const isMeaning = normalizedChannel === 'meaning';
    const defaultVoice = isMeaning ? selectedTextIndonesianVoice : selectedTextBrowserVoice;
    const configuredGlobalVoice = isMeaning
      ? textStructuredPreferences.browserMeaningVoiceName
      : textStructuredPreferences.browserTextVoiceName;
    const globalVoiceName = configuredGlobalVoice || defaultVoice?.name || null;
    const conversationFallback = bookQaMode && (options?.block?.blockType || item?.blockType) === 'conversation'
      && options?.ignoreSegmentOverride === false;
    const representationMode = options?.representationMode === TEXT_STRUCTURED_PLAYBACK_REPRESENTATION_MODES.FULL
      && !conversationFallback ? 'full' : 'split';
    const ignoreSegmentOverride = Boolean(options?.ignoreSegmentOverride) || representationMode === 'full';
    const syncVoice = item?.blockType === 'conversation'
      && structuredTextAudioSyncProfile.voice?.[normalizedChannel] === true
      && structuredTextConversationSpeakers.length > 0;
    const pool = Array.isArray(isMeaning ? indonesianVoices : voices)
      ? (isMeaning ? indonesianVoices : voices)
      : [];
    const targetBlock = options?.block
      || (activeTextDocumentTree?.blocks || []).find(candidate => candidate?.id === (item?.blockId || item?.textId))
      || null;
    const targetSegment = (Array.isArray(targetBlock?.segments) ? targetBlock.segments : [])
      .find(candidate => candidate?.id === (item?.segmentId || item?.id))
      || null;

    const resolved = resolveTextStructuredBrowserVoiceResolution({
      documentTree: options.atomic ? null : bookQaMode ? projectBookBodyAudioDocument(activeTextDocumentTree, targetBlock?.blockType) : activeTextDocumentTree,
      block: targetBlock,
      segment: targetSegment,
      channel: normalizedChannel,
      globalVoiceName,
      defaultVoiceName: defaultVoice?.name || null,
      availableBrowserVoices: pool,
      ignoreSegmentOverride,
      representationMode,
      respectConversationSync: syncVoice,
      conversationSpeakers: structuredTextConversationSpeakers
    });

    const effectiveVoice = resolved.effectiveVoiceName
      ? pool.find(voice => String(voice?.name || '').trim() === resolved.effectiveVoiceName) || null
      : null;
    return {
      requestedVoiceId: resolved.requestedVoiceName,
      requestedSource: resolved.requestedSource,
      requestedSourceLabel: resolved.requestedSourceLabel,
      effectiveVoiceName: effectiveVoice?.name || resolved.effectiveVoiceName || null,
      effectiveSource: resolved.effectiveSource,
      effectiveSourceLabel: resolved.effectiveSourceLabel,
      fallbackUsed: resolved.fallbackUsed,
      fallbackReason: resolved.fallbackReason,
      ttsVoice: effectiveVoice,
      mappedVoiceAvailable: resolved.requestedVoiceAvailable,
      assignmentSource: resolved.requestedSource,
      syncedToFirstSpeaker: Boolean(resolved.syncedToFirstSpeaker ?? syncVoice),
      ignoreSegmentOverride,
      representationMode
    };
  }, [bookQaMode, activeTextDocumentTree, structuredTextAudioSyncProfile, structuredTextConversationSpeakers, selectedTextBrowserVoice, selectedTextIndonesianVoice, textStructuredPreferences.browserTextVoiceName, textStructuredPreferences.browserMeaningVoiceName, voices, indonesianVoices]);
  const resolveStructuredTextItemPlaybackRate = useCallback((item, channel = 'text', explicitBlock = null) => {
    const normalizedChannel = channel === 'meaning' ? 'meaning' : 'text';
    const syncRate = structuredTextAudioSyncProfile?.rate?.[normalizedChannel] === true
      && structuredTextConversationSpeakers.length > 0;
    const blockId = item?.blockId || item?.textId;
    const segmentId = item?.segmentId || item?.id;
    const block = explicitBlock || (activeTextDocumentTree?.blocks || []).find(candidate => candidate?.id === blockId) || null;
    const segment = (block?.segments || []).find(candidate => candidate?.id === segmentId) || item || null;
    return resolveTextStructuredEffectivePlaybackRate({
      documentTree: bookQaMode ? projectBookBodyAudioDocument(activeTextDocumentTree, block?.blockType) : activeTextDocumentTree,
      block,
      segment,
      channel: normalizedChannel,
      globalRate: resolveTextStructuredPlaybackRate(textStructuredPreferences, normalizedChannel),
      respectConversationSync: syncRate,
      conversationSpeakers: structuredTextConversationSpeakers
    });
  }, [bookQaMode, activeTextDocumentTree, structuredTextAudioSyncProfile, structuredTextConversationSpeakers, textStructuredPreferences]);
  const getPackageAuditionOptions = useCallback(({ block, segment, channel, heading }) => {
    const item = segment && { ...segment, blockType: block?.blockType };
    const requested = resolveStructuredTextChannelVoiceState(heading ? null : item, channel,
      { block: heading ? null : block, atomic: Boolean(heading) });
    return { name: requested.requestedVoiceId,
      rate: heading ? resolveTextStructuredPlaybackRate(textStructuredPreferences, channel)
        : resolveStructuredTextItemPlaybackRate(segment, channel, block) };
  }, [resolveStructuredTextChannelVoiceState, resolveStructuredTextItemPlaybackRate, textStructuredPreferences]);
  const structuredTextAudioRuntimeStatusMap = useMemo(() => (
    !bookQaMode && structuredTextModeActive && activeTextDocumentTree
      ? buildTextStructuredRuntimeAudioStatusMap({
          documentTree: activeTextDocumentTree,
          audioVariants: textLibrarySnapshot?.audioVariants || [],
          runtimeAudioUrls: structuredTextAudioRuntimeUrls,
          textVoiceId: defaultStructuredTextVoiceId,
          meaningVoiceId: defaultStructuredMeaningVoiceId,
          speakerVoiceMap: structuredTextSpeakerVoiceMap,
          preferredGeneratedEngine: 'edge',
          downloadPreferences: structuredTextDownloadResolutionPreferences,
          globalPlaybackOrder: structuredTextGlobalAudioPlaybackOrder
        })
      : EMPTY_STRUCTURED_MAP
  ), [bookQaMode, structuredTextModeActive, activeTextDocumentTree, textLibrarySnapshot?.audioVariants, structuredTextAudioRuntimeUrls, defaultStructuredTextVoiceId, defaultStructuredMeaningVoiceId, structuredTextSpeakerVoiceMap, structuredTextDownloadResolutionPreferences, structuredTextGlobalAudioPlaybackOrder]);
  const localBookCoverage = ordinaryBookPlayback?.system === 'local' ? ordinaryBookPlayback : null;
  const bookCoverageLabel = activeAudioPackage ? 'Preset Split'
    : localBookCoverage ? 'Local Split' : 'Download profiles · Split';
  const bookBodyCoverage = useBookQaBodyCoverage(bookQaConnection?.audio,
    textLibrarySnapshot, activeTextDocumentTree, structuredTextDownloadResolutionPreferences, packageContext, localBookCoverage);
  const normalStructuredTextAudioCoverageMap = useMemo(() => (
    !bookQaMode && structuredTextModeActive && activeTextDocumentTree
      ? buildTextStructuredAudioCoverageMap({
          documentTree: activeTextDocumentTree,
          audioVariants: textLibrarySnapshot?.audioVariants || [],
          runtimeAudioUrls: structuredTextAudioRuntimeUrls,
          preferences: structuredTextDownloadResolutionPreferences
        })
      : EMPTY_STRUCTURED_MAP
  ), [bookQaMode, structuredTextModeActive, activeTextDocumentTree, textLibrarySnapshot?.audioVariants, structuredTextAudioRuntimeUrls, structuredTextDownloadResolutionPreferences]);
  const structuredTextAudioCoverageMap = bookQaMode ? bookBodyCoverage : normalStructuredTextAudioCoverageMap;
  const structuredTextAvailableLocalVoices = useMemo(() => (
    structuredTextModeActive && activeTextDocumentTree
      ? collectTextStructuredAvailableLocalVoices({
          documentTree: activeTextDocumentTree,
          audioVariants: textLibrarySnapshot?.audioVariants || [],
          runtimeAudioUrls: structuredTextAudioRuntimeUrls
        })
      : EMPTY_STRUCTURED_LOCAL_VOICES
  ), [structuredTextModeActive, activeTextDocumentTree, textLibrarySnapshot?.audioVariants, structuredTextAudioRuntimeUrls]);
  const structuredTextDocumentCoverage = useMemo(() => {
    if (!structuredTextModeActive || !activeTextDocumentTree) return EMPTY_STRUCTURED_DOCUMENT_COVERAGE;
    const channels = [];
    if (structuredTextAudioGenerationPreferences?.generateText !== false) channels.push('text');
    if (structuredTextAudioGenerationPreferences?.generateMeaning !== false) channels.push('meaning');
    return summarizeTextStructuredAudioCoverage({
      documentTree: activeTextDocumentTree,
      coverageMap: structuredTextAudioCoverageMap,
      channels: bookQaMode ? null : channels
    });
  }, [bookQaMode, structuredTextModeActive, activeTextDocumentTree, structuredTextAudioCoverageMap, structuredTextAudioGenerationPreferences?.generateText, structuredTextAudioGenerationPreferences?.generateMeaning]);
  const structuredTextBatchCollectionOptions = useMemo(() => {
    if (!textLibrarySnapshot) return [];
    const structuredCounts = new Map();
    (textLibrarySnapshot.documents || []).filter(document => document?.editorModel === 'structured-v1').forEach(document => {
      const key = document.collectionId || '__root__';
      structuredCounts.set(key, (structuredCounts.get(key) || 0) + 1);
    });
    return (textLibrarySnapshot.collections || []).map(collection => ({
      id: collection.id,
      title: collection.title || 'Book Collection',
      workspaceCount: structuredCounts.get(collection.id) || 0
    }));
  }, [textLibrarySnapshot]);

  const structuredTextBatchDocumentOptions = useMemo(() => {
    if (!textLibrarySnapshot) return [];
    const collectionTitleById = new Map((textLibrarySnapshot.collections || []).map(collection => [collection.id, collection.title || 'Book Collection']));
    return (textLibrarySnapshot.documents || [])
      .filter(document => document?.editorModel === 'structured-v1')
      .map(document => ({
        id: document.id,
        title: document.title || 'Text Workspace',
        collectionId: document.collectionId || null,
        collectionTitle: document.collectionId ? (collectionTitleById.get(document.collectionId) || 'Book Collection') : 'Unfiled / Library Root',
        documentType: document.documentType || 'mixed'
      }));
  }, [textLibrarySnapshot]);

  const structuredTextBatchCardOptions = useMemo(() => (activeTextDocumentTree?.blocks || []).map((block, index) => ({
    id: block.id,
    index: index + 1,
    title: block.title || `Card ${index + 1}`,
    blockType: block.blockType || 'paragraph'
  })), [activeTextDocumentTree?.blocks]);

  useEffect(() => {
    const documentId = activeTextDocumentTree?.id || null;
    const collectionId = activeTextDocumentTree?.collectionId || null;
    const cardCount = Math.max(1, activeTextDocumentTree?.blocks?.length || 1);
    const cardIds = new Set((activeTextDocumentTree?.blocks || []).map(block => block?.id).filter(Boolean));
    setStructuredTextBatchScope(prev => {
      const startCard = Math.min(cardCount, Math.max(1, Number(prev?.startCard || 1)));
      const endCard = Math.min(cardCount, Math.max(startCard, Number(prev?.endCard || cardCount)));
      const validSelected = (prev?.selectedDocumentIds || []).filter(id => structuredTextBatchDocumentOptions.some(document => document.id === id));
      const documentChanged = prev?.documentId !== documentId;
      const cardId = !documentChanged && prev?.cardId && cardIds.has(prev.cardId)
        ? prev.cardId
        : (activeTextDocumentTree?.blocks?.[0]?.id || null);
      const scopeMode = prev?.scopeMode === 'collection' && !collectionId ? 'workspace' : (prev?.scopeMode || (collectionId ? 'collection' : 'workspace'));
      if (prev?.documentId === documentId && prev?.collectionId === collectionId && prev?.cardId === cardId && prev?.scopeMode === scopeMode && startCard === prev.startCard && endCard === prev.endCard && validSelected.length === (prev?.selectedDocumentIds || []).length) return prev;
      return { ...prev, documentId, collectionId, cardId, scopeMode, startCard, endCard, selectedDocumentIds: validSelected };
    });
  }, [activeTextDocumentTree?.id, activeTextDocumentTree?.collectionId, activeTextDocumentTree?.blocks, structuredTextBatchDocumentOptions]);

  const structuredTextBatchActive = Boolean(
    structuredTextModeActive && (
      effectiveIsBatchOpen
      || structuredTextAudioGenerationState.running
      || structuredTextPendingAutoExport
    )
  );

  const structuredTextBatchTargetDocumentIds = useMemo(() => (
    structuredTextModeActive
      ? resolveTextStructuredBatchTargetWorkspaceIds({
          workspaceOptions: structuredTextBatchDocumentOptions,
          activeWorkspaceId: activeTextDocumentTree?.id || null,
          activeCollectionId: activeTextDocumentTree?.collectionId || null,
          scope: structuredTextBatchScope
        })
      : EMPTY_STRUCTURED_LIST
  ), [structuredTextModeActive, structuredTextBatchScope, structuredTextBatchDocumentOptions, activeTextDocumentTree?.id, activeTextDocumentTree?.collectionId]);

  const structuredTextBatchTargetTrees = useMemo(() => (
    structuredTextBatchActive
      ? resolveStructuredTextBatchTargetTreesList({
          snapshot: textLibrarySnapshot,
          targetIds: structuredTextBatchTargetDocumentIds,
          activeTree: activeTextDocumentTree
        })
      : EMPTY_STRUCTURED_LIST
  ), [structuredTextBatchActive, textLibrarySnapshot, structuredTextBatchTargetDocumentIds, activeTextDocumentTree]);

  const structuredTextBatchTargetTreesFollowUsage = useMemo(() => (
    structuredTextBatchActive
      ? getTextStructuredTreesFollowPlayerUsage(structuredTextBatchTargetTrees)
      : { text: false, meaning: false, any: false }
  ), [structuredTextBatchActive, structuredTextBatchTargetTrees]);

  const resolvedBatchFollowTextVoiceId = structuredTextBatchTargetTreesFollowUsage.text ? defaultStructuredTextVoiceId : null;
  const resolvedBatchFollowMeaningVoiceId = structuredTextBatchTargetTreesFollowUsage.meaning ? defaultStructuredMeaningVoiceId : null;
  const resolvedBatchFollowEdgeVoices = structuredTextBatchTargetTreesFollowUsage.any ? edgeVoices : null;

  const structuredTextBatchResolutionPreferences = useMemo(() => ({
    ...structuredTextSingleEdgePreferences,
    playbackTextVoiceName: resolvedBatchFollowTextVoiceId,
    playbackMeaningVoiceName: resolvedBatchFollowMeaningVoiceId,
    edgeVoices: resolvedBatchFollowEdgeVoices
  }), [
    structuredTextSingleEdgePreferences,
    resolvedBatchFollowTextVoiceId,
    resolvedBatchFollowMeaningVoiceId,
    resolvedBatchFollowEdgeVoices
  ]);

  const structuredTextBatchCoverageMaps = useMemo(() => {
    if (!structuredTextBatchActive) return EMPTY_STRUCTURED_MAP;
    const maps = {};
    const audioVariants = textLibrarySnapshot?.audioVariants || [];
    structuredTextBatchTargetTrees.forEach(documentTree => {
      maps[documentTree.id] = documentTree === activeTextDocumentTree
        ? structuredTextAudioCoverageMap
        : buildTextStructuredAudioCoverageMap({
            documentTree,
            audioVariants,
            runtimeAudioUrls: structuredTextAudioRuntimeUrls,
            preferences: structuredTextBatchResolutionPreferences
          });
    });
    return maps;
  }, [
    structuredTextBatchActive,
    structuredTextBatchTargetTrees,
    activeTextDocumentTree,
    structuredTextAudioCoverageMap,
    textLibrarySnapshot?.audioVariants,
    structuredTextAudioRuntimeUrls,
    structuredTextBatchResolutionPreferences
  ]);

  const structuredTextBatchSelectionPreferences = useMemo(() => ({
    ...structuredTextBatchResolutionPreferences,
    generateText: structuredTextAudioGenerationPreferences.generateText,
    generateMeaning: structuredTextAudioGenerationPreferences.generateMeaning
  }), [
    structuredTextBatchResolutionPreferences,
    structuredTextAudioGenerationPreferences.generateText,
    structuredTextAudioGenerationPreferences.generateMeaning
  ]);

  const structuredTextBatchSelection = useMemo(() => (
    structuredTextBatchActive
      ? buildTextStructuredBatchWorkspaceSelection({
          documentTrees: structuredTextBatchTargetTrees,
          preferences: structuredTextBatchSelectionPreferences,
          coverageMapsByDocument: structuredTextBatchCoverageMaps,
          activeDocumentId: activeTextDocumentTree?.id || null,
          activeScope: (structuredTextBatchScope?.scopeMode || 'workspace') === 'card' ? { cardId: structuredTextBatchScope?.cardId || null } : null
        })
      : null
  ), [
    structuredTextBatchActive,
    structuredTextBatchTargetTrees,
    structuredTextBatchSelectionPreferences,
    structuredTextBatchCoverageMaps,
    activeTextDocumentTree?.id,
    structuredTextBatchScope?.scopeMode,
    structuredTextBatchScope?.cardId
  ]);

  const structuredTextBatchSelectionScope = useMemo(() => (
    structuredTextBatchActive
      ? buildStructuredTextBatchScopeSelection({
          targetTrees: structuredTextBatchTargetTrees,
          activeDocumentId: activeTextDocumentTree?.id || null,
          scopeMode: structuredTextBatchScope?.scopeMode,
          cardId: structuredTextBatchScope?.cardId
        })
      : null
  ), [
    structuredTextBatchActive,
    structuredTextBatchTargetTrees,
    activeTextDocumentTree?.id,
    structuredTextBatchScope?.scopeMode,
    structuredTextBatchScope?.cardId
  ]);

  const structuredTextBulkGenerationPreferences = useMemo(() => ({
    ...structuredTextSingleEdgePreferences,
    generateText: structuredTextAudioGenerationPreferences.generateText,
    generateMeaning: structuredTextAudioGenerationPreferences.generateMeaning,
    bulkTextVoiceIds: structuredTextAudioGenerationPreferences.bulkTextVoiceIds,
    bulkMeaningVoiceIds: structuredTextAudioGenerationPreferences.bulkMeaningVoiceIds,
    bulkGenerateSplit: structuredTextAudioGenerationPreferences.bulkGenerateSplit,
    bulkGenerateFull: structuredTextAudioGenerationPreferences.bulkGenerateFull,
    edgeVoices
  }), [
    structuredTextSingleEdgePreferences,
    structuredTextAudioGenerationPreferences.generateText,
    structuredTextAudioGenerationPreferences.generateMeaning,
    structuredTextAudioGenerationPreferences.bulkTextVoiceIds,
    structuredTextAudioGenerationPreferences.bulkMeaningVoiceIds,
    structuredTextAudioGenerationPreferences.bulkGenerateSplit,
    structuredTextAudioGenerationPreferences.bulkGenerateFull,
    edgeVoices
  ]);

  // beta.8/P5: Bulk generation has its own explicit voice + Split/Full selection.
  // It consumes the already-resolved scope but never mutates playback priority.
  const structuredTextBulkGenerationPlan = useMemo(() => (
    structuredTextBatchActive
      ? buildTextStructuredBulkGenerationPlan({
          documentTrees: structuredTextBatchTargetTrees,
          selection: structuredTextBatchSelectionScope,
          preferences: structuredTextBulkGenerationPreferences,
          audioVariants: textLibrarySnapshot?.audioVariants || [],
          runtimeAudioUrls: structuredTextAudioRuntimeUrls,
          runtimeFullAudio: structuredTextFullAudioRuntimeUrls,
          stagingRecords: [...structuredTextAudioStagingRecordsRef.current.values()]
        })
      : null
  ), [
    structuredTextBatchActive,
    structuredTextBatchTargetTrees,
    structuredTextBatchSelectionScope,
    structuredTextBulkGenerationPreferences,
    textLibrarySnapshot?.audioVariants,
    structuredTextAudioRuntimeUrls,
    structuredTextFullAudioRuntimeUrls,
    structuredTextAudioStagingSummary
  ]);

  const structuredTextBulkExportPreferences = useMemo(() => ({
    ...structuredTextSingleEdgePreferences,
    generateText: structuredTextAudioGenerationPreferences.generateText,
    generateMeaning: structuredTextAudioGenerationPreferences.generateMeaning,
    bulkTextVoiceIds: structuredTextAudioGenerationPreferences.bulkTextVoiceIds,
    bulkMeaningVoiceIds: structuredTextAudioGenerationPreferences.bulkMeaningVoiceIds,
    bulkExportVoicePolicy: structuredTextAudioGenerationPreferences.bulkExportVoicePolicy,
    bulkExportTextVoiceId: structuredTextAudioGenerationPreferences.bulkExportTextVoiceId,
    bulkExportMeaningVoiceId: structuredTextAudioGenerationPreferences.bulkExportMeaningVoiceId,
    bulkExportRepresentation: structuredTextAudioGenerationPreferences.bulkExportRepresentation
  }), [
    structuredTextSingleEdgePreferences,
    structuredTextAudioGenerationPreferences.generateText,
    structuredTextAudioGenerationPreferences.generateMeaning,
    structuredTextAudioGenerationPreferences.bulkTextVoiceIds,
    structuredTextAudioGenerationPreferences.bulkMeaningVoiceIds,
    structuredTextAudioGenerationPreferences.bulkExportVoicePolicy,
    structuredTextAudioGenerationPreferences.bulkExportTextVoiceId,
    structuredTextAudioGenerationPreferences.bulkExportMeaningVoiceId,
    structuredTextAudioGenerationPreferences.bulkExportRepresentation
  ]);

  const structuredTextBulkExportGlobalPlaybackOrder = structuredTextBulkExportPreferences.bulkExportVoicePolicy === 'preferred'
    ? structuredTextGlobalAudioPlaybackOrder
    : null;

  // beta.8/P6: export is planned independently from generation order and playback
  // priority, but consumes the same resolved Paragraph scope and canonical Staging.
  const structuredTextBulkExportPlan = useMemo(() => (
    structuredTextBatchActive
      ? buildTextStructuredBulkExportPlan({
          documentTrees: structuredTextBatchTargetTrees,
          selection: structuredTextBatchSelectionScope,
          preferences: structuredTextBulkExportPreferences,
          audioVariants: textLibrarySnapshot?.audioVariants || [],
          stagingRecords: [...structuredTextAudioStagingRecordsRef.current.values()],
          globalPlaybackOrder: structuredTextBulkExportGlobalPlaybackOrder
        })
      : null
  ), [
    structuredTextBatchActive,
    structuredTextBatchTargetTrees,
    structuredTextBatchSelectionScope,
    structuredTextBulkExportPreferences,
    textLibrarySnapshot?.audioVariants,
    structuredTextAudioStagingSummary,
    structuredTextBulkExportGlobalPlaybackOrder
  ]);

  const resolveLiveStructuredTextBatchContext = useCallback(() => {
    if (structuredTextBatchActive && structuredTextBatchSelection) {
      return {
        targetTrees: structuredTextBatchTargetTrees,
        selection: structuredTextBatchSelection,
        getBulkGenerationPlan: () => structuredTextBulkGenerationPlan,
        getBulkExportPlan: () => structuredTextBulkExportPlan
      };
    }
    const targetTrees = resolveStructuredTextBatchTargetTreesList({
      snapshot: textLibrarySnapshot,
      targetIds: structuredTextBatchTargetDocumentIds,
      activeTree: activeTextDocumentTree
    });
    const fullPrefs = structuredTextFullDownloadResolutionPreferencesRef.current;
    const audioVariants = textLibrarySnapshot?.audioVariants || [];
    const coverageMaps = {};
    targetTrees.forEach(documentTree => {
      coverageMaps[documentTree.id] = (structuredTextModeActive && documentTree === activeTextDocumentTree)
        ? structuredTextAudioCoverageMap
        : buildTextStructuredAudioCoverageMap({
            documentTree,
            audioVariants,
            runtimeAudioUrls: structuredTextAudioRuntimeUrls,
            preferences: fullPrefs
          });
    });
    const scopeSelection = buildStructuredTextBatchScopeSelection({
      targetTrees,
      activeDocumentId: activeTextDocumentTree?.id || null,
      scopeMode: structuredTextBatchScope?.scopeMode,
      cardId: structuredTextBatchScope?.cardId
    });
    const selection = buildTextStructuredBatchWorkspaceSelection({
      documentTrees: targetTrees,
      preferences: fullPrefs,
      coverageMapsByDocument: coverageMaps,
      activeDocumentId: activeTextDocumentTree?.id || null,
      activeScope: (structuredTextBatchScope?.scopeMode || 'workspace') === 'card' ? { cardId: structuredTextBatchScope?.cardId || null } : null
    });
    let cachedGenPlan = null;
    let cachedExportPlan = null;
    return {
      targetTrees,
      selection,
      getBulkGenerationPlan: () => {
        if (!cachedGenPlan) {
          cachedGenPlan = buildTextStructuredBulkGenerationPlan({
            documentTrees: targetTrees,
            selection: scopeSelection,
            preferences: structuredTextBulkGenerationPreferences,
            audioVariants,
            runtimeAudioUrls: structuredTextAudioRuntimeUrls,
            runtimeFullAudio: structuredTextFullAudioRuntimeUrls,
            stagingRecords: [...structuredTextAudioStagingRecordsRef.current.values()]
          });
        }
        return cachedGenPlan;
      },
      getBulkExportPlan: () => {
        if (!cachedExportPlan) {
          cachedExportPlan = buildTextStructuredBulkExportPlan({
            documentTrees: targetTrees,
            selection: scopeSelection,
            preferences: structuredTextBulkExportPreferences,
            audioVariants,
            stagingRecords: [...structuredTextAudioStagingRecordsRef.current.values()],
            globalPlaybackOrder: structuredTextBulkExportGlobalPlaybackOrder
          });
        }
        return cachedExportPlan;
      }
    };
  }, [
    structuredTextBatchActive,
    structuredTextBatchTargetTrees,
    structuredTextBatchSelection,
    structuredTextBulkGenerationPlan,
    structuredTextBulkExportPlan,
    textLibrarySnapshot,
    structuredTextBatchTargetDocumentIds,
    activeTextDocumentTree,
    structuredTextModeActive,
    structuredTextAudioCoverageMap,
    structuredTextAudioRuntimeUrls,
    structuredTextFullAudioRuntimeUrls,
    structuredTextBatchScope?.scopeMode,
    structuredTextBatchScope?.cardId,
    structuredTextBulkGenerationPreferences,
    structuredTextBulkExportPreferences,
    structuredTextBulkExportGlobalPlaybackOrder
  ]);
  const activeTableAudioStagingRecords = useMemo(
    () => filterTableAudioStagingRecordsForPlaylist(tableAudioStagingRecords, playlist),
    [tableAudioStagingRecords, playlist]
  );
  const tableAudioStagingVariantInventory = useMemo(
    () => buildTableAudioStagingVariantInventory(tableAudioStagingRecords, { playlist }),
    [tableAudioStagingRecords, playlist]
  );
  // System controls report total origin staging usage; the Batch panel below uses
  // active-deck staging only so Book A never appears as loaded inside Book B.
  const tableAudioStagingSummary = useMemo(
    () => summarizeAudioStagingRecords(tableAudioStagingRecords),
    [tableAudioStagingRecords]
  );
  const activeTableAudioStagingSummary = useMemo(
    () => summarizeAudioStagingRecords(activeTableAudioStagingRecords),
    [activeTableAudioStagingRecords]
  );
  const tableAudioGeneratedVariantInventory = useMemo(() => filterTableAudioVariantInventoryForPlaylist(buildTableAudioGeneratedVariantInventory({
    localAudioMapTable,
    generatedAudioMeta
  }), playlist), [localAudioMapTable, generatedAudioMeta, playlist]);
  const activeTableAudioFolderVariantInventory = useMemo(
    () => filterTableAudioVariantInventoryForPlaylist(tableAudioFolderVariantInventory, playlist),
    [tableAudioFolderVariantInventory, playlist]
  );
  const activeTableAudioZipVariantInventory = useMemo(
    () => filterTableAudioVariantInventoryForPlaylist(tableAudioZipVariantInventory, playlist),
    [tableAudioZipVariantInventory, playlist]
  );
  const tableGeneratedSessionAudioCount = useMemo(() => {
    const folderUrls = new Set();
    Object.values(tableAudioFolderVariantInventory || {}).forEach(variants => {
      (Array.isArray(variants) ? variants : []).forEach(variant => {
        if (variant?.sourceType === 'folder' && variant?.url) folderUrls.add(variant.url);
      });
    });
    return Object.values(localAudioMapTable || {}).reduce((count, url) => count + (url && !folderUrls.has(url) ? 1 : 0), 0);
  }, [localAudioMapTable, tableAudioFolderVariantInventory]);
  const library = useTableLibrary(mode === 'table' && deckStatus === 'available', playlist);
  const sharedGenerated = useMemo(() => mode === 'table'
    ? libraryInventory(emptyCatalog(),playlist,projectPriorReceipts(tableAudioStagingRecords,savedDecks,parseTableRecords)) : {},
    [playlist,tableAudioStagingRecords,savedDecks,mode]);
  const directVariants = useMemo(() => playableInventory(mergeTableAudioVariantInventories(
    legacyAttachment, tableAudioStagingVariantInventory,
    tableAudioGeneratedVariantInventory,
    activeTableAudioFolderVariantInventory,
    activeTableAudioZipVariantInventory
  ), playlist), [playlist, legacyAttachment, tableAudioStagingVariantInventory, tableAudioGeneratedVariantInventory, activeTableAudioFolderVariantInventory, activeTableAudioZipVariantInventory]);
  const tableAudioVariantInventory = useMemo(() => mergeTableAudioVariantInventories(
    directVariants, sharedGenerated, library.inventory
  ), [directVariants,sharedGenerated,library.inventory]);
  const externalCounts = useMemo(() => {
    const counts = { folder: 0, zip: 0, library: 0 };
    for (const list of Object.values(tableAudioVariantInventory))
      for (const v of list) if (Object.hasOwn(counts, v.sourceType)) counts[v.sourceType]++;
    return counts;
  }, [tableAudioVariantInventory]);
  const tableAudioVoiceOptions = useMemo(() => buildTableAudioVoiceOptions({
    inventory: tableAudioVariantInventory,
    edgeVoices
  }), [tableAudioVariantInventory, edgeVoices]);
  const activeTableAudioBatchSessions = useMemo(
    () => filterTableAudioBatchSessionsForPlaylist(tableAudioBatchSessions, playlist),
    [tableAudioBatchSessions, playlist]
  );
  const tableAudioBatchAvailabilityById = useMemo(() => Object.fromEntries(
    (activeTableAudioBatchSessions || []).map(session => [session.id, resolveBatchSessionAvailability({ session, inventory: tableAudioVariantInventory })])
  ), [activeTableAudioBatchSessions, tableAudioVariantInventory]);
  const tableAudioVoicePriority = tableLocalAudioPlaybackPreference.voicePriority;
  const tableLocalAudioVoiceMode = tableLocalAudioPlaybackPreference.voiceMode || 'auto';
  useEffect(() => {
    if (mode !== 'table' || !library.ready || library.stats?.error || !playlist.length) return;
    const reconciled = reconcileTableAudioVoicePriority({ currentPriority: tableAudioVoicePriority, voiceOptions: tableAudioVoiceOptions });
    const available = new Set(tableAudioVoiceOptions.map(option => String(option.id || '').toLowerCase()));
    const nextMode = tableLocalAudioVoiceMode === 'auto' || available.has(String(tableLocalAudioVoiceMode || '').toLowerCase())
      ? tableLocalAudioVoiceMode
      : 'auto';
    const samePriority = reconciled.length === tableAudioVoicePriority.length && reconciled.every((id, index) => id === tableAudioVoicePriority[index]);
    if (!samePriority || nextMode !== tableLocalAudioVoiceMode) {
      setTableLocalAudioPlaybackPreference(prev => ({ ...prev, voiceMode: nextMode, voicePriority: reconciled }));
    }
  }, [mode,library.ready,library.stats?.error,playlist,tableAudioVoiceOptions, tableAudioVoicePriority, tableLocalAudioVoiceMode]);
  useEffect(() => {
    if (bookQaMode) return;
    try { localStorage.setItem(TABLE_LOCAL_AUDIO_PLAYBACK_PREF_KEY, JSON.stringify(tableLocalAudioPlaybackPreference)); } catch { /* best effort */ }
  }, [tableLocalAudioPlaybackPreference, bookQaMode]);
  const tableAudioInventorySummary = useMemo(() => summarizeTableAudioVariantInventory(tableAudioVariantInventory), [tableAudioVariantInventory]);
  const tableAudioUiMap = useMemo(() => buildTableAudioPresenceMap({
    inventory: tableAudioVariantInventory,
    // R2.2: unscoped legacy NO-only runtime maps must not make a new deck look
    // loaded. Scoped generated audio is already represented in the inventory.
    legacyMap: {}
  }), [tableAudioVariantInventory]);
  const tableAudioZipSummary = useMemo(() => ({
    archiveCount: tableAudioZipSources.length,
    matchedCount: externalCounts.zip,
    audioFileCount: tableAudioZipSources.reduce((sum, archive) => sum + Number(archive?.audioFileCount || 0), 0),
    unsupportedCount: tableAudioZipSources.reduce((sum, archive) => sum + Number(archive?.unsupportedCount || 0), 0),
    names: tableAudioZipSources.map(archive => archive.name)
  }), [tableAudioZipSources, externalCounts.zip]);
  const setTableLocalAudioVoiceMode = useCallback((voiceMode) => {
    setTableLocalAudioPlaybackPreference(prev => ({ ...prev, voiceMode: voiceMode || 'auto' }));
  }, []);
  const moveTableLocalAudioVoicePriority = useCallback((voiceId, direction) => {
    setTableLocalAudioPlaybackPreference(prev => {
      const list = [...(prev.voicePriority || [])];
      const index = list.findIndex(id => String(id).toLowerCase() === String(voiceId || '').toLowerCase());
      const nextIndex = index + direction;
      if (index < 0 || nextIndex < 0 || nextIndex >= list.length) return prev;
      [list[index], list[nextIndex]] = [list[nextIndex], list[index]];
      return { ...prev, voicePriority: list };
    });
  }, []);

  const tableAudioBatchCoverage = useMemo(() => buildTableAudioBatchCoverage({
    playlist,
    batchConfig,
    generatorEngine, edgeRate, edgePitch, aiVoiceName,
    edgeVoice,
    edgeIndonesianVoice,
    localAudioMapTable,
    generatedAudioMeta,
    tableAudioVariantInventory,
    downloadHistory: audioDownloadHistory,
    stagingRecords: activeTableAudioStagingRecords
  }), [playlist, batchConfig, generatorEngine, edgeRate, edgePitch, aiVoiceName, edgeVoice, edgeIndonesianVoice, localAudioMapTable, generatedAudioMeta, tableAudioVariantInventory, audioDownloadHistory, activeTableAudioStagingRecords]);
  const activeBrowserTtsVoice = structuredTextModeActive ? selectedTextBrowserVoice : selectedVoice;
  const activeBrowserTtsIndonesianVoice = structuredTextModeActive ? selectedTextIndonesianVoice : selectedIndonesianVoice;
  const activeBrowserTtsRate = structuredTextModeActive ? textStructuredPreferences.browserTextRate : rate;
  const activeBrowserTtsMeaningRate = structuredTextModeActive ? textStructuredPreferences.browserMeaningRate : rate;
  const activeBrowserTtsRatesLinked = structuredTextModeActive ? textStructuredPreferences.browserRatesLinked !== false : true;
  const handleStructuredTextGlobalBrowserTtsVoiceChange = useCallback((voiceOrName, channel = 'text') => {
    const voiceInput = typeof voiceOrName === 'string' ? { name: voiceOrName } : voiceOrName;
    const patch = resolveTextStructuredVoicePreferencePatch({ channel, voice: voiceInput });
    setTextStructuredPreferences(prev => normalizeTextStructuredPreferences({ ...prev, ...patch }));
  }, [setTextStructuredPreferences]);
  const handleActiveBrowserTtsVoiceChange = (voice) => {
    if (structuredTextModeActive) {
      handleStructuredTextGlobalBrowserTtsVoiceChange(voice, 'text');
      return;
    }
    selectedVoiceRef.current = voice;
    selectedVoiceExplicitRef.current = Boolean(voice);
    setSelectedVoice(voice);
  };
  const handleActiveBrowserTtsIndonesianVoiceChange = (voice) => {
    if (structuredTextModeActive) {
      handleStructuredTextGlobalBrowserTtsVoiceChange(voice, 'meaning');
      return;
    }
    selectedIndonesianVoiceRef.current = voice;
    selectedIndonesianVoiceExplicitRef.current = Boolean(voice);
    setSelectedIndonesianVoice(voice);
  };
  const handleActiveBrowserTtsRateChange = (value, channel = 'text') => {
    if (structuredTextModeActive) {
      const numericRate = Number(value);
      const nextRate = Number.isFinite(numericRate) ? Math.min(2, Math.max(0.5, Math.round(numericRate * 10) / 10)) : 1;
      setTextStructuredPreferences(prev => normalizeTextStructuredPreferences({
        ...prev,
        ...(channel === 'meaning'
          ? { browserMeaningRate: nextRate, ...(prev.browserRatesLinked !== false ? { browserTextRate: nextRate } : {}) }
          : { browserTextRate: nextRate, browserTtsRate: nextRate, ...(prev.browserRatesLinked !== false ? { browserMeaningRate: nextRate } : {}) })
      }));
      return;
    }
    setRate(value);
  };
  const handleActiveBrowserTtsRatesLinkedChange = (linked) => {
    if (!structuredTextModeActive) return;
    setTextStructuredPreferences(prev => normalizeTextStructuredPreferences({
      ...prev,
      browserRatesLinked: Boolean(linked),
      ...(linked ? { browserMeaningRate: prev.browserTextRate ?? prev.browserTtsRate ?? 1 } : {})
    }));
  };
  const handleStructuredTextDisplayModeChange = useCallback((displayMode) => {
    setTextStructuredPreferences(prev => normalizeTextStructuredPreferences({ ...prev, displayMode }));
  }, []);
  const handleStructuredTextPlaybackChannelModeChange = useCallback((playbackChannelMode) => {
    if (bookReading) updateBookReading({ playback: playbackChannelMode });
    else setTextStructuredPreferences(prev => normalizeTextStructuredPreferences({ ...prev, playbackChannelMode }));
  }, [bookReading, updateBookReading, setTextStructuredPreferences]);
  const handleStructuredTextPlaybackRepresentationModeChange = (playbackRepresentationMode) => {
    if (bookReading) updateBookReading({ representation: playbackRepresentationMode });
    else setTextStructuredPreferences(prev => normalizeTextStructuredPreferences({ ...prev, playbackRepresentationMode }));
  };
  const handleStructuredTextPlaybackFeelChange = useCallback((patch) => {
    if (bookReading && (patch?.bookReading || patch?.playbackChannelMode || patch?.playbackRepresentationMode)) {
      const { bookReading: readingPatch, playbackChannelMode, playbackRepresentationMode, ...runtimePatch } = patch;
      updateBookReading({ ...(playbackChannelMode ? { playback: playbackChannelMode } : {}),
        ...(playbackRepresentationMode ? { representation: playbackRepresentationMode } : {}), ...readingPatch });
      if (!Object.keys(runtimePatch).length) return;
      patch = runtimePatch;
    }
    if (bookQaMode && Object.hasOwn(patch || {}, 'repeatMode')) {
      setBookInteraction(previous => previous.globalCustom ? { ...previous, globalCustom: false } : previous);
    }
    if (patch && Object.prototype.hasOwnProperty.call(patch, 'playbackOrderMode')
      && patch.playbackOrderMode !== TEXT_STRUCTURED_ORDER_MODES.SHUFFLE
      && structuredTextResumeCursorRef.current?.orderedList) {
      structuredTextResumeCursorRef.current = {
        ...structuredTextResumeCursorRef.current,
        orderedList: null
      };
    }
    setTextStructuredPreferences(prev => normalizeTextStructuredPreferences({ ...prev, ...(patch || {}) }));
  }, [bookQaMode, bookReading, updateBookReading, setTextStructuredPreferences]);
  const handleStructuredTextAudioSourceModeChange = (audioSourceMode) => {
    setTextStructuredPreferences(prev => normalizeTextStructuredPreferences({ ...prev, audioSourceMode }));
    setStructuredTextPlaybackSourceStatus(null);
    forceStopAll();
  };

  const handleStructuredTextAudioGenerationPreferenceChange = useCallback((patch) => {
    if (bookQaMode) return;
    setStructuredTextAudioGenerationPreferences(prev => normalizeTextStructuredAudioGenerationPreferences({ ...prev, ...(patch || {}) }));
  }, [bookQaMode]);

  useEffect(() => {
    if (skipLegacyText) return undefined;
    return executeTextLibraryCompatibilityPersistenceEffect({
    textDatabaseStatus, activeTextDocumentId, activeTextEditorModel, textIdentityState,
    setTextLibrarySnapshot, setTextDatabaseError, addLog
    });
  }, [skipLegacyText, textDatabaseStatus, activeTextDocumentId, activeTextEditorModel, textIdentityState, setTextLibrarySnapshot, setTextDatabaseError, addLog]);

  const tableProjection = useRef(null);
  useEffect(() => {
    if (productionBook) storageMonitor.setActiveRows(mode === 'table' ? playlist.length : null);
  }, [productionBook, mode, playlist]);
  useEffect(() => {
    if (productionBook) storageMonitor.invalidate('table');
  }, [productionBook, savedDecks, progress.state]);
  useEffect(() => executePlaylistContentSyncEffect({
    tableProjection, mode, textIdentityState, textDatabaseStatus, setTextDatabaseStatus, setPlaylist, setBatchConfig, tableContent, sequenceHighWater,
    setSequenceHighWater, setManualIdHighWater, addLog
  }), [tableContent, textIdentityState, textDatabaseStatus, mode, sequenceHighWater, setTextDatabaseStatus]);

  const resetFullState = () => {
    setLegacyAttachment({});
    setPendingFolder(null);
    // C3.4.1 Table archive/variant state is session runtime state and must leave
    // together with the legacy local-audio maps on a full reset.
    clearTableAudioZipRuntimeCache();
    setTableAudioZipVariantInventory({});
    setTableAudioZipSources([]);
    setTableAudioFolderVariantInventory(prev => {
      Object.values(prev || {}).forEach(variants => {
        (variants || []).forEach(variant => {
          if (!variant?.url) return;
          try { URL.revokeObjectURL(variant.url); } catch { /* noop */ }
        });
      });
      return {};
    });
    return executeResetFullState({
      localAudioMapTable, localAudioMapText, setLocalAudioMapTable, setLocalAudioMapText,
      setAudioStatusTable, setAudioStatusText, setCurrentIndex, setMasterIndex, setStudyIndex,
      setPlayingIndex, setPlayingContext, setTableViewMode, forceStopAll, addLog
    });
  };

  const resetTextState = () => executeResetTextState({
    localAudioMapText, setLocalAudioMapText, setAudioStatusText,
    setCurrentIndex, setPlayingIndex, setPlayingContext, setSavedIndices,
    forceStopAll, addLog
  });

  const pushUndoSnapshot = useCallback((label, snapshot = tableContent) => {
      setUndoStack(prev => [...prev.slice(-19), { label, content: snapshot, at: Date.now() }]);
  }, [tableContent]);

  const undoLastDataChange = () => !tableBusy() && executeUndoLastDataChange({
      undoStack, forceStopAll, setTableContent, setUndoStack, addLog
  });

  const applyChangeRevert = (id, type) => !tableBusy() && executeApplyChangeRevert({
      id, type, csvBaselineContent, tableContent, pushUndoSnapshot, forceStopAll,
      setUndoStack, setTableContent, addLog
  });

  const revertAllChanges = () => !tableBusy() && executeRevertAllChanges({
      pushUndoSnapshot, csvBaselineContent, forceStopAll, setTableContent,
      setIsRevertAllConfirmOpen, setIsChangeReviewOpen, addLog
  });

  const openManualAdd = () => selectedDeckId && executeOpenManualAdd({
    tableContent, sequenceHighWater, manualIdHighWater, setManualEditingId, setManualAdvancedOpen,
    setManualForm, setIsManualEditorOpen
  });

  const openManualEdit = (item) => executeOpenManualEdit({
    item, setManualEditingId, setManualAdvancedOpen, setManualForm, setIsManualEditorOpen
  });

  const closeManualEditor = () => executeCloseManualEditor({
    setIsManualEditorOpen, setManualEditingId, setManualAdvancedOpen, setManualForm
  });

  const saveManualVocabulary = () => !tableBusy() && executeSaveManualVocabulary({
      manualForm, tableContent, manualEditingId, sequenceHighWater, manualIdHighWater,
      pushUndoSnapshot, setTableContent, setSequenceHighWater, setManualIdHighWater,
      setLockedStates, mode, handleModeSwitch, addLog, closeManualEditor
  });

  const deleteStructuredItem = (item) => executeDeleteStructuredItemPrompt({ item, setPendingDeleteItem });

  const confirmDeleteStructuredItem = () => !tableBusy() && executeConfirmDeleteStructuredItem({
      pendingDeleteItem, setPendingDeleteItem, pushUndoSnapshot, tableContent,
      forceStopAll: () => {
        if (['master', 'study'].includes(playbackContextRef.current?.context)) forceStopAll();
      },
      setTableContent, currentIndex, setCurrentIndex,
      playingIndex: ['master', 'study'].includes(playingContext) ? playingIndex : null,
      setPlayingIndex, expandedAdvancedId, setExpandedAdvancedId, addLog
  });

  const exportTableCSV = (scope = 'master') => !bookQaMode && selectedDeckId &&
    exportSavedCsv(selectedDeckId, progress.id, scope, studyQueueSet);
  const savedEntry = () => buildSavedEntry(tableContent, sourcePack, sequenceHighWater, manualIdHighWater, importedRowCount);
  const saveChanges = async () => {
    if (bookQaMode || tableBusy() || !selectedDeckId || !isCsvDirty) return;
    try {
      const entry = savedEntry();
      if (!await commitDeck(selectedDeckId, entry)) return;
      setCsvBaselineContent(entry.baselineContent);
      setSourcePack(entry.sources);
      setIsChangeReviewOpen(false);
      setIsRevertAllConfirmOpen(false);
      addLog('Success', 'Deck changes saved.');
    } catch (error) { window.alert(error.message); }
  };

  const handleBatchRangeBlur = (field) => executeBatchRangeBlur({
      field, batchConfig, mode, sequenceHighWater, playlist, setBatchConfig
  });

  const handleInsertTab = () => !tableBusy() && executeInsertTab({ mode, setTableContent, setTextContent, textareaRef });
  
  const handleAddTextItem = () => executeAddTextItem({
    newTextItem, textContent, setTextContent, setNewTextItem, newItemTextareaRef, addLog
  });

  const handleDeleteTextItem = (indexToDelete) => executeDeleteTextItem({
    indexToDelete, playlist, setTextContent, addLog, currentIndex, forceStopAll
  });

  const toggleStudyItem = (id) => executeToggleStudyItem({ id, setStudyQueue });

  const handleRangeAdd = () => executeStudyRangeAdd({
      rangeInput, playlist, setStudyQueue, setRangeInput, addLog
  });

  const visibleQueue = useMemo(() => playlist.filter(row => studyQueueSet.has(row.id)).map(row => row.id),
    [playlist, studyQueueSet]);
  const clearStudyQueue = () => {
    setStudyQueue([]);
    addLog('Info', 'Study queue cleared for the current deck.');
  };

  const toggleCellReveal = (e, cellKey) => executeToggleCellReveal({
      e, cellKey, isMemoryMode, revealedCells, setRevealedCells
  });

  useEffect(() => subscribeOtherPresentationOverlayOpen(OVERLAY_SOURCES.CARD_AUDIO, source => {
    if (source === OVERLAY_SOURCES.GLOBAL_PLAYER) setActiveMenuId(null);
  }), [setActiveMenuId]);
  const handleMenuToggle = rowId => {
    if (rowId != null && rowId !== activeMenuId) announcePresentationOverlayOpen(OVERLAY_SOURCES.CARD_AUDIO);
    executeMenuToggle({ rowId, setActiveMenuId });
  };

  // --- AUDIO ENGINE v5.8 ---
  const mediaSessionBindingRef = useRef(null);
  const [, setNowPlayingRevision] = useState(0);
  const [bookPlaybackUpdates] = useState(() => ({ revision: 0, listeners: new Set() }));
  const subscribeBookPlayback = useCallback(listener => {
    bookPlaybackUpdates.listeners.add(listener);
    return () => bookPlaybackUpdates.listeners.delete(listener);
  }, [bookPlaybackUpdates]);
  const readBookPlaybackRevision = useCallback(() => bookPlaybackUpdates.revision, [bookPlaybackUpdates]);
  useSyncExternalStore(subscribeBookPlayback, readBookPlaybackRevision);
  const refreshNowPlaying = useCallback(() => {
    mediaSessionBindingRef.current?.sync();
    if (!bookQaMode) setNowPlayingRevision(revision => revision + 1);
    else {
      bookPlaybackUpdates.revision++;
      bookPlaybackUpdates.listeners.forEach(listener => listener());
    }
  }, [bookQaMode, bookPlaybackUpdates]);
  const nowPlayingRefs = { playbackContextRef, playbackSessionRef, stopSignalRef, pauseStateRef, onChange: refreshNowPlaying };
  const readNowPlaying = () => readOwnedNowPlaying(nowPlayingRefs, 'main', { isPlaying });
  const readGlobalPlayer = () => {
    const owner = readOwnedPlaybackSession(nowPlayingRefs);
    const nowPlaying = playerEvidence(owner, readNowPlaying(), pauseStateRef.current);
    const transport = resolveGlobalPlayerTransport({
      session: owner, paused: pauseStateRef.current,
      audible: nowPlaying.state === 'playing' && nowPlaying.precision !== 'none', structuredView: structuredTextModeActive,
      savedRepresentation: bookPlaybackPreferences.playbackRepresentationMode,
      savedLevel: bookReading && resolveBookReading(bookReading).level
    });
    if (owner?.book && !nowPlaying.betweenSources && (owner.pending || nowPlaying.waitingForAudio || !nowPlaying.source)) {
      const { attempt, cursor, navigation, plan } = owner.book;
      const step = attempt?.step ?? navigation?.step ?? plan.entries[0];
      transport.target = {
        identity: readBookTargetIdentity(owner.documentTree, step), channel: step.channel, last: Boolean(attempt && attempt === cursor)
      };
    }
    if (owner && !owner.book && !nowPlaying.betweenSources && (owner.pending || nowPlaying.precision === 'none')) {
      const fallbackItem = owner.activeTarget?.item ?? owner.orderedList?.[owner.queueIndex] ?? null;
      const itemDomain = ['master', 'study'].includes(owner.context)
        ? 'table'
        : owner.context === 'text'
          ? 'legacy-text'
          : null;
      if (fallbackItem && itemDomain) {
        transport.itemTarget = {
          domain: itemDomain,
          item: {
            id: fallbackItem.id ?? null,
            displayNumber: fallbackItem.displayId ?? null,
            title: itemDomain === 'table' ? fallbackItem.word : fallbackItem.text,
            part: owner.activeTarget?.part ?? null
          }
        };
      }
    }
    if (bookQaMode && !owner) {
      transport.workspace = activeTextDocumentTree;
      const pending = getExplicitBookTarget();
      const ready = getBookReady();
      const item = pending && structuredTextActivePlaybackList.find(row => row.id === pending.segmentId);
      const grouping = bookReading && resolveBookReading(bookReading);
      const step = item ? (grouping?.representation === 'full' && grouping.level === 'card' ? { cardId: item.blockId, channel: pending.channel, kind: 'full' }
        : grouping?.representation === 'full' && grouping.level === 'unit' ? { cardId: item.blockId, unitId: item.unitId, channel: pending.channel, kind: 'full-unit' }
          : { item, cardId: item.blockId, channel: pending.channel, kind: 'split' })
        : ready?.cursor?.step ?? ready?.plan.entries[0];
      transport.ready = step ? {
        identity: readBookTargetIdentity(activeTextDocumentTree, step), channel: step.channel,
        pending: Boolean(item), completed: !item && ready?.completed
      } : null;
      transport.canNavigate = false;
      transport.canPrevious = false;
      transport.canNext = false;
    }
    const media = readOwnedNowPlayingMedia(nowPlayingRefs);
    const outcomeWorkspaceUid = transport.phase === 'idle' ? activeTextDocumentTree?.uid
      : transport.workspace?.uid ?? nowPlaying?.workspace?.uid;
    const bookOutcome = bookQaMode && bookPlaybackOutcome?.connection === bookQaConnection
      && bookPlaybackOutcome.workspaceUid === outcomeWorkspaceUid ? bookPlaybackOutcome.outcome : null;
    const empty = transport.phase === 'idle' && (mode === 'table' ? !currentPlayerList.length
      : productionBook && (mode !== 'text' || !activeTextDocumentTree?.blocks?.length));
    return { nowPlaying, transport, media, empty, bookMode: bookQaMode, bookControlCenter: Boolean(bookQaConnection?.presetAudio),
      bookOutcome, bookOutcomeMessage: presentBookPlaybackOutcome(bookOutcome),
      bookOutcomeWorkspaceUid: outcomeWorkspaceUid,
      seek: seconds => seekOwnedNowPlayingMedia(nowPlayingRefs, media, seconds) };
  };
  const visiblePlaybackView = useRef({ mode, tableViewMode, activeTextDocumentId });
  useLayoutEffect(() => {
    visiblePlaybackView.current = { mode, tableViewMode, activeTextDocumentId };
  }, [mode, tableViewMode, activeTextDocumentId]);
  const isVisiblePlaybackContext = (context, documentId) => {
    const view = visiblePlaybackView.current;
    return context === 'text' || context === TEXT_STRUCTURED_PLAYBACK_CONTEXT
      ? view.mode === 'text' && documentId === view.activeTextDocumentId
      : view.mode === 'table' && context === view.tableViewMode;
  };
  const getLocalAudioUrl = async (item, part, onResolvedVariant, ownerContext) => {
    if (ownerContext === 'text') return resolveLocalAudioUrl({ mode: 'text', item, part, localAudioMapTable, localAudioMapText });
    const mapKey = `${getStableAudioIdentity(item)}_${part}`;
    const itemScope = { vocabId: getVocabIdentity(item), bookId: resolveTableAudioBookId(item) };
    const variants = (tableAudioVariantInventory?.[mapKey] || []).filter(variant =>
      isTableAudioScopeMatch(variant, itemScope)
    );
    const selectedVariant = resolveTableAudioPlaybackVariant({
      variants,
      voiceMode: tableLocalAudioVoiceMode,
      voicePriority: tableAudioVoicePriority
    });
    if (selectedVariant) onResolvedVariant?.({
      source: selectedVariant.sourceType === 'generated' || selectedVariant.engine === 'edge' ? 'generated' : 'local',
      provider: selectedVariant.engine || null,
      voice: selectedVariant.voiceId || null
    });
    if (selectedVariant?.sourceType === 'library') return libraryUrl(selectedVariant);
    if (selectedVariant?.url) return selectedVariant.url;
    if (selectedVariant?.sourceType === 'staging') return getAudioStagingObjectUrl(selectedVariant.stagingId);
    if (selectedVariant?.sourceType === 'folder') return getTableAudioFolderVariantObjectUrl(selectedVariant);
    if (selectedVariant?.sourceType === 'zip') return getTableAudioZipVariantObjectUrl(selectedVariant);
    // R2.2: raw legacy Table maps are NO-based and cannot prove deck scope.
    // Scoped generated audio is already represented in tableAudioVariantInventory;
    // ambiguous raw maps fail closed instead of leaking Book A into Book B.
    return null;
  };

  const settlePlaybackPromise = () => executeSettlePlaybackPromise({ playbackResolveRef });

  const waitWhilePaused = async () => executeWaitWhilePaused({ pauseStateRef, stopSignalRef, playbackSessionRef });

  // Delay that remains responsive to Pause / Stop / playback-session changes.
  // Paused time does not consume the configured learning gap.
  const waitPlaybackDelay = async (durationMs, sessionId = playbackSessionRef.current) => executeWaitPlaybackDelay({
    durationMs, sessionId, playbackSessionRef, waitWhilePaused, stopSignalRef, pauseStateRef
  });

  const playTTS = async (textToRead, overrideVoice = null, onNowPlaying = null, part) => {
    const id = isIndonesianAudioPart(part);
    const requested = (id ? selectedIndonesianVoiceExplicitRef : selectedVoiceExplicitRef).current
      ? (id ? selectedIndonesianVoiceRef : selectedVoiceRef).current : null;
    const session = playbackSessionRef.current;
    const resolveVoice = () => resolveTableSpeech(readBrowserVoices(synth), id, requested);
    if (mode === 'table' && !resolveVoice() && (requested || !readBrowserVoices(synth).length)) {
      await waitForBrowserVoices(synth, { ready: voices => resolveTableSpeech(voices, id, requested) });
      if (session !== playbackSessionRef.current || stopSignalRef.current) return;
    }
    return executeBrowserTtsPlaybackService({
      textToRead,
      overrideVoice,
      ...(mode === 'table' && {
        resolveVoice, allowNativeDefault: !requested, language: id ? 'id-ID' : 'en-GB',
        onError: reason => addLog('Warn', (requested?.name || 'Browser TTS') + ' - ' + reason)
      }),
      selectedVoiceRef,
      stopSignalRef,
      playbackSessionRef,
      pauseStateRef,
      synth,
      currentUtteranceRef,
      ttsReplayRef,
      playbackResolveRef,
      rateRef,
      rate,
      pitch,
      onNowPlaying: mode === 'table' ? runtime => onNowPlaying?.(runtime && {
        ...runtime, requestedVoice: requested?.name ?? 'Automatic',
        fallbackReason: [preferLocalAudio && 'Local recording unavailable',
          !runtime.voice && 'No compatible named voice'].filter(Boolean).join(' / ') || null
      }) : onNowPlaying
    });
  };

  const playSource = (...args) => {
    const session = playbackSessionRef.current;
    const play = () => session === playbackSessionRef.current ? playOwnedSource(...args) : undefined;
    return mode === 'table' && preferLocalAudio ? withTableMedia(play) : play();
  };
  const playOwnedSource = (textToRead, item, part, { queueIndex } = {}) => {
    const ownerContext = playbackContextRef.current?.context;
    return executeAudioSourcePlaybackService({
      textToRead,
      item,
      part,
      stopSignalRef,
      playbackSessionRef,
      preferLocalAudio,
      waitWhilePaused,
      getLocalAudioUrl: (item, part, observe) => getLocalAudioUrl(item, part, observe, ownerContext),
      currentAudioObjRef,
      rateRef,
      rate,
      playbackResolveRef,
      shouldIgnoreLocalAudioFailure,
      shouldResolveLocalAudioFailure,
      resolveAudioFallbackVoice,
      selectedIndonesianVoiceRef,
      playTTS,
      addLog,
      onNowPlaying: bindNowPlayingRuntime(nowPlayingRefs, { item, part, queueIndex, playedText: textToRead },
        playbackSessionRef.current, () => setSpeakingPart(part))
    });
  };

  // Part 1 carryover hotfix: local/generated audio reacts immediately to speed
  // changes; Browser TTS applies the latest rate when the next utterance/part
  // starts (native SpeechSynthesis cannot safely retime an utterance mid-speech).
  useEffect(() => {
    if (currentAudioObjRef.current) {
      currentAudioObjRef.current.playbackRate = Number(rate) || 1;
    }
  }, [rate, currentAudioObjRef]);

  const publishPauseState = value => {
    if (value) playbackContextRef.current?.book?.clearSkipNotice();
    setIsPaused(value);
    mediaSessionBindingRef.current?.sync();
  };
  const pausePlayback = (options = {}) => executePausePlayback({
    isPlaying: Boolean(readOwnedPlaybackSession(nowPlayingRefs)), isPaused, isMobile, pauseStateRef, currentAudioObjRef, synth, silentAudioRef, setIsPaused: publishPauseState, addLog,
    ttsReplayRef, pauseSource: options?.source || 'ui'
  });

  const [bookResumeRevision, setBookResumeRevision] = useState(0);
  const localResumeAttempt = useRef(0);
  const [bookSampleAuditionState, setBookSampleAuditionState] = useState(INITIAL_SAMPLE_AUDITION_STATE);
  const bookSampleAuditionBridgeRef = useRef({
    isReaderPlaying: () => false,
    isReaderPaused: () => false,
    isReaderPending: () => false,
    pauseReaderForSample: () => {},
    resumeReaderAfterSample: () => {}
  });
  const bookSampleAuditionHostRef = useRef(null);
  const getBookSampleAuditionHost = useCallback(() => {
    if (!bookSampleAuditionHostRef.current) {
      bookSampleAuditionHostRef.current = createManagedBookSampleAuditionHost({
        onStateChange: setBookSampleAuditionState,
        isReaderPlaying: () => bookSampleAuditionBridgeRef.current.isReaderPlaying(),
        isReaderPaused: () => bookSampleAuditionBridgeRef.current.isReaderPaused(),
        isReaderPending: () => bookSampleAuditionBridgeRef.current.isReaderPending(),
        pauseReaderForSample: () => bookSampleAuditionBridgeRef.current.pauseReaderForSample(),
        resumeReaderAfterSample: () => bookSampleAuditionBridgeRef.current.resumeReaderAfterSample()
      });
    }
    return bookSampleAuditionHostRef.current;
  }, []);

  const resumePlayback = () => {
    bookSampleAuditionHostRef.current?.notifyReaderTransportAction();
    const owner = readOwnedPlaybackSession(nowPlayingRefs);
    const wasPaused = pauseStateRef.current;
    if (!owner || !wasPaused) return;
    const attempt = ++localResumeAttempt.current;
    executeResumePlayback({
      isPlaying: true, pauseStateRef, currentAudioObjRef, synth, silentAudioRef, setIsPaused: publishPauseState, addLog, ttsReplayRef,
      onLocalResumeRejected: owner.book ? () => {
        if (attempt !== localResumeAttempt.current || readOwnedPlaybackSession(nowPlayingRefs) !== owner) return;
        pausePlayback();
        addLog('Warn', 'Recording could not resume. Playback remains paused.');
      } : null
    });
    if (owner?.book && wasPaused && !pauseStateRef.current) setBookResumeRevision(value => value + 1);
  };

  useLayoutEffect(() => {
    bookSampleAuditionBridgeRef.current = {
      isReaderPlaying: () => Boolean(readOwnedPlaybackSession(nowPlayingRefs)),
      isReaderPaused: () => Boolean(readOwnedPlaybackSession(nowPlayingRefs)) && Boolean(pauseStateRef.current),
      isReaderPending: () => Boolean(readOwnedPlaybackSession(nowPlayingRefs)?.pending),
      pauseReaderForSample: () => pausePlayback({ source: 'sample-audition' }),
      resumeReaderAfterSample: () => resumePlayback()
    };
  });

  useEffect(() => () => {
    bookSampleAuditionHostRef.current?.dispose();
    bookSampleAuditionHostRef.current = null;
  }, []);

  useLayoutEffect(() => {
    bookSampleAuditionHostRef.current?.stop({ clearPausedReaderBanner: true });
  }, [bookQaConnection, activeTextDocumentTree?.uid, bookQaSessionState?.disposed]);

  const bookSampleAuditionApi = useMemo(() => ({
    state: bookSampleAuditionState,
    playSample: options => getBookSampleAuditionHost().playSample(options),
    stopSample: () => bookSampleAuditionHostRef.current?.stop(),
    resumePausedReader: () => bookSampleAuditionHostRef.current?.resumePausedReader(),
    dismissPausedReaderBanner: () => bookSampleAuditionHostRef.current?.dismissPausedReaderBanner()
  }), [bookSampleAuditionState, getBookSampleAuditionHost]);

  const safePlayTransition = async (actionCallback, pendingSession) => {
    bookSampleAuditionHostRef.current?.notifyReaderTransportAction();
    return executeSafePlayTransition({
    forceStopAll, playbackSessionRef, playbackContextRef, stopSignalRef, pauseStateRef, actionCallback, pendingSession,
    onPending: () => {
      if (pendingSession?.book) setBookPlaybackOutcome(null);
      refreshNowPlaying();
    },
    onStarted: refreshNowPlaying,
    onError: error => {
      if (pendingSession?.book) recordBookOutcome(pendingSession.book.plan, { status: 'failed', issue: { reason: 'read-failed' } });
      addLog('Playback', error?.message || 'Playback failed.');
    }
    });
  };

  const continueBookPlayback = async (action, next, previous) => {
    bookSampleAuditionHostRef.current?.notifyReaderTransportAction();
    if (previous !== readOwnedPlaybackSession(nowPlayingRefs)) return;
    captureLastStartedClock(previous, currentAudioObjRef.current);
    const token = ++playbackSessionRef.current;
    playbackContextRef.current = {
      ...next, sessionId: token, presentationSessionId: previous.presentationSessionId ?? previous.sessionId,
      lastStarted: previous.lastStarted
    };
    stopSignalRef.current = false;
    try {
      stopPlaybackStep({ currentAudioObjRef, currentUtteranceRef, synth, settlePlaybackPromise });
      const execution = action();
      refreshNowPlaying();
      await execution;
    } catch (error) {
      if (token !== playbackSessionRef.current) return;
      finishBookPlayback(next.book.plan, { status: 'failed', issue: { reason: 'read-failed' } });
      addLog('Playback', error?.message || 'Playback failed.');
    }
  };

  const handleIndependentPlay = (item, part, uiId) => getBasePlaybackListForContext(mode === 'table' ? tableViewMode : 'text')
    .some(candidate => candidate.id === item?.id) && executeIndependentPlaybackInteraction({
    item, part, uiId, setActiveMenuId, independentPlayingId, forceStopAll, safePlayTransition,
    playbackSessionRef, playbackContextRef, setIndependentPlayingId, setPlayingContext, mode, tableViewMode,
    setPlayingIndex, setCurrentIndex, setSpeakingPart, playSource, onStudyVocab: recordStudyActivity,
    sourceData: mode === 'table' ? tableContent : textContent,
    documentId: mode === 'text' ? activeTextDocumentId : null, isVisibleContext: isVisiblePlaybackContext
  });

  // --- HELPER FOR SCROLL PERSISTENCE ---
  const getScrollPos = () => isMobile ? window.scrollY : (listContainerRef.current?.scrollTop || 0);
  
  const _setScrollPos = (val) => {
      if (isMobile) window.scrollTo({ top: val, behavior: 'auto' });
      else if (listContainerRef.current) listContainerRef.current.scrollTop = val;
  };

  const handleTabSwitch = (targetTab, returning = false) => executeTableViewTabSwitch({
    targetTab, tableViewMode, getScrollPos, viewScrollPosRef, isPlaying: !!viewportOwner && (returning || !viewport.browsing), playingContext: viewportOwner?.context ?? playingContext, isPaused,
    isMobile, setShowAppBar, setMasterIndex, currentIndex, setStudyIndex, playingIndex,
    playlist, masterFilteredPlaylist, studyQueueSet, rowHeights, mode, justSwitchedTab, masterIndex, studyIndex,
    pendingScrollRestoration, isAutoScrolling, setScrollTop, setTableViewMode,
    setCurrentIndex, addLog
  });

  const otherTable = viewportOwner?.context;
  if (mode === 'table' && otherTable !== tableViewMode && activeRowId != null &&
      (otherTable === 'master' ? masterFilteredPlaylist.some(row => row.id === activeRowId)
        : otherTable === 'study' && studyQueueSet.has(activeRowId) && playlist.some(row => row.id === activeRowId))) {
    viewport.returnToWorkspace = () => {
      viewport.resume();
      handleTabSwitch(otherTable, true);
    };
  }

  const handleMobileTabSwitch = targetMobileTab => {
    if (productionBook) setIsSidebarOpen(targetMobileTab === 'tools');
    if (targetMobileTab === 'tools' && mobileTab !== 'tools') announcePresentationOverlayOpen(OVERLAY_SOURCES.MOBILE_TOOLS);
    executeMobileTabSwitch({
      targetMobileTab, mobileTab, mode, viewScrollPosRef, tableViewMode, isPlaying: mode === 'table' ? viewportOwner?.context === tableViewMode && !viewport.browsing : isPlaying && !bookQaMode,
      currentIndex, currentPlayerList, rowHeights, setShowAppBar, setScrollTop,
      pendingScrollRestoration, isAutoScrolling, setMobileTab
    });
  };

  const getBasePlaybackListForContext = (context) => {
    if (context === 'study') return playlist.filter(item => studyQueueSet.has(item.id));
    if (context === 'master') return masterFilteredPlaylist;
    return playlist;
  };

  const resolveVocabularyPlaybackList = (baseList, context, options = {}) => {
    // P4-A0: Text does not inherit the frozen Table Shuffle Vocabulary preference.
    if (context === 'text') return Array.isArray(baseList) ? [...baseList] : [];
    const resolved = resolveVocabularyPlaybackOrderState(
      baseList,
      context,
      vocabularyPlayOrderRef.current,
      activeVocabularyOrderRef.current,
      options
    );
    if (resolved.changed) {
      activeVocabularyOrderRef.current = resolved.nextOrder;
      setActiveVocabularyOrder(resolved.nextOrder);
    }
    return resolved.list;
  };

  const compatibleItemPlaybackContext = (mode === 'table' ? ['master', 'study'].includes(playingContext) : playingContext === 'text')
    ? playingContext : null;
  const handleGlobalPlay = () => executeGlobalPlayInteraction({
    setActiveMenuId, isPlaying, isPaused, resumePlayback, pausePlayback, justSwitchedTab,
    playingIndex, playingContext: compatibleItemPlaybackContext, getBasePlaybackListForContext, startGlobalPlayback,
    mode, tableViewMode, currentIndex
  });

  const handleManualRowClick = (item) => executeManualRowPlaybackInteraction({
    item, setActiveMenuId, mode, tableViewMode, startGlobalPlayback, vocabularyPlayOrderRef
  });

  const startGlobalPlayback = (startItemId = null, forcedContext = null, options = {}) => {
    return executeGlobalPlaybackSessionService({
      startItemId,
      forcedContext,
      options,
      sourceData: (forcedContext ?? (mode === 'table' ? tableViewMode : 'text')) === 'text' ? textContent : tableContent,
      documentId: activeTextDocumentId,
      isVisibleContext: isVisiblePlaybackContext,
      playingContext,
      playingIndex,
      isPlaying,
      mode,
      tableViewMode,
      setPlayingContext,
      getBasePlaybackListForContext,
      resolveVocabularyPlaybackList,
      safePlayTransition,
      playbackSessionRef,
      playbackContextRef,
      setIsPlaying,
      setIsPaused,
      pauseStateRef,
      addLog,
      vocabularyPlayOrderRef,
      silentAudioRef,
      stopSignalRef,
      waitWhilePaused,
      setPlayingIndex,
      setMasterIndex,
      setStudyIndex,
      setSavedIndices,
      tableViewModeRef,
      setCurrentIndex,
      playbackModeRef,
      playbackSequenceRef,
      setSpeakingPart,
      playbackDelaysRef,
      waitPlaybackDelay,
      playSource,
      forceStopAll,
      onStudyVocab: recordStudyActivity
    });
  };

  const forceStopAll = () => {
    bookSampleAuditionHostRef.current?.notifyReaderTransportAction();
    const hadOwner = Boolean(playbackContextRef.current);
    const book = playbackContextRef.current?.book;
    book?.unitWork?.controller.abort();
    book?.cancel.abort();
    book?.preset?.expireUsedOverrides();
    if (book) setBookPlaybackOutcome(null);
    if (book && book.stamp === readBookContentStamp(book.plan.workspaceId)) {
      bookReadyRef.current = {
        connection: book.connection, plan: book.plan, stamp: book.stamp, completed: book.completed === true,
        cursor: book.completed ? null : book.cursor
      };
    }
    executeForceStopPlaybackService({
      playbackSessionRef, stopSignalRef, pauseStateRef, currentAudioObjRef, synth,
      settlePlaybackPromise, currentUtteranceRef, silentAudioRef, setIsPlaying,
      setIsPaused, setSpeakingPart, setIndependentPlayingId, playbackContextRef
    });
    setStructuredTextPlaybackSourceStatus(null);
    if (hadOwner) refreshNowPlaying();
  };

  const recordBookOutcome = (plan, outcome) => setBookPlaybackOutcome({
    connection: bookQaConnection, workspaceUid: plan.workspaceUid, outcome
  });
  const finishBookPlayback = (plan, outcome) => {
    forceStopAll();
    recordBookOutcome(plan, outcome);
  };
  const noteBookPlaybackIssue = (token, channel, reason, failure = false) => {
    const book = playbackContextRef.current?.book;
    if (!book?.attempt || token !== playbackSessionRef.current || stopSignalRef.current) return;
    if (book.attemptIssue && !failure
      && (book.attemptIssue.failure || ['corrupt', 'metadata-only', 'reconciliation-required', 'busy', 'read-failed'].includes(book.attemptIssue.reason))) return;
    book.attemptIssue = { reason, channel, failure };
  };

  const stopOnPlaybackUnmount = useRef(forceStopAll);
  useLayoutEffect(() => { stopOnPlaybackUnmount.current = forceStopAll; });
  const finishBookPlaybackRef = useRef(finishBookPlayback);
  useLayoutEffect(() => { finishBookPlaybackRef.current = finishBookPlayback; });
  const stopInvalidBookAuthority = useCallback(() => {
    const book = playbackContextRef.current?.book;
    if (book?.isAuthorityCurrent && !book.isAuthorityCurrent()) finishBookPlaybackRef.current(book.plan, { status: 'stale' });
  }, [playbackContextRef]);
  useLayoutEffect(() => {
    stopInvalidBookAuthority();
  }, [stopInvalidBookAuthority, bookQaConnection, bookQaSessionState?.disposed, standardBookAuthority, textLibrarySnapshot]);
  useLayoutEffect(() => packageApi?.subscribePlayback(stopInvalidBookAuthority), [packageApi, stopInvalidBookAuthority]);
  useEffect(() => () => {
    if (!productionBook || playbackContextRef.current?.book) stopOnPlaybackUnmount.current();
  }, [bookQaConnection, playbackContextRef, productionBook]);
  useEffect(() => () => {
    if (productionBook) stopOnPlaybackUnmount.current();
  }, [productionBook]);
  useEffect(() => {
    if (!bookQaMode && !uatTable) return undefined;
    const exit = () => stopOnPlaybackUnmount.current();
    window.addEventListener('pagehide', exit);
    return () => window.removeEventListener('pagehide', exit);
  }, [bookQaMode, uatTable]);
  useLayoutEffect(() => {
    const owner = playbackContextRef.current;
    if (!owner) return;
    let replaced = false;
    if (owner.book) {
      replaced = owner.book.stamp !== readBookContentStamp(owner.book.plan.workspaceId);
    } else if (owner.context === TEXT_STRUCTURED_PLAYBACK_CONTEXT) {
      const current = textLibrarySnapshot && resolveTextLibraryDocumentTree(textLibrarySnapshot, owner.documentId);
      replaced = !current || current.uid !== owner.documentTree.uid
        || JSON.stringify(current.blocks) !== JSON.stringify(owner.documentTree.blocks);
    } else if (owner.context === 'text') {
      replaced = (owner.documentId === activeTextDocumentId && owner.sourceData !== textContent)
        || (owner.documentId && textLibrarySnapshot && !textLibrarySnapshot.documents.some(document => document.id === owner.documentId));
    } else if (owner.sourceData) {
      replaced = owner.sourceData !== tableContent;
    }
    if (replaced && owner.book) finishBookPlaybackRef.current(owner.book.plan, { status: 'stale' });
    else if (replaced) stopOnPlaybackUnmount.current();
  }, [activeTextDocumentId, playbackContextRef, readBookContentStamp, tableContent, textContent, textLibrarySnapshot]);

  const rememberStructuredTextStagingRecord = useCallback((record, { deferUi = false } = {}) => {
    if (!record?.id) return;
    const map = structuredTextAudioStagingRecordsRef.current;
    const previous = map.get(record.id) || null;
    map.set(record.id, record);
    const current = structuredTextAudioStagingSummaryRef.current || { count: 0, bytes: 0, voices: {} };
    const previousActive = previous?.hasBlob ? 1 : 0;
    const nextActive = record?.hasBlob ? 1 : 0;
    const voices = { ...(current?.voices || {}) };
    if (previous?.hasBlob && previous?.voiceId) {
      const key = String(previous.voiceId);
      voices[key] = Math.max(0, Number(voices[key] || 0) - 1);
      if (!voices[key]) delete voices[key];
    }
    if (record?.hasBlob && record?.voiceId) {
      const key = String(record.voiceId);
      voices[key] = Number(voices[key] || 0) + 1;
    }
    const nextSummary = {
      count: Math.max(0, Number(current?.count || 0) - previousActive + nextActive),
      bytes: Math.max(0, Number(current?.bytes || 0) - Number(previous?.hasBlob ? previous?.size || 0 : 0) + Number(record?.hasBlob ? record?.size || 0 : 0)),
      voices
    };
    structuredTextAudioStagingSummaryRef.current = nextSummary;
    if (!deferUi) setStructuredTextAudioStagingSummary(nextSummary);
  }, []);

  const forgetStructuredTextStagingRecord = useCallback((record, { deferUi = false } = {}) => {
    if (!record?.id) return;
    structuredTextAudioStagingRecordsRef.current.delete(record.id);
    const current = structuredTextAudioStagingSummaryRef.current || { count: 0, bytes: 0, voices: {} };
    const voices = { ...(current?.voices || {}) };
    if (record?.hasBlob && record?.voiceId) {
      const key = String(record.voiceId);
      voices[key] = Math.max(0, Number(voices[key] || 0) - 1);
      if (!voices[key]) delete voices[key];
    }
    const nextSummary = {
      count: Math.max(0, Number(current?.count || 0) - (record?.hasBlob ? 1 : 0)),
      bytes: Math.max(0, Number(current?.bytes || 0) - Number(record?.hasBlob ? record?.size || 0 : 0)),
      voices
    };
    structuredTextAudioStagingSummaryRef.current = nextSummary;
    if (!deferUi) setStructuredTextAudioStagingSummary(nextSummary);
  }, []);

  const runStructuredTextAudioStagingGc = useCallback(async (snapshot, reason = 'text-rf-gc') => {
    if (bookQaMode) throw new Error('Audio Staging garbage collection is unavailable in A1a Book QA.');
    if (!snapshot) return null;
    const result = await executeTextAudioStagingGarbageCollection(snapshot, { reason });
    if (result?.released) {
      (result.orphanRecords || []).forEach(record => forgetStructuredTextStagingRecord(record, { deferUi: true }));
      setStructuredTextAudioStagingSummary({ ...(structuredTextAudioStagingSummaryRef.current || { count: 0, bytes: 0, voices: {} }) });
      addLog('Text Audio', `Text Staging GC: released ${result.released} unreferenced Split/Full physical file${result.released === 1 ? '' : 's'} (${result.orphanBytes || 0} bytes). Legacy staging kept.`);
    }
    return result;
  }, [bookQaMode, forgetStructuredTextStagingRecord, addLog]);

  const flushStructuredTextStagingSummary = useCallback(() => {
    setStructuredTextAudioStagingSummary({ ...(structuredTextAudioStagingSummaryRef.current || { count: 0, bytes: 0, voices: {} }) });
  }, []);

  const queueStructuredTextRuntimeEntry = useCallback((variantId, entry, { immediate = false } = {}) => {
    const id = String(variantId || '').toUpperCase();
    if (!id || !entry) return;
    if (!immediate) {
      structuredTextAudioPendingRuntimeRef.current.set(id, entry);
      return;
    }
    setStructuredTextAudioRuntimeUrls(prev => ({ ...prev, [id]: entry }));
  }, []);

  const flushStructuredTextPendingRuntimeEntries = useCallback(() => {
    const pending = structuredTextAudioPendingRuntimeRef.current;
    if (!pending.size) return 0;
    const entries = [...pending.entries()];
    pending.clear();
    setStructuredTextAudioRuntimeUrls(prev => {
      const next = { ...prev };
      entries.forEach(([id, entry]) => { next[id] = entry; });
      return next;
    });
    return entries.length;
  }, []);

  const flushStructuredTextPendingAudioVariants = useCallback(() => {
    const pending = structuredTextAudioPendingVariantRef.current;
    if (!pending.size) return 0;
    const updates = new Map(pending);
    pending.clear();
    const counters = structuredTextAudioPendingCountersRef.current;
    structuredTextAudioPendingCountersRef.current = null;
    setTextLibrarySnapshot(previous => {
      if (!previous) return previous;
      const existing = Array.isArray(previous.audioVariants) ? previous.audioVariants : [];
      const nextVariants = existing.map(item => updates.get(item.id) || item);
      const known = new Set(existing.map(item => item.id));
      updates.forEach((record, id) => { if (!known.has(id)) nextVariants.push(record); });
      return { ...previous, counters: counters || previous.counters, audioVariants: nextVariants };
    });
    return updates.size;
  }, [setTextLibrarySnapshot]);

  const materializeStructuredTextExternalRfRequirementsBulk = useCallback(async (entries = [], deliveryStatus = 'external-rf-ready', { deferSnapshot = false } = {}) => {
    const candidates = (Array.isArray(entries) ? entries : []).filter(entry => entry?.requirement?.segmentId && entry?.requirement?.channel && entry?.requirement?.renderFingerprint && entry?.requirement?.voiceId);
    if (!candidates.length) return new Map();
    const payloads = candidates.map(({ requirement, filename = null, mimeType = null }) => ({
      segmentId: requirement.segmentId,
      channel: requirement.channel,
      source: 'generated',
      engine: requirement.engine || 'edge',
      voiceId: requirement.voiceId,
      language: requirement.language || (requirement.channel === 'meaning' ? 'id' : 'en'),
      filename,
      mimeType,
      metadata: {
        generatedBy: 'TEXT_RF_RECONNECT_V2',
        generatedAt: null,
        engineVoiceId: requirement.voiceId,
        downloadProfileVoiceId: requirement.voiceId,
        playbackProfileVoiceId: null,
        assignmentSource: requirement.voiceSource || 'rf-reconnect',
        contentFingerprint: buildTextStructuredAudioContentFingerprint({ channel: requirement.channel, content: requirement.content }),
        contentFingerprintV2: requirement.contentFingerprintV2 || null,
        audioRenderFingerprintV1: requirement.renderFingerprint,
        audioRenderDescriptorV1: requirement.renderDescriptor || null,
        profileMatched: true,
        externalRfReconnected: true,
        reusedPhysicalRender: true,
        deliveryStatus
      }
    }));
    const result = await executeTextAudioVariantBulkUpsert(payloads);
    const records = result?.audioVariants || [];
    if (records.length) {
      if (deferSnapshot) {
        records.forEach(record => structuredTextAudioPendingVariantRef.current.set(record.id, record));
        structuredTextAudioPendingCountersRef.current = result.counters || structuredTextAudioPendingCountersRef.current;
      } else {
        setTextLibrarySnapshot(previous => {
          if (!previous) return previous;
          const updates = new Map(records.map(record => [record.id, record]));
          const existing = Array.isArray(previous.audioVariants) ? previous.audioVariants : [];
          const seen = new Set(existing.map(record => record.id));
          const next = existing.map(record => updates.get(record.id) || record);
          records.forEach(record => { if (!seen.has(record.id)) next.push(record); });
          return { ...previous, counters: result.counters || previous.counters, audioVariants: next };
        });
      }
    }
    const byRequirement = new Map();
    candidates.forEach((entry, index) => {
      const requirement = entry.requirement;
      const key = `${String(requirement.segmentId).toUpperCase()}|${String(requirement.channel).toLowerCase()}|${String(requirement.renderFingerprint).toLowerCase()}`;
      if (records[index]) byRequirement.set(key, records[index]);
    });
    return byRequirement;
  }, [setTextLibrarySnapshot]);

  const fanOutStructuredTextSharedRfLogicalSlots = useCallback(async ({
    renderFingerprint,
    sourceSegmentId,
    sourceChannel,
    runtimeEntry,
    filename = null,
    mimeType = null,
    deliveryStatus = 'shared-rf-ready',
    deferRuntimeState = false
  } = {}) => {
    const rf = String(renderFingerprint || '').toLowerCase();
    if (!rf || !textLibrarySnapshot || !runtimeEntry) return { materialized: 0 };
    const requirements = buildTextStructuredAudioRequirementsForSnapshot({
      snapshot: textLibrarySnapshot,
      preferences: structuredTextFullDownloadResolutionPreferencesRef.current
    }).filter(requirement => String(requirement?.renderFingerprint || '').toLowerCase() === rf)
      .filter(requirement => !(String(requirement.segmentId).toUpperCase() === String(sourceSegmentId || '').toUpperCase() && String(requirement.channel).toLowerCase() === String(sourceChannel || '').toLowerCase()));
    if (!requirements.length) return { materialized: 0 };

    const entries = requirements.map(requirement => ({ requirement, filename: filename || runtimeEntry.filename || null, mimeType: mimeType || runtimeEntry.mimeType || null }));
    const byRequirement = await materializeStructuredTextExternalRfRequirementsBulk(entries, deliveryStatus, { deferSnapshot: deferRuntimeState });
    const runtimeUpdates = [];
    requirements.forEach(requirement => {
      const key = `${String(requirement.segmentId).toUpperCase()}|${String(requirement.channel).toLowerCase()}|${rf}`;
      const variant = byRequirement.get(key);
      if (variant) runtimeUpdates.push({ requirement, variant });
    });
    if (runtimeUpdates.length) {
      const buildRuntime = variant => ({
        ...runtimeEntry,
        filename: filename || runtimeEntry.filename || variant.filename || null,
        mimeType: mimeType || runtimeEntry.mimeType || variant.mimeType || null,
        variantId: variant.id,
        renderFingerprint: rf,
        reusedPhysicalRender: true
      });
      if (deferRuntimeState) {
        runtimeUpdates.forEach(({ variant }) => queueStructuredTextRuntimeEntry(variant.id, buildRuntime(variant), { immediate: false }));
      } else {
        setStructuredTextAudioRuntimeUrls(prev => {
          const next = { ...prev };
          runtimeUpdates.forEach(({ variant }) => { next[variant.id] = buildRuntime(variant); });
          return next;
        });
      }
      addLog('Text Audio', `Shared RF auto-linked ${runtimeUpdates.length} additional logical slot${runtimeUpdates.length === 1 ? '' : 's'} from one physical render${deferRuntimeState ? ' (deferred batch sync)' : ''}.`);
    }
    return { materialized: runtimeUpdates.length, variants: runtimeUpdates.map(item => item.variant) };
  }, [textLibrarySnapshot, materializeStructuredTextExternalRfRequirementsBulk, queueStructuredTextRuntimeEntry, addLog]);

  const applyStructuredTextAudioFolderFiles = useCallback(async (files, folderName = null, snapshotOverride = null) => {
    const sourceSnapshot = snapshotOverride || textLibrarySnapshot;
    const requirements = buildTextStructuredAudioRequirementsForSnapshot({
      snapshot: sourceSnapshot,
      preferences: structuredTextFullDownloadResolutionPreferencesRef.current
    });
    const scan = await scanTextStructuredAudioFolderFiles({
      files,
      audioVariants: sourceSnapshot?.audioVariants || [],
      segments: sourceSnapshot?.segments || [],
      requirements
    });
    const missingEntries = scan.matches.filter(match => !match.variant && match.requirement).map(match => ({
      requirement: match.requirement,
      filename: match.file?.name || null,
      mimeType: match.file?.type || null
    }));
    const materializedByRequirement = await materializeStructuredTextExternalRfRequirementsBulk(missingEntries, 'folder-rf-ready');
    const boundMatches = [];
    const seenLogicalSlots = new Set();
    for (const match of scan.matches) {
      const requirementKey = match.requirement
        ? `${String(match.requirement.segmentId).toUpperCase()}|${String(match.requirement.channel).toLowerCase()}|${String(match.requirement.renderFingerprint).toLowerCase()}`
        : null;
      const variant = match.variant || (requirementKey ? materializedByRequirement.get(requirementKey) : null);
      if (!variant) continue;
      const logicalKey = `${variant.id}|${match.file?.name || ''}`;
      if (seenLogicalSlots.has(logicalKey)) continue;
      seenLogicalSlots.add(logicalKey);
      boundMatches.push({ ...match, variant });
    }
    // Folder scan indexes File references only. ObjectURLs are created lazily
    // on playback and kept in a small bounded cache inside the Folder service.
    clearTextStructuredAudioFolderRuntimeCache();
    setStructuredTextAudioRuntimeUrls(prev => {
      const next = { ...prev };
      boundMatches.forEach(({ file, variant, renderFingerprint, manifestBacked }) => {
        const previous = next[variant.id];
        if (previous?.url) { try { URL.revokeObjectURL(previous.url); } catch {} }
        next[variant.id] = {
          filename: file.name,
          mimeType: file.type || variant.mimeType || null,
          folderBacked: true,
          folderFile: file,
          folderCacheKey: `${renderFingerprint || variant.id}|${file.name}|${file.size}|${file.lastModified || 0}`,
          variantId: variant.id,
          renderFingerprint: renderFingerprint || variant?.metadata?.audioRenderFingerprintV1 || null,
          manifestBacked: Boolean(manifestBacked),
          ...(previous?.stagingBacked ? { stagingFallbackId: previous.stagingId } : {}),
          ...(previous?.zipBacked ? { zipFallback: previous } : previous?.zipFallback ? { zipFallback: previous.zipFallback } : {})
        };
      });
      return next;
    });
    setStructuredTextAudioFolderState(prev => ({
      ...prev,
      status: 'connected',
      name: folderName || prev.name,
      matchedCount: boundMatches.length,
      physicalAudioCount: Number(scan.physicalAudioCount || 0),
      physicalRfCount: Number(scan.physicalRfCount || 0),
      orphanCount: scan.orphans.length,
      legacyCount: scan.legacy?.length || 0,
      aliasMatchedCount: boundMatches.filter(match => match.aliasMatched).length
    }));
    addLog('Text Audio', `Structured audio folder scan: ${scan.physicalRfCount || 0} physical RF file${Number(scan.physicalRfCount || 0) === 1 ? '' : 's'} → ${boundMatches.length} logical slot${boundMatches.length === 1 ? '' : 's'}, ${scan.orphans.length} orphan, ${scan.legacy?.length || 0} legacy unresolved${scan.manifestError ? ` • manifest warning: ${scan.manifestError}` : ''}.`);
    return { ...scan, matches: boundMatches };
  }, [textLibrarySnapshot, materializeStructuredTextExternalRfRequirementsBulk, addLog]);

  const handleStructuredTextAddAudioZipFiles = useCallback(async (files, snapshotOverride = null) => {
    if (bookQaMode) throw new Error('Portable audio ZIP import is unavailable in A1a Book QA.');
    const coordinator = structuredTextZipImportCoordinatorRef.current;
    const expectedMode = latestAudioFolderScopeRef.current?.mode || mode;
    const expectedEditorModel = latestAudioFolderScopeRef.current?.activeTextEditorModel || activeTextEditorModel;
    const expectedDocumentId = snapshotOverride
      ? (snapshotOverride.activeDocumentId || null)
      : (latestAudioFolderScopeRef.current?.activeTextDocumentId || activeTextDocumentId || null);

    structuredTextZipImportPendingCountRef.current += 1;
    setStructuredTextZipImportBusy(true);
    try {
      return await coordinator.runExclusive({
      getContextVersion: () => {
        if (snapshotOverride) return `override:${snapshotOverride.activeDocumentId || ''}`;
        const scope = latestAudioFolderScopeRef.current;
        return `${scope?.mode || 'table'}:${scope?.activeTextEditorModel || 'legacy'}:${scope?.activeTextDocumentId || ''}`;
      },
      run: async ({ signal, isStaleContext }) => {
        const liveSnapshot = snapshotOverride ? null : await readTextLibrarySnapshot().catch(() => null);
        const sourceSnapshot = snapshotOverride || liveSnapshot || textLibrarySnapshotRef.current || textLibrarySnapshot;
        let imported;
        try {
          imported = await executeTextStructuredAudioZipImport({
            files,
            snapshot: sourceSnapshot,
            preferences: structuredTextFullDownloadResolutionPreferencesRef.current,
            signal
          });
        } catch (error) {
          const recovery = error?.zipImportRecovery || null;
          if (recovery?.cleanRollback === false) {
            const failures = [
              recovery.metadataRollback === 'failed' ? `Text Library metadata rollback failed (${recovery.metadataRollbackError || 'unknown'})` : null,
              recovery.stagingRollback === 'failed' ? `Audio Staging rollback failed (${recovery.stagingRollbackError || 'unknown'})` : null
            ].filter(Boolean).join('; ');
            addLog('Error', `Portable ZIP import failed with incomplete rollback (${failures || 'check storage'}): ${error?.message || error}`);
          } else if (error?.name === 'AbortError' || recovery?.aborted) {
            addLog('Warn', `Portable ZIP import cancelled and rolled back cleanly: ${error?.message || 'aborted'}`);
          } else {
            addLog('Warn', `Portable ZIP import failed and rolled back cleanly: ${error?.message || error}`);
          }
          throw error;
        }
        if (imported?.status === 'no-files') return { status: 'no-files' };

        const scope = latestAudioFolderScopeRef.current;
        const contextChangedAfterReturn = !snapshotOverride && (
          scope?.mode !== expectedMode
          || scope?.activeTextEditorModel !== expectedEditorModel
          || (scope?.activeTextDocumentId || null) !== (expectedDocumentId || null)
        );
        if (isStaleContext() || contextChangedAfterReturn) {
          const recovery = await rollbackCompletedTextStructuredAudioZipImport(imported);
          const cancelError = new Error('Portable ZIP import cancelled due to workspace or mode change.');
          cancelError.name = 'AbortError';
          cancelError.zipImportRecovery = recovery;
          if (recovery.cleanRollback === false) {
            addLog('Error', 'Portable ZIP import interrupted by workspace switch with incomplete rollback; retry or reload recommended.');
          } else {
            addLog('Warn', 'Portable ZIP import cancelled on workspace switch and rolled back cleanly.');
          }
          throw cancelError;
        }

        const {
          scan,
          boundMatches,
          fullLogical,
          splitGroups,
          fullGroups,
          stagedSplitByRf,
          stagedFullByFingerprint,
          stagedSplitRecords,
          stagedFullRecords,
          metadataCommit
        } = imported;

        if (metadataCommit?.audioVariants?.length || metadataCommit?.blocks?.length) {
          if (!snapshotOverride && (textLibrarySnapshotRef.current || sourceSnapshot)) {
            textLibrarySnapshotRef.current = mergeTextLibraryZipMetadataCommitIntoSnapshot(
              textLibrarySnapshotRef.current || sourceSnapshot,
              metadataCommit
            );
          }
          setTextLibrarySnapshot(previous => {
            const updatedSnapshot = mergeTextLibraryZipMetadataCommitIntoSnapshot(previous, metadataCommit);
            if (!snapshotOverride && updatedSnapshot) textLibrarySnapshotRef.current = updatedSnapshot;
            return updatedSnapshot;
          });
        }

        stagedSplitRecords.forEach(record => rememberStructuredTextStagingRecord(record, { deferUi: true }));
        stagedFullRecords.forEach(record => rememberStructuredTextStagingRecord(record, { deferUi: true }));

        if (stagedSplitByRf.size) {
          const staleUrls = [];
          Object.entries(structuredTextAudioRuntimeUrlsRef.current || {}).forEach(([id, entry]) => {
            if (!entry?.url) return;
            const matched = boundMatches.find(m => m.variant.id === id);
            if (!matched) return;
            const rf = String(matched.renderFingerprint || matched.variant?.metadata?.audioRenderFingerprintV1 || '').toLowerCase();
            if (stagedSplitByRf.has(rf)) staleUrls.push(entry.url);
          });
          setStructuredTextAudioRuntimeUrls(prev => {
            const next = { ...prev };
            boundMatches.forEach(match => {
              const rf = String(match.renderFingerprint || match.variant?.metadata?.audioRenderFingerprintV1 || '').toLowerCase();
              const stagingRecord = stagedSplitByRf.get(rf);
              if (!stagingRecord) return;
              next[match.variant.id] = {
                stagingBacked: true,
                stagingId: stagingRecord.id,
                filename: stagingRecord.filename || match.filename || match.variant.filename || null,
                mimeType: stagingRecord.mimeType || match.mimeType || match.variant.mimeType || null,
                variantId: match.variant.id,
                renderFingerprint: rf,
                representation: 'split',
                importedFromPortableZip: true,
                sourceArchiveName: match.archiveName || null
              };
            });
            return next;
          });
          staleUrls.forEach(url => { try { URL.revokeObjectURL(url); } catch { /* noop */ } });
        }

        if (stagedFullByFingerprint.size) {
          const staleFullUrls = [];
          Object.entries(structuredTextFullAudioRuntimeUrlsRef.current || {}).forEach(([fp, entry]) => {
            if (entry?.url && stagedFullByFingerprint.has(fp)) staleFullUrls.push(entry.url);
          });
          setStructuredTextFullAudioRuntimeUrls(prev => {
            const next = { ...prev };
            fullGroups.forEach((group, fingerprint) => {
              const stagingRecord = stagedFullByFingerprint.get(fingerprint);
              if (!stagingRecord) return;
              next[fingerprint] = {
                stagingBacked: true,
                stagingId: stagingRecord.id,
                fullArtifactFingerprint: fingerprint,
                filename: stagingRecord.filename || group[0]?.filename || null,
                mimeType: stagingRecord.mimeType || group[0]?.mimeType || null,
                representation: 'full',
                importedFromPortableZip: true,
                sourceArchiveName: group[0]?.archiveName || null,
                consumerBlockIds: group.map(item => item.block?.id).filter(Boolean)
              };
            });
            return next;
          });
          staleFullUrls.forEach(url => { try { URL.revokeObjectURL(url); } catch { /* noop */ } });
        }

        flushStructuredTextStagingSummary();

        setStructuredTextAudioZipState(prev => {
          const archiveMap = new Map();
          [...(prev.archives || []), ...(scan.archives || [])].forEach(archive => {
            if (!archive?.id || archiveMap.has(archive.id)) return;
            archiveMap.set(archive.id, archive);
          });
          const archives = [...archiveMap.values()];
          return {
            archives,
            matchedCount: archives.reduce((sum, archive) => sum + Number(archive.matchedCount || 0), 0),
            splitMatchedCount: archives.reduce((sum, archive) => sum + Number(archive.splitMatchedCount || 0), 0),
            fullMatchedCount: archives.reduce((sum, archive) => sum + Number(archive.fullMatchedCount || 0), 0),
            orphanCount: archives.reduce((sum, archive) => sum + Number(archive.orphanCount || 0), 0),
            legacyCount: archives.reduce((sum, archive) => sum + Number(archive.legacyCount || 0), 0),
            aliasMatchedCount: archives.reduce((sum, archive) => sum + Number(archive.aliasMatchedCount || 0), 0),
            unsupportedCount: archives.reduce((sum, archive) => sum + Number(archive.unsupportedCount || 0), 0),
            physicalImportedCount: stagedSplitByRf.size + stagedFullByFingerprint.size
          };
        });
        addLog('Text Audio', `Portable ZIP import: ${scan.archiveCount} archive(s) • Split ${boundMatches.length} logical / ${splitGroups.size} physical • Full ${fullLogical.length} logical / ${stagedFullByFingerprint.size} physical • ${scan.orphanCount} orphan. Imported audio now lives in Text Staging.`);
        return {
          status: 'added',
          ...scan,
          matches: boundMatches,
          fullMatches: fullLogical,
          matchedCount: boundMatches.length + fullLogical.length,
          stagedSplitPhysical: stagedSplitByRf.size,
          stagedFullPhysical: stagedFullByFingerprint.size
        };
      }
      });
    } finally {
      structuredTextZipImportPendingCountRef.current = Math.max(0, structuredTextZipImportPendingCountRef.current - 1);
      if (structuredTextZipImportPendingCountRef.current === 0 && !coordinator.isActive()) {
        setStructuredTextZipImportBusy(false);
      }
    }
  }, [bookQaMode, mode, activeTextEditorModel, activeTextDocumentId, textLibrarySnapshot, rememberStructuredTextStagingRecord, flushStructuredTextStagingSummary, setTextLibrarySnapshot, addLog]);

  const reconcileStructuredTextExternalAudioSources = useCallback(async (snapshot) => {
    if (!snapshot) return { folder: null, zip: null };
    // beta.8/P4: Structured Text Folder is deprecated/locked. Portable ZIP is
    // the only external audio source reconciled into canonical Text Staging.
    let zip = null;
    const archiveFiles = [...new Map((structuredTextAudioZipState.archives || [])
      .filter(archive => archive?.archiveFile)
      .map(archive => [archive.id, archive.archiveFile])).values()];
    if (archiveFiles.length) {
      try { zip = await handleStructuredTextAddAudioZipFiles(archiveFiles, snapshot); }
      catch (error) { addLog('Warn', `Portable ZIP reconcile failed: ${error?.message || error}`); }
    }
    return { folder: null, zip };
  }, [handleStructuredTextAddAudioZipFiles, structuredTextAudioZipState.archives, addLog]);

  const handleStructuredTextClearAudioZipFiles = useCallback(() => {
    if (bookQaMode) throw new Error('Portable audio source changes are unavailable in A1a Book QA.');
    clearTextStructuredAudioZipRuntimeCache();
    setStructuredTextAudioRuntimeUrls(prev => {
      const next = {};
      Object.entries(prev || {}).forEach(([id, entry]) => {
        if (entry?.zipBacked) return;
        if (entry?.zipFallback) {
          const { zipFallback: _removed, ...rest } = entry;
          next[id] = rest;
        } else next[id] = entry;
      });
      return next;
    });
    setStructuredTextFullAudioRuntimeUrls(prev => {
      const next = {};
      Object.entries(prev || {}).forEach(([id, entry]) => {
        if (!entry?.zipBacked) next[id] = entry;
      });
      return next;
    });
    setStructuredTextAudioZipState({ archives: [], matchedCount: 0, splitMatchedCount: 0, fullMatchedCount: 0, orphanCount: 0, legacyCount: 0, aliasMatchedCount: 0, unsupportedCount: 0, physicalImportedCount: 0 });
    addLog('Text Audio', 'Portable ZIP source list cleared. Audio already imported into Text Staging remains available.');
  }, [bookQaMode, addLog]);

  const handleStructuredTextClearStaging = useCallback(async () => {
    if (bookQaMode) throw new Error('Audio Staging deletion is unavailable in A1a Book QA.');
    forceStopAll();
    const result = await releaseTextAudioStaging({ clearHistory: false });
    clearTextAudioStagingRuntimeCache();
    structuredTextAudioStagingRecordsRef.current = new Map();
    structuredTextAudioPendingRuntimeRef.current.clear();
    structuredTextAudioStagingSummaryRef.current = { count: 0, bytes: 0, voices: {} };
    setStructuredTextAudioStagingSummary(structuredTextAudioStagingSummaryRef.current);
    setStructuredTextAudioRuntimeUrls(prev => {
      const next = {};
      Object.entries(prev || {}).forEach(([id, entry]) => {
        if (!entry?.stagingBacked) {
          next[id] = entry;
          return;
        }
        if (entry?.zipFallback) next[id] = entry.zipFallback;
      });
      return next;
    });
    setStructuredTextFullAudioRuntimeUrls(prev => {
      const next = {};
      Object.entries(prev || {}).forEach(([id, entry]) => {
        if (!entry?.stagingBacked) next[id] = entry;
      });
      return next;
    });
    addLog('Text Audio', `Text Staging released (${result?.released || 0} physical binary file${Number(result?.released || 0) === 1 ? '' : 's'}). Split/Full metadata history remains.`);
    return result;
  }, [bookQaMode, forceStopAll, addLog]);

  const handleStructuredTextClearRuntimeCache = useCallback(() => {
    if (bookQaMode) throw new Error('Audio runtime cache operations are unavailable in A1a Book QA.');
    forceStopAll();
    clearTextStructuredAudioZipRuntimeCache();
    clearTextStructuredAudioFolderRuntimeCache();
    clearTextAudioStagingRuntimeCache();
    setStructuredTextAudioRuntimeUrls(prev => {
      const next = {};
      Object.entries(prev || {}).forEach(([id, entry]) => {
        if (entry?.url) { try { URL.revokeObjectURL(entry.url); } catch {} }
        if (entry?.stagingBacked || entry?.folderBacked || entry?.zipBacked) {
          const { url: _url, ...rest } = entry;
          next[id] = rest;
        }
      });
      return next;
    });
    setStructuredTextFullAudioRuntimeUrls(prev => {
      const next = {};
      Object.entries(prev || {}).forEach(([id, entry]) => {
        if (entry?.url) { try { URL.revokeObjectURL(entry.url); } catch {} }
        const { url: _url, ...rest } = entry || {};
        next[id] = rest;
      });
      return next;
    });
    addLog('Text Audio', 'Text runtime URL cache cleared. IndexedDB Staging and portable ZIP import metadata remain attached; Folder is deprecated/locked.');
  }, [bookQaMode, forceStopAll, addLog]);

  const handleStructuredTextChooseAudioFolder = useCallback(async () => {
    setStructuredTextAudioFolderState(prev => ({ ...prev, status: 'deprecated-locked', deprecated: true, locked: true, matchedCount: 0 }));
    addLog('Text Audio', 'Structured Text Audio Folder is deprecated and temporarily locked in beta.8. Use Portable Audio ZIP; imported ZIP audio is merged into Text Staging.');
    return { status: 'deprecated-locked' };
  }, [addLog]);

  const handleStructuredTextReconnectAudioFolder = useCallback(async () => {
    setStructuredTextAudioFolderState(prev => ({ ...prev, status: 'deprecated-locked', deprecated: true, locked: true, matchedCount: 0 }));
    addLog('Text Audio', 'Structured Text Folder reconnect is locked in beta.8.');
    return { status: 'deprecated-locked' };
  }, [addLog]);

  useEffect(() => {
    if (skipLegacyText || textDatabaseStatus !== 'ready' || structuredTextAudioFolderRestoreAttemptedRef.current) return;
    structuredTextAudioFolderRestoreAttemptedRef.current = true;
    structuredTextAudioDirectoryHandleRef.current = null;
    structuredTextAudioRememberedHandleRef.current = null;
    setStructuredTextAudioFolderState(prev => ({
      ...prev,
      status: 'deprecated-locked',
      deprecated: true,
      locked: true,
      matchedCount: 0,
      physicalAudioCount: 0,
      physicalRfCount: 0
    }));
  }, [skipLegacyText, textDatabaseStatus]);

  const registerStructuredTextGeneratedBlob = useCallback(async ({
    item,
    channel,
    blob,
    generationVoiceState,
    deferBrowserDelivery = false,
    deferRuntimeState = false
  }) => {
    const segmentId = item?.segmentId || item?.id;
    const engine = generationVoiceState.engine;
    const engineVoiceId = generationVoiceState.engineVoiceId;
    const downloadProfileVoiceId = generationVoiceState.downloadProfileVoiceId || engineVoiceId;
    const playbackProfileVoiceId = generationVoiceState.playbackProfileVoiceId || null;
    const content = channel === 'meaning' ? item?.meaning : item?.text;
    const baseMetadata = {
      generatedBy: 'FINAL_TEXT_C6',
      generatedAt: Date.now(),
      engineVoiceId,
      downloadProfileVoiceId,
      playbackProfileVoiceId,
      assignmentSource: generationVoiceState.assignmentSource || 'global-download',
      contentFingerprint: buildTextStructuredAudioContentFingerprint({ channel, content }),
      contentFingerprintV2: generationVoiceState.contentFingerprintV2 || null,
      audioRenderFingerprintV1: generationVoiceState.renderFingerprint || null,
      audioRenderDescriptorV1: generationVoiceState.renderDescriptor || null,
      speaker: item?.speaker || null,
      profileMatched: Boolean(generationVoiceState.matchedProfile)
    };
    const first = await executeTextLibraryStructuredCommand({
      command: {
        type: TEXT_LIBRARY_COMMAND_TYPES.UPSERT_AUDIO_VARIANT,
        payload: {
          segmentId,
          channel,
          source: 'generated',
          engine,
          voiceId: engineVoiceId,
          language: channel === 'meaning' ? 'id' : 'en',
          mimeType: blob.type || null,
          metadata: { ...baseMetadata, deliveryStatus: 'generating' }
        }
      },
      setTextLibrarySnapshot,
      addLog,
      deferSnapshot: deferRuntimeState
    });
    const filename = buildTextStructuredGeneratedFilename({
      audioVariantId: first.id,
      segmentId,
      channel,
      engine,
      engineVoiceId,
      renderFingerprint: generationVoiceState.renderFingerprint || null,
      mimeType: blob.type
    });

    let deliveryStatus = 'staged-ready';
    let packagePending = false;
    let stagingRecord = null;
    let runtimeEntry = null;
    const folderHandle = structuredTextAudioDirectoryHandleRef.current;
    if (folderHandle) {
      const writeResult = await writeTextStructuredAudioFile({ directoryHandle: folderHandle, filename, blob });
      if (writeResult.status === 'written') {
        deliveryStatus = 'folder-written';
        const previousRuntime = structuredTextAudioRuntimeUrlsRef.current?.[first.id] || null;
        runtimeEntry = {
          filename,
          mimeType: blob.type || null,
          folderBacked: true,
          folderFile: writeResult.file,
          folderFileHandle: writeResult.fileHandle,
          folderCacheKey: `${generationVoiceState.renderFingerprint || first.id}|${filename}|${writeResult.file?.size || blob.size}|${writeResult.file?.lastModified || Date.now()}`,
          renderFingerprint: generationVoiceState.renderFingerprint || null,
          variantId: first.id,
          generated: true,
          ...(previousRuntime?.zipBacked ? { zipFallback: previousRuntime } : previousRuntime?.zipFallback ? { zipFallback: previousRuntime.zipFallback } : {})
        };
        // Folder is the selected durable destination. Remove any older staged
        // binary for this exact TXTAUDIO variant so the two stores cannot drift.
        const previousStaging = [...structuredTextAudioStagingRecordsRef.current.values()].find(record =>
          record?.hasBlob
          && String(record?.mapKey || '').toUpperCase() === String(first.id || '').toUpperCase()
          && String(record?.engine || '').toLowerCase() === String(engine || '').toLowerCase()
          && String(record?.voiceId || '').toLowerCase() === String(engineVoiceId || '').toLowerCase()
        );
        if (previousStaging) {
          await releaseTextAudioStagingRecords([previousStaging], 'replaced-by-folder');
          forgetStructuredTextStagingRecord(previousStaging, { deferUi: deferRuntimeState });
        }
      } else if (!deferRuntimeState) {
        addLog('Warn', `Generation folder unavailable (${writeResult.status}); ${filename} moved to Text Staging.`);
      }
    }

    if (!runtimeEntry) {
      stagingRecord = await putTextAudioStagingBlob({
        audioVariantId: first.id,
        renderFingerprint: generationVoiceState.renderFingerprint || null,
        documentId: item?.documentId || activeTextDocumentTree?.id || null,
        segmentId,
        channel,
        engine,
        voiceId: engineVoiceId,
        filename,
        mimeType: blob.type || null,
        blob,
        metadata: { ...baseMetadata, deliveryStatus: 'staged-ready' }
      });
      rememberStructuredTextStagingRecord(stagingRecord, { deferUi: deferRuntimeState });
      runtimeEntry = {
        filename,
        mimeType: blob.type || null,
        stagingBacked: true,
        stagingId: stagingRecord.id,
        generated: true,
        variantId: first.id
      };
      packagePending = Boolean(deferBrowserDelivery);
      if (!deferBrowserDelivery) {
        const temporaryUrl = URL.createObjectURL(blob);
        triggerBrowserDownload(temporaryUrl, filename);
        window.setTimeout(() => URL.revokeObjectURL(temporaryUrl), 5000);
      }
    }

    queueStructuredTextRuntimeEntry(first.id, runtimeEntry, { immediate: !deferRuntimeState });
    const metadata = {
      ...baseMetadata,
      deliveryStatus,
      stagingId: stagingRecord?.id || null,
      deliveredAt: deliveryStatus === 'folder-written' ? Date.now() : null
    };
    const completed = await executeTextLibraryStructuredCommand({
      command: {
        type: TEXT_LIBRARY_COMMAND_TYPES.UPSERT_AUDIO_VARIANT,
        payload: {
          segmentId,
          channel,
          source: 'generated',
          engine,
          voiceId: engineVoiceId,
          language: channel === 'meaning' ? 'id' : 'en',
          filename,
          mimeType: blob.type || null,
          metadata
        }
      },
      setTextLibrarySnapshot,
      addLog,
      deferSnapshot: deferRuntimeState
    });
    if (deferRuntimeState && completed?.audioVariant) {
      structuredTextAudioPendingVariantRef.current.set(completed.audioVariant.id, completed.audioVariant);
      structuredTextAudioPendingCountersRef.current = completed.counters || structuredTextAudioPendingCountersRef.current;
    }

    if (generationVoiceState.renderFingerprint && runtimeEntry) {
      try {
        await fanOutStructuredTextSharedRfLogicalSlots({
          renderFingerprint: generationVoiceState.renderFingerprint,
          sourceSegmentId: segmentId,
          sourceChannel: channel,
          runtimeEntry,
          filename,
          mimeType: blob.type || null,
          deliveryStatus: runtimeEntry.folderBacked ? 'folder-shared-rf-ready' : 'staging-shared-rf-ready',
          deferRuntimeState
        });
      } catch (error) {
        addLog('Warn', `Shared RF auto-link failed for ${segmentId}/${channel}: ${error?.message || error}`);
      }
    }

    return {
      ...completed,
      segmentId,
      channel,
      source: 'generated',
      voiceId: engineVoiceId,
      language: channel === 'meaning' ? 'id' : 'en',
      mimeType: blob.type || null,
      metadata,
      filename,
      engine,
      engineVoiceId,
      downloadProfileVoiceId,
      playbackProfileVoiceId,
      deliveryStatus,
      packagePending,
      stagingRecord
    };
  }, [activeTextDocumentTree?.id, setTextLibrarySnapshot, addLog, rememberStructuredTextStagingRecord, forgetStructuredTextStagingRecord, queueStructuredTextRuntimeEntry, fanOutStructuredTextSharedRfLogicalSlots]);

  const markStructuredTextPackagedDelivery = useCallback(async (records = []) => {
    for (const record of records) {
      if (!record?.id) continue;
      const updated = await executeTextLibraryStructuredCommand({
        command: {
          type: TEXT_LIBRARY_COMMAND_TYPES.UPSERT_AUDIO_VARIANT,
          payload: {
            segmentId: record.segmentId,
            channel: record.channel,
            source: record.source || 'generated',
            engine: record.engine || 'edge',
            voiceId: record.voiceId || record.engineVoiceId,
            language: record.language || (record.channel === 'meaning' ? 'id' : 'en'),
            filename: record.filename,
            mimeType: record.mimeType || null,
            metadata: { ...(record.metadata || {}), deliveryStatus: 'browser-package-triggered', deliveredAt: Date.now(), stagingId: record.stagingRecord?.id || record.metadata?.stagingId || null }
          }
        },
        setTextLibrarySnapshot,
        addLog,
        deferSnapshot: true
      });
      if (updated?.audioVariant) {
        structuredTextAudioPendingVariantRef.current.set(updated.audioVariant.id, updated.audioVariant);
        structuredTextAudioPendingCountersRef.current = updated.counters || structuredTextAudioPendingCountersRef.current;
      }
    }
    flushStructuredTextPendingAudioVariants();
  }, [setTextLibrarySnapshot, addLog, flushStructuredTextPendingAudioVariants]);

  const generateStructuredTextAudioJob = useCallback(async ({ documentId = null, segmentId, channel, downloadVoiceId = null, downloadVoiceSource = null }, options = {}) => {
    const jobDocumentTree = documentId && textLibrarySnapshot
      ? resolveTextLibraryDocumentTree(textLibrarySnapshot, documentId)
      : activeTextDocumentTree;
    const jobPlaybackList = resolveStructuredTextPlaybackList(jobDocumentTree);
    const sourceItem = jobPlaybackList.find(candidate => (candidate?.segmentId || candidate?.id) === segmentId);
    if (!sourceItem) throw new Error(`Unknown structured Text segment: ${segmentId}${documentId ? ` in ${documentId}` : ''}`);
    const item = { ...sourceItem, documentId: jobDocumentTree?.id || documentId || sourceItem?.documentId || null };
    const content = channel === 'meaning' ? item.meaning : item.text;
    if (!String(content || '').trim()) return { status: 'skipped-empty', documentId: item.documentId, segmentId, channel };
    const block = (jobDocumentTree?.blocks || []).find(candidate => candidate.id === item.blockId) || null;
    const segment = (block?.segments || []).find(candidate => candidate.id === segmentId) || item;
    const resolvedDownloadVoice = downloadVoiceId
      ? { voiceId: downloadVoiceId, source: downloadVoiceSource || 'job-download' }
      : resolveTextStructuredEffectiveDownloadVoice({ documentTree: jobDocumentTree, block, segment, channel, preferences: structuredTextFullDownloadResolutionPreferencesRef.current });
    const generationVoiceStateBase = {
      ...resolveTextStructuredGenerationVoiceState({
        channel,
        requestedDownloadVoiceId: resolvedDownloadVoice.voiceId,
        preferences: structuredTextAudioGenerationPreferences,
        edgeVoices
      }),
      assignmentSource: resolvedDownloadVoice.source
    };
    if (generationVoiceStateBase.engine === 'edge' && generationVoiceStateBase.unavailable) {
      const diagnostic = generationVoiceStateBase.diagnostic
        || getEdgeVoiceDiagnostic(generationVoiceStateBase.engineVoiceId, edgeVoices)
        || `Voice "${generationVoiceStateBase.engineVoiceId}" is unavailable in Edge TTS.`;
      if (!options.batch) addLog('Error', `Text Generate ${segmentId}/${channel}: ${diagnostic}`);
      return {
        status: 'error',
        unavailable: true,
        blocked: true,
        documentId: item.documentId,
        segmentId,
        channel,
        voiceId: generationVoiceStateBase.engineVoiceId,
        error: diagnostic
      };
    }
    const render = buildTextStructuredAudioRenderFingerprint({
      channel,
      content,
      language: channel === 'meaning' ? (jobDocumentTree?.meaningLanguage || 'id') : (jobDocumentTree?.textLanguage || 'en'),
      engine: generationVoiceStateBase.engine,
      voiceId: generationVoiceStateBase.engineVoiceId,
      rate: structuredTextAudioGenerationPreferences.edgeRate,
      pitch: structuredTextAudioGenerationPreferences.edgePitch,
      rendererVersion: TEXT_AUDIO_RENDERER_PROFILE_VERSION,
      codecProfile: TEXT_AUDIO_CODEC_PROFILE
    });
    const generationVoiceState = {
      ...generationVoiceStateBase,
      renderFingerprint: render.renderFingerprint,
      contentFingerprintV2: render.contentFingerprintV2,
      renderDescriptor: render.descriptor
    };

    // B1/A1 foundation: RF is the physical render identity. If the exact render
    // already exists in app-owned Text Staging, create/update only the logical
    // AudioVariant for this Segment and reuse the same staged binary. No TTS call.
    const reusableStaging = !options.forceRegenerate
      ? [...structuredTextAudioStagingRecordsRef.current.values()].find(record =>
          record?.hasBlob
          && String(record?.mapKey || '').toLowerCase() === String(render.renderFingerprint || '').toLowerCase()
        ) || null
      : null;
    if (reusableStaging) {
      const filename = reusableStaging.filename || buildTextStructuredGeneratedFilename({
        audioVariantId: null,
        segmentId,
        channel,
        engine: generationVoiceState.engine,
        engineVoiceId: generationVoiceState.engineVoiceId,
        renderFingerprint: render.renderFingerprint,
        mimeType: reusableStaging.mimeType || 'audio/mpeg'
      });
      const reused = await executeTextLibraryStructuredCommand({
        command: {
          type: TEXT_LIBRARY_COMMAND_TYPES.UPSERT_AUDIO_VARIANT,
          payload: {
            segmentId,
            channel,
            source: 'generated',
            engine: generationVoiceState.engine,
            voiceId: generationVoiceState.engineVoiceId,
            language: channel === 'meaning' ? 'id' : 'en',
            filename,
            mimeType: reusableStaging.mimeType || null,
            metadata: {
              generatedBy: 'TEXT_RF_REUSE_V1',
              generatedAt: reusableStaging?.metadata?.generatedAt || null,
              engineVoiceId: generationVoiceState.engineVoiceId,
              downloadProfileVoiceId: generationVoiceState.downloadProfileVoiceId || generationVoiceState.engineVoiceId,
              playbackProfileVoiceId: generationVoiceState.playbackProfileVoiceId || null,
              assignmentSource: generationVoiceState.assignmentSource || 'global-download',
              contentFingerprint: buildTextStructuredAudioContentFingerprint({ channel, content }),
              contentFingerprintV2: render.contentFingerprintV2,
              audioRenderFingerprintV1: render.renderFingerprint,
              audioRenderDescriptorV1: render.descriptor,
              speaker: item?.speaker || null,
              profileMatched: Boolean(generationVoiceState.matchedProfile),
              reusedPhysicalRender: true,
              deliveryStatus: 'staged-rf-reused',
              stagingId: reusableStaging.id
            }
          }
        },
        setTextLibrarySnapshot,
        addLog,
        deferSnapshot: Boolean(options.batch)
      });
      const variant = reused?.audioVariant || null;
      if (options.batch && variant) {
        structuredTextAudioPendingVariantRef.current.set(variant.id, variant);
        structuredTextAudioPendingCountersRef.current = reused.counters || structuredTextAudioPendingCountersRef.current;
      }
      if (variant) {
        queueStructuredTextRuntimeEntry(variant.id, {
          filename,
          mimeType: reusableStaging.mimeType || variant.mimeType || null,
          stagingBacked: true,
          stagingId: reusableStaging.id,
          renderFingerprint: render.renderFingerprint,
          generated: true,
          reusedPhysicalRender: true,
          variantId: variant.id
        }, { immediate: !options.batch });
      }
      try {
        const sharedRuntimeEntry = variant ? {
          filename,
          mimeType: reusableStaging.mimeType || variant.mimeType || null,
          stagingBacked: true,
          stagingId: reusableStaging.id,
          renderFingerprint: render.renderFingerprint,
          generated: true,
          reusedPhysicalRender: true,
          variantId: variant.id
        } : null;
        if (sharedRuntimeEntry) {
          await fanOutStructuredTextSharedRfLogicalSlots({
            renderFingerprint: render.renderFingerprint,
            sourceSegmentId: segmentId,
            sourceChannel: channel,
            runtimeEntry: sharedRuntimeEntry,
            filename,
            mimeType: reusableStaging.mimeType || null,
            deliveryStatus: 'staging-shared-rf-ready',
            deferRuntimeState: Boolean(options.batch)
          });
        }
      } catch (error) {
        addLog('Warn', `Shared RF reuse fan-out failed for ${segmentId}/${channel}: ${error?.message || error}`);
      }
      if (!options.batch) addLog('Text Generate', `${segmentId}/${channel} reused existing RF ${String(render.renderFingerprint).slice(-12)}; TTS skipped.`);
      return {
        status: 'reused-rf',
        documentId: item.documentId,
        segmentId,
        channel,
        ...(reused || {}),
        filename,
        engine: generationVoiceState.engine,
        engineVoiceId: generationVoiceState.engineVoiceId,
        downloadProfileVoiceId: generationVoiceState.downloadProfileVoiceId || generationVoiceState.engineVoiceId,
        deliveryStatus: 'staged-rf-reused',
        packagePending: Boolean(options.deferBrowserDelivery),
        stagingRecord: reusableStaging,
        reusedPhysicalRender: true
      };
    }


    // Legacy compatibility only: pre-P4 sessions may still expose direct Folder/ZIP
    // runtime handles. New beta.8/P4 Portable ZIP imports are committed to Staging,
    // and Folder is deprecated/locked. Reuse legacy exact RF without TTS if present.
    const currentExternalRuntimeEntries = Object.values(structuredTextAudioRuntimeUrlsRef.current || {});
    const reusableExternalRuntime = options.forceRegenerate ? null : currentExternalRuntimeEntries.find(entry =>
      entry?.folderBacked
      && String(entry?.renderFingerprint || '').toLowerCase() === String(render.renderFingerprint || '').toLowerCase()
    ) || currentExternalRuntimeEntries.find(entry =>
      entry?.zipBacked
      && String(entry?.renderFingerprint || '').toLowerCase() === String(render.renderFingerprint || '').toLowerCase()
    ) || null;
    if (reusableExternalRuntime) {
      const externalOrigin = reusableExternalRuntime.folderBacked ? 'folder' : 'zip';
      const filename = reusableExternalRuntime.filename || buildTextStructuredGeneratedFilename({
        audioVariantId: null,
        segmentId,
        channel,
        engine: generationVoiceState.engine,
        engineVoiceId: generationVoiceState.engineVoiceId,
        renderFingerprint: render.renderFingerprint,
        mimeType: reusableExternalRuntime.mimeType || 'audio/mpeg'
      });
      const reused = await executeTextLibraryStructuredCommand({
        command: {
          type: TEXT_LIBRARY_COMMAND_TYPES.UPSERT_AUDIO_VARIANT,
          payload: {
            segmentId,
            channel,
            source: 'generated',
            engine: generationVoiceState.engine,
            voiceId: generationVoiceState.engineVoiceId,
            language: channel === 'meaning' ? 'id' : 'en',
            filename,
            mimeType: reusableExternalRuntime.mimeType || null,
            metadata: {
              generatedBy: 'TEXT_RF_EXTERNAL_REUSE_V1',
              generatedAt: null,
              engineVoiceId: generationVoiceState.engineVoiceId,
              downloadProfileVoiceId: generationVoiceState.downloadProfileVoiceId || generationVoiceState.engineVoiceId,
              playbackProfileVoiceId: generationVoiceState.playbackProfileVoiceId || null,
              assignmentSource: generationVoiceState.assignmentSource || 'global-download',
              contentFingerprint: buildTextStructuredAudioContentFingerprint({ channel, content }),
              contentFingerprintV2: render.contentFingerprintV2,
              audioRenderFingerprintV1: render.renderFingerprint,
              audioRenderDescriptorV1: render.descriptor,
              speaker: item?.speaker || null,
              profileMatched: Boolean(generationVoiceState.matchedProfile),
              reusedPhysicalRender: true,
              externalRfReconnected: true,
              deliveryStatus: `${externalOrigin}-rf-reused`
            }
          }
        },
        setTextLibrarySnapshot,
        addLog,
        deferSnapshot: Boolean(options.batch)
      });
      const variant = reused?.audioVariant || null;
      if (options.batch && variant) {
        structuredTextAudioPendingVariantRef.current.set(variant.id, variant);
        structuredTextAudioPendingCountersRef.current = reused.counters || structuredTextAudioPendingCountersRef.current;
      }
      if (variant) {
        queueStructuredTextRuntimeEntry(variant.id, {
          ...reusableExternalRuntime,
          filename,
          mimeType: reusableExternalRuntime.mimeType || variant.mimeType || null,
          variantId: variant.id,
          renderFingerprint: render.renderFingerprint,
          generated: true,
          reusedPhysicalRender: true
        }, { immediate: !options.batch });
      }
      try {
        if (variant) {
          await fanOutStructuredTextSharedRfLogicalSlots({
            renderFingerprint: render.renderFingerprint,
            sourceSegmentId: segmentId,
            sourceChannel: channel,
            runtimeEntry: {
              ...reusableExternalRuntime,
              filename,
              mimeType: reusableExternalRuntime.mimeType || variant.mimeType || null,
              variantId: variant.id,
              renderFingerprint: render.renderFingerprint,
              generated: true,
              reusedPhysicalRender: true
            },
            filename,
            mimeType: reusableExternalRuntime.mimeType || null,
            deliveryStatus: `${externalOrigin}-shared-rf-ready`,
            deferRuntimeState: Boolean(options.batch)
          });
        }
      } catch (error) {
        addLog('Warn', `Shared external RF fan-out failed for ${segmentId}/${channel}: ${error?.message || error}`);
      }
      if (!options.batch) addLog('Text Generate', `${segmentId}/${channel} reused ${externalOrigin.toUpperCase()} RF ${String(render.renderFingerprint).slice(-12)}; TTS skipped.`);
      return {
        status: 'reused-rf',
        documentId: item.documentId,
        segmentId,
        channel,
        ...(reused || {}),
        filename,
        engine: generationVoiceState.engine,
        engineVoiceId: generationVoiceState.engineVoiceId,
        downloadProfileVoiceId: generationVoiceState.downloadProfileVoiceId || generationVoiceState.engineVoiceId,
        deliveryStatus: `${externalOrigin}-rf-reused`,
        packagePending: false,
        stagingRecord: null,
        reusedPhysicalRender: true,
        externalOrigin
      };
    }

    const controller = new AbortController();
    structuredTextAudioGenerationAbortRef.current = controller;
    if (!options.batch || options.renderProgress) {
      setStructuredTextAudioGenerationState(prev => ({ ...prev, current: { segmentId, channel, engine: generationVoiceState.engine, voice: generationVoiceState.engineVoiceId } }));
    }
    try {
      const generated = await executeTextStructuredAudioGenerationRequest({
        engine: generationVoiceState.engine,
        text: content,
        engineVoiceId: generationVoiceState.engineVoiceId,
        edgeRate: structuredTextAudioGenerationPreferences.edgeRate,
        edgePitch: structuredTextAudioGenerationPreferences.edgePitch,
        geminiAccessUnlocked: false,
        signal: controller.signal,
        onRetry: options.batch
          ? ({ nextAttempt, maxAttempts, error }) => addLog('Text Generate', `Retry ${nextAttempt}/${maxAttempts}: ${segmentId}/${channel} • ${error.message}`)
          : null
      });
      if (generationVoiceState.engine === 'edge' && generationVoiceState.engineVoiceId) {
        setEdgeVoices(prev => (
          isEdgeVoiceUnavailable(generationVoiceState.engineVoiceId, prev)
            ? applyEdgeVoiceCompatibilityResult(prev, generationVoiceState.engineVoiceId, { available: true })
            : prev
        ));
      }
      const registered = await registerStructuredTextGeneratedBlob({
        item,
        channel,
        blob: generated.blob,
        generationVoiceState,
        deferBrowserDelivery: Boolean(options.deferBrowserDelivery),
        deferRuntimeState: Boolean(options.batch)
      });
      if (!options.batch) addLog('Text Generate', `${segmentId}/${channel} • ${generationVoiceState.engine.toUpperCase()} • ${generationVoiceState.engineVoiceId} → ${registered.filename}.`);
      return { status: 'success', documentId: item.documentId, segmentId, channel, ...registered };
    } catch (error) {
      if (error?.name === 'AbortError') {
        if (!options.batch) addLog('Text Generate', `${segmentId}/${channel} cancelled.`);
        return { status: 'cancelled', documentId: item.documentId, segmentId, channel };
      }
      if (
        generationVoiceState.engine === 'edge'
        && generationVoiceState.engineVoiceId
        && (error?.status === 422 || error?.code === 'EDGE_VOICE_UNSUPPORTED')
      ) {
        setEdgeVoices(prev => applyEdgeVoiceCompatibilityResult(prev, generationVoiceState.engineVoiceId, {
          available: false,
          diagnostic: error?.message || null
        }));
      }
      if (!options.batch) addLog('Error', `Text Generate ${segmentId}/${channel}: ${error?.message || error}`);
      return {
        status: 'error',
        documentId: item.documentId,
        segmentId,
        channel,
        httpStatus: error?.status ?? null,
        code: error?.code || null,
        error: error?.message || String(error)
      };
    } finally {
      if (structuredTextAudioGenerationAbortRef.current === controller) structuredTextAudioGenerationAbortRef.current = null;
    }
  }, [textLibrarySnapshot, activeTextDocumentTree, structuredTextAudioGenerationPreferences, edgeVoices, setEdgeVoices, registerStructuredTextGeneratedBlob, queueStructuredTextRuntimeEntry, fanOutStructuredTextSharedRfLogicalSlots, setTextLibrarySnapshot, addLog]);

  const generateStructuredTextFullAudioJob = useCallback(async (job, options = {}) => {
    const documentId = job?.documentId || null;
    const blockId = job?.blockId || null;
    const channel = job?.channel === 'meaning' ? 'meaning' : 'text';
    const jobDocumentTree = documentId && textLibrarySnapshot
      ? resolveTextLibraryDocumentTree(textLibrarySnapshot, documentId)
      : activeTextDocumentTree;
    const block = (jobDocumentTree?.blocks || []).find(candidate => candidate.id === blockId) || null;
    if (!block) throw new Error(`Unknown structured Text block: ${blockId || '—'}${documentId ? ` in ${documentId}` : ''}`);

    const content = String(job?.content || '').trim();
    if (!content) return { status: 'skipped-empty', representation: 'full', documentId: jobDocumentTree?.id || documentId, blockId, channel };
    const generationVoiceStateBase = {
      ...resolveTextStructuredGenerationVoiceState({
        channel,
        requestedDownloadVoiceId: job?.voiceId || job?.downloadVoiceId,
        preferences: structuredTextAudioGenerationPreferences,
        edgeVoices
      }),
      assignmentSource: job?.downloadVoiceSource || 'bulk-selection'
    };
    if (generationVoiceStateBase.engine === 'edge' && generationVoiceStateBase.unavailable) {
      const diagnostic = generationVoiceStateBase.diagnostic
        || getEdgeVoiceDiagnostic(generationVoiceStateBase.engineVoiceId, edgeVoices)
        || `Voice "${generationVoiceStateBase.engineVoiceId}" is unavailable in Edge TTS.`;
      if (!options.batch) addLog('Error', `Text Full Generate ${blockId}/${channel}: ${diagnostic}`);
      return {
        status: 'error',
        representation: 'full',
        unavailable: true,
        blocked: true,
        documentId: jobDocumentTree?.id || documentId,
        blockId,
        channel,
        voiceId: generationVoiceStateBase.engineVoiceId,
        error: diagnostic
      };
    }
    const artifact = buildTextStructuredFullArtifactRecord({
      block,
      channel,
      language: job?.language || (channel === 'meaning' ? (jobDocumentTree?.meaningLanguage || 'id') : (jobDocumentTree?.textLanguage || 'en')),
      engine: generationVoiceStateBase.engine,
      voiceId: generationVoiceStateBase.engineVoiceId,
      rate: structuredTextAudioGenerationPreferences.edgeRate,
      pitch: structuredTextAudioGenerationPreferences.edgePitch,
      source: 'generated',
      metadata: { assignmentSource: generationVoiceStateBase.assignmentSource }
    });
    const fingerprint = String(artifact.fullArtifactFingerprint || '').toLowerCase();
    if (job?.fullArtifactFingerprint && fingerprint !== String(job.fullArtifactFingerprint).toLowerCase()) {
      throw new Error(`Full Artifact identity drift for ${blockId}/${channel}/${generationVoiceStateBase.engineVoiceId}.`);
    }

    const commitArtifact = async ({ filename, mimeType, stagingRecord, reusedPhysicalRender = false }) => {
      const now = Date.now();
      const completedArtifact = buildTextStructuredFullArtifactRecord({
        block,
        channel,
        language: artifact.descriptor.language,
        engine: artifact.descriptor.engine,
        voiceId: artifact.descriptor.voiceId,
        rate: artifact.descriptor.rate,
        pitch: artifact.descriptor.pitch,
        rendererVersion: artifact.descriptor.rendererVersion,
        codecProfile: artifact.descriptor.codecProfile,
        derivationVersion: artifact.descriptor.derivationVersion,
        filename,
        mimeType,
        source: 'generated',
        createdAt: artifact.createdAt || now,
        updatedAt: now,
        metadata: {
          generatedBy: reusedPhysicalRender ? 'TEXT_FULL_RF_REUSE_V1' : 'TEXT_FULL_GENERATION_V1',
          generatedAt: reusedPhysicalRender ? (stagingRecord?.metadata?.generatedAt || null) : now,
          assignmentSource: generationVoiceStateBase.assignmentSource,
          deliveryStatus: reusedPhysicalRender ? 'staged-full-reused' : 'staged-ready',
          stagingId: stagingRecord?.id || null,
          reusedPhysicalRender
        }
      });
      const persisted = await executeTextFullAudioArtifactBulkUpsert([{ blockId, artifact: completedArtifact }]);
      if (persisted.blocks.length) {
        setTextLibrarySnapshot(previous => {
          if (!previous) return previous;
          const updates = new Map(persisted.blocks.map(record => [record.id, record]));
          return { ...previous, blocks: (previous.blocks || []).map(record => updates.get(record.id) || record) };
        });
      }
      setStructuredTextFullAudioRuntimeUrls(prev => {
        const current = prev?.[fingerprint] || {};
        const consumers = new Set([...(current.consumerBlockIds || []), blockId].filter(Boolean));
        return {
          ...prev,
          [fingerprint]: {
            ...current,
            stagingBacked: true,
            stagingId: stagingRecord?.id || current.stagingId || null,
            fullArtifactFingerprint: fingerprint,
            filename,
            mimeType,
            representation: 'full',
            generated: true,
            reusedPhysicalRender,
            consumerBlockIds: [...consumers]
          }
        };
      });
      return completedArtifact;
    };

    const reusableStaging = !options.forceRegenerate
      ? [...structuredTextAudioStagingRecordsRef.current.values()].find(record =>
          record?.hasBlob && String(record?.mapKey || '').toLowerCase() === fingerprint
        ) || null
      : null;
    if (reusableStaging) {
      const filename = reusableStaging.filename || buildCanonicalTextFullArtifactFilename({
        fullArtifactFingerprint: fingerprint,
        engine: generationVoiceStateBase.engine,
        voiceId: generationVoiceStateBase.engineVoiceId,
        extension: 'mp3'
      });
      await commitArtifact({ filename, mimeType: reusableStaging.mimeType || 'audio/mpeg', stagingRecord: reusableStaging, reusedPhysicalRender: true });
      return {
        status: 'reused-rf',
        representation: 'full',
        documentId: jobDocumentTree?.id || documentId,
        blockId,
        channel,
        voiceId: generationVoiceStateBase.engineVoiceId,
        fullArtifactFingerprint: fingerprint,
        stagingRecord: reusableStaging,
        reusedPhysicalRender: true,
        packagePending: false
      };
    }

    const controller = new AbortController();
    structuredTextAudioGenerationAbortRef.current = controller;
    if (!options.batch || options.renderProgress) {
      setStructuredTextAudioGenerationState(prev => ({ ...prev, current: { blockId, channel, representation: 'full', voice: generationVoiceStateBase.engineVoiceId } }));
    }
    try {
      const generated = await executeTextStructuredAudioGenerationRequest({
        engine: generationVoiceStateBase.engine,
        text: content,
        engineVoiceId: generationVoiceStateBase.engineVoiceId,
        edgeRate: structuredTextAudioGenerationPreferences.edgeRate,
        edgePitch: structuredTextAudioGenerationPreferences.edgePitch,
        signal: controller.signal,
        onRetry: options.batch
          ? ({ nextAttempt, maxAttempts, error }) => addLog('Text Generate', `Retry ${nextAttempt}/${maxAttempts}: FULL ${blockId}/${channel} • ${error.message}`)
          : null
      });
      if (generationVoiceStateBase.engine === 'edge' && generationVoiceStateBase.engineVoiceId) {
        setEdgeVoices(prev => (
          isEdgeVoiceUnavailable(generationVoiceStateBase.engineVoiceId, prev)
            ? applyEdgeVoiceCompatibilityResult(prev, generationVoiceStateBase.engineVoiceId, { available: true })
            : prev
        ));
      }
      const filename = buildCanonicalTextFullArtifactFilename({
        fullArtifactFingerprint: fingerprint,
        engine: generationVoiceStateBase.engine,
        voiceId: generationVoiceStateBase.engineVoiceId,
        extension: generated?.blob?.type?.includes('wav') ? 'wav' : 'mp3'
      });
      const stagingRecord = await putTextFullAudioStagingBlob({
        fullArtifactFingerprint: fingerprint,
        documentId: jobDocumentTree?.id || documentId,
        blockId,
        channel,
        engine: generationVoiceStateBase.engine,
        voiceId: generationVoiceStateBase.engineVoiceId,
        filename,
        mimeType: generated.blob.type || 'audio/mpeg',
        blob: generated.blob,
        descriptor: artifact.descriptor,
        metadata: { generatedAt: Date.now(), deliveryStatus: 'staged-ready', consumerBlockIds: [blockId] }
      });
      rememberStructuredTextStagingRecord(stagingRecord, { deferUi: Boolean(options.batch) });
      await commitArtifact({ filename, mimeType: generated.blob.type || 'audio/mpeg', stagingRecord, reusedPhysicalRender: false });
      return {
        status: 'success',
        representation: 'full',
        documentId: jobDocumentTree?.id || documentId,
        blockId,
        channel,
        voiceId: generationVoiceStateBase.engineVoiceId,
        fullArtifactFingerprint: fingerprint,
        stagingRecord,
        reusedPhysicalRender: false,
        packagePending: false
      };
    } catch (error) {
      if (error?.name === 'AbortError') return { status: 'cancelled', representation: 'full', documentId, blockId, channel };
      if (
        generationVoiceStateBase.engine === 'edge'
        && generationVoiceStateBase.engineVoiceId
        && (error?.status === 422 || error?.code === 'EDGE_VOICE_UNSUPPORTED')
      ) {
        setEdgeVoices(prev => applyEdgeVoiceCompatibilityResult(prev, generationVoiceStateBase.engineVoiceId, {
          available: false,
          diagnostic: error?.message || null
        }));
      }
      return {
        status: 'error',
        representation: 'full',
        documentId,
        blockId,
        channel,
        voiceId: generationVoiceStateBase.engineVoiceId,
        httpStatus: error?.status ?? null,
        code: error?.code || null,
        error: error?.message || String(error)
      };
    } finally {
      if (structuredTextAudioGenerationAbortRef.current === controller) structuredTextAudioGenerationAbortRef.current = null;
    }
  }, [textLibrarySnapshot, activeTextDocumentTree, structuredTextAudioGenerationPreferences, edgeVoices, setEdgeVoices, setTextLibrarySnapshot, rememberStructuredTextStagingRecord, addLog]);

  const handleStructuredTextGenerateAudio = useCallback(async (segmentId, channel) => {
    if (bookQaMode) return null;
    if (structuredTextAudioGenerationState.running) return null;
    forceStopAll();
    setStructuredTextAudioGenerationState({ running: true, completed: 0, total: 1, current: { segmentId, channel }, failedJobs: [], lastStatus: null });
    const result = await generateStructuredTextAudioJob({ segmentId, channel });
    setStructuredTextAudioGenerationState({
      running: false,
      completed: ['success', 'reused-rf'].includes(result?.status) ? 1 : 0,
      total: 1,
      current: null,
      failedJobs: result?.status === 'error' ? [{ segmentId, channel }] : [],
      lastStatus: result?.status || 'unknown'
    });
    return result;
  }, [bookQaMode, structuredTextAudioGenerationState.running, forceStopAll, generateStructuredTextAudioJob]);

  const runStructuredTextAudioGenerationBatch = useCallback(async (requirementsCandidate = null, options = {}) => {
    if (bookQaMode) throw new Error('Audio generation is unavailable in A1a Book QA.');
    const batchContext = resolveLiveStructuredTextBatchContext();
    if (structuredTextAudioGenerationState.running || !(batchContext.selection?.documentCount > 0)) return null;
    forceStopAll();
    const suppliedRequirements = Array.isArray(requirementsCandidate);
    const bulkGenerationPlan = suppliedRequirements ? null : batchContext.getBulkGenerationPlan();
    const allRequirements = suppliedRequirements
      ? requirementsCandidate
      : (bulkGenerationPlan?.requirements || []);
    const suppliedP5Requirements = suppliedRequirements && allRequirements.some(item =>
      Boolean(item?.physicalKey || item?.representation === TEXT_STRUCTURED_BULK_REPRESENTATIONS.FULL || item?.status)
    );
    const selectionMode = suppliedP5Requirements
      ? 'retry'
      : (options.selectionMode || (options.missingOnly === false ? 'all' : 'missing'));
    const requirements = suppliedP5Requirements
      ? allRequirements
      : suppliedRequirements
        ? (selectionMode === 'all'
            ? allRequirements
            : allRequirements.filter(job => shouldDownloadTextStructuredCoverageSlot(job?.coverage || { status: job?.coverageStatus || 'missing' })))
        : selectTextStructuredBulkGenerationRequirements(bulkGenerationPlan, { mode: selectionMode });

    const blockedBulkVoiceIds = [...new Set(
      requirements
        .map(req => {
          const targetVoiceId = req?.voiceId || req?.downloadVoiceId || resolveTextStructuredGenerationVoiceState({
            channel: req?.channel === 'meaning' ? 'meaning' : 'text',
            requestedDownloadVoiceId: req?.voiceId || req?.downloadVoiceId,
            preferences: structuredTextAudioGenerationPreferences,
            edgeVoices
          }).engineVoiceId;
          return isEdgeVoiceUnavailable(targetVoiceId, edgeVoices) ? targetVoiceId : null;
        })
        .filter(Boolean)
    )];
    if (blockedBulkVoiceIds.length > 0) {
      const diagnostic = blockedBulkVoiceIds
        .map(voiceId => `${voiceId} (${getEdgeVoiceDiagnostic(voiceId, edgeVoices) || 'Unavailable'})`)
        .join('; ');
      const message = `Bulk Audio blocked: unavailable Edge voice selected — ${diagnostic}. Remove or switch voice before generating.`;
      const blockedSessionId = `TEXT_BULK_P5_${Date.now()}`;
      addLog('Error', message);
      setStructuredTextAudioGenerationState({
        running: false, completed: 0, total: allRequirements.length, current: null, failedJobs: [], lastStatus: 'unavailable-voice',
        processed: 0, generated: 0, generatedPhysical: 0, reusedPhysical: 0, skippedReady: 0, skippedStale: 0, failed: 0, remaining: 0,
        readyEstimate: 0, missingEstimate: 0, staleEstimate: 0, sessionId: blockedSessionId,
        logicalRequirements: allRequirements.length, uniquePhysicalRequirements: 0,
        selectedLogicalRequirements: 0, selectedUniquePhysicalRequirements: 0, selectionMode
      });
      resetTextStructuredBatchTelemetry({
        sessionId: blockedSessionId, status: 'unavailable-voice', total: allRequirements.length, processed: 0, generated: 0, generatedPhysical: 0, reusedPhysical: 0,
        skippedReady: 0, skippedStale: 0, failed: 0, remaining: 0, readyEstimate: 0, missingEstimate: 0, staleEstimate: 0,
        logicalRequirements: allRequirements.length, uniquePhysicalRequirements: 0, selectedLogicalRequirements: 0,
        selectedUniquePhysicalRequirements: 0, selectionMode, reconciled: true
      });
      return { status: 'unavailable-voice', completed: 0, total: allRequirements.length, failedJobs: [], blockedVoices: blockedBulkVoiceIds, error: diagnostic };
    }

    const readRequirementStatus = item => item?.representation
      ? (item?.status || TEXT_STRUCTURED_BULK_REQUIREMENT_STATUS.MISSING)
      : (item?.coverage?.status || item?.coverageStatus || item?.status || TEXT_STRUCTURED_BULK_REQUIREMENT_STATUS.MISSING);
    const countStatus = status => allRequirements.filter(item => readRequirementStatus(item) === status).length;
    const readyBefore = countStatus(TEXT_STRUCTURED_BULK_REQUIREMENT_STATUS.READY);
    const reusableBefore = countStatus(TEXT_STRUCTURED_BULK_REQUIREMENT_STATUS.REUSABLE);
    const staleBefore = countStatus(TEXT_STRUCTURED_BULK_REQUIREMENT_STATUS.STALE);
    const missingBefore = suppliedRequirements && !suppliedP5Requirements
      ? Math.max(0, allRequirements.length - readyBefore - staleBefore)
      : (countStatus(TEXT_STRUCTURED_BULK_REQUIREMENT_STATUS.MISSING)
        + allRequirements.filter(item => !item?.representation && readRequirementStatus(item) === 'other-voice').length);
    const excludedCount = Math.max(0, allRequirements.length - requirements.length);
    const skippedReady = selectionMode === 'all' || selectionMode === 'retry' ? 0 : readyBefore;
    const skippedStale = selectionMode === 'missing' ? staleBefore : 0;
    const physicalWork = summarizeTextStructuredBulkPhysicalWork(allRequirements);
    const selectedPhysicalWork = summarizeTextStructuredBulkPhysicalWork(requirements);
    const sessionId = `TEXT_BULK_P5_${Date.now()}`;

    if (!requirements.length) {
      const status = !allRequirements.length
        ? 'empty-scope'
        : (selectionMode === 'missing' && staleBefore > 0 ? 'stale-only' : 'up-to-date');
      const snapshot = {
        running: false, completed: excludedCount, total: allRequirements.length, current: null, failedJobs: [], lastStatus: status,
        processed: excludedCount, generated: 0, generatedPhysical: 0, reusedPhysical: 0, skippedReady, skippedStale, failed: 0, remaining: 0,
        readyEstimate: readyBefore, missingEstimate: missingBefore + reusableBefore, staleEstimate: staleBefore, sessionId,
        logicalRequirements: allRequirements.length, uniquePhysicalRequirements: physicalWork.uniquePhysicalRequirements,
        selectedLogicalRequirements: 0, selectedUniquePhysicalRequirements: 0, selectionMode
      };
      setStructuredTextAudioGenerationState(snapshot);
      resetTextStructuredBatchTelemetry({
        sessionId, status, total: allRequirements.length, processed: excludedCount, generated: 0, generatedPhysical: 0, reusedPhysical: 0,
        skippedReady, skippedStale, failed: 0, remaining: 0, readyEstimate: readyBefore,
        missingEstimate: missingBefore + reusableBefore, staleEstimate: staleBefore, logicalRequirements: allRequirements.length,
        uniquePhysicalRequirements: physicalWork.uniquePhysicalRequirements, selectedLogicalRequirements: 0,
        selectedUniquePhysicalRequirements: 0, selectionMode, reconciled: true
      });
      addLog('Text Generate', status === 'stale-only'
        ? 'Bulk Audio: no Missing requirements; Stale requirements remain. Use Generate Missing + Stale if you want to refresh them.'
        : (status === 'up-to-date'
          ? 'Bulk Audio: selected Split/Full + voice requirements are already Ready.'
          : 'Bulk Audio: no eligible Paragraph requirements in the selected scope.'));
      if (status !== 'empty-scope' && structuredTextAudioGenerationPreferences.bulkAutoExport) {
        setStructuredTextPendingAutoExport({ sessionId, format: structuredTextAudioGenerationPreferences.bulkExportFormat || TEXT_STRUCTURED_BULK_EXPORT_FORMATS.PORTABLE_ZIP });
      }
      return { status, completed: excludedCount, total: allRequirements.length, failedJobs: [] };
    }

    structuredTextAudioBatchStopRef.current = false;
    const failedJobs = [];
    const processedPhysicalKeys = new Set();
    const generatedPhysicalKeys = new Set();
    const reusedPhysicalKeys = new Set();
    const successfulByStatus = {
      [TEXT_STRUCTURED_BULK_REQUIREMENT_STATUS.READY]: 0,
      [TEXT_STRUCTURED_BULK_REQUIREMENT_STATUS.REUSABLE]: 0,
      [TEXT_STRUCTURED_BULK_REQUIREMENT_STATUS.STALE]: 0,
      [TEXT_STRUCTURED_BULK_REQUIREMENT_STATUS.MISSING]: 0
    };
    let attempts = 0;
    let successfulLogical = 0;
    const initialProcessed = excludedCount;
    const initialReadyEstimate = readyBefore;
    setStructuredTextAudioGenerationState({
      running: true, completed: initialProcessed, total: allRequirements.length, current: null, failedJobs: [], lastStatus: 'running',
      processed: initialProcessed, generated: 0, generatedPhysical: 0, reusedPhysical: 0, skippedReady, skippedStale, failed: 0,
      remaining: requirements.length, readyEstimate: initialReadyEstimate, missingEstimate: missingBefore + reusableBefore, staleEstimate: staleBefore, sessionId,
      logicalRequirements: allRequirements.length, uniquePhysicalRequirements: physicalWork.uniquePhysicalRequirements,
      selectedLogicalRequirements: requirements.length, selectedUniquePhysicalRequirements: selectedPhysicalWork.uniquePhysicalRequirements, selectionMode
    });
    resetTextStructuredBatchTelemetry({
      sessionId, status: 'running', total: allRequirements.length, processed: initialProcessed, generated: 0, generatedPhysical: 0, reusedPhysical: 0,
      skippedReady, skippedStale, failed: 0, remaining: requirements.length, readyEstimate: initialReadyEstimate,
      missingEstimate: missingBefore + reusableBefore, staleEstimate: staleBefore, logicalRequirements: allRequirements.length,
      uniquePhysicalRequirements: physicalWork.uniquePhysicalRequirements, selectedLogicalRequirements: requirements.length,
      selectedUniquePhysicalRequirements: selectedPhysicalWork.uniquePhysicalRequirements, selectionMode, reconciled: false
    });

    const estimateReady = () => selectionMode === 'all'
      ? Math.min(allRequirements.length, Math.max(readyBefore, successfulLogical))
      : Math.min(allRequirements.length, readyBefore + successfulLogical);
    const estimateMissing = () => Math.max(0,
      (missingBefore + reusableBefore)
      - successfulByStatus[TEXT_STRUCTURED_BULK_REQUIREMENT_STATUS.MISSING]
      - successfulByStatus[TEXT_STRUCTURED_BULK_REQUIREMENT_STATUS.REUSABLE]
    );
    const estimateStale = () => Math.max(0,
      staleBefore - successfulByStatus[TEXT_STRUCTURED_BULK_REQUIREMENT_STATUS.STALE]
    );

    try {
      for (let requirementIndex = 0; requirementIndex < requirements.length; requirementIndex += 1) {
        if (structuredTextAudioBatchStopRef.current) break;
        const requirement = requirements[requirementIndex];
        const physicalKey = String(requirement?.physicalKey || requirement?.coverage?.renderFingerprint || requirement?.renderFingerprint || '');
        const firstPhysicalVisit = physicalKey ? !processedPhysicalKeys.has(physicalKey) : true;
        const forceRegenerate = selectionMode === 'all' && firstPhysicalVisit;
        const generationOptions = {
          batch: true,
          deferBrowserDelivery: true,
          renderProgress: requirementIndex % TEXT_BATCH_STATUS_RENDER_INTERVAL === 0,
          forceRegenerate
        };
        const result = requirement?.representation === TEXT_STRUCTURED_BULK_REPRESENTATIONS.FULL
          ? await generateStructuredTextFullAudioJob(requirement, generationOptions)
          : await generateStructuredTextAudioJob(requirement, generationOptions);
        attempts += 1;
        if (physicalKey) processedPhysicalKeys.add(physicalKey);
        if (result?.status === 'success') {
          if (physicalKey) generatedPhysicalKeys.add(physicalKey);
          successfulLogical += 1;
          if (requirement?.status && successfulByStatus[requirement.status] !== undefined) successfulByStatus[requirement.status] += 1;
        } else if (result?.status === 'reused-rf') {
          if (physicalKey && !generatedPhysicalKeys.has(physicalKey)) reusedPhysicalKeys.add(physicalKey);
          successfulLogical += 1;
          if (requirement?.status && successfulByStatus[requirement.status] !== undefined) successfulByStatus[requirement.status] += 1;
        } else if (result?.status === 'skipped-empty') {
          successfulLogical += 1;
          if (requirement?.status && successfulByStatus[requirement.status] !== undefined) successfulByStatus[requirement.status] += 1;
        } else if (result?.status === 'error') {
          failedJobs.push({ ...requirement, error: result?.error || 'Generation failed.' });
        }
        if (result?.status === 'cancelled' && structuredTextAudioBatchStopRef.current) break;

        if ((requirementIndex + 1) % TEXT_BATCH_RUNTIME_FLUSH_INTERVAL === 0) {
          flushStructuredTextPendingRuntimeEntries();
          flushStructuredTextPendingAudioVariants();
        }
        const processed = Math.min(allRequirements.length, excludedCount + attempts);
        const readyEstimate = estimateReady();
        const telemetryPatch = {
          status: structuredTextAudioBatchStopRef.current ? 'cancelling' : 'running',
          total: allRequirements.length,
          logicalRequirements: allRequirements.length,
          uniquePhysicalRequirements: physicalWork.uniquePhysicalRequirements,
          selectedLogicalRequirements: requirements.length,
          selectedUniquePhysicalRequirements: selectedPhysicalWork.uniquePhysicalRequirements,
          selectionMode,
          processed,
          generated: generatedPhysicalKeys.size,
          generatedPhysical: generatedPhysicalKeys.size,
          reusedPhysical: reusedPhysicalKeys.size,
          skippedReady,
          skippedStale,
          failed: failedJobs.length,
          remaining: Math.max(0, requirements.length - attempts),
          readyEstimate,
          missingEstimate: estimateMissing(),
          staleEstimate: estimateStale(),
          currentSegmentId: requirement.segmentId || null,
          currentBlockId: requirement.blockId || null,
          currentChannel: requirement.channel,
          currentVoiceId: requirement.voiceId || requirement.downloadVoiceId || null,
          currentRepresentation: requirement.representation || 'split',
          reconciled: false
        };
        const isCheckpoint = (requirementIndex + 1) % TEXT_BATCH_STATUS_RENDER_INTERVAL === 0
          || requirementIndex + 1 === requirements.length
          || Boolean(structuredTextAudioBatchStopRef.current);
        publishTextStructuredBatchTelemetryThrottled(telemetryPatch, {
          minIntervalMs: 80,
          force: requirementIndex === 0 || isCheckpoint
        });
        if (isCheckpoint) {
          flushStructuredTextStagingSummary();
          setStructuredTextAudioGenerationState(prev => ({
            ...prev,
            completed: processed, processed, generated: generatedPhysicalKeys.size, generatedPhysical: generatedPhysicalKeys.size,
            reusedPhysical: reusedPhysicalKeys.size, skippedReady, skippedStale, failed: failedJobs.length, remaining: telemetryPatch.remaining,
            readyEstimate, missingEstimate: telemetryPatch.missingEstimate, staleEstimate: telemetryPatch.staleEstimate, failedJobs: [...failedJobs]
          }));
        }
        if (!structuredTextAudioBatchStopRef.current) await new Promise(resolve => setTimeout(resolve, 250));
      }

      flushStructuredTextPendingRuntimeEntries();
      flushStructuredTextPendingAudioVariants();
      flushStructuredTextStagingSummary();
      const stopped = structuredTextAudioBatchStopRef.current;
      const status = stopped ? 'cancelled' : failedJobs.length ? 'completed-with-errors' : 'completed';
      const processed = Math.min(allRequirements.length, excludedCount + attempts);
      const readyEstimate = estimateReady();
      const finalState = {
        running: false, completed: processed, total: allRequirements.length, current: null, failedJobs, lastStatus: status,
        processed, generated: generatedPhysicalKeys.size, generatedPhysical: generatedPhysicalKeys.size, reusedPhysical: reusedPhysicalKeys.size,
        skippedReady, skippedStale, failed: failedJobs.length, remaining: Math.max(0, requirements.length - attempts),
        readyEstimate, missingEstimate: estimateMissing(), staleEstimate: estimateStale(), sessionId,
        logicalRequirements: allRequirements.length, uniquePhysicalRequirements: physicalWork.uniquePhysicalRequirements,
        selectedLogicalRequirements: requirements.length, selectedUniquePhysicalRequirements: selectedPhysicalWork.uniquePhysicalRequirements, selectionMode
      };
      setStructuredTextAudioGenerationState(finalState);
      publishTextStructuredBatchTelemetry({
        status, total: allRequirements.length, logicalRequirements: allRequirements.length, uniquePhysicalRequirements: physicalWork.uniquePhysicalRequirements,
        selectedLogicalRequirements: requirements.length, selectedUniquePhysicalRequirements: selectedPhysicalWork.uniquePhysicalRequirements, selectionMode,
        processed, generated: generatedPhysicalKeys.size, generatedPhysical: generatedPhysicalKeys.size, reusedPhysical: reusedPhysicalKeys.size,
        skippedReady, skippedStale, failed: failedJobs.length, remaining: finalState.remaining, readyEstimate,
        missingEstimate: finalState.missingEstimate, staleEstimate: finalState.staleEstimate,
        currentSegmentId: null, currentBlockId: null, currentChannel: null, currentVoiceId: null, currentRepresentation: null, reconciled: true
      });
      addLog('Text Generate', `Bulk ${status}: ${requirements.length} selected / ${allRequirements.length} logical • ${selectedPhysicalWork.uniquePhysicalRequirements} selected unique physical • generated ${generatedPhysicalKeys.size} • reused ${reusedPhysicalKeys.size} • Ready skipped ${skippedReady} • Stale skipped ${skippedStale} • failed ${failedJobs.length}.${structuredTextAudioGenerationPreferences.bulkAutoExport ? ' Auto Export preflight follows after durable Staging reconciliation.' : ' Auto Export OFF; output remains in Staging.'}`);
      if (!stopped && failedJobs.length === 0 && structuredTextAudioGenerationPreferences.bulkAutoExport) {
        setStructuredTextPendingAutoExport({ sessionId, format: structuredTextAudioGenerationPreferences.bulkExportFormat || TEXT_STRUCTURED_BULK_EXPORT_FORMATS.PORTABLE_ZIP });
      }
      return {
        status,
        completed: processed,
        total: allRequirements.length,
        logicalRequirements: allRequirements.length,
        uniquePhysicalRequirements: physicalWork.uniquePhysicalRequirements,
        selectedLogicalRequirements: requirements.length,
        selectedUniquePhysicalRequirements: selectedPhysicalWork.uniquePhysicalRequirements,
        generatedPhysical: generatedPhysicalKeys.size,
        reusedPhysical: reusedPhysicalKeys.size,
        skippedReady,
        skippedStale,
        failedJobs
      };
    } finally {
      flushStructuredTextPendingRuntimeEntries();
      flushStructuredTextPendingAudioVariants();
      flushStructuredTextStagingSummary();
      structuredTextAudioBatchStopRef.current = false;
      structuredTextAudioGenerationAbortRef.current = null;
    }
  }, [bookQaMode, structuredTextAudioGenerationState.running, resolveLiveStructuredTextBatchContext, structuredTextAudioGenerationPreferences, edgeVoices, forceStopAll, generateStructuredTextAudioJob, generateStructuredTextFullAudioJob, flushStructuredTextPendingRuntimeEntries, flushStructuredTextPendingAudioVariants, flushStructuredTextStagingSummary, addLog]);

  const handleStructuredTextCancelGeneration = useCallback(() => {
    structuredTextAudioBatchStopRef.current = true;
    try { structuredTextAudioGenerationAbortRef.current?.abort(); } catch {}
    setStructuredTextAudioGenerationState(prev => ({ ...prev, lastStatus: 'cancelling' }));
    publishTextStructuredBatchTelemetry({ status: 'cancelling', reconciled: false });
  }, []);

  const handleStructuredTextRetryFailedGeneration = useCallback(() => {
    const jobs = structuredTextAudioGenerationState.failedJobs || [];
    if (!jobs.length) return null;
    return runStructuredTextAudioGenerationBatch(jobs);
  }, [structuredTextAudioGenerationState.failedJobs, runStructuredTextAudioGenerationBatch]);

  const resolveStructuredTextBlockChannelPlaybackPlan = ({ block, fullBlock = null, channel, allowFullArtifact = true, segmentIds = null,
    representationMode = textStructuredPreferences.playbackRepresentationMode } = {}) => {
    const targetBlock = fullBlock || block;
    const normalizedChannel = channel === 'meaning' ? 'meaning' : 'text';
    const firstSegment = (block?.segments || []).find(segment => String(normalizedChannel === 'meaning' ? segment?.meaning : segment?.text || '').trim()) || block?.segments?.[0] || null;
    const profileSegment = representationMode === 'full' && targetBlock?.blockType === 'paragraph' ? null : firstSegment;
    const owner = bookQaMode ? projectBookBodyAudioDocument(activeTextDocumentTree, targetBlock?.blockType) : activeTextDocumentTree;
    const generatedVoice = resolveTextStructuredEffectiveDownloadVoice({
      documentTree: owner,
      block: targetBlock,
      segment: profileSegment,
      channel: normalizedChannel,
      preferences: structuredTextDownloadResolutionPreferences
    });
    const customLocalVoiceId = textStructuredPreferences.audioSourceMode === TEXT_STRUCTURED_AUDIO_SOURCE_MODES.CUSTOM_LOCAL
      ? resolveTextStructuredEffectiveCustomLocalVoice({
          documentTree: owner,
          block: targetBlock,
          segment: profileSegment,
          channel: normalizedChannel,
          conversationSpeakers: structuredTextConversationSpeakers
        })
      : null;
    const plan = buildTextStructuredBlockRuntimePlaybackPlan({
      documentTree: owner,
      block: targetBlock,
      channel: normalizedChannel,
      segmentIds,
      representationMode,
      audioVariants: bookQaMode ? [] : textLibrarySnapshot?.audioVariants || [],
      runtimeAudioUrls: bookQaMode ? {} : structuredTextAudioRuntimeUrls,
      runtimeFullAudio: bookQaMode ? {} : structuredTextFullAudioRuntimeUrls,
      fallbackVoiceId: generatedVoice.voiceId,
      fallbackEngine: 'edge',
      fallbackRate: structuredTextAudioGenerationPreferences.edgeRate,
      fallbackPitch: structuredTextAudioGenerationPreferences.edgePitch,
      language: normalizedChannel === 'meaning' ? activeTextDocumentTree?.meaningLanguage : activeTextDocumentTree?.textLanguage,
      globalPlaybackOrder: structuredTextGlobalAudioPlaybackOrder,
      audioSourceMode: textStructuredPreferences.audioSourceMode,
      customLocalVoiceId,
      globalTtsOnly: textStructuredPreferences.audioSourceMode === TEXT_STRUCTURED_AUDIO_SOURCE_MODES.TTS_ONLY,
      allowFullArtifact
    });
    if (!bookQaConnection?.audio || representationMode !== 'full' || !allowFullArtifact) return plan;
    const token = playbackSessionRef.current;
    const preset = playbackContextRef.current?.book?.preset;
    const bookReadStamp = preset ? preset.snapshot : getBookPlaybackReadStamp();
    if (!bookReadStamp && !packageContext) return plan;
    return prepareBookFullPlayback({
      audio: bookQaConnection.audio, snapshot: bookReadStamp, document: activeTextDocumentTree, block: targetBlock, channel: normalizedChannel,
      options: bookRuntimeOptions(normalizedChannel, true), fallback: plan,
      hasExplicitOverride: segment => readBookPresetOverride(preset?.overrides, {
        block: targetBlock, segment, channel: normalizedChannel, representation: 'split'
      })?.explicit === true,
      stillCurrent: () => isCurrentBookPlayback(token)
    });
  };

  const getBookPlaybackReadStamp = onError => {
    try { return bookQaConnection.audio.getPlaybackReadStamp(); }
    catch (error) { onError?.(error); return null; }
  };

  const prepareBookSplitStep = (item, channel, givenBlock, onUnavailable) => {
    if (packageContext) return null;
    const block = givenBlock || activeTextDocumentTree.blocks.find(candidate => candidate.id === item?.blockId);
    const segment = block?.segments.find(candidate => candidate.id === (item?.segmentId || item?.id));
    const snapshot = getBookPlaybackReadStamp();
    if (!segment || !snapshot || bookBodyUsesBrowserOnly(block)) return null;
    return findBookBodyRuntime(bookQaConnection.audio, snapshot,
      getBookSplitPlaybackRequests(activeTextDocumentTree, block, segment, channel, bookRuntimeOptions(channel)), onUnavailable);
  };

  const bindStructuredRuntime = (target, token, prepareFollowing, fallbackReason, onStart) => {
    if (!bookQaMode) return bindNowPlayingRuntime(nowPlayingRefs, target, token);
    let started = false;
    const publish = bindNowPlayingRuntime(nowPlayingRefs, target, token, owner => {
      if (started) return;
      started = true;
      onStart?.();
      owner.acceptStarted?.();
      prepareFollowing?.();
    });
    return publish && (runtime => publish(runtime && fallbackReason ? { ...runtime, fallbackReason } : runtime));
  };

  const playStructuredRecording = async options => {
    const token = playbackSessionRef.current;
    const lease = options.acquire?.();
    if (options.acquire && !lease) return { status: 'stale' };
    const result = await executeStructuredTextRuntimeAudioPlaybackService({
      ...options,
      pauseStateRef,
      url: lease?.url ?? options.url,
      onInterrupted: bookQaMode ? () => pausePlayback() : null
    }).finally(() => lease?.release());
    if (result.status === 'error') noteBookPlaybackIssue(token, playbackContextRef.current?.book?.attempt?.step.channel, 'media-error', true);
    return result;
  };

  const playBookFullUnitStep = async (step, { signal, isCurrent, prepareFollowing }) => {
    const playbackSessionId = playbackSessionRef.current;
    const preset = playbackContextRef.current?.book?.preset;
    if (preset && preset.snapshot !== getBookPlaybackReadStamp()) return { status: 'fallback' };
    if (preset && step.unit.segments.some(segment => segment[step.channel]?.trim() && readBookPresetOverride(preset.overrides, {
      block: step.block, segment, channel: step.channel, representation: 'split'
    })?.explicit)) return { status: 'fallback' };
    const prepared = await bookQaConnection.audio.prepareFullUnit({
      target: { workspaceId: activeTextDocumentTree.id, workspaceUid: activeTextDocumentTree.uid,
        cardId: step.block.id, cardUid: step.block.uid, unitId: step.unit.id, unitUid: step.unit.uid },
      channel: step.channel, options: bookRuntimeOptions(step.channel, true), signal,
      isCurrent
    });
    if (!isCurrent() || prepared.status === 'discarded') return { status: 'discarded' };
    if (prepared.status !== 'ready') return { status: 'fallback' };
    await waitWhilePaused();
    const canStart = () => isCurrent() && prepared.isCurrent();
    const lease = canStart() && prepared.acquire();
    if (!lease) return { status: 'discarded' };
    try {
      const result = await playStructuredRecording({
        verifyStart: prepared.verify, url: lease.url, currentAudioObjRef, playbackResolveRef, stopSignalRef, playbackSessionRef,
        waitWhilePaused, playbackRate: prepared.rate, continuous: true, canStart,
        onNowPlaying: bindStructuredRuntime({ cardId: step.cardId, unitId: step.unitId, channel: step.channel,
          representation: 'full-unit' }, playbackSessionId, prepareFollowing),
        sourceEvidence: { source: 'unit-composition', profiles: prepared.profiles,
          provider: null, voice: prepared.profiles.length === 1 ? prepared.profiles[0].voiceId : null },
        addLog, label: 'Verified Full Unit'
      });
      if (result.status === 'played') return result;
      return { status: result.status === 'error' && canStart() ? 'fallback' : 'discarded' };
    } finally { lease.release(); }
  };

  const speakStructuredTextBrowserTts = async ({
    textToRead,
    voiceState,
    channel,
    blockId = null,
    segmentId = null,
    representation = null,
    item = null,
    speaker = null,
    documentId = null,
    playbackSessionId = null,
    heading = null,
    rateOverride = null,
    pitchOverride = 1,
    prepareFollowing = null,
    canStart = null,
    resolveVoice = null,
    allowNativeDefault = false,
    onSpeechError = null,
    onSpeechStart = null
  }) => {
    const resolvedDocumentId = documentId || activeTextDocumentTree?.id || item?.documentId || null;
    const resolvedSessionId = playbackSessionId ?? playbackSessionRef.current;
    if (playbackSessionId !== null && playbackSessionId !== undefined && (stopSignalRef.current || playbackSessionRef.current !== playbackSessionId)) {
      return Promise.resolve();
    }
    const normalizedChannel = channel === 'meaning' ? 'meaning' : 'text';
    const speechSupported = isBrowserTtsSpeechSupported({ synth });
    let pitch = pitchOverride;
    if (ordinaryBookPlayback && speechSupported) {
      const block = activeTextDocumentTree.blocks.find(value => value.id === blockId);
      const segment = block?.segments.find(value => value.id === segmentId);
      const precision = heading ? 'heading' : representation === 'full' ? 'full' : 'split';
      const readVoice = (inventory, loaded) =>
        resolveBookOrdinaryLive(ordinaryBookPlayback, activeTextDocumentTree, block, segment, normalizedChannel, precision, inventory, loaded);
      let choice = readVoice(readBrowserVoices(synth), false);
      if (choice.status === 'checking') {
        const book = playbackContextRef.current?.book;
        if (book) {
          book.voiceInventoryWait ??= waitForBrowserVoices(synth, { signal: book.cancel.signal });
          const initial = await book.voiceInventoryWait;
          const current = readBrowserVoices(synth);
          choice = readVoice(current.length ? current : initial, true);
        }
      }
      if (!isCurrentBookPlayback(resolvedSessionId) || canStart?.() === false) return;
      if (!choice.voice) {
        const reason = choice.status === 'unassigned'
          ? (ordinaryBookPlayback.system === 'local' ? 'missing' : 'policy-skip')
          : choice.status === 'ambiguous' ? 'ambiguous' : 'voice-unavailable';
        noteBookPlaybackIssue(resolvedSessionId, normalizedChannel, reason);
        return;
      }
      voiceState = { ttsVoice: choice.voice, requestedVoiceId: choice.identity.name };
      resolveVoice = () => readVoice(readBrowserVoices(synth), true).voice;
      rateOverride = choice.rate ?? packagePlayback?.ordinary?.browser.speed?.[normalizedChannel]
        ?? resolveTextStructuredPlaybackRate(textStructuredPreferences, normalizedChannel);
      pitch = choice.pitch ?? 1;
    }
    const targetVoice = voiceState?.ttsVoice || null;
    const targetVoiceId = voiceState?.requestedVoiceId || null;
    const statusBase = {
      channel: normalizedChannel,
      ...(representation ? { representation } : {}),
      blockId,
      segmentId,
      requestedVoice: targetVoiceId || null,
      requestedSourceLabel: voiceState?.requestedSourceLabel || null,
      ...(representation !== 'full' ? { syncedToFirstSpeaker: Boolean(voiceState?.syncedToFirstSpeaker) } : {})
    };
    if (!speechSupported) {
      noteBookPlaybackIssue(resolvedSessionId, normalizedChannel, 'speech-unsupported');
      setStructuredTextPlaybackSourceStatus({
        documentId: resolvedDocumentId,
        sessionId: resolvedSessionId,
        ...statusBase,
        source: 'unavailable',
        mode: 'unavailable',
        origin: 'Browser TTS',
        voiceId: targetVoiceId || null,
        effectiveVoice: null,
        effectiveSourceLabel: 'Browser TTS unavailable',
        fallbackUsed: Boolean(voiceState?.fallbackUsed),
        fallbackReason: voiceState?.fallbackReason || 'Browser SpeechSynthesis API is not available on this device.',
        updatedAt: Date.now()
      });
      addLog('Warn', `${representation === 'full' ? 'Full Text' : 'Text Player'}: ${normalizedChannel === 'meaning' ? 'Meaning/ID' : 'Text/EN'} Browser TTS API is unavailable; skipped.`);
      return Promise.resolve();
    }
    const usingNativeDefault = !targetVoice;
    const fallbackUsed = Boolean(voiceState?.fallbackUsed || (usingNativeDefault && targetVoiceId));
    const effectiveVoiceName = targetVoice?.name || null;
    if (targetVoiceId && targetVoice?.name !== targetVoiceId && speaker) {
      addLog('Warn', `Text Player: speaker ${speaker} requested ${targetVoiceId}, unavailable in Browser TTS; using ${effectiveVoiceName || 'Browser system default'} fallback.`);
    }
    const sourceStatus = {
      documentId: resolvedDocumentId,
      sessionId: resolvedSessionId,
      ...statusBase,
      source: 'tts',
      mode: 'tts',
      origin: 'Browser TTS',
      voiceId: effectiveVoiceName,
      effectiveVoice: effectiveVoiceName,
      effectiveSourceLabel: usingNativeDefault ? 'Browser system default' : (voiceState?.effectiveSourceLabel || null),
      fallbackUsed,
      fallbackReason: voiceState?.fallbackReason || (usingNativeDefault && targetVoiceId
        ? `Requested browser voice "${targetVoiceId}" is unavailable on this device; using Browser system default.`
        : null),
      updatedAt: Date.now()
    };
    if (!resolveVoice) setStructuredTextPlaybackSourceStatus(sourceStatus);
    const publishRuntime = bindStructuredRuntime({
      cardId: blockId, segmentId, channel: normalizedChannel,
      representation: representation ?? (heading ? 'heading' : segmentId ? 'split' : 'full'), ...(heading ? { heading } : {})
    }, resolvedSessionId, prepareFollowing, voiceState?.fallbackReason, onSpeechStart);
    return executeBrowserTtsPlaybackService({
      textToRead: textToRead || '',
      overrideVoice: targetVoice,
      selectedVoiceRef: { current: targetVoice },
      stopSignalRef,
      playbackSessionRef,
      pauseStateRef,
      synth,
      currentUtteranceRef,
      ttsReplayRef,
      playbackResolveRef,
      rateRef: null,
      rate: rateOverride ?? resolveStructuredTextItemPlaybackRate(item, normalizedChannel),
      pitch,
      continuous: bookQaMode,
      canStart: bookQaMode ? () => isCurrentBookPlayback(resolvedSessionId) && (canStart?.() ?? true) : canStart,
      resolveVoice,
      allowNativeDefault,
      language: bookQaMode ? (normalizedChannel === 'meaning' ? activeTextDocumentTree?.meaningLanguage : activeTextDocumentTree?.textLanguage) : null,
      onError: bookQaMode ? error => {
        const reason = error === 'voice-unavailable' ? error
          : ['speech-start-timeout', 'speech-terminal-timeout'].includes(error) ? 'speech-timeout' : 'speech-error';
        noteBookPlaybackIssue(resolvedSessionId, normalizedChannel, reason, reason !== 'voice-unavailable');
        onSpeechError?.(error);
        addLog('Warn', `Browser TTS could not play: ${error}. Check available system voices or use verified recordings.`);
      } : null,
      onNowPlaying: resolveVoice ? runtime => {
        if (runtime && canStart?.()) setStructuredTextPlaybackSourceStatus({ ...sourceStatus, voiceId: runtime.voice, effectiveVoice: runtime.voice });
        publishRuntime?.(runtime);
      } : publishRuntime
    });
  };

  const playPackageSlot = async ({ block, segment, heading, channel, content, playbackSessionId, prepareFollowing, isPlaybackCurrent,
    representation = heading ? 'heading' : 'split' }) => {
    const document = activeTextDocumentTree;
    const options = bookBodyOptionsForChannel(channel, true);
    const slot = resolveBookPackageSlot(document, block, segment, channel, representation, options);
    const current = () => isCurrentBookPlayback(playbackSessionId) && (!isPlaybackCurrent || isPlaybackCurrent());
    if (!current()) return;
    const note = reason => noteBookPlaybackIssue(playbackSessionId, channel, reason);
    if (!slot) { note('stale'); return; }
    const book = playbackContextRef.current?.book;
    const target = { cardId: block?.id ?? null, segmentId: segment?.id ?? null, channel,
      representation, ...(heading ? { heading } : {}) };
    const requests = heading ? planBookAtomicPlayback(document, block, heading.slot, channel, options)
      : representation === 'full' ? getBookFullPlaybackRequests(document, block, channel, options)
        : getBookSplitPlaybackRequests(document, block, segment, channel, options);
    const overrideKey = slot.versioned && bookPresetSlotKey({ block, segment, channel, representation });
    const override = slot.versioned && readBookPresetOverride(book.preset?.overrides, {
      block, segment, channel, representation, headingSlot: heading?.slot
    });
    if (override && !override.explicit) book.preset.usedOverrides.add(overrideKey);
    const expireOverride = () => {
      if (override && !override.explicit) bookQaConnection.presetPlayback.clearOverride(packageContext, overrideKey, override);
    };
    const playLocal = async candidates => {
      for (const request of candidates) {
        if (!current()) return false;
        const stamp = slot.versioned ? book.preset?.snapshot
          : getBookPlaybackReadStamp(error => note(error.code === 'AUDIO_BUSY' ? 'busy' : 'reconciliation-required'));
        if (!stamp) return false;
        const recorded = await findBookBodyRuntime(bookQaConnection.audio, stamp, [request], result => {
          // A different-profile recording is not an eligible alternative.
          if (!['missing', 'other-profile'].includes(result.status)) note(result.status);
        });
        if (!recorded || !current()) continue;
        const result = await playStructuredRecording({
          acquire: recorded.runtime.acquire, verifyStart: recorded.runtime.verify, url: recorded.runtime.url, currentAudioObjRef, playbackResolveRef, stopSignalRef, playbackSessionRef, waitWhilePaused,
          playbackRate: slot.rate, continuous: true,
          canStart: () => current() && canStartVerifiedBookAudio(getBookPlaybackReadStamp(), request, recorded.runtime),
          onNowPlaying: bindStructuredRuntime(target, playbackSessionId, prepareFollowing),
          sourceEvidence: { source: 'generated', provider: request.descriptor.engine, voice: request.descriptor.voiceId,
            profiles: [getBookRecordedProfileFromDescriptor(request.descriptor)] },
          addLog, label: 'Book package recording'
        });
        if (result.status === 'played') return true;
      }
      return false;
    };
    const exact = slot.local[0]?.status === 'compatible' ? requests.slice(0, 1) : [];
    if (!slot.versioned && await playLocal(exact)) return;
    const steps = slot.versioned ? bookPresetPlaybackOrder(slot, override) : slot.policy;
    for (const step of steps) {
      if (!current()) return;
      if (step === 'skip') {
        if (steps[0] === 'skip' && !playbackContextRef.current?.book?.attemptIssue) note('policy-skip');
        break;
      }
      if (step === 'recorded') {
        if (await playLocal(exact)) { expireOverride(); return; }
        if (!book.attemptIssue) note('missing');
        continue;
      }
      if (step === 'alternative-local') {
        if (await playLocal(requests.slice(exact.length))) return;
        continue;
      }
      const audition = slot.versioned ? null : getPackageAuditionOptions({ block, segment, channel, heading: Boolean(heading) });
      const language = channel === 'meaning' ? document.meaningLanguage : document.textLanguage;
      if (step === 'override-live' && override?.explicit) book.attemptOverrideUnavailable = true;
      if (!isBrowserTtsSpeechSupported({ synth })) { note('speech-unsupported'); continue; }
      const resolveTts = (inventory, loaded) => slot.versioned
        ? resolveBookPresetSpeech(slot, step, { override, ordinary: book.preset?.ordinary, document, block, segment,
          channel, representation, inventory, loaded })
        : resolveBookPackageTts(slot, step, inventory, { ...audition, language, loaded });
      let tts = resolveTts(readBrowserVoices(synth), false);
      if (tts.status === 'checking') {
        book.voiceInventoryWait ??= waitForBrowserVoices(synth, { signal: book.cancel.signal });
        const initial = await book.voiceInventoryWait;
        await waitWhilePaused();
        if (!current()) return;
        const refreshed = readBrowserVoices(synth);
        const inventory = refreshed.length ? refreshed : initial;
        tts = resolveTts(inventory, true);
        if (!inventory.length && tts.status !== 'available') { note('voice-inventory-timeout'); continue; }
      }
      if (tts.status !== 'available') {
        note(tts.status === 'unavailable' ? 'voice-unavailable' : tts.status);
        continue;
      }
      let failed = false;
      await speakStructuredTextBrowserTts({
        textToRead: content, voiceState: { ttsVoice: tts.voice, requestedVoiceId: tts.voice?.name,
        ...(slot.versioned && step !== 'live' ? { fallbackUsed: true, fallbackReason: tts.origin ?? step } : {}) }, channel, representation,
        blockId: target.cardId, segmentId: target.segmentId, heading, documentId: document.id, playbackSessionId,
        rateOverride: tts.rate, pitchOverride: tts.pitch, prepareFollowing, canStart: current,
        resolveVoice: () => resolveTts(readBrowserVoices(synth), true).voice,
        allowNativeDefault: tts.usesNativeDefault, onSpeechError: () => {
          failed = true;
          if (step === 'override-live' && override?.explicit) book.attemptOverrideUnavailable = true;
        },
        ...(step === 'override-live' && override?.explicit ? { onSpeechStart: () => { book.attemptOverrideUnavailable = false; } } : {})
      });
      if (!failed) { if (step === 'live') expireOverride(); return; }
    }
    if (current()) {
      setStructuredTextPlaybackSourceStatus({
        documentId: document.id, sessionId: playbackSessionId, channel, blockId: target.cardId, segmentId: target.segmentId,
        source: 'unavailable', mode: 'unavailable', effectiveSourceLabel: 'No permitted audio available', updatedAt: Date.now()
      });
    }
  };

  const playBookHeadingStep = async (heading, playbackSessionId, prepareFollowing = null) => {
    const document = activeTextDocumentTree;
    const block = document.blocks.find(item => item.id === heading.blockId);
    const { channel, content, slot } = heading;
    if (packageContext) return playPackageSlot({ block, heading, channel, content, playbackSessionId, prepareFollowing });
    const current = () => isCurrentBookPlayback(playbackSessionId);
    const options = bookRuntimeOptions(channel);
    const recorded = await findBookBodyRuntime(bookQaConnection.audio, textLibrarySnapshot,
      planBookAtomicPlayback(document, block, slot, channel, options),
      result => noteBookPlaybackIssue(playbackSessionId, channel, result.status));
    if (!current()) return;
    await waitWhilePaused();
    if (!current()) return;
    if (recorded) {
      const { voiceId, engine } = recorded.request.descriptor;
      const result = await playStructuredRecording({
        acquire: recorded.runtime.acquire, verifyStart: recorded.runtime.verify, url: recorded.runtime.url, currentAudioObjRef, playbackResolveRef, stopSignalRef, playbackSessionRef, waitWhilePaused,
        playbackRate: resolveBookOrdinaryListeningRate(document, block, null, channel, 'heading', options),
        continuous: true,
        canStart: () => current() && canStartVerifiedBookAudio(getBookPlaybackReadStamp(), recorded.request, recorded.runtime),
        onNowPlaying: bindStructuredRuntime({ heading, cardId: heading.blockId, channel, representation: 'heading' }, playbackSessionId, prepareFollowing),
        sourceEvidence: { source: 'generated', provider: engine, voice: voiceId },
        addLog, label: heading.id
      });
      if (result.status === 'played' || !current()) return;
    }
    return speakStructuredTextBrowserTts({
      textToRead: content, voiceState: resolveStructuredTextChannelVoiceState(null, channel, { atomic: true }),
      channel, blockId: heading.blockId, documentId: document.id, playbackSessionId,
      representation: 'heading', heading, rateOverride: options.globalRate, prepareFollowing
    });
  };

  const playStructuredTextFullStep = async (step, block, item, { onFallbackStep, prepareFollowing, returnFallback } = {}) => {
    const normalizedChannel = step?.channel === 'meaning' ? 'meaning' : 'text';
    const playbackSessionId = playbackSessionRef.current;
    const playbackStillCurrent = () => isCurrentBookPlayback(playbackSessionId);
    const resolvedDocumentId = activeTextDocumentTree?.id || block?.documentId || item?.documentId || null;
    const firstSegmentItem = item || {
      documentId: resolvedDocumentId,
      blockId: block?.id || null,
      segmentId: block?.segments?.[0]?.id || null,
      id: block?.segments?.[0]?.id || null,
      blockType: block?.blockType,
      speaker: block?.segments?.[0]?.speaker || null
    };
    if (step?.presetFull && packageContext) {
      const book = playbackContextRef.current?.book;
      await playPackageSlot({ block, channel: normalizedChannel, content: step.content, playbackSessionId,
        representation: 'full', prepareFollowing });
      // Full and Split use their own preset assignments and source policy. A
      // missing Full path can try Split without altering either assignment.
      if (returnFallback && playbackStillCurrent() && book?.cursor !== book?.attempt
        && ['missing', 'policy-skip'].includes(book?.attemptIssue?.reason)) return step.resolveFallback?.();
      return;
    }

    if (step?.type === TEXT_STRUCTURED_RUNTIME_PLAYBACK_STEP_TYPES.FULL_LOCAL) {
      const runtimeFull = step?.runtimeFull || null;
      const runtime = runtimeFull?.runtime || null;
      const bookFullRate = bookQaMode && block ? resolveBookFullCardMediaRate(activeTextDocumentTree, block, normalizedChannel,
        bookRuntimeOptions(normalizedChannel, true)) : null;
      let runtimeUrl = runtime?.url || null;
      if (!bookQaMode && !runtimeUrl && runtime?.stagingBacked && runtime?.stagingId) {
        try { runtimeUrl = await getTextAudioStagingObjectUrl(runtime.stagingId); }
        catch (error) { addLog('Warn', `Full Text staged audio could not be read: ${error?.message || error}. Falling back to Browser TTS.`); }
      }
      if (!bookQaMode && !runtimeUrl && runtime?.zipBacked) {
        try { runtimeUrl = await getTextStructuredAudioZipRuntimeObjectUrl(runtime); }
        catch (error) { addLog('Warn', `Full Text ZIP audio could not be read: ${error?.message || error}. Falling back to Browser TTS.`); }
      }
      // Folder remains compatibility-only until P4 locks it in the normal UI.
      if (!bookQaMode && !runtimeUrl && runtime?.folderBacked) {
        try { runtimeUrl = await getTextStructuredAudioFolderRuntimeObjectUrl(runtime); }
        catch (error) { addLog('Warn', `Full Text legacy Folder audio could not be read: ${error?.message || error}. Falling back to Browser TTS.`); }
      }
      if (!playbackStillCurrent()) return;
      if ((runtimeUrl || runtime?.acquire) && !(bookQaMode && block?.blockType === 'conversation' && bookFullRate === null)) {
        const origin = bookQaMode ? 'Book QA' : runtime?.zipBacked ? 'ZIP' : runtime?.stagingBacked ? 'Staging' : runtime?.folderBacked ? 'Folder (legacy)' : 'Local';
        const localVoiceId = runtimeFull?.profile?.voiceId || runtimeFull?.artifact?.descriptor?.voiceId || null;
        const composed = Array.isArray(runtimeFull?.artifact?.descriptor?.composition);
        setStructuredTextPlaybackSourceStatus({
          documentId: resolvedDocumentId,
          sessionId: playbackSessionId,
          source: 'local',
          mode: 'local',
          origin,
          representation: 'full',
          channel: normalizedChannel,
          blockId: block?.id || null,
          segmentId: null,
          voiceId: localVoiceId,
          effectiveVoice: localVoiceId,
          effectiveSourceLabel: `Local ${bookQaMode && composed ? 'WAV' : 'MP3'} (${origin})`,
          filename: runtime?.filename || runtimeFull?.artifact?.filename || null,
          updatedAt: Date.now()
        });
        const result = await playStructuredRecording({
          acquire: runtime?.acquire, verifyStart: runtime?.verify, url: runtimeUrl,
          currentAudioObjRef,
          playbackResolveRef,
          stopSignalRef,
          playbackSessionRef,
          waitWhilePaused,
          playbackRate: bookFullRate ?? runtimeFull?.rate ?? resolveStructuredTextItemPlaybackRate(firstSegmentItem, normalizedChannel),
          continuous: bookQaMode,
          canStart: bookQaMode ? () => isCurrentBookPlayback(playbackSessionId)
            && canStartVerifiedBookAudio(getBookPlaybackReadStamp(), runtimeFull.request, runtime) : null,
          onNowPlaying: bindStructuredRuntime({
            cardId: block?.id, channel: normalizedChannel, representation: 'full'
          }, playbackSessionId, prepareFollowing),
          sourceEvidence: {
            source: 'full-artifact',
            provider: composed ? null : runtimeFull?.profile?.engine || null,
            voice: composed ? null : localVoiceId,
            ...(runtimeFull?.profiles ? { profiles: runtimeFull.profiles } : {})
          },
          addLog,
          label: `Full Text ${block?.id || 'card'}/${normalizedChannel}`
        });
        if (result.status === 'played' || result.status === 'stopped' || stopSignalRef.current) return;
      }
    }

    if (!playbackStillCurrent()) return;
    if (bookQaMode && step.resolveFallback) {
      const fallbacks = await step.resolveFallback();
      if (returnFallback) return fallbacks;
      for (const fallback of fallbacks) {
        if (!playbackStillCurrent()) return;
        if (!fallback.segmentId) {
          await playStructuredTextFullStep(fallback, block, item, { prepareFollowing });
          continue;
        }
        const segment = block.segments.find(row => row.id === fallback.segmentId);
        if (!segment) continue;
        onFallbackStep?.(segment.id);
        await playStructuredTextChannel(fallback.content, { ...segment, blockType: block.blockType }, normalizedChannel, {
          block, representationMode: 'full', ignoreSegmentOverride: fallback.ignoreSegmentVoiceOverride !== false, step: fallback, prepareFollowing
        });
      }
      return;
    }
    if (packageContext && block) {
      const fallbacks = block.segments.filter(segment => segment[normalizedChannel]?.trim()).map(segment => ({
        type: 'split-tts', segmentId: segment.id, content: segment[normalizedChannel], channel: normalizedChannel
      }));
      if (returnFallback) return fallbacks;
      for (const fallback of fallbacks) {
        if (!playbackStillCurrent()) return;
        const segment = block.segments.find(item => item.id === fallback.segmentId);
        await playPackageSlot({ block, segment, channel: normalizedChannel, content: fallback.content, playbackSessionId, prepareFollowing });
      }
      return;
    }
    const voiceState = resolveStructuredTextChannelVoiceState(firstSegmentItem, normalizedChannel, {
      representationMode: TEXT_STRUCTURED_PLAYBACK_REPRESENTATION_MODES.FULL,
      ignoreSegmentOverride: true,
      block
    });
    return speakStructuredTextBrowserTts({
      textToRead: step?.content || '',
      voiceState,
      channel: normalizedChannel,
      blockId: block?.id || null,
      segmentId: null,
      representation: 'full',
      item: firstSegmentItem,
      documentId: resolvedDocumentId,
      playbackSessionId,
      prepareFollowing
    });
  };

  const playStructuredTextChannel = async (textToRead, item, channel, options = {}) => {
    const voiceState = resolveStructuredTextChannelVoiceState(item, channel, options);
    const targetVoiceId = voiceState.requestedVoiceId;
    const playbackSessionId = playbackSessionRef.current;
    const playbackStillCurrent = () => isCurrentBookPlayback(playbackSessionId) && (!options.isPlaybackCurrent || options.isPlaybackCurrent());
    if (!playbackStillCurrent()) return;
    const block = options?.block || (activeTextDocumentTree?.blocks || []).find(candidate => candidate.id === item?.blockId) || null;
    const resolvedDocumentId = activeTextDocumentTree?.id || block?.documentId || item?.documentId || null;
    const segment = (block?.segments || []).find(candidate => candidate.id === (item?.segmentId || item?.id)) || item;
    if (packageContext && block) return playPackageSlot({ block, segment, channel, content: textToRead, playbackSessionId,
      prepareFollowing: options.prepareFollowing, isPlaybackCurrent: options.isPlaybackCurrent });
    if (!bookBodyUsesBrowserOnly(block)) {
      const generatedVoice = resolveTextStructuredEffectiveDownloadVoice({
        documentTree: activeTextDocumentTree,
        block,
        segment,
        channel,
        preferences: structuredTextDownloadResolutionPreferences
      });
      const playbackOrder = resolveTextStructuredEffectivePlaybackOrder({
        documentTree: activeTextDocumentTree,
        block,
        channel,
        globalProfiles: structuredTextGlobalAudioPlaybackOrder?.channels?.[channel === 'meaning' ? 'meaning' : 'text'] || [],
        fallbackProfiles: [{
          engine: 'edge',
          voiceId: generatedVoice.voiceId,
          rate: structuredTextAudioGenerationPreferences.edgeRate,
          pitch: structuredTextAudioGenerationPreferences.edgePitch
        }]
      });
      const normalizedChannel = channel === 'meaning' ? 'meaning' : 'text';
      const customLocalVoiceId = textStructuredPreferences.audioSourceMode === TEXT_STRUCTURED_AUDIO_SOURCE_MODES.CUSTOM_LOCAL
        ? resolveTextStructuredEffectiveCustomLocalVoice({
            documentTree: activeTextDocumentTree,
            block,
            segment,
            channel: normalizedChannel,
            conversationSpeakers: structuredTextConversationSpeakers
          })
        : null;
      const localAllowed = textStructuredPreferences.audioSourceMode !== TEXT_STRUCTURED_AUDIO_SOURCE_MODES.CUSTOM_LOCAL || Boolean(customLocalVoiceId);
      let bookRuntime = null;
      if (bookQaConnection?.audio && block) {
        const step = options.step;
        bookRuntime = options.preparedRuntime !== undefined ? options.preparedRuntime
          : step?.bookReadStamp && step.bookReadStamp === getBookPlaybackReadStamp() ? step.bookRuntime
            : await prepareBookSplitStep(item, normalizedChannel, block,
              result => noteBookPlaybackIssue(playbackSessionId, normalizedChannel, result.status));
      }
      const runtimeAudio = bookQaMode ? (bookRuntime ? {
        url: bookRuntime.runtime.url, runtime: bookRuntime.runtime,
        variant: { id: bookRuntime.runtime.variantId, source: 'generated', ...bookRuntime.request.descriptor }
      } : null) : localAllowed ? resolveTextStructuredRuntimeAudio({
        audioVariants: textLibrarySnapshot?.audioVariants || [],
        runtimeAudioUrls: structuredTextAudioRuntimeUrls,
        segmentId: item?.segmentId || item?.id,
        channel,
        requestedVoiceId: customLocalVoiceId || targetVoiceId,
        preferredGeneratedVoiceId: textStructuredPreferences.audioSourceMode === TEXT_STRUCTURED_AUDIO_SOURCE_MODES.CUSTOM_LOCAL ? customLocalVoiceId : generatedVoice.voiceId,
        preferredGeneratedEngine: 'edge',
        preferredGeneratedProfiles: textStructuredPreferences.audioSourceMode === TEXT_STRUCTURED_AUDIO_SOURCE_MODES.CUSTOM_LOCAL ? [] : playbackOrder.profiles,
        strictProfileOrder: textStructuredPreferences.audioSourceMode !== TEXT_STRUCTURED_AUDIO_SOURCE_MODES.CUSTOM_LOCAL && playbackOrder.explicit,
        allowAnyGenerated: textStructuredPreferences.audioSourceMode === TEXT_STRUCTURED_AUDIO_SOURCE_MODES.LOCAL_FIRST && !playbackOrder.explicit,
        content: textToRead
      }) : null;
      if (runtimeAudio) {
        let runtimeUrl = runtimeAudio.url;
        if (!bookQaMode && !runtimeUrl && runtimeAudio.runtime?.stagingBacked) {
          try {
            runtimeUrl = await getTextAudioStagingObjectUrl(runtimeAudio.runtime.stagingId);
          } catch (error) {
            addLog('Warn', `Text Staging audio ${runtimeAudio.filename || runtimeAudio.variant.id} could not be read: ${error?.message || error}. Falling back to Browser TTS.`);
          }
        }
        if (!bookQaMode && !runtimeUrl && runtimeAudio.runtime?.folderBacked) {
          try {
            runtimeUrl = await getTextStructuredAudioFolderRuntimeObjectUrl(runtimeAudio.runtime);
          } catch (error) {
            addLog('Warn', `Text Folder audio ${runtimeAudio.filename || runtimeAudio.variant.id} could not be read: ${error?.message || error}. Falling back to Browser TTS.`);
          }
        }
        if (!bookQaMode && !runtimeUrl && runtimeAudio.runtime?.zipBacked) {
          try {
            runtimeUrl = await getTextStructuredAudioZipRuntimeObjectUrl(runtimeAudio.runtime);
          } catch (error) {
            addLog('Warn', `Text ZIP audio ${runtimeAudio.filename || runtimeAudio.variant.id} could not be read: ${error?.message || error}. Falling back to Browser TTS.`);
          }
        }
        if (!bookQaMode && !runtimeUrl && runtimeAudio.runtime?.stagingFallbackId) {
          try {
            runtimeUrl = await getTextAudioStagingObjectUrl(runtimeAudio.runtime.stagingFallbackId);
          } catch { /* try the next durable source */ }
        }
        if (!bookQaMode && !runtimeUrl && runtimeAudio.runtime?.zipFallback?.zipBacked) {
          try {
            runtimeUrl = await getTextStructuredAudioZipRuntimeObjectUrl(runtimeAudio.runtime.zipFallback);
          } catch { /* Browser TTS remains the final fallback */ }
        }
        // Session safety: Folder/ZIP/Staging resolution is asynchronous. A newer
        // playback session may have started while the binary was being resolved.
        // Never allow the older session to start audio afterwards.
        if (!playbackStillCurrent()) return;
        if (runtimeUrl || bookRuntime?.runtime.acquire) {
          const localOrigin = bookQaMode ? 'Book QA' : runtimeAudio.runtime?.folderBacked
            ? 'Folder'
            : runtimeAudio.runtime?.zipBacked
              ? 'ZIP'
              : runtimeAudio.runtime?.stagingBacked
                ? 'Staging'
                : runtimeAudio.variant?.source === 'generated'
                  ? 'Generated'
                  : 'Local';
          const localVoiceId = runtimeAudio.variant?.voiceId || customLocalVoiceId || targetVoiceId || null;
          setStructuredTextPlaybackSourceStatus({
            documentId: resolvedDocumentId,
            sessionId: playbackSessionId,
            source: 'local',
            mode: 'local',
            origin: localOrigin,
            channel: normalizedChannel,
            blockId: block?.id || item?.blockId || null,
            segmentId: item?.segmentId || item?.id || null,
            voiceId: localVoiceId,
            effectiveVoice: localVoiceId,
            effectiveSourceLabel: `Local MP3 (${localOrigin})`,
            filename: runtimeAudio.filename || null,
            syncedToFirstSpeaker: Boolean(voiceState.syncedToFirstSpeaker),
            updatedAt: Date.now()
          });
          const result = await playStructuredRecording({
            acquire: bookRuntime?.runtime.acquire, verifyStart: bookRuntime?.runtime.verify, url: runtimeUrl,
            currentAudioObjRef,
            playbackResolveRef,
            stopSignalRef,
            playbackSessionRef,
            waitWhilePaused,
            playbackRate: block && bookQaConnection?.presetAudio && ordinaryBookPlayback?.system === 'local'
              ? resolveBookOrdinaryListeningRate(activeTextDocumentTree, block, block.segments.find(row => row.id === item.segmentId || row.id === item.id),
                normalizedChannel, 'split', { ...bookRuntimeOptions(normalizedChannel), respectConversationSync: Boolean(structuredTextAudioSyncProfile?.rate?.[normalizedChannel]) })
              : resolveStructuredTextItemPlaybackRate(item, channel),
            continuous: bookQaMode,
            canStart: bookRuntime ? () => playbackStillCurrent()
              && canStartVerifiedBookAudio(getBookPlaybackReadStamp(), bookRuntime.request, bookRuntime.runtime) : null,
            onNowPlaying: bindStructuredRuntime({
              cardId: block?.id || item?.blockId,
              segmentId: item?.segmentId || item?.id,
              channel: normalizedChannel, representation: 'split'
            }, playbackSessionId, options.prepareFollowing),
            sourceEvidence: {
              source: runtimeAudio.variant?.source === 'generated' ? 'generated' : 'local-rf',
              provider: runtimeAudio.variant?.engine || null,
              voice: runtimeAudio.variant?.voiceId || null
            },
            addLog,
            label: `Text Player ${runtimeAudio.variant.id}/${channel}`
          });
          if (result.status === 'played' || result.status === 'stopped' || stopSignalRef.current) return;
          // Error falls through to Browser TTS with the same requested voice.
        }
      }
    }

    if (!playbackStillCurrent()) return;
    return speakStructuredTextBrowserTts({
      textToRead,
      voiceState,
      channel,
      blockId: block?.id || item?.blockId || null,
      segmentId: item?.segmentId || item?.id || null,
      item,
      speaker: item?.speaker || null,
      documentId: resolvedDocumentId,
      playbackSessionId,
      prepareFollowing: options.prepareFollowing,
      canStart: options.isPlaybackCurrent
    });
  };

  const readStudyBoxFullOwner = (playing = readNowPlaying()) => {
    const owner = readOwnedPlaybackSession(nowPlayingRefs);
    return bookQaMode && sharedTextReaderActive && textMainReaderPreference.readerMode === 'segment'
      && owner?.book && playing.workspace?.uid === activeTextDocumentTree?.uid && playing.precision === 'card'
      ? `${owner.sessionId}:${playing.card.id}` : null;
  };

  const startStructuredTextPlayback = ({
    startSegmentId = null,
    cursorSegmentId = null,
    blockId = null,
    unitId,
    virtualUnit,
    workspaceId,
    workspaceUid,
    channel,
    cardChannel = null,
    documentChannel = null,
    toggle = false,
    boundary,
    scope = TEXT_STRUCTURED_PLAYBACK_SCOPES.FROM_HERE,
    playbackChannelMode = textStructuredPreferences.playbackChannelMode,
    playbackOrderMode = textStructuredPreferences.playbackOrderMode,
    playbackRepresentationMode = textStructuredPreferences.playbackRepresentationMode,
    repeatMode = textStructuredPreferences.repeatMode,
    repeatCount = null,
    orderedListOverride = null,
    atomicOnly = false,
    retained = null
  } = {}) => {
    if (mode !== 'text' || activeTextEditorModel !== 'structured-v1' || !activeTextDocumentTree) return false;
    const owned = readNowPlaying();
    const fullOwner = readStudyBoxFullOwner(owned);
    const ownedBook = bookQaMode ? readOwnedPlaybackSession(nowPlayingRefs) : null;
    const toggleTarget = ownedBook?.pending && ownedBook.book?.plan.workspaceUid === activeTextDocumentTree.uid
      ? { state: 'waiting', workspace: activeTextDocumentTree, commandTarget: ownedBook.commandTarget } : owned;
    const reject = () => {
      if (bookQaMode) recordBookOutcome({ workspaceUid: activeTextDocumentTree.uid }, { status: 'rejected' });
      return false;
    };
    if (fullOwner && fullOwner !== bookReplacementGrant
      && [TEXT_STRUCTURED_PLAYBACK_SCOPES.SEGMENT, TEXT_STRUCTURED_PLAYBACK_SCOPES.FROM_HERE].includes(scope)) return reject();
    if (toggle && toggleTarget.workspace?.id === activeTextDocumentTree.id && toggleTarget.workspace.uid === activeTextDocumentTree.uid
      && (workspaceId === undefined || workspaceId === toggleTarget.workspace.id)
      && (workspaceUid === undefined || workspaceUid === toggleTarget.workspace.uid)
      && matchesStructuredPlaybackControl(toggleTarget, { scope, boundary, blockId, unitId, virtualUnit, segmentId: startSegmentId, channel, cardChannel, documentChannel })) {
      forceStopAll();
      return true;
    }
    const selectionAtLaunch = bookSelection;
    const bookPreferences = { ...bookPlaybackPreferences, ...bookTimingExtras };
    const bookPlan = bookQaMode ? retained?.plan ?? resolveBookPlaybackIntent({
      documentTree: activeTextDocumentTree, preferences: bookPreferences, interaction: bookInteraction,
      command: { workspaceId, workspaceUid, startSegmentId, blockId, unitId, virtualUnit,
        scope, boundary, channel, cardChannel, documentChannel, playbackChannelMode, atomicOnly }
    }) : null;
    if (bookQaMode && !bookPlan) return reject();
    const standardSettings = bookPlan && !packageContext ? readBookUnitSettingsStamp(bookPlan.workspaceId, false) : null;
    const bookPreset = activeAudioPackage?.recipeVersion === 2 ? (() => {
      const api = bookQaConnection.presetPlayback;
      const explicitAtPlay = api.captureOverrides(packageContext).get(BOOK_EXPLICIT_OVERRIDE);
      let overrides = new Map();
      const usedOverrides = new Set();
      return { snapshot: getBookPlaybackReadStamp(), ordinary: packagePlayback.ordinary, usedOverrides,
        get overrides() { return overrides; },
        async assertStart() {
          await api.assertStart(packageContext);
          if (explicitAtPlay) overrides = new Map([[BOOK_EXPLICIT_OVERRIDE, explicitAtPlay]]);
          else {
            overrides = api.captureOverrides(packageContext);
            overrides.delete(BOOK_EXPLICIT_OVERRIDE);
          }
        },
        expireUsedOverrides() {
          for (const key of usedOverrides) api.clearOverride(packageContext, key, overrides.get(key));
        }
      };
    })() : null;
    // Playback callbacks retain the launching Book. Subscription callbacks
    // recheck that Book's authority even while another Workspace is visible.
    const isBookAuthorityCurrent = bookPlan ? () => {
      const environment = bookEnvironment.current;
      if (environment.connection !== bookQaConnection || bookQaConnection.requiresRefresh || bookQaSession.getState().disposed) return false;
      const owner = playbackContextRef.current;
      if (bookQaConnection?.presetAudio && owner?.book?.isAuthorityCurrent === isBookAuthorityCurrent && !owner.pending) {
        return !packageContext || packageApi.list(bookPlan.workspaceUid).some(recipe => recipe.packageId === packageContext.packageId
          && recipe.revision === packageContext.revision);
      }
      return readPackageAuthority(bookPlan.workspaceUid) === packageAuthorityKey
        && (() => {
          const prefs = packageApi?.getPlayback(bookPlan.workspaceUid);
          return JSON.stringify(readBookOrdinaryRuntime(prefs?.value.ordinary, prefs?.fresh)) === ordinaryBookAuthority;
        })()
        && (Boolean(packageContext) || (environment.standardBookAuthority === standardBookAuthority
          && readBookUnitSettingsStamp(bookPlan.workspaceId, false) === standardSettings));
    } : null;
    const unitLaunchView = unitViewRef.current;
    const readCapturedUnitView = () => bookQaConnection?.presetAudio && unitViewRef.current.snapshot === unitLaunchView.snapshot
      ? unitLaunchView : unitViewRef.current;
    const isManualUnitScope = [TEXT_STRUCTURED_PLAYBACK_SCOPES.SEGMENT, TEXT_STRUCTURED_PLAYBACK_SCOPES.UNIT, TEXT_STRUCTURED_PLAYBACK_SCOPES.CARD].includes(scope)
      || (scope === TEXT_STRUCTURED_PLAYBACK_SCOPES.FROM_HERE && [TEXT_STRUCTURED_PLAYBACK_SCOPES.UNIT, TEXT_STRUCTURED_PLAYBACK_SCOPES.CARD].includes(boundary));
    const globalShuffleActive = textStructuredPreferences.playbackOrderMode === TEXT_STRUCTURED_ORDER_MODES.SHUFFLE;
    const preservedManualShuffleList = isManualUnitScope
      && globalShuffleActive
      && structuredTextResumeCursorRef.current.documentId === activeTextDocumentTree.id
      && structuredTextResumeCursorRef.current.workspaceUid === activeTextDocumentTree.uid
      && Array.isArray(structuredTextResumeCursorRef.current.orderedList)
      ? structuredTextResumeCursorRef.current.orderedList
      : null;
    return executeStructuredTextPlaybackSessionService({
      documentTree: activeTextDocumentTree,
      startSegmentId,
      cursorSegmentId,
      blockId,
      unitId,
      virtualUnit,
      workspaceId,
      workspaceUid,
      channel,
      cardChannel,
      documentChannel,
      scope,
      boundary,
      safePlayTransition,
      playbackSessionRef,
      playbackContextRef,
      setIsPlaying,
      setIsPaused,
      pauseStateRef,
      stopSignalRef,
      silentAudioRef,
      waitWhilePaused,
      setPlayingContext,
      setPlayingIndex,
      setCurrentIndex: segmentId => {
        if (isVisiblePlaybackContext(TEXT_STRUCTURED_PLAYBACK_CONTEXT, activeTextDocumentTree.id)) setCurrentIndex(segmentId);
      },
      setSpeakingPart,
      playbackChannelMode,
      playbackOrderMode,
      playbackRepresentationMode,
      savedPlaybackRepresentationMode: bookPlaybackPreferences.playbackRepresentationMode,
      repeatMode,
      repeatCount,
      orderedListOverride,
      onPlaybackAccepted: ({ segmentId, orderedList, continuing }) => {
        if (!continuing) setStructuredTextPlaybackSourceStatus(null);
        // Remember the validated target before the async transition, including
        // when the user presses Stop before the first audio step.
        structuredTextResumeCursorRef.current = {
          documentId: activeTextDocumentTree.id, workspaceUid: activeTextDocumentTree.uid,
          segmentId, orderedList: orderedList ?? preservedManualShuffleList
        };
      },
      onPlaybackCursor: ({ documentId, segmentId, orderedList }) => {
        if (documentId !== activeTextDocumentTree?.id || !segmentId) return;
        const retainedManualShuffleList = isManualUnitScope
          && globalShuffleActive
          && structuredTextResumeCursorRef.current.documentId === documentId
          && structuredTextResumeCursorRef.current.workspaceUid === activeTextDocumentTree.uid
          && Array.isArray(structuredTextResumeCursorRef.current.orderedList)
          ? structuredTextResumeCursorRef.current.orderedList
          : null;
        structuredTextResumeCursorRef.current = {
          documentId, workspaceUid: activeTextDocumentTree.uid, segmentId,
          orderedList: playbackOrderMode === TEXT_STRUCTURED_ORDER_MODES.SHUFFLE && Array.isArray(orderedList)
            ? [...orderedList]
            : retainedManualShuffleList
        };
      },
      onPlaybackCompleted: ({ documentId, segmentId }) => {
        if (documentId !== activeTextDocumentTree?.id) return;
        structuredTextResumeCursorRef.current = { documentId, workspaceUid: activeTextDocumentTree.uid, segmentId, orderedList: null };
      },
      channelDelayMs: textStructuredPreferences.channelDelayMs,
      segmentDelayMs: textStructuredPreferences.segmentDelayMs,
      playStructuredChannel: playStructuredTextChannel,
      resolveBlockChannelPlaybackPlan: resolveStructuredTextBlockChannelPlaybackPlan,
      playStructuredFullStep: playStructuredTextFullStep,
      playHeadingStep: bookQaConnection?.audio ? playBookHeadingStep : null,
      trackFullFallback: Boolean(bookQaConnection?.audio),
      prepareSplitStep: bookQaConnection?.audio ? prepareBookSplitStep : null,
      getPreparationStamp: bookQaConnection?.audio ? getBookPlaybackReadStamp : null,
      playFullUnit: bookQaConnection?.audio?.prepareFullUnit ? playBookFullUnitStep : null,
      readUnitView: readCapturedUnitView,
      unitLaunchView,
      readUnitSettingsStamp: bookQaMode ? () => readBookUnitSettingsStamp(activeTextDocumentTree.id) : null,
      unitLaunchSettings: bookQaMode ? readBookUnitSettingsStamp(activeTextDocumentTree.id) : null,
      continuePlayback: bookQaConnection?.audio ? continueBookPlayback : null,
      bookPlan,
      bookStart: retained?.cursor ?? null,
      bookContentStamp: retained?.stamp ?? readBookContentStamp(activeTextDocumentTree.id),
      readBookContentStamp: () => readBookContentStamp(activeTextDocumentTree.id),
      isBookAuthorityCurrent,
      bookConnection: bookQaConnection,
      bookPreset,
      onBookTargetChange: refreshNowPlaying,
      onBookOutcome: recordBookOutcome,
      finishBookPlayback,
      onBookLaunch: continuing => {
        if (!continuing) {
          setBookReplacementGrant(null);
          bookReadyRef.current = null;
          setBookSelection(previous => previous === selectionAtLaunch && previous?.pending ? { ...previous, pending: false } : previous);
          setStructuredTextPlaybackSourceStatus(null);
        }
      },
      onBookCompleted: book => {
        if (isVisiblePlaybackContext(TEXT_STRUCTURED_PLAYBACK_CONTEXT, book.plan.workspaceId)) setCurrentIndex(book.plan.ordered[0]?.id ?? null);
      },
      atomicOnly,
      forceStopAll,
      addLog
    });
  };

  const handleStructuredTextPlaySegment = (segmentId, channel) => {
    if (channel !== undefined) return startStructuredTextPlayback({
      startSegmentId: segmentId, scope: TEXT_STRUCTURED_PLAYBACK_SCOPES.SEGMENT, channel,
      playbackOrderMode: TEXT_STRUCTURED_ORDER_MODES.SEQUENTIAL, toggle: true
    });
    const manual = resolveTextStructuredManualPlaybackProfile(textStructuredPreferences, 'segment');
    return startStructuredTextPlayback({
      startSegmentId: segmentId,
      scope: TEXT_STRUCTURED_PLAYBACK_SCOPES.SEGMENT,
      playbackChannelMode: manual.playbackChannelMode,
      playbackOrderMode: TEXT_STRUCTURED_ORDER_MODES.SEQUENTIAL,
      repeatMode: manual.repeatMode,
      toggle: true,
      repeatCount: manual.repeatMode === 'custom' ? manual.repeatCount : null
    });
  };

  const handleStructuredTextPlayCard = (blockId, channelOverride = null) => {
    const manual = resolveTextStructuredManualPlaybackProfile(textStructuredPreferences, 'card');
    // Heading quick-play overrides EN/ID for this one session; never mutates saved preferences.
    const requestedChannel = channelOverride?.playbackChannelMode;
    const oneShotChannel = requestedChannel === TEXT_STRUCTURED_PLAYBACK_CHANNEL_MODES.TEXT_ONLY
      || requestedChannel === TEXT_STRUCTURED_PLAYBACK_CHANNEL_MODES.MEANING_ONLY
      ? requestedChannel : manual.playbackChannelMode;
    return startStructuredTextPlayback({
      blockId,
      scope: TEXT_STRUCTURED_PLAYBACK_SCOPES.CARD,
      playbackChannelMode: oneShotChannel,
      cardChannel: requestedChannel ?? null,
      toggle: true,
      playbackOrderMode: TEXT_STRUCTURED_ORDER_MODES.SEQUENTIAL,
      repeatMode: manual.repeatMode,
      repeatCount: manual.repeatMode === 'custom' ? manual.repeatCount : null
    });
  };

  const playStructuredFromHere = (segmentId, {
    boundary = bookQaMode ? bookInteraction.boundary : TEXT_STRUCTURED_PLAYBACK_SCOPES.DOCUMENT,
    toggle = false, repeatMode
  } = {}) => startStructuredTextPlayback({
    startSegmentId: segmentId,
    scope: TEXT_STRUCTURED_PLAYBACK_SCOPES.FROM_HERE,
    boundary, toggle, repeatMode
  });
  const handleStructuredTextStartFromSegment = segmentId => playStructuredFromHere(segmentId, { toggle: true });

  const handleStructuredTextPlayUnit = (target) => startStructuredTextPlayback({
    ...target, scope: TEXT_STRUCTURED_PLAYBACK_SCOPES.UNIT, repeatMode: 'once', toggle: true
  });

  const handleStructuredTextPlayContinue = (segmentId, { scope: boundary } = {}) => boundary
    ? playStructuredFromHere(segmentId, { boundary, repeatMode: 'once', toggle: true }) : false;

  const handleStructuredTextPlayDocument = (options = null) => {
    const requested = options?.playbackChannelMode;
    const documentChannel = ['text-only', 'meaning-only'].includes(requested) ? requested : null;
    return startStructuredTextPlayback({
      scope: TEXT_STRUCTURED_PLAYBACK_SCOPES.DOCUMENT,
      documentChannel,
      playbackChannelMode: documentChannel ?? undefined,
      toggle: true
    });
  };

  const playBookHeading = (blockId, playbackChannelMode) => startStructuredTextPlayback({
    blockId, playbackChannelMode, atomicOnly: true, repeatMode: 'once',
    scope: blockId ? TEXT_STRUCTURED_PLAYBACK_SCOPES.CARD : TEXT_STRUCTURED_PLAYBACK_SCOPES.DOCUMENT
  });

  const getSelectedBookTarget = () => bookSelection?.workspaceUid === activeTextDocumentTree?.uid
    && bookSelection?.stamp === readBookContentStamp(activeTextDocumentId) ? bookSelection : null;
  const getExplicitBookTarget = () => {
    const selection = getSelectedBookTarget();
    return selection?.pending ? selection : null;
  };
  const getBookReady = () => {
    const ready = bookReadyRef.current;
    if (!ready || ready.connection !== bookQaConnection || ready.plan.workspaceUid !== activeTextDocumentTree?.uid
      || ready.stamp !== readBookContentStamp(activeTextDocumentId)) return null;
    if (bookReading) {
      const configured = resolveBookReading(bookReading);
      if (ready.plan.playbackLevel !== configured.level || ready.plan.requestedRepresentation !== configured.representation
        || ready.plan.configuredPlayback !== configured.playback) return null;
    }
    return textStructuredPreferences.resumeMode === TEXT_STRUCTURED_RESUME_MODES.RESTART ? { ...ready, cursor: null } : ready;
  };
  const activateBookText = (segmentId, channel, { selectOnly = false } = {}) => {
    const item = structuredTextPlaybackList.find(row => row.id === segmentId);
    const stamp = readBookContentStamp(activeTextDocumentId);
    if (!item || !stamp || !['text', 'meaning'].includes(channel) || !item[channel]?.trim()) return;
    const selection = { workspaceUid: activeTextDocumentTree.uid, stamp, segmentId, channel, blockId: item.blockId };
    const fullOwner = readStudyBoxFullOwner();
    const reading = bookReading && resolveBookReading(bookReading);
    if (reading?.lookupOnly) return;
    const action = selectOnly || (fullOwner && fullOwner !== bookReplacementGrant) || reading?.level === 'card' ? 'select'
      : reading?.level === 'unit' && bookInteraction.tap ? 'unit' : resolveBookTextClick(bookInteraction);
    setBookSelection({ ...selection, pending: action === 'select' });
    if (action === 'select') return;
    if (action === 'channel') handleStructuredTextPlaySegment(segmentId, channel);
    else if (action === 'unit') handleStructuredTextPlayUnit({ blockId: item.blockId, unitId: item.unitId, virtualUnit: !item.unitId });
    else playStructuredFromHere(segmentId);
  };
  const playBookFromHeader = ({ blockId, unitId, virtualUnit, workspaceId, workspaceUid }) => {
    if (workspaceId !== activeTextDocumentTree?.id || workspaceUid !== activeTextDocumentTree?.uid) return false;
    const sequence = bookReading?.playback ?? (bookInteraction.from.sequence === 'inherit-global'
      ? textStructuredPreferences.playbackChannelMode : bookInteraction.from.sequence);
    const channels = resolveStructuredTextPlaybackChannelOrder(sequence);
    const first = structuredTextActivePlaybackList.find(item => item.blockId === blockId && (!unitId || item.unitId === unitId || virtualUnit && !item.unitId)
      && channels.some(channel => String(item[channel] ?? '').trim()));
    if (first) return playStructuredFromHere(first.id);
    return false;
  };
  const bookTiming = normalizeBookTiming({ ...textStructuredPreferences, ...bookTimingExtras });
  const updateBookTiming = patch => {
    const { channelDelayMs, segmentDelayMs, ...rest } = normalizeBookTiming({ ...bookTiming, ...patch });
    setBookTimingExtras(rest);
    handleStructuredTextPlaybackFeelChange({ channelDelayMs, segmentDelayMs });
  };

  const handlePlayerGlobalPlay = () => {
    if (!appVisible) return;
    const owned = readOwnedPlaybackSession(nowPlayingRefs);
    if (owned) {
      if (owned.pending) return;
      if (pauseStateRef.current) resumePlayback();
      else pausePlayback();
      return;
    }
    if (mode !== 'text' || activeTextEditorModel !== 'structured-v1') {
      handleGlobalPlay();
      return;
    }
    if (bookQaMode) {
      const explicit = getExplicitBookTarget();
      if (explicit) {
        if (bookInteraction.continueFromHere) playStructuredFromHere(explicit.segmentId);
        else if (!bookReading || resolveBookReading(bookReading).sentence) handleStructuredTextPlaySegment(explicit.segmentId);
        else if (resolveBookReading(bookReading).unit) {
          const item = structuredTextActivePlaybackList.find(row => row.id === explicit.segmentId);
          if (item) handleStructuredTextPlayUnit({ blockId: item.blockId, unitId: item.unitId, virtualUnit: !item.unitId });
        } else handleStructuredTextPlayCard(explicit.blockId);
        return;
      }
      const retained = getBookReady();
      startStructuredTextPlayback({ scope: TEXT_STRUCTURED_PLAYBACK_SCOPES.DOCUMENT, retained });
      return;
    }
    const saved = structuredTextResumeCursorRef.current;
    const allowResumeCursor = textStructuredPreferences.resumeMode !== TEXT_STRUCTURED_RESUME_MODES.RESTART;
    const cursorId = allowResumeCursor && saved.documentId === activeTextDocumentId && saved.workspaceUid === activeTextDocumentTree?.uid
      && structuredTextActivePlaybackList.some(item => item.id === saved.segmentId)
      ? saved.segmentId : null;
    const savedOrderedList = cursorId
      && textStructuredPreferences.playbackOrderMode === TEXT_STRUCTURED_ORDER_MODES.SHUFFLE
      && Array.isArray(saved.orderedList)
      ? saved.orderedList : null;
    // DOCUMENT (rather than FROM_HERE) includes the complete current card in
    // Full mode and keeps the user free to navigate Prev back to earlier cards.
    startStructuredTextPlayback({
      cursorSegmentId: cursorId,
      scope: TEXT_STRUCTURED_PLAYBACK_SCOPES.DOCUMENT,
      orderedListOverride: savedOrderedList
    });
  };

  const handlePlayerSmartNav = (direction) => {
    const owned = readOwnedPlaybackSession(nowPlayingRefs);
    if (owned) {
      if (navigateOwnedPlayback(owned, direction)) viewport.transport(direction);
      return;
    }
    if (mode !== 'text' || activeTextEditorModel !== 'structured-v1') {
      handleSmartNav(direction);
      return;
    }
    if (bookQaMode) return;
    if (!structuredTextActivePlaybackList.length) return;
    // Freeze one Shuffle order for the whole navigation session when Shuffle is
    // active, and never inherit manual Segment/Card overrides or stale Shuffle
    // lists after switching back to Sequential.
    const nav = resolveStructuredTextSmartNavigationContext({
      completeList: structuredTextActivePlaybackList,
      activeDocumentId: activeTextDocumentId,
      savedResume: structuredTextResumeCursorRef.current.workspaceUid === activeTextDocumentTree?.uid
        ? structuredTextResumeCursorRef.current : null,
      preferences: textStructuredPreferences
    });
    if (!nav) return;
    const target = resolveStructuredTextNavigationTarget({
      list: nav.ordered,
      currentId: nav.cursorId,
      direction,
      representationMode: nav.representationMode
    });
    if (!target) return;
    // Synchronous cursor update avoids two quick Next taps targeting the same
    // old card before React/async audio start has committed its state.
    structuredTextResumeCursorRef.current = {
      documentId: activeTextDocumentId,
      workspaceUid: activeTextDocumentTree.uid,
      segmentId: target.id,
      orderedList: nav.persistedOrderedList ? [...nav.persistedOrderedList] : null
    };
    // With no owner, start a new Workspace session using current preferences.
    startStructuredTextPlayback({
      cursorSegmentId: target.id,
      scope: TEXT_STRUCTURED_PLAYBACK_SCOPES.DOCUMENT,
      orderedListOverride: nav.orderedListOverride ? [...nav.orderedListOverride] : null,
      playbackRepresentationMode: nav.representationMode,
      playbackOrderMode: nav.playbackOrderMode,
      playbackChannelMode: nav.playbackChannelMode,
      repeatMode: nav.repeatMode,
      repeatCount: nav.repeatCount
    });
  };

  const runTextLibraryUiCommand = useCallback(async (operation, { bookQaCapability = null } = {}) => {
    if ((productionBook || bookQaMode) && !['native-command', 'session-navigation'].includes(bookQaCapability)) {
      const message = 'This operation is unavailable in Book.';
      setTextLibraryCommandError(message);
      addLog('Warn', message);
      return null;
    }
    if (textLibraryCommandBusy || isSystemBusy || structuredTextAudioGenerationState.running) return null;
    setTextLibraryCommandBusy(true);
    setTextLibraryCommandError(null);
    try {
      return await operation();
    } catch (error) {
      const message = error?.message || String(error);
      setTextLibraryCommandError(message);
      addLog('Error', `Text Library: ${message}`);
      return null;
    } finally {
      setTextLibraryCommandBusy(false);
    }
  }, [productionBook, bookQaMode, textLibraryCommandBusy, isSystemBusy, structuredTextAudioGenerationState.running, addLog]);

  const dispatchBookQaNativeCommand = useCallback(async (command, { selection = null, selectResultWorkspace = false } = {}) => {
    if (!bookQaMode || !bookQaSession) throw new Error('Book QA persistence session is not connected.');
    if (!isBookQaNativeCommand(command)) throw new Error(`Book QA command is not enabled: ${command?.type || 'unknown'}`);
    const previousSelection = bookQaSession.getState()?.view?.selection || {};
    if (selection && !bookQaSession.navigate(selection)) throw new Error('Book QA command scope is stale; refresh the isolated library.');
    const outcome = await bookQaSession.dispatch(command);
    if (!outcome?.ok) {
      const code = outcome?.error?.code || 'COMMAND_REJECTED';
      const recovery = outcome?.error?.reloadRequired ? ' Refresh the connected library before retrying; this command was not replayed.' : '';
      const error = new Error(`${code}: ${outcome?.error?.message || 'Book QA command failed.'}${recovery}`);
      error.code = code;
      error.reloadRequired = Boolean(outcome?.error?.reloadRequired);
      setTextLibraryCommandError(error.message);
      throw error;
    }
    const result = outcome.result;
    if (selectResultWorkspace && typeof result?.id === 'string') {
      if (!bookQaSession.navigate({ workspaceId: result.id })) throw new Error('Committed Workspace could not be selected. Refresh the connected library.');
    } else if (previousSelection.workspaceId && bookQaSession.getSnapshot()?.documents?.some(document => document.id === previousSelection.workspaceId)) {
      bookQaSession.navigate({ workspaceId: previousSelection.workspaceId });
    } else if (previousSelection.collectionId && bookQaSession.getSnapshot()?.collections?.some(collection => collection.id === previousSelection.collectionId)) {
      bookQaSession.navigate({ collectionId: previousSelection.collectionId });
    }
    return result;
  }, [bookQaMode, bookQaSession]);

  const handleTextLibrarySelectDocument = useCallback((documentId) => runTextLibraryUiCommand(async () => {
    const owner = playbackContextRef.current;
    structuredTextZipImportCoordinatorRef.current?.cancelActive('Workspace switched during Portable ZIP import.');
    setCurrentIndex(null);
    if (!owner) {
      setStructuredTextPlaybackSourceStatus(null);
      setPlayingIndex(null);
      setPlayingContext(null);
    }
    setSavedIndices(prev => ({ ...prev, text: null }));
    if (bookQaMode) {
      const document = bookQaSession.getSnapshot()?.documents?.find(item => item.id === documentId);
      if (!isBookQaWorkspace(document)) {
        throw new Error('Legacy or unsupported Workspaces are unavailable in A1a Book QA.');
      }
      if (!bookQaSession.navigate({ workspaceId: documentId })) throw new Error('Workspace is not in the connected QA snapshot.');
      return { id: documentId };
    }
    return executeTextLibrarySelectDocument({
      documentId, activeTextDocumentId, activeTextEditorModel, textIdentityState,
      setTextLibrarySnapshot, setActiveTextDocumentId, setTextIdentityState, setTextContent, addLog
    });
  }, bookQaMode ? { bookQaCapability: 'session-navigation' } : undefined), [runTextLibraryUiCommand, bookQaMode, bookQaSession, playbackContextRef, activeTextDocumentId, activeTextEditorModel, textIdentityState, setTextLibrarySnapshot, setActiveTextDocumentId, setTextIdentityState, setTextContent, setCurrentIndex, setPlayingIndex, setPlayingContext, setSavedIndices, addLog]);


  const handleTextLibrarySearchAction = useCallback(async (result, requestedAction = TEXT_LIBRARY_SEARCH_ACTIONS.OPEN) => {
    if (!result?.documentId) return null;
    const target = resolveTextLibrarySearchActionTarget(result, requestedAction);
    textLibrarySearchFocusNonceRef.current += 1;
    const request = { ...target, nonce: textLibrarySearchFocusNonceRef.current };
    setPendingTextLibrarySearchAction(request);
    if (target.documentId !== activeTextDocumentId) {
      const selected = await handleTextLibrarySelectDocument(target.documentId);
      if (!selected) {
        setPendingTextLibrarySearchAction(current => current?.nonce === request.nonce ? null : current);
        return null;
      }
    }
    return request;
  }, [activeTextDocumentId, handleTextLibrarySelectDocument]);

  useEffect(() => {
    const request = pendingTextLibrarySearchAction;
    if (!request || mode !== 'text' || activeTextDocumentTree?.id !== request.documentId) return;

    const block = request.blockId
      ? (activeTextDocumentTree.blocks || []).find(item => item.id === request.blockId) || null
      : null;
    const segment = request.segmentId
      ? (block?.segments || []).find(item => item.id === request.segmentId) || null
      : null;

    // Fail closed to the nearest stable parent if an indexed search result became stale
    // after an edit/import between click and document activation.
    const focusTarget = {
      documentId: activeTextDocumentTree.id,
      blockId: block?.id || null,
      segmentId: segment?.id || null,
      nonce: request.nonce
    };
    setTextLibrarySearchFocusTarget(activeTextEditorModel === 'structured-v1' ? focusTarget : null);
    if (isMobile) setIsSidebarOpen(false);

    if (activeTextEditorModel === 'structured-v1') {
      if (request.action === TEXT_LIBRARY_SEARCH_ACTIONS.PLAY) {
        if (segment?.id) {
          startStructuredTextPlayback({ startSegmentId: segment.id, scope: TEXT_STRUCTURED_PLAYBACK_SCOPES.SEGMENT });
        } else if (block?.id) {
          startStructuredTextPlayback({ blockId: block.id, scope: TEXT_STRUCTURED_PLAYBACK_SCOPES.CARD });
        } else {
          startStructuredTextPlayback({ scope: TEXT_STRUCTURED_PLAYBACK_SCOPES.DOCUMENT });
        }
      } else if (request.action === TEXT_LIBRARY_SEARCH_ACTIONS.START_HERE && segment?.id) {
        startStructuredTextPlayback({
          startSegmentId: segment.id, scope: TEXT_STRUCTURED_PLAYBACK_SCOPES.FROM_HERE,
          boundary: TEXT_STRUCTURED_PLAYBACK_SCOPES.DOCUMENT
        });
      }
    }

    setPendingTextLibrarySearchAction(current => current?.nonce === request.nonce ? null : current);
  }, [pendingTextLibrarySearchAction, mode, activeTextDocumentTree, activeTextEditorModel, isMobile, setIsSidebarOpen]);

  const handleTextLibrarySearchFocusConsumed = useCallback((nonce) => {
    setTextLibrarySearchFocusTarget(current => current?.nonce === nonce ? null : current);
  }, []);

  const handleTextLibraryCreateDocument = useCallback((payload) => runTextLibraryUiCommand(async () => {
    if (bookQaMode) {
      if (payload?.editorModel === 'legacy-line-v1') {
        throw new Error('A1a supports only structured v2 Paragraph, Conversation, and Mixed Workspaces.');
      }
      const result = await dispatchBookQaNativeCommand({
        type: 'document.create',
        payload: {
          title: payload.title,
          documentType: payload.documentType,
          collectionId: payload.collectionId || null,
          textLanguage: payload.textLanguage,
          meaningLanguage: payload.meaningLanguage,
          metadata: payload.metadata,
          ...(payload.mainTitle === undefined ? {} : { mainTitle: payload.mainTitle })
        }
      }, { selection: payload.collectionId ? { collectionId: payload.collectionId } : {}, selectResultWorkspace: true });
      return result;
    }
    setCurrentIndex(null);
    if (!playbackContextRef.current) {
      setPlayingIndex(null);
      setPlayingContext(null);
    }
    setSavedIndices(prev => ({ ...prev, text: null }));
    return executeTextLibraryCreateDocument({
      payload, activeTextDocumentId, activeTextEditorModel, textIdentityState,
      setTextLibrarySnapshot, setActiveTextDocumentId, setTextIdentityState, setTextContent, addLog
    });
  }, bookQaMode ? { bookQaCapability: 'native-command' } : undefined), [runTextLibraryUiCommand, bookQaMode, dispatchBookQaNativeCommand, playbackContextRef, activeTextDocumentId, activeTextEditorModel, textIdentityState, setTextLibrarySnapshot, setActiveTextDocumentId, setTextIdentityState, setTextContent, setCurrentIndex, setPlayingIndex, setPlayingContext, setSavedIndices, addLog]);

  const handleCreateBookQaSample = useCallback(type => runTextLibraryUiCommand(async () => {
    if (!bookQaMode) return null;
    let workspaceId = null;
    return createBookQaSample(type, async payload => {
      const workspace = await dispatchBookQaNativeCommand({ type: 'document.create', payload }, {
        selection: {}, selectResultWorkspace: true
      });
      workspaceId = workspace?.id;
      return workspace;
    }, command => dispatchBookQaNativeCommand(command, { selection: { workspaceId } }));
  }, { bookQaCapability: 'native-command' }), [bookQaMode, dispatchBookQaNativeCommand, runTextLibraryUiCommand]);
  const requestBookQaSample = type => {
    if (bookQaMode && !textLibraryCommandBusy) setBookSampleRequest({ type, connection: bookQaConnection });
  };

  const handleTextLibraryCreateCollection = useCallback((title) => runTextLibraryUiCommand(() => bookQaMode
    ? dispatchBookQaNativeCommand({ type: 'collection.create', payload: { title } }, { selection: {} })
    : executeTextLibraryCreateCollection({ title, setTextLibrarySnapshot, addLog }), bookQaMode ? { bookQaCapability: 'native-command' } : undefined), [runTextLibraryUiCommand, bookQaMode, dispatchBookQaNativeCommand, setTextLibrarySnapshot, addLog]);
  const handleTextLibraryRenameDocument = useCallback((id, title, mainTitle) => runTextLibraryUiCommand(() => bookQaMode
    ? dispatchBookQaNativeCommand({ type: 'document.update', payload: { id, title, ...(mainTitle === undefined ? {} : { mainTitle }) } }, { selection: { workspaceId: id } })
    : executeTextLibraryRenameDocument({ id, title, setTextLibrarySnapshot, addLog }), bookQaMode ? { bookQaCapability: 'native-command' } : undefined), [runTextLibraryUiCommand, bookQaMode, dispatchBookQaNativeCommand, setTextLibrarySnapshot, addLog]);
  const handleTextLibraryMoveDocument = useCallback((id, collectionId) => runTextLibraryUiCommand(() => bookQaMode
    ? dispatchBookQaNativeCommand({ type: 'document.update', payload: { id, collectionId: collectionId || null } }, { selection: { workspaceId: id } })
    : executeTextLibraryMoveDocument({ id, collectionId, setTextLibrarySnapshot, addLog }), bookQaMode ? { bookQaCapability: 'native-command' } : undefined), [runTextLibraryUiCommand, bookQaMode, dispatchBookQaNativeCommand, setTextLibrarySnapshot, addLog]);
  const handleTextLibraryDeleteDocument = useCallback((id) => runTextLibraryUiCommand(async () => {
    const result = await executeTextLibraryDeleteDocument({
      id, activeTextDocumentId, activeTextEditorModel, textIdentityState,
      setTextLibrarySnapshot, setActiveTextDocumentId, setTextIdentityState, setTextContent, addLog
    });
    if (id === activeTextDocumentId) setCurrentIndex(null);
    if (result?.librarySnapshot) await runStructuredTextAudioStagingGc(result.librarySnapshot, 'document-delete');
    return result;
  }), [runTextLibraryUiCommand, activeTextDocumentId, activeTextEditorModel, textIdentityState, setTextLibrarySnapshot, setActiveTextDocumentId, setTextIdentityState, setTextContent, setCurrentIndex, runStructuredTextAudioStagingGc, addLog]);
  const handleTextLibraryRenameCollection = useCallback((id, title) => runTextLibraryUiCommand(() => bookQaMode
    ? dispatchBookQaNativeCommand({ type: 'collection.update', payload: { id, title } }, { selection: { collectionId: id } })
    : executeTextLibraryRenameCollection({ id, title, setTextLibrarySnapshot, addLog }), bookQaMode ? { bookQaCapability: 'native-command' } : undefined), [runTextLibraryUiCommand, bookQaMode, dispatchBookQaNativeCommand, setTextLibrarySnapshot, addLog]);
  const handleTextLibraryDeleteCollection = useCallback((id) => runTextLibraryUiCommand(() => executeTextLibraryDeleteCollection({ id, setTextLibrarySnapshot, addLog })), [runTextLibraryUiCommand, setTextLibrarySnapshot, addLog]);
  const handleTextLibraryStructuredCommand = useCallback((command) => runTextLibraryUiCommand(async () => {
    const result = await executeTextLibraryStructuredCommand({ command, setTextLibrarySnapshot, addLog });
    const gcTypes = new Set([
      TEXT_LIBRARY_COMMAND_TYPES.UPDATE_SEGMENT,
      TEXT_LIBRARY_COMMAND_TYPES.DELETE_SEGMENT,
      TEXT_LIBRARY_COMMAND_TYPES.DELETE_BLOCK,
      TEXT_LIBRARY_COMMAND_TYPES.SPLIT_PARAGRAPH_SEGMENT,
      TEXT_LIBRARY_COMMAND_TYPES.MERGE_PARAGRAPH_SEGMENTS,
      TEXT_LIBRARY_COMMAND_TYPES.DELETE_AUDIO_VARIANT,
      TEXT_LIBRARY_COMMAND_TYPES.DELETE_FULL_AUDIO_ARTIFACT
    ]);
    if (result?.librarySnapshot && gcTypes.has(command?.type)) await runStructuredTextAudioStagingGc(result.librarySnapshot, `command-${command.type}`);
    return result;
  }), [runTextLibraryUiCommand, setTextLibrarySnapshot, runStructuredTextAudioStagingGc, addLog]);

  const textPackSourceMetadata = useMemo(() => ({
    appVersion: APP_VERSION,
    checkpoint: 'Final Text T2 — Canonical Source Lifecycle',
    engineeringLine: APP_CHECKPOINT_ID
  }), []);

  const handleTextPackExportDocument = useCallback(() => runTextLibraryUiCommand(async () => {
    if (!textLibrarySnapshot || !activeTextDocument?.id) throw new Error('No active Text Document to export');
    if (activeTextDocument.editorModel !== 'structured-v1') throw new Error('A14 Text Pack export supports structured-v1 Documents only');
    const result = executeProLingoTextPackExport({
      snapshot: textLibrarySnapshot,
      scopeType: 'document',
      rootId: activeTextDocument.id,
      title: activeTextDocument.title,
      source: textPackSourceMetadata
    });
    addLog('Text Pack', `Exported Document ${activeTextDocument.id} → ${result.filename}.`);
    return result;
  }), [runTextLibraryUiCommand, textLibrarySnapshot, activeTextDocument, textPackSourceMetadata, addLog]);

  const handleTextPackExportCollection = useCallback(() => runTextLibraryUiCommand(async () => {
    const collectionId = activeTextDocument?.collectionId || null;
    if (!textLibrarySnapshot || !collectionId) throw new Error('Active Text Document is not inside a Collection');
    const collection = textLibrarySnapshot.collections.find(item => item.id === collectionId);
    if (!collection) throw new Error(`Collection ${collectionId} is missing`);
    const result = executeProLingoTextPackExport({
      snapshot: textLibrarySnapshot,
      scopeType: 'collection',
      rootId: collection.id,
      title: collection.title,
      source: textPackSourceMetadata
    });
    addLog('Text Pack', `Exported Collection ${collection.id} → ${result.filename}.`);
    return result;
  }), [runTextLibraryUiCommand, textLibrarySnapshot, activeTextDocument?.collectionId, textPackSourceMetadata, addLog]);

  const applyTextSourceSnapshot = useCallback((snapshot) => {
    if (!snapshot) return;
    setTextLibrarySnapshot(snapshot);
    const nextActiveId = snapshot.activeDocumentId || null;
    if (nextActiveId !== activeTextDocumentId) {
      const projection = resolveTextLibraryActiveProjection(snapshot);
      setActiveTextDocumentId(nextActiveId);
      setTextIdentityState(projection.textIdentityState);
      setTextContent(projection.textContent);
      setCurrentIndex(null);
      setPlayingIndex(null);
      setPlayingContext(null);
    }
  }, [activeTextDocumentId, setTextLibrarySnapshot, setActiveTextDocumentId, setTextIdentityState, setTextContent, setCurrentIndex, setPlayingIndex, setPlayingContext]);

  const handleTextPackAttachOrSync = useCallback((file) => runTextLibraryUiCommand(async () => {
    const result = await executeProLingoTextPackFileAttachOrSync({ file });
    applyTextSourceSnapshot(result.snapshot);
    setTextSourceAttachments(result.attachments || []);
    const stats = result.stats || {};
    addLog('Text Source', result.mode === 'attach'
      ? `Attached ${result.packageId}: ${result.counts?.documents || 0} Document, ${result.counts?.blocks || 0} Card, ${result.counts?.segments || 0} Segment.`
      : `Synced ${result.packageId}: +${stats.created || 0} ~${stats.updated || 0} -${stats.deleted || 0}; local-preserved ${stats.preservedLocal || 0}.`);
    if (result?.snapshot) {
      structuredTextAudioStagingHydratedRef.current = false;
      await runStructuredTextAudioStagingGc(result.snapshot, 'text-pack-sync');
      await rehydrateStructuredTextAudioStagingRuntime(result.snapshot, { resetExisting: false });
      await reconcileStructuredTextExternalAudioSources(result.snapshot);
    }
    return result;
  }), [runTextLibraryUiCommand, applyTextSourceSnapshot, runStructuredTextAudioStagingGc, rehydrateStructuredTextAudioStagingRuntime, reconcileStructuredTextExternalAudioSources, addLog]);

  const handleTextPackImportCopy = useCallback((file) => runTextLibraryUiCommand(async () => {
    const merged = await executeProLingoTextPackFileImportCopy({ file });
    setTextLibrarySnapshot(merged.snapshot);
    if (merged?.snapshot) {
      structuredTextAudioStagingHydratedRef.current = false;
      await rehydrateStructuredTextAudioStagingRuntime(merged.snapshot, { resetExisting: false });
    }
    addLog('Text Pack', `Imported independent copy ${merged.packageId}: +${merged.counts.documents} Document, +${merged.counts.blocks} Card, +${merged.counts.segments} Segment.`);
    return merged;
  }), [runTextLibraryUiCommand, setTextLibrarySnapshot, rehydrateStructuredTextAudioStagingRuntime, addLog]);

  const handleTextExternalInitialImport = useCallback((file) => runTextLibraryUiCommand(async () => {
    const inspection = await inspectProLingoTextExternalJsonFile(file);
    if (inspection.status === 'new-source') {
      const result = await executeProLingoTextExternalJsonFileInitialImport({ file });
      applyTextSourceSnapshot(result.snapshot);
      structuredTextAudioStagingHydratedRef.current = false;
      await rehydrateStructuredTextAudioStagingRuntime(result.snapshot, { resetExisting: false });
      await reconcileStructuredTextExternalAudioSources(result.snapshot);
      addLog('External Text', `Imported ${result.externalSourceKey}: ${result.counts.documents} Workspace, ${result.counts.blocks} Card, ${result.counts.segments} Segment, ${result.counts.speakers} speaker(s).`);
      return { ...result, inspectionStatus: 'new-source' };
    }
    if (inspection.status === 'up-to-date') {
      addLog('External Text', `${inspection.externalSourceKey} is already up to date; duplicate import skipped.`);
      return { mode: 'external-up-to-date', inspectionStatus: 'up-to-date', ...inspection };
    }
    addLog('External Text', `${inspection.externalSourceKey} changed: import decision required (${inspection.summary?.conflicts || 0} conflict(s)).`);
    return { mode: 'external-decision-required', inspectionStatus: inspection.status, ...inspection };
  }), [runTextLibraryUiCommand, applyTextSourceSnapshot, rehydrateStructuredTextAudioStagingRuntime, reconcileStructuredTextExternalAudioSources, addLog]);

  const handleTextExternalImportDecision = useCallback((file, decision) => runTextLibraryUiCommand(async () => {
    const result = await executeProLingoTextExternalJsonFileDecision({ file, decision });
    if (result?.snapshot) {
      structuredTextAudioStagingHydratedRef.current = false;
      applyTextSourceSnapshot(result.snapshot);
      await runStructuredTextAudioStagingGc(result.snapshot, 'external-reconcile');
      await rehydrateStructuredTextAudioStagingRuntime(result.snapshot, { resetExisting: false });
      await reconcileStructuredTextExternalAudioSources(result.snapshot);
    }
    const stats = result?.stats || {};
    addLog('External Text', `${result.externalSourceKey || file?.name || 'External source'} → ${decision}; +${stats.created || 0} ~${stats.updated || 0} -${stats.deleted || 0}, local ${stats.preservedLocal || 0}.`);
    return result;
  }), [runTextLibraryUiCommand, applyTextSourceSnapshot, runStructuredTextAudioStagingGc, rehydrateStructuredTextAudioStagingRuntime, reconcileStructuredTextExternalAudioSources, addLog]);

  const handleTextSourceDetach = useCallback((attachmentId, removeData = false) => runTextLibraryUiCommand(async () => {
    if (removeData) forceStopAll();
    const result = await executeTextSourceDetach({ attachmentId, removeData });
    applyTextSourceSnapshot(result.snapshot);
    setTextSourceAttachments(result.attachments || []);
    addLog('Text Source', removeData
      ? `Removed source-owned local data for ${result.attachment?.packageId || attachmentId} (${result.counts?.removed || 0} records).`
      : `Detached ${result.attachment?.packageId || attachmentId}; local data kept as independent Text data.`);
    if (removeData && result?.snapshot) {
      structuredTextAudioStagingHydratedRef.current = false;
      await runStructuredTextAudioStagingGc(result.snapshot, 'source-data-remove');
      await rehydrateStructuredTextAudioStagingRuntime(result.snapshot, { resetExisting: false });
    }
    return result;
  }), [runTextLibraryUiCommand, forceStopAll, applyTextSourceSnapshot, runStructuredTextAudioStagingGc, rehydrateStructuredTextAudioStagingRuntime, addLog]);

  const textDatabaseBackupSourceMetadata = useMemo(() => ({
    appVersion: APP_VERSION,
    checkpoint: 'Final Text T2 — Canonical Source Lifecycle',
    engineeringLine: APP_CHECKPOINT_ID
  }), []);

  const handleTextDatabaseBackupExport = useCallback(() => runTextLibraryUiCommand(async () => {
    if (activeTextDocumentId && activeTextEditorModel === 'legacy-line-v1') {
      const flushed = await syncLegacyTextProjectionToDatabase({
        documentId: activeTextDocumentId,
        textIdentityState
      });
      if (flushed?.librarySnapshot) setTextLibrarySnapshot(flushed.librarySnapshot);
    }
    const result = await executeProLingoTextDatabaseBackupExport({ source: textDatabaseBackupSourceMetadata });
    addLog('Text DB', `Full backup exported → ${result.filename}.`);
    return result;
  }), [runTextLibraryUiCommand, activeTextDocumentId, activeTextEditorModel, textIdentityState, setTextLibrarySnapshot, textDatabaseBackupSourceMetadata, addLog]);

  const handleTextDatabaseBackupInspect = useCallback((file) => runTextLibraryUiCommand(async () => {
    const prepared = await readProLingoTextDatabaseBackupFile(file);
    const counts = prepared.diagnostics?.counts || {};
    addLog('Text DB', `Backup validated: ${counts.documents || 0} Document, ${counts.blocks || 0} Card, ${counts.segments || 0} Segment.`);
    return prepared;
  }), [runTextLibraryUiCommand, addLog]);

  const handleTextDatabaseBackupRestore = useCallback((backup) => runTextLibraryUiCommand(async () => {
    forceStopAll();
    setCurrentIndex(null);
    setPlayingIndex(null);
    setPlayingContext(null);
    setSavedIndices(prev => ({ ...prev, text: null }));
    const result = await executeProLingoTextDatabaseReplaceRestore({ backup });
    const projection = resolveTextLibraryActiveProjection(result.snapshot);
    setTextLibrarySnapshot(result.snapshot);
    setActiveTextDocumentId(result.snapshot.activeDocumentId || null);
    setTextIdentityState(projection.textIdentityState);
    setTextContent(projection.textContent);
    setTextSourceAttachments(await readTextSourceAttachments());
    const counts = result.diagnostics?.counts || {};
    structuredTextAudioStagingHydratedRef.current = false;
    await runStructuredTextAudioStagingGc(result.snapshot, 'database-replace-restore');
    await rehydrateStructuredTextAudioStagingRuntime(result.snapshot, { resetExisting: true });
    await reconcileStructuredTextExternalAudioSources(result.snapshot);
    addLog('Text DB', `REPLACE restore complete: ${counts.documents || 0} Document, ${counts.blocks || 0} Card, ${counts.segments || 0} Segment, ${counts.audioVariants || 0} audio metadata.`);
    return result;
  }), [runTextLibraryUiCommand, forceStopAll, setCurrentIndex, setPlayingIndex, setPlayingContext, setSavedIndices, setTextLibrarySnapshot, setActiveTextDocumentId, setTextIdentityState, setTextContent, runStructuredTextAudioStagingGc, rehydrateStructuredTextAudioStagingRuntime, reconcileStructuredTextExternalAudioSources, addLog]);


  const handleStructuredTextRuntimeHardeningAudit = useCallback(() => runTextLibraryUiCommand(async () => {
    const snapshot = textLibrarySnapshot;
    if (!snapshot) return null;
    const before = { ...(structuredTextAudioStagingSummaryRef.current || { count: 0, bytes: 0, voices: {} }) };
    const gc = await runStructuredTextAudioStagingGc(snapshot, 'manual-runtime-hardening-audit');
    const external = await reconcileStructuredTextExternalAudioSources(snapshot);
    const after = { ...(structuredTextAudioStagingSummaryRef.current || { count: 0, bytes: 0, voices: {} }) };
    const result = {
      status: 'ok',
      auditedAt: Date.now(),
      gc: {
        released: Number(gc?.released || 0),
        orphanBytes: Number(gc?.orphanBytes || 0),
        legacyKept: Number(gc?.legacyKept || 0)
      },
      stagingBefore: before,
      stagingAfter: after,
      external: {
        folderStatus: 'deprecated-locked',
        zipMatched: Number(external?.zip?.matchedCount || 0),
        zipSplitMatched: Number(external?.zip?.splitMatchedCount || 0),
        zipFullMatched: Number(external?.zip?.fullMatchedCount || 0),
        zipOrphan: Number(external?.zip?.orphanCount || external?.zip?.orphans?.length || 0),
        zipPhysicalImported: Number(structuredTextAudioZipState?.physicalImportedCount || 0)
      }
    };
    addLog('Text Audio', `Runtime audit: GC ${result.gc.released} physical • Portable ZIP ${result.external.zipSplitMatched} Split + ${result.external.zipFullMatched} Full match • Folder LOCKED.`);
    return result;
  }), [runTextLibraryUiCommand, textLibrarySnapshot, runStructuredTextAudioStagingGc, reconcileStructuredTextExternalAudioSources, structuredTextAudioZipState, addLog]);

  const textLibraryShellDocumentTree = useMemo(() => ({
    ...(activeTextDocumentTree || {}),
    blocks: activeTextDocumentTree?.blocks || [],
    __packActions: bookQaMode ? null : {
      exportDocument: handleTextPackExportDocument,
      exportCollection: activeTextDocument?.collectionId ? handleTextPackExportCollection : null,
      attachOrSync: handleTextPackAttachOrSync,
      importCopy: handleTextPackImportCopy,
      importExternalJson: handleTextExternalInitialImport,
      applyExternalJsonDecision: handleTextExternalImportDecision,
      detachSource: handleTextSourceDetach,
      sourceAttachments: textSourceAttachments
    },
    __databaseBackupActions: bookQaMode ? null : {
      exportDatabase: handleTextDatabaseBackupExport,
      inspectBackup: handleTextDatabaseBackupInspect,
      restoreDatabase: handleTextDatabaseBackupRestore
    },
    __search: bookQaMode ? null : {
      query: textLibrarySearchQuery,
      results: textLibrarySearchResults,
      onQueryChange: setTextLibrarySearchQuery,
      onAction: handleTextLibrarySearchAction
    },
    __runtimeHardening: bookQaMode ? null : {
      database: {
        collections: textLibrarySnapshot?.collections?.length || 0,
        workspaces: textLibrarySnapshot?.documents?.length || 0,
        cards: textLibrarySnapshot?.blocks?.length || 0,
        segments: textLibrarySnapshot?.segments?.length || 0,
        audioVariants: textLibrarySnapshot?.audioVariants?.length || 0
      },
      activeCoverage: structuredTextDocumentCoverage,
      staging: structuredTextAudioStagingSummary,
      folder: structuredTextAudioFolderState,
      zip: structuredTextAudioZipState,
      onAuditAndGc: handleStructuredTextRuntimeHardeningAudit
    }
  }), [bookQaMode, activeTextDocumentTree, activeTextDocument?.collectionId, handleTextPackExportDocument, handleTextPackExportCollection, handleTextPackAttachOrSync, handleTextPackImportCopy, handleTextExternalInitialImport, handleTextExternalImportDecision, handleTextSourceDetach, textSourceAttachments, handleTextDatabaseBackupExport, handleTextDatabaseBackupInspect, handleTextDatabaseBackupRestore, textLibrarySearchQuery, textLibrarySearchResults, handleTextLibrarySearchAction, textLibrarySnapshot, structuredTextDocumentCoverage, structuredTextAudioStagingSummary, structuredTextAudioFolderState, structuredTextAudioZipState, handleStructuredTextRuntimeHardeningAudit]);

  const handleStructuredTextAttachAudioFile = useCallback(async (segmentId, channel, file) => {
    if (bookQaMode) throw new Error('Recorded audio attachment is unavailable in A1a Book QA.');
    if (!file || !segmentId || !['text', 'meaning'].includes(channel)) return null;
    const item = structuredTextPlaybackList.find(candidate => (candidate?.segmentId || candidate?.id) === segmentId) || { id: segmentId, segmentId };
    const voiceState = resolveStructuredTextChannelVoiceState(item, channel);
    const voiceId = voiceState.requestedVoiceId;
    if (!voiceId) {
      addLog('Warn', `Text Audio: select a ${channel === 'meaning' ? 'Meaning/ID' : 'Text/EN'} voice before attaching local audio.`);
      return null;
    }
    const result = await handleTextLibraryStructuredCommand({
      type: TEXT_LIBRARY_COMMAND_TYPES.UPSERT_AUDIO_VARIANT,
      payload: {
        segmentId,
        channel,
        source: 'file',
        engine: 'local',
        voiceId,
        language: channel === 'meaning' ? 'id' : 'en',
        filename: file.name,
        mimeType: file.type || null,
        metadata: {
          runtimeAttachment: true,
          fileSize: file.size,
          lastModified: file.lastModified || null,
          assignmentSource: voiceState.assignmentSource || 'global',
          contentFingerprint: buildTextStructuredAudioContentFingerprint({
            channel,
            content: channel === 'meaning' ? item?.meaning : item?.text
          })
        }
      }
    });
    if (!result?.id) return null;
    const url = URL.createObjectURL(file);
    setStructuredTextAudioRuntimeUrls(prev => {
      const previous = prev?.[result.id];
      if (previous?.url) { try { URL.revokeObjectURL(previous.url); } catch {} }
      return { ...prev, [result.id]: { url, filename: file.name, mimeType: file.type || null } };
    });
    addLog('Text Audio', `${result.id} attached to ${segmentId}/${channel} • ${voiceId}.`);
    return result;
  }, [bookQaMode, handleTextLibraryStructuredCommand, structuredTextPlaybackList, resolveStructuredTextChannelVoiceState, addLog]);

  const ensureStructuredTextSpeakerIdentity = useCallback(async (speakerLike) => {
    if (!activeTextDocumentTree?.id || activeTextDocumentTree.editorModel !== 'structured-v1') return null;
    const candidates = collectTextStructuredConversationSpeakerIdentities(activeTextDocumentTree);
    const rawSpeakerText = typeof speakerLike === 'object' ? '' : String(speakerLike || '').trim();
    const requestedId = typeof speakerLike === 'object' ? String(speakerLike?.id || '').trim() : rawSpeakerText;
    const requestedLabel = typeof speakerLike === 'object' ? String(speakerLike?.label || '').trim() : rawSpeakerText;
    const normalizedLabel = requestedLabel.toLowerCase().replace(/\s+/g, ' ');
    const identity = candidates.find(item => requestedId && item.id === requestedId)
      || candidates.find(item => String(item.label || '').trim().toLowerCase().replace(/\s+/g, ' ') === normalizedLabel)
      || null;
    if (!identity?.id) return null;
    const ensureResult = await handleTextLibraryStructuredCommand({
      type: TEXT_LIBRARY_COMMAND_TYPES.REGISTER_SPEAKER,
      payload: {
        documentId: activeTextDocumentTree.id,
        speakerId: identity.id,
        label: identity.label,
        segmentIds: identity.segmentIds || []
      }
    });
    if (!ensureResult) return null;
    const latestDoc = ensureResult?.librarySnapshot?.documents?.find(item => item.id === activeTextDocumentTree.id)
      || ensureResult?.snapshot?.documents?.find(item => item.id === activeTextDocumentTree.id)
      || null;
    return {
      ...identity,
      documentMetadata: latestDoc?.metadata ?? activeTextDocumentTree.metadata
    };
  }, [activeTextDocumentTree, handleTextLibraryStructuredCommand]);

  const handleStructuredTextDocumentVoiceChange = useCallback(async (voiceName, channel = 'text') => {
    if (!activeTextDocumentTree?.id || activeTextDocumentTree.editorModel !== 'structured-v1') return null;
    forceStopAll();
    const metadata = buildTextStructuredVoiceOverrideMetadata({
      metadata: activeTextDocumentTree.metadata,
      channel,
      voiceName
    });
    const result = await handleTextLibraryStructuredCommand({
      type: TEXT_LIBRARY_COMMAND_TYPES.UPDATE_DOCUMENT,
      payload: { id: activeTextDocumentTree.id, metadata }
    });
    if (result) addLog('Text Voice', `${activeTextDocumentTree.documentType === 'paragraph' ? 'Paragraph narrator' : 'Document fallback'} • ${channel} → ${voiceName || 'Global default'}.`);
    return result;
  }, [activeTextDocumentTree, forceStopAll, handleTextLibraryStructuredCommand, addLog]);

  const handleStructuredTextDocumentRateChange = useCallback(async (rateValue, channel = 'text') => {
    if (!activeTextDocumentTree?.id || activeTextDocumentTree.editorModel !== 'structured-v1') return null;
    forceStopAll();
    const globalChannelRate = Number(
      channel === 'meaning'
        ? (textStructuredPreferences?.browserMeaningRate || textStructuredPreferences?.browserTtsRate || 1)
        : (textStructuredPreferences?.browserTextRate || textStructuredPreferences?.browserTtsRate || 1)
    ) || 1;
    const numericRate = rateValue === null || rateValue === undefined || rateValue === '' ? null : Number(rateValue);
    const rateOverride = numericRate === null || !Number.isFinite(numericRate) || Math.abs(numericRate - globalChannelRate) < 1e-6
      ? null
      : numericRate;
    const metadata = buildTextStructuredPlaybackRateProfileMetadata({
      metadata: activeTextDocumentTree.metadata,
      channel,
      rate: rateOverride
    });
    const result = await handleTextLibraryStructuredCommand({
      type: TEXT_LIBRARY_COMMAND_TYPES.UPDATE_DOCUMENT,
      payload: { id: activeTextDocumentTree.id, metadata }
    });
    if (result) {
      const rateLabel = rateOverride === null
        ? `Inherit Global (${globalChannelRate.toFixed(1)}×)`
        : `${Number(rateOverride).toFixed(1)}×`;
      addLog('Text Audio', `${activeTextDocumentTree.documentType === 'paragraph' ? 'Paragraph narrator' : 'Document fallback'} • ${channel} speed → ${rateLabel}.`);
    }
    return result;
  }, [activeTextDocumentTree, textStructuredPreferences, forceStopAll, handleTextLibraryStructuredCommand, addLog]);

  const handleStructuredTextDocumentDownloadVoiceChange = useCallback(async (voiceId, channel = 'text') => {
    if (!activeTextDocumentTree?.id || activeTextDocumentTree.editorModel !== 'structured-v1') return null;
    const metadata = buildTextStructuredAudioDownloadProfileMetadata({
      metadata: activeTextDocumentTree.metadata,
      channel,
      voiceId
    });
    const result = await handleTextLibraryStructuredCommand({
      type: TEXT_LIBRARY_COMMAND_TYPES.UPDATE_DOCUMENT,
      payload: { id: activeTextDocumentTree.id, metadata }
    });
    if (result) addLog('Text Download', `${activeTextDocumentTree.documentType === 'paragraph' ? 'Paragraph narrator' : 'Document fallback'} • ${channel} → ${voiceId || 'Global Edge default'}.`);
    return result;
  }, [activeTextDocumentTree, handleTextLibraryStructuredCommand, addLog]);

  const handleStructuredTextDocumentDownloadModeChange = useCallback(async (mode, channel = 'text') => {
    if (!activeTextDocumentTree?.id || activeTextDocumentTree.editorModel !== 'structured-v1') return null;
    const metadata = buildTextStructuredAudioDownloadProfileMetadata({
      metadata: activeTextDocumentTree.metadata,
      channel,
      mode
    });
    const result = await handleTextLibraryStructuredCommand({
      type: TEXT_LIBRARY_COMMAND_TYPES.UPDATE_DOCUMENT,
      payload: { id: activeTextDocumentTree.id, metadata }
    });
    if (result) addLog('Text Download', `Workspace • ${channel} preset → ${mode || 'default'}.`);
    return result;
  }, [activeTextDocumentTree, handleTextLibraryStructuredCommand, addLog]);

  const handleStructuredTextGlobalPlaybackOrderChange = useCallback((profiles, channel = 'text') => {
    forceStopAll();
    setTextStructuredPreferences(prev => normalizeTextStructuredPreferences(
      buildTextStructuredGlobalAudioPlaybackOrderPreference({ preferences: prev, channel, profiles })
    ));
    addLog('Text Audio Order', `Global • ${channel} → ${(Array.isArray(profiles) ? profiles : []).map(item => typeof item === 'string' ? item : item?.voiceId).filter(Boolean).join(' > ') || 'compatibility fallback'}.`);
    return true;
  }, [forceStopAll, addLog]);

  const handleStructuredTextGlobalTtsOnlyChange = useCallback((enabled) => {
    forceStopAll();
    setTextStructuredPreferences(prev => normalizeTextStructuredPreferences({
      ...prev,
      audioSourceMode: enabled ? TEXT_STRUCTURED_AUDIO_SOURCE_MODES.TTS_ONLY : TEXT_STRUCTURED_AUDIO_SOURCE_MODES.LOCAL_FIRST
    }));
    setStructuredTextPlaybackSourceStatus(null);
    addLog('Text Audio Order', `Global TTS Only → ${enabled ? 'ON' : 'OFF'}.`);
    return true;
  }, [forceStopAll, addLog]);

  const structuredTextResetGuard = canExecuteTextStructuredReset({
    zipImportActive: structuredTextZipImportBusy || Boolean(structuredTextZipImportCoordinatorRef.current?.isActive?.()),
    textLibraryCommandBusy,
    isSystemBusy
  });

  const clearStructuredTextResetRuntimePlaybackState = useCallback(() => {
    forceStopAll();
    setStructuredTextPlaybackSourceStatus(null);
    const docId = activeTextDocumentTree?.id || activeTextDocumentId || null;
    structuredTextResumeCursorRef.current = { documentId: docId, workspaceUid: activeTextDocumentTree?.uid, segmentId: null, orderedList: null };
    if (playbackContextRef.current?.context === TEXT_STRUCTURED_PLAYBACK_CONTEXT) {
      playbackContextRef.current = { ...playbackContextRef.current, orderedListOverride: null };
    }
  }, [forceStopAll, activeTextDocumentTree?.id, activeTextDocumentTree?.uid, activeTextDocumentId]);

  const handleStructuredTextResetGlobalPlaybackPreferences = useCallback((target = 'playback') => {
    const guard = canExecuteTextStructuredReset({
      zipImportActive: structuredTextZipImportBusy || Boolean(structuredTextZipImportCoordinatorRef.current?.isActive?.()),
      textLibraryCommandBusy,
      isSystemBusy
    });
    if (!guard.allowed) {
      addLog('Warn', guard.reason);
      return null;
    }
    clearStructuredTextResetRuntimePlaybackState();
    if (structuredTextAudioGenerationState.running) handleStructuredTextCancelGeneration();
    const mappedScope = target === 'browser-tts'
      ? TEXT_STRUCTURED_RESET_SCOPES.GLOBAL_BROWSER_TTS
      : target === 'all'
        ? TEXT_STRUCTURED_RESET_SCOPES.GLOBAL_BROWSER_TTS_AND_PLAYBACK
        : TEXT_STRUCTURED_RESET_SCOPES.GLOBAL_PLAYBACK;
    const nextPrefs = resetTextStructuredPreferences(textStructuredPreferences, { scope: mappedScope, persist: !bookQaMode });
    setTextStructuredPreferences(nextPrefs);
    if (bookReading && target !== 'browser-tts') {
      const { representation, splitLevel, fullLevel, playback } = normalizeBookReading();
      updateBookReading({ representation, splitLevel, fullLevel, playback });
    }
    addLog('Text Audio Reset', `Reset ${target === 'browser-tts' ? 'Global Browser TTS voices & speeds' : target === 'all' ? 'Global Browser TTS & Playback defaults' : 'Text Player Playback defaults'} without deleting Staging audio.`);
    return nextPrefs;
  }, [structuredTextZipImportBusy, textLibraryCommandBusy, isSystemBusy, structuredTextAudioGenerationState.running, clearStructuredTextResetRuntimePlaybackState, handleStructuredTextCancelGeneration, textStructuredPreferences, addLog, bookQaMode, bookReading, updateBookReading]);

  const handleStructuredTextResetGlobalGenerationPreferences = useCallback((target = 'edge') => {
    if (bookQaMode) return null;
    const guard = canExecuteTextStructuredReset({
      zipImportActive: structuredTextZipImportBusy || Boolean(structuredTextZipImportCoordinatorRef.current?.isActive?.()),
      textLibraryCommandBusy,
      isSystemBusy
    });
    if (!guard.allowed) {
      addLog('Warn', guard.reason);
      return null;
    }
    clearStructuredTextResetRuntimePlaybackState();
    if (structuredTextAudioGenerationState.running) handleStructuredTextCancelGeneration();
    const mappedScope = target === 'bulk'
      ? TEXT_STRUCTURED_RESET_SCOPES.GLOBAL_BULK
      : target === 'all'
        ? TEXT_STRUCTURED_RESET_SCOPES.GLOBAL_EDGE_AND_BULK
        : TEXT_STRUCTURED_RESET_SCOPES.GLOBAL_EDGE;
    const nextPrefs = resetTextStructuredAudioGenerationPreferences(structuredTextAudioGenerationPreferences, { scope: mappedScope });
    setStructuredTextAudioGenerationPreferences(nextPrefs);
    addLog('Text Audio Reset', `Reset ${target === 'bulk' ? 'Bulk Audio defaults (Sonia EN / Gadis ID, Split)' : target === 'all' ? 'Global Edge & Bulk defaults' : 'Global Edge Generation defaults (Sonia EN / Gadis ID, 0% rate, 0Hz pitch)'}.`);
    return nextPrefs;
  }, [structuredTextZipImportBusy, textLibraryCommandBusy, isSystemBusy, structuredTextAudioGenerationState.running, clearStructuredTextResetRuntimePlaybackState, handleStructuredTextCancelGeneration, structuredTextAudioGenerationPreferences, addLog, bookQaMode]);

  const handleStructuredTextResetWorkspaceAudioPreferences = useCallback(async ({ includeSpeakers = false, includeCardsAndSegments = false, scope = TEXT_STRUCTURED_RESET_SCOPES.WORKSPACE } = {}) => {
    if (!activeTextDocumentTree?.id || activeTextDocumentTree.editorModel !== 'structured-v1') return null;
    const guard = canExecuteTextStructuredReset({
      zipImportActive: structuredTextZipImportBusy || Boolean(structuredTextZipImportCoordinatorRef.current?.isActive?.()),
      textLibraryCommandBusy,
      isSystemBusy,
      generationRunning: structuredTextAudioGenerationState.running,
      requireGenerationIdle: true
    });
    if (!guard.allowed) {
      if (structuredTextAudioGenerationState.running) handleStructuredTextCancelGeneration();
      addLog('Warn', guard.reason);
      return null;
    }
    // Match normal per-setting behaviour: narrator changes stop live playback,
    // but Edge Download preset changes do not reset transport or resume cursor.
    if (scope === TEXT_STRUCTURED_RESET_SCOPES.WORKSPACE_BROWSER_TTS) forceStopAll();
    else if (scope === TEXT_STRUCTURED_RESET_SCOPES.WORKSPACE) clearStructuredTextResetRuntimePlaybackState();
    const result = await handleTextLibraryStructuredCommand({
      type: TEXT_LIBRARY_COMMAND_TYPES.RESET_AUDIO_PREFERENCES,
      payload: {
        scope,
        documentId: activeTextDocumentTree.id,
        includeSpeakers: Boolean(includeSpeakers),
        includeCardsAndSegments: Boolean(includeCardsAndSegments)
      }
    });
    if (result) addLog('Text Audio Reset', `Workspace "${activeTextDocumentTree.title || activeTextDocumentTree.id}" ${scope === TEXT_STRUCTURED_RESET_SCOPES.WORKSPACE_EDGE_PRESET ? 'Edge MP3 presets' : scope === TEXT_STRUCTURED_RESET_SCOPES.WORKSPACE_BROWSER_TTS ? 'Browser TTS narrator and speed' : 'audio preferences'} reset to Global inheritance.`);
    return result;
  }, [activeTextDocumentTree, structuredTextZipImportBusy, textLibraryCommandBusy, isSystemBusy, structuredTextAudioGenerationState.running, clearStructuredTextResetRuntimePlaybackState, forceStopAll, handleStructuredTextCancelGeneration, handleTextLibraryStructuredCommand, addLog]);

  const handleStructuredTextResetSpeakerAudioPreferences = useCallback(async ({ speakerId = null, speaker = null, includeSync = true } = {}) => {
    if (!activeTextDocumentTree?.id || activeTextDocumentTree.editorModel !== 'structured-v1') return null;
    const guard = canExecuteTextStructuredReset({
      zipImportActive: structuredTextZipImportBusy || Boolean(structuredTextZipImportCoordinatorRef.current?.isActive?.()),
      textLibraryCommandBusy,
      isSystemBusy,
      generationRunning: structuredTextAudioGenerationState.running,
      requireGenerationIdle: true
    });
    if (!guard.allowed) {
      if (structuredTextAudioGenerationState.running) handleStructuredTextCancelGeneration();
      addLog('Warn', guard.reason);
      return null;
    }
    clearStructuredTextResetRuntimePlaybackState();
    const result = await handleTextLibraryStructuredCommand({
      type: TEXT_LIBRARY_COMMAND_TYPES.RESET_AUDIO_PREFERENCES,
      payload: {
        scope: TEXT_STRUCTURED_RESET_SCOPES.SPEAKERS,
        documentId: activeTextDocumentTree.id,
        speakerId: speakerId || null,
        speaker: speaker || null,
        includeSync: includeSync !== false
      }
    });
    if (result) addLog('Text Audio Reset', `${speaker || speakerId ? `Speaker "${speaker || speakerId}"` : 'All Conversation Speakers'} audio preferences reset.`);
    return result;
  }, [activeTextDocumentTree, structuredTextZipImportBusy, textLibraryCommandBusy, isSystemBusy, structuredTextAudioGenerationState.running, clearStructuredTextResetRuntimePlaybackState, handleStructuredTextCancelGeneration, handleTextLibraryStructuredCommand, addLog]);

  const handleStructuredTextResetCardAudioPreferences = useCallback(async (blockId, { includeSpeakers = true, includeSegments = true } = {}) => {
    if (!activeTextDocumentTree?.id || activeTextDocumentTree.editorModel !== 'structured-v1' || !blockId) return null;
    const guard = canExecuteTextStructuredReset({
      zipImportActive: structuredTextZipImportBusy || Boolean(structuredTextZipImportCoordinatorRef.current?.isActive?.()),
      textLibraryCommandBusy,
      isSystemBusy,
      generationRunning: structuredTextAudioGenerationState.running,
      requireGenerationIdle: true
    });
    if (!guard.allowed) {
      if (structuredTextAudioGenerationState.running) handleStructuredTextCancelGeneration();
      addLog('Warn', guard.reason);
      return null;
    }
    clearStructuredTextResetRuntimePlaybackState();
    const result = await handleTextLibraryStructuredCommand({
      type: TEXT_LIBRARY_COMMAND_TYPES.RESET_AUDIO_PREFERENCES,
      payload: {
        scope: TEXT_STRUCTURED_RESET_SCOPES.CARD,
        documentId: activeTextDocumentTree.id,
        blockId,
        includeSpeakers: includeSpeakers !== false,
        includeSegments: includeSegments !== false
      }
    });
    if (result) addLog('Text Audio Reset', `Card ${blockId} & its Segment audio overrides reset to Workspace/Global inheritance.`);
    return result;
  }, [activeTextDocumentTree, structuredTextZipImportBusy, textLibraryCommandBusy, isSystemBusy, structuredTextAudioGenerationState.running, clearStructuredTextResetRuntimePlaybackState, handleStructuredTextCancelGeneration, handleTextLibraryStructuredCommand, addLog]);

  const handleStructuredTextResetSegmentAudioPreferences = useCallback(async (segmentId) => {
    if (!activeTextDocumentTree?.id || activeTextDocumentTree.editorModel !== 'structured-v1' || !segmentId) return null;
    const guard = canExecuteTextStructuredReset({
      zipImportActive: structuredTextZipImportBusy || Boolean(structuredTextZipImportCoordinatorRef.current?.isActive?.()),
      textLibraryCommandBusy,
      isSystemBusy,
      generationRunning: structuredTextAudioGenerationState.running,
      requireGenerationIdle: true
    });
    if (!guard.allowed) {
      if (structuredTextAudioGenerationState.running) handleStructuredTextCancelGeneration();
      addLog('Warn', guard.reason);
      return null;
    }
    clearStructuredTextResetRuntimePlaybackState();
    const result = await handleTextLibraryStructuredCommand({
      type: TEXT_LIBRARY_COMMAND_TYPES.RESET_AUDIO_PREFERENCES,
      payload: {
        scope: TEXT_STRUCTURED_RESET_SCOPES.SEGMENT,
        documentId: activeTextDocumentTree.id,
        segmentId
      }
    });
    if (result) addLog('Text Audio Reset', `Segment ${segmentId} audio overrides reset to Card/Workspace inheritance.`);
    return result;
  }, [activeTextDocumentTree, structuredTextZipImportBusy, textLibraryCommandBusy, isSystemBusy, structuredTextAudioGenerationState.running, clearStructuredTextResetRuntimePlaybackState, handleStructuredTextCancelGeneration, handleTextLibraryStructuredCommand, addLog]);

  const handleStructuredTextResetGlobalBrowserTts = useCallback(
    () => handleStructuredTextResetGlobalPlaybackPreferences('browser-tts'),
    [handleStructuredTextResetGlobalPlaybackPreferences]
  );
  const handleStructuredTextResetGlobalPlaybackOnly = useCallback(
    () => handleStructuredTextResetGlobalPlaybackPreferences('playback'),
    [handleStructuredTextResetGlobalPlaybackPreferences]
  );
  const handleStructuredTextResetGlobalEdgeOnly = useCallback(
    () => handleStructuredTextResetGlobalGenerationPreferences('edge'),
    [handleStructuredTextResetGlobalGenerationPreferences]
  );
  const handleStructuredTextResetBulkOnly = useCallback(
    () => handleStructuredTextResetGlobalGenerationPreferences('bulk'),
    [handleStructuredTextResetGlobalGenerationPreferences]
  );
  const handleStructuredTextResetWorkspaceDefault = useCallback(
    () => handleStructuredTextResetWorkspaceAudioPreferences({ scope: TEXT_STRUCTURED_RESET_SCOPES.WORKSPACE_BROWSER_TTS }),
    [handleStructuredTextResetWorkspaceAudioPreferences]
  );
  const handleStructuredTextResetWorkspaceEdgePreset = useCallback(
    () => handleStructuredTextResetWorkspaceAudioPreferences({ scope: TEXT_STRUCTURED_RESET_SCOPES.WORKSPACE_EDGE_PRESET }),
    [handleStructuredTextResetWorkspaceAudioPreferences]
  );

  const handleStructuredTextCardPlaybackOrderChange = useCallback(async (blockId, profiles, channel = 'text') => {
    if (!activeTextDocumentTree?.id || activeTextDocumentTree.editorModel !== 'structured-v1' || !blockId) return null;
    const block = (activeTextDocumentTree.blocks || []).find(item => item.id === blockId);
    if (!block) return null;
    forceStopAll();
    const metadata = buildTextStructuredAudioPlaybackOrderMetadata({ metadata: block.metadata, channel, profiles });
    const result = await handleTextLibraryStructuredCommand({
      type: TEXT_LIBRARY_COMMAND_TYPES.UPDATE_BLOCK,
      payload: { id: blockId, metadata }
    });
    if (result) addLog('Text Audio Order', `Card ${blockId} • ${channel} custom order updated.`);
    return result;
  }, [activeTextDocumentTree, forceStopAll, handleTextLibraryStructuredCommand, addLog]);

  const handleStructuredTextSpeakerVoiceChange = useCallback(async (speakerLike, voiceName, channel = 'text') => {
    if (!activeTextDocumentTree?.id || activeTextDocumentTree.editorModel !== 'structured-v1') return null;
    forceStopAll();
    const identity = await ensureStructuredTextSpeakerIdentity(speakerLike);
    if (!identity) return null;
    const metadata = buildTextStructuredSpeakerVoiceProfileV2Metadata({
      metadata: identity.documentMetadata ?? activeTextDocumentTree.metadata,
      speakerId: identity.id,
      channel,
      voiceName
    });
    const result = await handleTextLibraryStructuredCommand({
      type: TEXT_LIBRARY_COMMAND_TYPES.UPDATE_DOCUMENT,
      payload: { id: activeTextDocumentTree.id, metadata }
    });
    if (result) addLog('Text Voice', `${identity.label} • ${channel} → ${voiceName || 'Document default'} • ${identity.id}.`);
    return result;
  }, [activeTextDocumentTree, forceStopAll, ensureStructuredTextSpeakerIdentity, handleTextLibraryStructuredCommand, addLog]);

  const handleStructuredTextSpeakerRateChange = useCallback(async (speakerLike, rateValue, channel = 'text') => {
    if (!activeTextDocumentTree?.id || activeTextDocumentTree.editorModel !== 'structured-v1') return null;
    forceStopAll();
    const identity = await ensureStructuredTextSpeakerIdentity(speakerLike);
    if (!identity) return null;
    const globalChannelRate = Number(
      channel === 'meaning'
        ? (textStructuredPreferences?.browserMeaningRate || textStructuredPreferences?.browserTtsRate || 1)
        : (textStructuredPreferences?.browserTextRate || textStructuredPreferences?.browserTtsRate || 1)
    ) || 1;
    const docRateProfile = getTextStructuredPlaybackRateProfile(activeTextDocumentTree);
    const inheritedRate = Number(docRateProfile?.channels?.[channel] || globalChannelRate) || 1;
    const numericRate = rateValue === null || rateValue === undefined || rateValue === '' ? null : Number(rateValue);
    const rateOverride = numericRate === null || !Number.isFinite(numericRate) || Math.abs(numericRate - inheritedRate) < 1e-6
      ? null
      : numericRate;
    const metadata = buildTextStructuredPlaybackRateProfileMetadata({
      metadata: identity.documentMetadata ?? activeTextDocumentTree.metadata,
      speakerId: identity.id,
      channel,
      rate: rateOverride
    });
    const result = await handleTextLibraryStructuredCommand({
      type: TEXT_LIBRARY_COMMAND_TYPES.UPDATE_DOCUMENT,
      payload: { id: activeTextDocumentTree.id, metadata }
    });
    if (result) {
      const rateLabel = rateOverride === null
        ? `Inherit Default (${inheritedRate.toFixed(1)}×)`
        : `${Number(rateOverride).toFixed(1)}×`;
      addLog('Text Audio', `${identity.label} • ${channel} speed → ${rateLabel} • ${identity.id}.`);
    }
    return result;
  }, [activeTextDocumentTree, textStructuredPreferences, forceStopAll, ensureStructuredTextSpeakerIdentity, handleTextLibraryStructuredCommand, addLog]);

  const handleStructuredTextSyncSpeakerVoice = useCallback(async (channel = 'text', enabled = null) => {
    if (!activeTextDocumentTree?.id || activeTextDocumentTree.editorModel !== 'structured-v1') return null;
    const speakers = collectTextStructuredConversationSpeakerIdentities(activeTextDocumentTree);
    if (speakers.length < 2) return null;
    forceStopAll();
    setStructuredTextPlaybackSourceStatus(null);
    const normalizedChannel = channel === 'meaning' ? 'meaning' : 'text';
    const current = getTextStructuredAudioSyncProfile(activeTextDocumentTree);
    const nextEnabled = typeof enabled === 'boolean' ? enabled : !current.voice?.[normalizedChannel];
    const metadata = buildTextStructuredAudioSyncProfileMetadata({
      metadata: activeTextDocumentTree.metadata,
      kind: 'voice',
      channel: normalizedChannel,
      enabled: nextEnabled
    });
    const result = await handleTextLibraryStructuredCommand({
      type: TEXT_LIBRARY_COMMAND_TYPES.UPDATE_DOCUMENT,
      payload: { id: activeTextDocumentTree.id, metadata }
    });
    if (result) addLog('Text Audio', `${normalizedChannel} voice sync ${nextEnabled ? 'ON' : 'OFF'} • followers ${nextEnabled ? `use ${speakers[0].label} without overwriting their saved voices` : 'restored to their saved voices'}.`);
    return result;
  }, [activeTextDocumentTree, forceStopAll, handleTextLibraryStructuredCommand, addLog]);

  const handleStructuredTextSyncSpeakerRate = useCallback(async (channel = 'text', enabled = null) => {
    if (!activeTextDocumentTree?.id || activeTextDocumentTree.editorModel !== 'structured-v1') return null;
    const speakers = collectTextStructuredConversationSpeakerIdentities(activeTextDocumentTree);
    if (speakers.length < 2) return null;
    forceStopAll();
    setStructuredTextPlaybackSourceStatus(null);
    const normalizedChannel = channel === 'meaning' ? 'meaning' : 'text';
    const current = getTextStructuredAudioSyncProfile(activeTextDocumentTree);
    const nextEnabled = typeof enabled === 'boolean' ? enabled : !current.rate?.[normalizedChannel];
    const metadata = buildTextStructuredAudioSyncProfileMetadata({
      metadata: activeTextDocumentTree.metadata,
      kind: 'rate',
      channel: normalizedChannel,
      enabled: nextEnabled
    });
    const result = await handleTextLibraryStructuredCommand({
      type: TEXT_LIBRARY_COMMAND_TYPES.UPDATE_DOCUMENT,
      payload: { id: activeTextDocumentTree.id, metadata }
    });
    if (result) addLog('Text Audio', `${normalizedChannel} speed sync ${nextEnabled ? 'ON' : 'OFF'} • followers ${nextEnabled ? `use ${speakers[0].label} without overwriting their saved speeds` : 'restored to their saved speeds'}.`);
    return result;
  }, [activeTextDocumentTree, forceStopAll, handleTextLibraryStructuredCommand, addLog]);

  const handleStructuredTextDocumentLocalAudioVoiceChange = useCallback(async (voiceId, channel = 'text') => {
    if (!activeTextDocumentTree?.id || activeTextDocumentTree.editorModel !== 'structured-v1') return null;
    forceStopAll();
    const metadata = buildTextStructuredLocalAudioProfileMetadata({ metadata: activeTextDocumentTree.metadata, channel, voiceId });
    const result = await handleTextLibraryStructuredCommand({ type: TEXT_LIBRARY_COMMAND_TYPES.UPDATE_DOCUMENT, payload: { id: activeTextDocumentTree.id, metadata } });
    if (result) addLog('Text Audio', `Custom local ${channel} → ${voiceId || 'Global TTS'}.`);
    return result;
  }, [activeTextDocumentTree, forceStopAll, handleTextLibraryStructuredCommand, addLog]);

  const handleStructuredTextSpeakerLocalAudioVoiceChange = useCallback(async (speakerLike, voiceId, channel = 'text') => {
    if (!activeTextDocumentTree?.id || activeTextDocumentTree.editorModel !== 'structured-v1') return null;
    forceStopAll();
    const identity = await ensureStructuredTextSpeakerIdentity(speakerLike);
    if (!identity) return null;
    const metadata = buildTextStructuredLocalAudioProfileMetadata({ metadata: identity.documentMetadata ?? activeTextDocumentTree.metadata, channel, voiceId, speakerId: identity.id });
    const result = await handleTextLibraryStructuredCommand({ type: TEXT_LIBRARY_COMMAND_TYPES.UPDATE_DOCUMENT, payload: { id: activeTextDocumentTree.id, metadata } });
    if (result) addLog('Text Audio', `${identity.label} custom local ${channel} → ${voiceId || 'Global TTS'}.`);
    return result;
  }, [activeTextDocumentTree, forceStopAll, ensureStructuredTextSpeakerIdentity, handleTextLibraryStructuredCommand, addLog]);

  const handleStructuredTextSpeakerDownloadVoiceChange = useCallback(async (speakerLike, voiceId, channel = 'text') => {
    if (!activeTextDocumentTree?.id || activeTextDocumentTree.editorModel !== 'structured-v1') return null;
    const identity = await ensureStructuredTextSpeakerIdentity(speakerLike);
    if (!identity) return null;
    const metadata = buildTextStructuredAudioDownloadProfileMetadata({
      metadata: identity.documentMetadata ?? activeTextDocumentTree.metadata,
      channel,
      voiceId,
      speakerId: identity.id
    });
    const result = await handleTextLibraryStructuredCommand({
      type: TEXT_LIBRARY_COMMAND_TYPES.UPDATE_DOCUMENT,
      payload: { id: activeTextDocumentTree.id, metadata }
    });
    if (result) addLog('Text Audio', `${identity.label} • ${channel} download → ${voiceId || 'Global default'} • ${identity.id}.`);
    return result;
  }, [activeTextDocumentTree, ensureStructuredTextSpeakerIdentity, handleTextLibraryStructuredCommand, addLog]);

  const handleStructuredTextCardVoiceChange = useCallback(async (blockId, channel = 'text', voiceName = null, speakerLike = null) => {
    if (!activeTextDocumentTree?.id || activeTextDocumentTree.editorModel !== 'structured-v1') return null;
    const block = (activeTextDocumentTree.blocks || []).find(item => item.id === blockId);
    if (!block) return null;
    forceStopAll();
    const speaker = typeof speakerLike === 'object' ? speakerLike?.label : speakerLike;
    const speakerId = typeof speakerLike === 'object' ? speakerLike?.id : null;
    const metadata = buildTextStructuredVoiceOverrideMetadata({
      metadata: block.metadata,
      channel,
      voiceName,
      speaker,
      speakerId
    });
    const result = await handleTextLibraryStructuredCommand({
      type: TEXT_LIBRARY_COMMAND_TYPES.UPDATE_BLOCK,
      payload: { id: block.id, metadata }
    });
    if (result) addLog('Text Voice', `${block.id}${speaker ? `/${speaker}` : ''} • ${channel} → ${voiceName || 'inherit'}.`);
    return result;
  }, [activeTextDocumentTree, forceStopAll, handleTextLibraryStructuredCommand, addLog]);

  const handleStructuredTextSegmentVoiceChange = useCallback(async (segmentId, channel = 'text', voiceName = null) => {
    if (!activeTextDocumentTree?.id || activeTextDocumentTree.editorModel !== 'structured-v1') return null;
    const block = (activeTextDocumentTree.blocks || []).find(candidate => (candidate.segments || []).some(segment => segment.id === segmentId));
    const segment = (block?.segments || []).find(item => item.id === segmentId);
    if (!segment) return null;
    forceStopAll();
    const metadata = buildTextStructuredVoiceOverrideMetadata({
      metadata: segment.metadata,
      channel,
      voiceName
    });
    const result = await handleTextLibraryStructuredCommand({
      type: TEXT_LIBRARY_COMMAND_TYPES.UPDATE_SEGMENT,
      payload: { id: segment.id, metadata }
    });
    if (result) addLog('Text Voice', `${segment.id} • ${channel} → ${voiceName || 'inherit'}.`);
    return result;
  }, [activeTextDocumentTree, forceStopAll, handleTextLibraryStructuredCommand, addLog]);

  const handleStructuredTextApplyCardPlayerChanges = useCallback(async (blockId, draftChanges = {}) => {
    if (!activeTextDocumentTree?.id || activeTextDocumentTree.editorModel !== 'structured-v1') return null;
    const block = (activeTextDocumentTree.blocks || []).find(item => item.id === blockId);
    if (!block) return null;
    forceStopAll();
    let nextBlockMetadata = { ...(block.metadata || {}) };
    const cardChannels = draftChanges.cardChannels || draftChanges.cardVoices;
    if (cardChannels && typeof cardChannels === 'object') {
      ['text', 'meaning'].forEach(ch => {
        if (Object.prototype.hasOwnProperty.call(cardChannels, ch)) {
          nextBlockMetadata = buildTextStructuredVoiceOverrideMetadata({
            metadata: nextBlockMetadata,
            channel: ch,
            voiceName: cardChannels[ch] || null
          });
        }
      });
    }
    if (draftChanges.speakerIds && typeof draftChanges.speakerIds === 'object') {
      ['text', 'meaning'].forEach(ch => {
        const chMap = draftChanges.speakerIds[ch];
        if (chMap && typeof chMap === 'object') {
          Object.entries(chMap).forEach(([speakerId, voiceName]) => {
            nextBlockMetadata = buildTextStructuredVoiceOverrideMetadata({
              metadata: nextBlockMetadata,
              channel: ch,
              voiceName: voiceName || null,
              speakerId
            });
          });
        }
      });
    }
    const speakersMap = draftChanges.speakers || draftChanges.speakerVoices;
    if (speakersMap && typeof speakersMap === 'object') {
      ['text', 'meaning'].forEach(ch => {
        const chMap = speakersMap[ch];
        if (chMap && typeof chMap === 'object') {
          Object.entries(chMap).forEach(([speakerKey, voiceName]) => {
            nextBlockMetadata = buildTextStructuredVoiceOverrideMetadata({
              metadata: nextBlockMetadata,
              channel: ch,
              voiceName: voiceName || null,
              speaker: speakerKey,
              speakerId: speakerKey.startsWith('SPK_') ? speakerKey : null
            });
          });
        }
      });
    }
    if (Object.prototype.hasOwnProperty.call(draftChanges, 'playbackOrder')) {
      ['text', 'meaning'].forEach(ch => {
        if (draftChanges.playbackOrder && Object.prototype.hasOwnProperty.call(draftChanges.playbackOrder, ch)) {
          nextBlockMetadata = buildTextStructuredAudioPlaybackOrderMetadata({
            metadata: nextBlockMetadata,
            channel: ch,
            profiles: draftChanges.playbackOrder[ch] || []
          });
        }
      });
    } else if (Object.prototype.hasOwnProperty.call(draftChanges, 'cardPlaybackOrder')) {
      nextBlockMetadata = buildTextStructuredAudioPlaybackOrderMetadata({
        metadata: nextBlockMetadata,
        order: draftChanges.cardPlaybackOrder || null
      });
    }
    await handleTextLibraryStructuredCommand({
      type: TEXT_LIBRARY_COMMAND_TYPES.UPDATE_BLOCK,
      payload: { id: block.id, metadata: nextBlockMetadata }
    });
    const segmentMap = draftChanges.segmentChannels || draftChanges.segmentVoices;
    if (segmentMap && typeof segmentMap === 'object') {
      for (const segment of block.segments || []) {
        const segDraft = segmentMap[segment.id];
        if (!segDraft || typeof segDraft !== 'object') continue;
        let nextSegMetadata = { ...(segment.metadata || {}) };
        ['text', 'meaning'].forEach(ch => {
          if (Object.prototype.hasOwnProperty.call(segDraft, ch)) {
            nextSegMetadata = buildTextStructuredVoiceOverrideMetadata({
              metadata: nextSegMetadata,
              channel: ch,
              voiceName: segDraft[ch] || null
            });
          }
        });
        const prevOverride = JSON.stringify(segment.metadata?.audioVoiceOverrideV1 || null);
        const nextOverride = JSON.stringify(nextSegMetadata?.audioVoiceOverrideV1 || null);
        if (prevOverride !== nextOverride) {
          await handleTextLibraryStructuredCommand({
            type: TEXT_LIBRARY_COMMAND_TYPES.UPDATE_SEGMENT,
            payload: { id: segment.id, metadata: nextSegMetadata }
          });
        }
      }
    }
    addLog('Text Voice', `Applied Card Player settings for ${block.id}.`);
    return true;
  }, [activeTextDocumentTree, forceStopAll, handleTextLibraryStructuredCommand, addLog]);

  const handleStructuredTextCardDownloadVoiceChange = useCallback(async (blockId, channel = 'text', voiceId = null, speakerLike = null) => {
    if (!activeTextDocumentTree?.id || activeTextDocumentTree.editorModel !== 'structured-v1') return null;
    const block = (activeTextDocumentTree.blocks || []).find(item => item.id === blockId);
    if (!block) return null;
    const speaker = typeof speakerLike === 'object' ? speakerLike?.label : speakerLike;
    const speakerId = typeof speakerLike === 'object' ? speakerLike?.id : null;
    const metadata = buildTextStructuredAudioDownloadProfileMetadata({
      metadata: block.metadata,
      channel,
      voiceId,
      speaker,
      speakerId
    });
    const result = await handleTextLibraryStructuredCommand({
      type: TEXT_LIBRARY_COMMAND_TYPES.UPDATE_BLOCK,
      payload: { id: block.id, metadata }
    });
    if (result) addLog('Text Download', `${block.id}${speaker ? `/${speaker}` : ''} • ${channel} → ${voiceId || 'global Edge default'}.`);
    return result;
  }, [activeTextDocumentTree, handleTextLibraryStructuredCommand, addLog]);

  const handleStructuredTextCardDownloadModeChange = useCallback(async (blockId, channel = 'text', mode = 'default') => {
    if (!activeTextDocumentTree?.id || activeTextDocumentTree.editorModel !== 'structured-v1') return null;
    const block = (activeTextDocumentTree.blocks || []).find(item => item.id === blockId);
    if (!block) return null;
    const metadata = buildTextStructuredAudioDownloadProfileMetadata({ metadata: block.metadata, channel, mode });
    const result = await handleTextLibraryStructuredCommand({
      type: TEXT_LIBRARY_COMMAND_TYPES.UPDATE_BLOCK,
      payload: { id: block.id, metadata }
    });
    if (result) addLog('Text Download', `${block.id} • ${channel} preset → ${mode}.`);
    return result;
  }, [activeTextDocumentTree, handleTextLibraryStructuredCommand, addLog]);

  const handleStructuredTextSegmentDownloadVoiceChange = useCallback(async (segmentId, channel = 'text', voiceId = null) => {
    if (!activeTextDocumentTree?.id || activeTextDocumentTree.editorModel !== 'structured-v1') return null;
    const block = (activeTextDocumentTree.blocks || []).find(candidate => (candidate.segments || []).some(segment => segment.id === segmentId));
    const segment = (block?.segments || []).find(item => item.id === segmentId);
    if (!segment) return null;
    const metadata = buildTextStructuredAudioDownloadProfileMetadata({ metadata: segment.metadata, channel, voiceId });
    const result = await handleTextLibraryStructuredCommand({
      type: TEXT_LIBRARY_COMMAND_TYPES.UPDATE_SEGMENT,
      payload: { id: segment.id, metadata }
    });
    if (result) addLog('Text Download', `${segment.id} • ${channel} → ${voiceId || 'inherit'}.`);
    return result;
  }, [activeTextDocumentTree, handleTextLibraryStructuredCommand, addLog]);

  const handleStructuredTextSegmentDownloadModeChange = useCallback(async (segmentId, channel = 'text', mode = 'default') => {
    if (!activeTextDocumentTree?.id || activeTextDocumentTree.editorModel !== 'structured-v1') return null;
    const block = (activeTextDocumentTree.blocks || []).find(candidate => (candidate.segments || []).some(segment => segment.id === segmentId));
    const segment = (block?.segments || []).find(item => item.id === segmentId);
    if (!segment) return null;
    const metadata = buildTextStructuredAudioDownloadProfileMetadata({ metadata: segment.metadata, channel, mode });
    const result = await handleTextLibraryStructuredCommand({
      type: TEXT_LIBRARY_COMMAND_TYPES.UPDATE_SEGMENT,
      payload: { id: segment.id, metadata }
    });
    if (result) addLog('Text Download', `${segment.id} • ${channel} preset → ${mode}.`);
    return result;
  }, [activeTextDocumentTree, handleTextLibraryStructuredCommand, addLog]);

  const handleStructuredTextPreviewTts = useCallback(async (segmentId, channel = 'text') => {
    if (structuredTextAudioGenerationState.running) return null;
    const item = structuredTextPlaybackList.find(candidate => (candidate?.segmentId || candidate?.id) === segmentId);
    if (!item) return null;
    const content = channel === 'meaning' ? item.meaning : item.text;
    if (!String(content || '').trim()) return null;
    const voiceState = resolveStructuredTextChannelVoiceState(item, channel);
    if (!isBrowserTtsSpeechSupported({ synth })) {
      addLog('Warn', `Text TTS Preview: Browser TTS API is unavailable for ${segmentId}/${channel}.`);
      return null;
    }
    return safePlayTransition(async () => {
      addLog('Text TTS', `${segmentId}/${channel} • ${voiceState.assignmentSource || 'global'} • ${voiceState.requestedVoiceId || voiceState.ttsVoice?.name || 'Browser system default'}.`);
      return executeBrowserTtsPlaybackService({
        textToRead: content,
        overrideVoice: voiceState.ttsVoice || null,
        selectedVoiceRef: { current: voiceState.ttsVoice || null },
        stopSignalRef,
        playbackSessionRef,
        pauseStateRef,
        synth,
        currentUtteranceRef,
        ttsReplayRef,
        playbackResolveRef,
        rateRef: null,
        rate: resolveStructuredTextItemPlaybackRate(item, channel),
        pitch: 1
      });
    });
  }, [structuredTextAudioGenerationState.running, structuredTextPlaybackList, resolveStructuredTextChannelVoiceState, resolveStructuredTextItemPlaybackRate, safePlayTransition, addLog, stopSignalRef, playbackSessionRef, pauseStateRef, synth, currentUtteranceRef, ttsReplayRef, playbackResolveRef]);

  const handleStructuredTextGenerateCardAudio = useCallback((blockId, channels = null, options = {}) => {
    if (!activeTextDocumentTree) return null;
    const missingOnly = options.missingOnly !== false;
    const resolutionPreferences = structuredTextFullDownloadResolutionPreferencesRef.current;
    const splitJobs = buildTextStructuredGenerationJobs({
      documentTree: activeTextDocumentTree,
      preferences: resolutionPreferences,
      blockId,
      channels,
      segmentIds: options.segmentIds || null
    });
    const targetBlock = (activeTextDocumentTree.blocks || []).find(item => item.id === blockId) || null;
    const missingFullJobs = (options.includeMissingFull === true && missingOnly && targetBlock)
      ? buildTextStructuredCardMissingFullRequirements({
          documentTree: activeTextDocumentTree,
          block: targetBlock,
          channels,
          preferences: resolutionPreferences,
          runtimeFullAudio: structuredTextFullAudioRuntimeUrlsRef.current,
          stagingRecords: structuredTextAudioStagingRecordsRef.current
        })
      : [];
    if (!missingFullJobs.length) {
      return runStructuredTextAudioGenerationBatch(splitJobs, { missingOnly });
    }
    const selectedSplitJobs = splitJobs.filter(job =>
      shouldDownloadTextStructuredCoverageSlot(job?.coverage || { status: job?.coverageStatus || 'missing' })
    );
    return runStructuredTextAudioGenerationBatch([...selectedSplitJobs, ...missingFullJobs], { missingOnly: true });
  }, [activeTextDocumentTree, runStructuredTextAudioGenerationBatch]);

  const handleStructuredTextGenerateSpeakerAudio = useCallback((blockId, speaker, channels = null, options = {}) => {
    if (!activeTextDocumentTree) return null;
    const jobs = buildTextStructuredGenerationJobs({
      documentTree: activeTextDocumentTree,
      preferences: structuredTextFullDownloadResolutionPreferencesRef.current,
      blockId,
      speaker,
      channels
    });
    return runStructuredTextAudioGenerationBatch(jobs, { missingOnly: options.missingOnly !== false });
  }, [activeTextDocumentTree, runStructuredTextAudioGenerationBatch]);

  const resolveStructuredTextManualReadySlot = useCallback((segmentId, channel = 'text') => {
    const key = buildTextStructuredRuntimeAudioKey(segmentId, channel);
    const coverage = structuredTextAudioCoverageMap?.[key] || null;
    if (!coverage || coverage.status !== 'ready' || !coverage.variantId) return null;
    const variantId = String(coverage.variantId || '').toUpperCase();
    const variant = (textLibrarySnapshot?.audioVariants || []).find(item => String(item?.id || '').toUpperCase() === variantId) || null;
    const runtime = structuredTextAudioRuntimeUrlsRef.current?.[variantId] || null;
    if (!variant || !runtime) return null;
    return { key, coverage, variant, runtime };
  }, [structuredTextAudioCoverageMap, textLibrarySnapshot?.audioVariants]);

  const resolveStructuredTextBatchReadySlot = useCallback(slot => {
    const coverage = slot?.coverage || null;
    if (!coverage || coverage.status !== 'ready' || !coverage.variantId) return null;
    const variantId = String(coverage.variantId || '').toUpperCase();
    const variant = (textLibrarySnapshot?.audioVariants || []).find(item => String(item?.id || '').toUpperCase() === variantId) || null;
    const runtime = structuredTextAudioRuntimeUrlsRef.current?.[variantId] || null;
    if (!variant || !runtime) return null;
    return { key: slot?.key || buildTextStructuredRuntimeAudioKey(slot?.segmentId, slot?.channel), coverage, variant, runtime };
  }, [textLibrarySnapshot?.audioVariants]);

  const readStructuredTextManualReadyBlob = useCallback(async runtime => {
    if (!runtime) return null;
    if (runtime.stagingBacked && runtime.stagingId) return getTextAudioStagingBlob(runtime.stagingId);
    if (runtime.folderBacked) return readTextStructuredAudioFolderRuntimeBlob(runtime);
    if (runtime.zipBacked) return readTextStructuredAudioZipRuntimeBlob(runtime);
    if (runtime.url) {
      const response = await fetch(runtime.url);
      if (!response.ok) throw new Error(`Unable to read Text audio (${response.status}).`);
      return response.blob();
    }
    if (runtime.zipFallback?.zipBacked) return readTextStructuredAudioZipRuntimeBlob(runtime.zipFallback);
    return null;
  }, []);

  const handleStructuredTextExportAudioMp3 = useCallback(async (segmentId, channel = 'text') => {
    if (bookQaMode) throw new Error('Recorded audio export is unavailable in A1a Book QA.');
    const resolved = resolveStructuredTextManualReadySlot(segmentId, channel);
    if (!resolved) {
      addLog('Warn', `Text MP3 export: ${segmentId}/${channel} is not Ready on the resolved download voice.`);
      return { status: 'missing' };
    }
    try {
      const blob = await readStructuredTextManualReadyBlob(resolved.runtime);
      if (!blob) throw new Error('Ready metadata exists but binary audio is unavailable. Check Text Staging or re-import the Portable ZIP.');
      const filename = resolved.runtime.filename || resolved.coverage.filename || resolved.variant.filename || `${String(segmentId).toUpperCase()}__${String(channel).toUpperCase()}.mp3`;
      const url = URL.createObjectURL(blob);
      triggerBrowserDownload(url, filename);
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      if (resolved.runtime.stagingBacked && resolved.runtime.stagingId) {
        await markAudioStagingExported(resolved.runtime.stagingId, { kind: 'mp3', filename });
      }
      addLog('Text Audio', `MP3 export: ${segmentId}/${channel} • ${resolved.coverage.sourceType || 'runtime'} • ${filename}.`);
      return { status: 'download-triggered', filename, sourceType: resolved.coverage.sourceType || 'runtime' };
    } catch (error) {
      addLog('Error', `Text MP3 export failed: ${error?.message || error}`);
      return { status: 'error', error };
    }
  }, [bookQaMode, resolveStructuredTextManualReadySlot, readStructuredTextManualReadyBlob, addLog]);

  const handleStructuredTextExportCardZip = useCallback((blockId, options = {}) => {
    if (bookQaMode) throw new Error('Recorded audio export is unavailable in A1a Book QA.');
    return executeStructuredTextCardZipExport({
    documentTree: activeTextDocumentTree,
    blockId,
    options,
    preferences: structuredTextDownloadResolutionPreferences,
    runtimeFullAudio: structuredTextFullAudioRuntimeUrlsRef.current,
    resolveManualReadySlot: resolveStructuredTextManualReadySlot,
    readBlob: readStructuredTextManualReadyBlob,
    addLog
  });
  }, [bookQaMode, activeTextDocumentTree, structuredTextDownloadResolutionPreferences, resolveStructuredTextManualReadySlot, readStructuredTextManualReadyBlob, addLog]);

  const handleStructuredTextExportFullCardAudio = useCallback((blockId, channel = 'text') => {
    if (bookQaMode) throw new Error('Recorded audio export is unavailable in A1a Book QA.');
    return executeStructuredTextFullCardAudioExport({
    documentTree: activeTextDocumentTree,
    blockId,
    channel,
    preferences: structuredTextDownloadResolutionPreferences,
    runtimeFullAudio: structuredTextFullAudioRuntimeUrlsRef.current,
    resolveManualReadySlot: resolveStructuredTextManualReadySlot,
    readBlob: readStructuredTextManualReadyBlob,
    addLog
  });
  }, [bookQaMode, activeTextDocumentTree, structuredTextDownloadResolutionPreferences, resolveStructuredTextManualReadySlot, readStructuredTextManualReadyBlob, addLog]);

  const handleStructuredTextBatchExportReadyMp3 = useCallback(() => {
    if (bookQaMode) throw new Error('Recorded audio export is unavailable in A1a Book QA.');
    const batchContext = resolveLiveStructuredTextBatchContext();
    return executeStructuredTextBatchReadyMp3Export({
      batchSelection: batchContext.selection,
      targetTrees: batchContext.targetTrees,
      preferences: structuredTextFullDownloadResolutionPreferencesRef.current,
      runtimeFullAudio: structuredTextFullAudioRuntimeUrlsRef.current,
      resolveBatchReadySlot: resolveStructuredTextBatchReadySlot,
      readBlob: readStructuredTextManualReadyBlob,
      addLog
    });
  }, [bookQaMode, resolveLiveStructuredTextBatchContext, resolveStructuredTextBatchReadySlot, readStructuredTextManualReadyBlob, addLog]);

  const handleStructuredTextBatchExportConsolidatedZip = useCallback(({ partial = false } = {}) => {
    if (bookQaMode) throw new Error('Recorded audio export is unavailable in A1a Book QA.');
    const batchContext = resolveLiveStructuredTextBatchContext();
    return executeStructuredTextBatchConsolidatedZipExport({
      partial,
      batchSelection: batchContext.selection,
      targetTrees: batchContext.targetTrees,
      preferences: structuredTextFullDownloadResolutionPreferencesRef.current,
      runtimeFullAudio: structuredTextFullAudioRuntimeUrlsRef.current,
      resolveBatchReadySlot: resolveStructuredTextBatchReadySlot,
      readBlob: readStructuredTextManualReadyBlob,
      addLog
    });
  }, [bookQaMode, resolveLiveStructuredTextBatchContext, resolveStructuredTextBatchReadySlot, readStructuredTextManualReadyBlob, addLog]);

  const handleStructuredTextBulkExport = useCallback(async ({ format = null, auto = false } = {}) => {
    if (bookQaMode) throw new Error('Recorded audio export is unavailable in A1a Book QA.');
    const batchContext = resolveLiveStructuredTextBatchContext();
    const exportPlan = batchContext.getBulkExportPlan() || { physical: [], coverage: {} };
    const physical = Array.isArray(exportPlan.physical) ? exportPlan.physical : [];
    const targetFormat = format || structuredTextAudioGenerationPreferences.bulkExportFormat || TEXT_STRUCTURED_BULK_EXPORT_FORMATS.PORTABLE_ZIP;
    if (!physical.length) {
      addLog('Warn', `Bulk Export${auto ? ' (Auto)' : ''}: no Ready Staging physical audio matches the current scope / voice / representation policy.`);
      return { status: 'empty', format: targetFormat, exported: 0 };
    }

    const batchSelection = batchContext.selection;
    const scopeLabel = batchSelection?.documents?.length === 1
      ? (batchSelection.documents[0]?.title || activeTextDocumentTree?.title || 'Text')
      : `${batchSelection?.documents?.length || 0}_Workspaces`;
    const readPhysical = async (entry, index) => {
      const blob = await getTextAudioStagingBlob(entry?.stagingRecord?.id);
      if (!blob) throw new Error(`Staging binary unavailable for ${entry?.physicalKey || `entry ${index + 1}`}.`);
      return { entry, blob, index };
    };

    try {
      if (targetFormat === TEXT_STRUCTURED_BULK_EXPORT_FORMATS.AUDIO_ONLY_DIRECT) {
        let exported = 0;
        let failed = 0;
        for (let offset = 0; offset < physical.length; offset += DIRECT_MP3_BATCH_LIMIT) {
          const wave = physical.slice(offset, offset + DIRECT_MP3_BATCH_LIMIT);
          for (let waveIndex = 0; waveIndex < wave.length; waveIndex += 1) {
            const index = offset + waveIndex;
            const entry = wave[waveIndex];
            try {
              const { blob } = await readPhysical(entry, index);
              const filename = buildTextBulkAudioOnlyFilename(entry, index);
              const url = URL.createObjectURL(blob);
              triggerBrowserDownload(url, filename);
              window.setTimeout(() => URL.revokeObjectURL(url), 5000);
              if (entry?.stagingRecord?.id) await markAudioStagingExported(entry.stagingRecord.id, { kind: 'audio-only-direct', filename });
              exported += 1;
            } catch (error) {
              failed += 1;
              addLog('Warn', `Bulk Audio-Only direct skipped ${entry?.physicalKey || index}: ${error?.message || error}`);
            }
          }
          if (offset + DIRECT_MP3_BATCH_LIMIT < physical.length) await new Promise(resolve => setTimeout(resolve, 300));
        }
        addLog('Text Audio', `Bulk Audio-Only Direct${auto ? ' Auto Export' : ''}: ${exportPlan.coverage?.logicalReady || 0} logical Ready → ${physical.length} unique physical • exported ${exported}${failed ? ` • failed ${failed}` : ''}.`);
        return { status: failed ? 'completed-with-errors' : 'completed', format: targetFormat, exported, failed, logicalReady: exportPlan.coverage?.logicalReady || 0, physicalReady: physical.length };
      }

      const chunks = [];
      let current = [];
      let currentBytes = 0;
      for (const entry of physical) {
        const bytes = Math.max(0, Number(entry?.stagingRecord?.size || 0));
        if (current.length && currentBytes + bytes > TEXT_AUDIO_STAGING_ZIP_MAX_BYTES) {
          chunks.push(current);
          current = [];
          currentBytes = 0;
        }
        current.push(entry);
        currentBytes += bytes;
      }
      if (current.length) chunks.push(current);

      const results = [];
      for (let chunkIndex = 0; chunkIndex < chunks.length; chunkIndex += 1) {
        if (chunkIndex > 0) await new Promise(resolve => setTimeout(resolve, TEXT_MULTI_PART_ZIP_WAVE_DELAY_MS));
        const chunk = chunks[chunkIndex];
        const loaded = [];
        for (const entry of chunk) loaded.push(await readPhysical(entry, physical.indexOf(entry)));
        const partNo = chunks.length > 1 ? chunkIndex + 1 : null;

        if (targetFormat === TEXT_STRUCTURED_BULK_EXPORT_FORMATS.AUDIO_ONLY_ZIP) {
          const entries = loaded.map(({ entry, blob, index }) => ({ filename: buildTextBulkAudioOnlyFilename(entry, index), blob }));
          const filename = buildTextBulkArchiveFilename({ kind: 'audio-only', scopeLabel, partNo });
          const result = await triggerBrowserZipDownload({ entries, filename });
          const ids = chunk.map(entry => entry?.stagingRecord?.id).filter(Boolean);
          if (ids.length) await markAudioStagingExported(ids, { kind: 'audio-only-zip', filename });
          results.push({ ...result, filename, physical: chunk.length });
          continue;
        }

        const manifest = buildProLingoTextAudioManifest({
          entries: loaded.map(({ entry, blob }) => {
            const isFull = entry.representation === 'full';
            return {
              representation: entry.representation,
              identity: entry.physicalKey,
              rf: isFull ? null : entry.physicalKey,
              fullArtifactFingerprint: isFull ? entry.physicalKey : null,
              filename: entry.canonicalFilename || entry.stagingRecord?.filename || `${entry.physicalKey}.${String(blob.type || '').includes('wav') ? 'wav' : 'mp3'}`,
              mimeType: blob.type || entry.mimeType || null,
              size: Number(blob.size || 0),
              render: isFull
                ? entry.stagingRecord?.metadata?.fullArtifactDescriptorV1 || null
                : entry.stagingRecord?.metadata?.audioRenderDescriptorV1 || entry.stagingRecord?.metadata?.renderDescriptor || null,
              references: entry.references || []
            };
          }),
          source: {
            kind: 'bulk-portable-audio',
            appVersion: APP_VERSION,
            checkpointId: APP_CHECKPOINT_ID,
            scope: structuredTextBatchScope?.scopeMode || 'workspace',
            voicePolicy: structuredTextAudioGenerationPreferences.bulkExportVoicePolicy || 'all-selected',
            representation: structuredTextAudioGenerationPreferences.bulkExportRepresentation || 'split',
            logicalReady: exportPlan.coverage?.logicalReady || 0,
            uniquePhysicalReady: exportPlan.coverage?.uniquePhysicalReady || physical.length
          }
        });
        const entries = loaded.map(({ entry, blob }) => ({ filename: entry.canonicalFilename || entry.stagingRecord?.filename || `${entry.physicalKey}.mp3`, blob }));
        entries.push({ filename: TEXT_AUDIO_MANIFEST_FILENAME, blob: new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json' }) });
        entries.push({ filename: TEXT_AUDIO_INDEX_FILENAME, blob: new Blob([buildTextAudioIndexCsv(manifest)], { type: 'text/csv;charset=utf-8' }) });
        const filename = buildTextBulkArchiveFilename({ kind: 'portable', scopeLabel, partNo });
        const result = await triggerBrowserZipDownload({ entries, filename });
        const ids = chunk.map(entry => entry?.stagingRecord?.id).filter(Boolean);
        if (ids.length) await markAudioStagingExported(ids, { kind: 'portable-zip', filename });
        results.push({ ...result, filename, physical: chunk.length, manifestEntries: manifest.entries.length });
      }

      const label = targetFormat === TEXT_STRUCTURED_BULK_EXPORT_FORMATS.AUDIO_ONLY_ZIP ? 'Audio-Only ZIP' : 'Portable ZIP';
      addLog('Text Audio', `Bulk ${label}${auto ? ' Auto Export' : ''}: ${exportPlan.coverage?.logicalReady || 0} logical Ready → ${physical.length} unique physical • ${results.length} ZIP${results.length === 1 ? '' : 's'}.`);
      return { status: 'completed', format: targetFormat, logicalReady: exportPlan.coverage?.logicalReady || 0, physicalReady: physical.length, results };
    } catch (error) {
      addLog('Error', `Bulk Export failed: ${error?.message || error}`);
      return { status: 'error', format: targetFormat, error };
    }
  }, [bookQaMode, resolveLiveStructuredTextBatchContext, structuredTextAudioGenerationPreferences, structuredTextBatchScope?.scopeMode, activeTextDocumentTree?.title, addLog]);

  useEffect(() => {
    if (!structuredTextPendingAutoExport || structuredTextAudioGenerationState.running) return;
    const pending = structuredTextPendingAutoExport;
    // Clear before dispatch to make this edge-triggered even if export fails. A new generation
    // session may arm a new request independently.
    setStructuredTextPendingAutoExport(null);
    void handleStructuredTextBulkExport({
      format: pending.format || structuredTextAudioGenerationPreferences.bulkExportFormat,
      auto: true
    });
  }, [structuredTextPendingAutoExport, structuredTextAudioGenerationState.running, structuredTextBulkExportPlan, handleStructuredTextBulkExport, structuredTextAudioGenerationPreferences.bulkExportFormat]);

  const handleStructuredTextEdgeHealthCheck = useCallback(async () => {
    if (bookQaMode) return null;
    if (structuredTextAudioGenerationState.running || structuredTextEdgeHealth.status === 'testing') return null;
    const generationVoiceState = resolveTextStructuredGenerationVoiceState({
      channel: 'text',
      requestedDownloadVoiceId: structuredTextAudioGenerationPreferences.edgeTextVoiceId,
      preferences: structuredTextAudioGenerationPreferences,
      edgeVoices
    });
    setStructuredTextEdgeHealth({ status: 'testing', message: `Testing ${generationVoiceState.engineVoiceId}...` });
    try {
      const result = await executeTextStructuredEdgeHealthCheck({ voiceId: generationVoiceState.engineVoiceId });
      const testedVoiceId = result?.voiceId || generationVoiceState.engineVoiceId;
      if (testedVoiceId && isEdgeVoiceUnavailable(testedVoiceId, edgeVoices)) {
        setEdgeVoices(prev => applyEdgeVoiceCompatibilityResult(prev, testedVoiceId, { available: true }));
      }
      const message = `${testedVoiceId} • ${Math.max(1, Math.round(result.size / 1024))} KB`;
      setStructuredTextEdgeHealth({ status: 'online', message });
      addLog('Text Edge', `Online • ${message}`);
      return result;
    } catch (error) {
      const message = error?.message || String(error);
      if (generationVoiceState.engineVoiceId && (error?.status === 422 || error?.code === 'EDGE_VOICE_UNSUPPORTED')) {
        setEdgeVoices(prev => applyEdgeVoiceCompatibilityResult(prev, generationVoiceState.engineVoiceId, {
          available: false,
          diagnostic: message
        }));
      }
      setStructuredTextEdgeHealth({ status: 'error', message });
      addLog('Error', `Text Edge health: ${message}`);
      return { status: 'error', error: message, httpStatus: error?.status ?? null, code: error?.code || null };
    }
  }, [structuredTextAudioGenerationState.running, structuredTextEdgeHealth.status, defaultStructuredTextVoiceId, structuredTextAudioGenerationPreferences, edgeVoices, setEdgeVoices, addLog, bookQaMode]);

  const handleStructuredTextRemoveAudioVariant = useCallback(async (variantId) => {
    if (bookQaMode) throw new Error('Audio metadata and staging deletion are unavailable in A1a Book QA.');
    const id = String(variantId || '').toUpperCase();
    if (!id) return null;
    const runtime = structuredTextAudioRuntimeUrlsRef.current?.[id] || null;
    const variant = (textLibrarySnapshot?.audioVariants || []).find(item => String(item?.id || '').toUpperCase() === id) || null;

    // Legacy compatibility: old direct Folder/ZIP runtime handles remain source-owned.
    // New P4 Portable ZIP audio is Staging-backed and follows the shared-release path.
    if (runtime?.folderBacked || runtime?.zipBacked) {
      addLog('Warn', `${id}: legacy external audio is source-owned. Portable ZIP imports should be Staging-backed; detach the legacy source instead of deleting it here.`);
      return { status: 'protected-external-source' };
    }

    if (runtime?.stagingBacked && runtime?.stagingId) {
      const stagingId = runtime.stagingId;
      const rf = String(runtime?.renderFingerprint || variant?.metadata?.audioRenderFingerprintV1 || '').toLowerCase();
      const sharedRuntimeIds = Object.entries(structuredTextAudioRuntimeUrlsRef.current || {})
        .filter(([, entry]) => entry?.stagingBacked && (
          String(entry?.stagingId || '') === String(stagingId)
          || (rf && String(entry?.renderFingerprint || '').toLowerCase() === rf)
        ))
        .map(([variantKey]) => String(variantKey || '').toUpperCase())
        .filter(Boolean);
      if (sharedRuntimeIds.length > 1 && typeof window !== 'undefined') {
        const confirmed = window.confirm(`This staged RF is shared by ${sharedRuntimeIds.length} logical audio slot(s). Releasing the physical staged file will make every shared slot no longer Ready until Portable ZIP re-import or regeneration. Continue?`);
        if (!confirmed) return { status: 'cancelled-shared-release', variantId: id, stagingId, sharedCount: sharedRuntimeIds.length };
      }
      await releaseAudioStagingBlobs([stagingId], { reason: 'text-manual-shared-rf-release' });
      const stagedRecord = structuredTextAudioStagingRecordsRef.current.get(stagingId) || null;
      if (stagedRecord) forgetStructuredTextStagingRecord(stagedRecord);
      const affected = new Set(sharedRuntimeIds.length ? sharedRuntimeIds : [id]);
      for (const [pendingId, entry] of [...structuredTextAudioPendingRuntimeRef.current.entries()]) {
        if (affected.has(String(pendingId || '').toUpperCase())
          || (entry?.stagingBacked && String(entry?.stagingId || '') === String(stagingId))
          || (rf && entry?.stagingBacked && String(entry?.renderFingerprint || '').toLowerCase() === rf)) {
          structuredTextAudioPendingRuntimeRef.current.delete(pendingId);
        }
      }
      setStructuredTextAudioRuntimeUrls(prev => {
        const next = { ...prev };
        Object.entries(prev || {}).forEach(([variantKey, entry]) => {
          const samePhysical = entry?.stagingBacked && (
            String(entry?.stagingId || '') === String(stagingId)
            || (rf && String(entry?.renderFingerprint || '').toLowerCase() === rf)
          );
          if (!samePhysical) return;
          if (entry?.zipFallback?.zipBacked) next[variantKey] = entry.zipFallback;
          else delete next[variantKey];
        });
        return next;
      });
      addLog('Text Audio', `Released one shared staged RF for ${affected.size} logical slot${affected.size === 1 ? '' : 's'}. Core audio metadata/history remains; coverage is now metadata-only unless a legacy external source still resolves it.`);
      return { status: 'released-shared-staging', variantId: id, stagingId, sharedCount: affected.size, renderFingerprint: rf || null };
    }

    // Manually attached local runtime files remain removable. Generated history
    // without an owned staged binary is intentionally kept as history-only metadata.
    if (String(variant?.source || '').toLowerCase() !== 'file' && !runtime?.url) {
      return { status: 'history-only' };
    }
    const result = await handleTextLibraryStructuredCommand({
      type: TEXT_LIBRARY_COMMAND_TYPES.DELETE_AUDIO_VARIANT,
      payload: { id }
    });
    if (!result) return null;
    setStructuredTextAudioRuntimeUrls(prev => {
      const previous = prev?.[id];
      if (previous?.url) { try { URL.revokeObjectURL(previous.url); } catch {} }
      const next = { ...prev };
      delete next[id];
      return next;
    });
    addLog('Text Audio', `Removed local manual audio variant ${id}.`);
    return result;
  }, [bookQaMode, textLibrarySnapshot?.audioVariants, handleTextLibraryStructuredCommand, forgetStructuredTextStagingRecord, addLog]);


  const handleSmartNav = (direction) => executeSmartPlaybackNavigation({
    direction, setActiveMenuId, justSwitchedTab, playingIndex, playingContext: compatibleItemPlaybackContext, mode,
    tableViewMode, currentIndex, getBasePlaybackListForContext, vocabularyPlayOrderRef,
    resolveVocabularyPlaybackList, activeVocabularyOrderRef, playbackContextRef, setCurrentIndex,
    setPlayingContext, startGlobalPlayback
  });
  
  const mediaActionsRef = useRef(null);
  useLayoutEffect(() => {
    mediaActionsRef.current = { pause: pausePlayback, resume: resumePlayback, stop: forceStopAll };
  });
  useEffect(() => {
    const binding = executeMediaSessionLifecycleService({
      refs: { playbackContextRef, playbackSessionRef, stopSignalRef, pauseStateRef },
      actionsRef: mediaActionsRef,
      readCollectionTitle: id => textLibrarySnapshotRef.current?.collections?.find(collection => collection.id === id)?.title
    });
    mediaSessionBindingRef.current = binding;
    return () => {
      mediaSessionBindingRef.current = null;
      binding?.dispose();
    };
  }, [playbackContextRef, playbackSessionRef, stopSignalRef, pauseStateRef]);
  useEffect(() => { mediaSessionBindingRef.current?.sync(); }, [textLibrarySnapshot]);

  const cyclePlaybackMode = () => {
      setPlaybackMode(resolveNextPlaybackMode(playbackMode));
  };

  useWorkOwner(reason => {
    const environment = reason === 'environment';
    if (!environment && !(['reconnect', 'library'].includes(reason) && bookQaMode)) return;
    const playback = readOwnedPlaybackSession(nowPlayingRefs) || isPlaying || isPaused || independentPlayingId;
    return { busy: isSystemBusy || textLibraryCommandBusy || structuredTextZipImportBusy
      || structuredTextAudioGenerationState.running || bookQaRefreshing || bookQaSessionState?.pending,
      token: playbackSessionRef.current,
      question: playback ? 'Stop playback and leave this workspace?' : null,
      commit: playback ? () => forceStopAll() : undefined };
  });
  const changeEnvironment = (targetMode, traverse = false) => {
    if (targetMode === mode && appVisible) return traverse ? () => true : true;
    const home = targetMode === 'landing';
    if (!(home && goHome) && !['table', 'text', 'legacy'].includes(targetMode)) return false;
    if ((isolatedBook && targetMode !== 'text') || (uatTable && targetMode !== 'table') || isSystemBusy || tableBusy()) return false;
    const accept = productionBook ? prepareDeparture('environment') : () => true;
    if (!accept) return false;
    const commit = () => {
      if (tableBusy() || !accept()) return false;
      if (productionBook) {
        const carry = !traverse && appVisible && !isMobile && !window.matchMedia('(max-width: 767px)').matches
          && ((mode === 'table' && targetMode === 'text') || (bookQaMode && targetMode === 'table'));
        announcePresentationOverlayOpen(carry ? 'desktop-visit' : 'environment');
        if (!carry) setPlayerDetails(false);
        setActiveMenuId(null);
        setMobileTab('player');
        if (!carry) setIsSidebarOpen(false);
        setShowAppBar(true);
        setBookQaQuickAudioOpen(false);
        setIsChangeReviewOpen(false);
        setBatchOpenGuarded(false);
      }
      if (home) goHome();
      else {
        switchEnvironment(targetMode);
        if (traverse) showApp();
      }
      return true;
    };
    if (traverse) return commit;
    return productionBook && appVisible ? requestVisit(commit) : commit();
  };
  const handleModeSwitch = targetMode => changeEnvironment(targetMode);
  const switchEnvironment = targetMode => {
    executeModeSwitch({
      targetMode, mode, isSystemBusy, viewScrollPosRef, tableViewMode, getScrollPos, currentIndex,
      setSavedIndices, setScrollTop, pendingScrollRestoration, isAutoScrolling, setMode,
      savedIndices, setCurrentIndex, addLog
    });
    return true;
  };

  const openFullPackPicker = () => {
    if (bookQaMode) return null;
      if (isSystemBusy) return;
      fullPackInputRef.current?.click();
  };

  const activateImportedDeck = name => {
    setSelectedDeckId(name);
    setTableViewMode('master');
    setMasteryFilter('all');
    setLegacyAttachment({});
    setPendingFolder(null);
  };

  const handleFullPackUpload = async (e) => {
    if (bookQaMode) return null;
    return executeFullPackImportService({
      e,
      setSourcePack,
      setTableContent: value => { setTableContent(value); forceStopAll(); },
      setCsvBaselineContent,
      setSequenceHighWater,
      setManualIdHighWater,
      setImportedRowCount,
      setUndoStack,
      setMasterSearch,
      setMasterFilter,
      setExpandedAdvancedId,
      setCurrentDeckName,
      setSelectedDeckId: activateImportedDeck,
      setLockedStates,
      handleModeSwitch,
      commitDeck,
      addLog
    });
  };

  const openSourcePicker = (key) => {
    if (bookQaMode) return null;
      if (isSystemBusy) return;
      if (key !== 'main' && isCsvDirty) {
          alert('Save or revert your unsaved working copy changes before replacing a source file so changes do not mix with the new baseline.');
          return;
      }
      if (key !== 'main' && !sourcePack.main?.baselineContent) {
          alert('Load the MAIN CSV first. MAIN owns the Vocabulary IDs, audio slot numbers, and row order.');
          return;
      }
      setSourceUploadKey(key);
      sourceUploadKeyRef.current = key;
      sourceInputRef.current?.click();
  };

  const handleSourceUpload = (e) => {
    if (bookQaMode) return null;
    if (sourceUploadKeyRef.current !== 'main' && isCsvDirty) {
      window.alert('Save Changes or revert the draft first.');
      e.target.value = '';
      return;
    }
    return executeSourceLayerImportService({
      sequenceHighWater, manualIdHighWater,
      e,
      sourceUploadKeyRef,
      sourceUploadKey,
      sourcePack,
      currentDeckName,
      setSourcePack,
      setTableContent: value => { setTableContent(value); forceStopAll(); },
      setCsvBaselineContent,
      setSequenceHighWater,
      setManualIdHighWater,
      setImportedRowCount,
      setUndoStack,
      setMasterSearch,
      setMasterFilter,
      setExpandedAdvancedId,
      setCurrentDeckName,
      setLockedStates,
      handleModeSwitch,
      commitDeck,
      setSelectedDeckId: sourceUploadKeyRef.current === 'main' ? activateImportedDeck : setSelectedDeckId,
      addLog
    });
  };

  const removeSourceLayer = (key) => {
    if (bookQaMode) return null;
    if (tableBusy()) return;
    return executeRemoveSourceLayerService({
      key,
      isCsvDirty,
      sourcePack,
      sequenceHighWater,
      manualIdHighWater,
      importedRowCount,
      currentDeckName,
      setSourcePack,
      setTableContent,
      setCsvBaselineContent,
      setUndoStack,
      commitDeck,
      addLog
    });
  };

  const exportSource = key => exportTableCSV(key);

  const handleInputContentChange = (val) => {
    if (mode === 'table') {
      if (!tableBusy()) setTableContent(val);
    }
    else setTextContent(val);
  };

  const handleLoadDeck = async e => {
    const name = e.target.value;
    if (bookQaMode || tableBusy() || !name) return false;
    if (name === selectedDeckId && savedDecks[name]?.deckId === progress.id) return true;
    const latest = await selectDeck(name);
    return Boolean(latest && loadTableEntry(name, latest));
  };
  const loadTableEntry = (name, latest) => {
    const e = { target: { value: name } };
    setMasteryFilter('all');
    setTableViewMode('master');
    setLegacyAttachment({});
    setPendingFolder(null);
    return executeLoadDeckCacheService({
      e,
      savedDecks: latest,
      setSequenceHighWater,
      setManualIdHighWater,
      setImportedRowCount,
      setSourcePack,
      setCsvBaselineContent,
      setTableContent: value => { setTableContent(value); forceStopAll(); },
      setUndoStack,
      setMasterSearch,
      setMasterFilter,
      setExpandedAdvancedId,
      setCurrentDeckName,
      setSelectedDeckId,
      setLockedStates,
      forceStopAll,
      setPlayingIndex,
      setPlayingContext,
      setMode,
      setCurrentIndex,
      setMasterIndex,
      setStudyIndex,
      addLog
    });
  };

  function forgetActiveDeck(name) {
    try {
      if (localStorage.getItem('prolingo_active_deck') === name) localStorage.removeItem('prolingo_active_deck');
    } catch { addLog('Warn', 'Could not clear the startup selection.'); }
  }

  const handleDeleteDeckInit = () => {
      if (!selectedDeckId) return;
      setIsDeleteDialogOpen(true);
  };

  const confirmDeleteDeck = () => {
    if (bookQaMode) return null;
    if (tableBusy()) return;
    return executeDeleteDeckCacheService({
      onDeleted() {
        forgetActiveDeck(selectedDeckId);
        setUndoStack([]); setMasterSearch(''); setMasterFilter('all'); setMasteryFilter('all');
      },
      selectedDeckId,
      savedDecks,
      commitDeck,
      setSelectedDeckId,
      setCurrentDeckName,
      setTableContent,
      setCsvBaselineContent,
      setSourcePack,
      setSequenceHighWater,
      setManualIdHighWater,
      setImportedRowCount,
      resetFullState,
      setIsDeleteDialogOpen,
      addLog
    });
  };

  const testEdgeBackend = async () => {
    if (bookQaMode) return null;
    const result = await executeEdgeBackendHealthService({
      edgeHealth,
      edgeTestAbortControllerRef,
      setEdgeHealth,
      edgeVoice,
      addLog
    });
    if (result?.status === 'online' && result?.voiceId) {
      setEdgeVoices(prev => (
        isEdgeVoiceUnavailable(result.voiceId, prev)
          ? applyEdgeVoiceCompatibilityResult(prev, result.voiceId, { available: true })
          : prev
      ));
    } else if (
      result?.status === 'error'
      && result?.voiceId
      && (result?.httpStatus === 422 || result?.code === 'EDGE_VOICE_UNSUPPORTED')
    ) {
      setEdgeVoices(prev => applyEdgeVoiceCompatibilityResult(prev, result.voiceId, {
        available: false,
        diagnostic: result?.message || null
      }));
    }
    return result;
  };

  const generateAIAudio = async (item, part = 'full', options = {}) => {
    if (mode === 'table' && generatorEngine === 'gemini' && isIndonesianAudioPart(part)) {
      alert('Gemini Audio hanya mendukung audio English di ProLingo. Bagian IDN dikunci.');
      return { status: 'locked-language', part };
    }

    const stableId = getStableAudioIdentity(item);
    const mapKey = resolveGeneratedAudioMapKey({ mode, stableId, part });
    const activeMap = mode === 'table' ? localAudioMapTable : localAudioMapText;
    const generationScope = mode === 'table'
      ? { vocabId: getVocabIdentity(item), bookId: resolveTableAudioBookId(item) }
      : null;
    const requestedDownloadVoice = generatorEngine === 'edge'
      ? (isIndonesianAudioPart(part) ? edgeIndonesianVoice : edgeVoice)
      : aiVoiceName;
    if (generatorEngine === 'edge' && requestedDownloadVoice && isEdgeVoiceUnavailable(requestedDownloadVoice, edgeVoices)) {
      const diagnostic = getEdgeVoiceDiagnostic(requestedDownloadVoice, edgeVoices) || `Voice "${requestedDownloadVoice}" is unavailable in Edge TTS.`;
      addLog('Error', `Edge blocked (${part}): ${diagnostic}`);
      if (!options.suppressFailureAlert) {
        alert(`Edge voice "${requestedDownloadVoice}" sedang tidak tersedia (${diagnostic}). Pilih voice Edge lain atau uji ulang di Health Check.`);
      }
      return { status: 'error', unavailable: true, blocked: true, part, voice: requestedDownloadVoice, error: diagnostic };
    }
    const selectedExistingVariant = mode === 'table'
      ? resolveTableAudioPlaybackVariant({
          variants: (tableAudioVariantInventory?.[mapKey] || []).filter(variant =>
            isTableAudioScopeMatch(variant, generationScope)
            && String(variant?.voiceId || '').toLowerCase() === String(requestedDownloadVoice || '').toLowerCase()
          ),
          voiceMode: requestedDownloadVoice || 'auto',
          voicePriority: requestedDownloadVoice ? [requestedDownloadVoice] : tableAudioVoicePriority
        })
      : null;
    // R2.3: raw Table runtime maps are NO-only legacy state and cannot prove
    // which VOCAB_ID they belong to. Scoped inventory is authoritative.
    const existingUrl = mode === 'table' ? null : activeMap?.[mapKey];
    const hasExistingAudio = Boolean(selectedExistingVariant || existingUrl);

    if (hasExistingAudio && !options.skipReplaceConfirm) {
      const metaKey = `${mode}:${mapKey}`;
      const existingMeta = generatedAudioMetaRef.current?.[metaKey];
      const currentSource = selectedExistingVariant
        ? `${String(selectedExistingVariant.sourceType || 'local').toUpperCase()} • ${selectedExistingVariant.voiceId || 'voice'}${selectedExistingVariant.filename ? ` • ${selectedExistingVariant.filename}` : ''}`
        : existingMeta
          ? `${String(existingMeta.engine || '').toUpperCase()} • ${existingMeta.voice || 'voice'}${existingMeta.filename ? ` • ${existingMeta.filename}` : ''}`
          : 'Audio Folder / local audio yang sedang ter-load';
      const nextVoice = generatorEngine === 'edge'
        ? (isIndonesianAudioPart(part) ? edgeIndonesianVoice : edgeVoice)
        : aiVoiceName;
      const ok = window.confirm(
        `Audio untuk ${part} sudah ada.\n\nSaat ini: ${currentSource}\nAudio baru: ${generatorEngine.toUpperCase()} • ${nextVoice || 'voice'}\n\nLanjut generate ulang? Audio baru akan disimpan ke Audio Staging IndexedDB. File lama di Folder/ZIP TIDAK dihapus atau ditimpa.`
      );
      if (!ok) return { status: 'replace-cancelled', mapKey };
    }

    const batchQuietMode = Boolean(options.batchQuietMode && mode === 'table');
    const batchQuietLog = batchQuietMode
      ? (type, message) => {
          if (type === 'Error' || type === 'Warn') addLog(type, message);
        }
      : addLog;
    const noopStateUpdate = () => {};
    const batchQuietEdgeHealth = batchQuietMode
      ? (next) => {
          if (next?.status === 'error') setEdgeHealth(next);
        }
      : setEdgeHealth;

    const result = await executeAudioGenerationService({
      item,
      part,
      mode,
      generatorEngine,
      edgeIndonesianVoice,
      edgeVoice,
      aiVoiceName,
      edgeRate,
      edgePitch,
      geminiAccessUnlocked: geminiOwnerState.unlocked || geminiOwnerState.byokRegistered,
      generationAbortControllerRef,
      setAiLoadingId: batchQuietMode ? noopStateUpdate : setAiLoadingId,
      setEdgeHealth: batchQuietEdgeHealth,
      setLocalAudioMapTable,
      setLocalAudioMapText,
      onGeneratedAudio: batchQuietMode ? null : (meta) => {
        const scopedMeta = mode === 'table' ? {
          ...meta,
          vocabId: getVocabIdentity(item),
          bookId: resolveTableAudioBookId(item),
          displayId: item.displayId ?? null
        } : meta;
        const metaKey = `${scopedMeta.mode}:${scopedMeta.mapKey}`;
        generatedAudioMetaRef.current = {
          ...generatedAudioMetaRef.current,
          [metaKey]: scopedMeta
        };
        setGeneratedAudioMeta(prev => ({ ...prev, [metaKey]: scopedMeta }));
      },
      persistGeneratedAudio: mode === 'table' ? async ({ mapKey: generatedMapKey, stableId: generatedStableId, part: generatedPart, engine, voice, filename, blob }) => {
        if (!blob?.size) throw Error('Empty audio response');
        const stagingRecord = await putAudioStagingBlob({
          mode: 'table',
          mapKey: generatedMapKey,
          stableId: generatedStableId,
          part: generatedPart,
          engine,
          voiceId: voice,
          filename,
          mimeType: blob.type || null,
          blob,
          vocabId: getVocabIdentity(item),
          displayId: item.displayId,
          bookId: resolveTableAudioBookId(item),
          batchSessionId: options.batchSessionId || null,
          metadata: { ...recordingIntent(item, generatedPart, { generatorEngine, edgeRate, edgePitch, edgeVoice, edgeIndonesianVoice, aiVoiceName }),
            ...(options.batchSpeech ? { batchSpeech:options.batchSpeech } : {}),
            generatedAt: Date.now(), source: 'tts-r2-staging' }
        }).catch(error => { throw Object.assign(new Error(error.message), { code: 'storage-failed' }); });
        if (!batchQuietMode) {
          setTableAudioStagingRecords(prev => [...(prev || []).filter(record => record.id !== stagingRecord.id), stagingRecord]);
        }
        return stagingRecord;
      } : null,
      addLog: batchQuietLog,
      deferBrowserDownload: Boolean(options.deferBrowserDownload),
      suppressFailureAlert: Boolean(options.suppressFailureAlert)
    });
    if (generatorEngine === 'edge') {
      const targetVoiceId = result?.voice || requestedDownloadVoice;
      if (result?.status === 'success' && targetVoiceId) {
        setEdgeVoices(prev => (
          isEdgeVoiceUnavailable(targetVoiceId, prev)
            ? applyEdgeVoiceCompatibilityResult(prev, targetVoiceId, { available: true })
            : prev
        ));
      } else if (
        result?.status === 'error'
        && targetVoiceId
        && (result?.httpStatus === 422 || result?.code === 'EDGE_VOICE_UNSUPPORTED')
      ) {
        setEdgeVoices(prev => applyEdgeVoiceCompatibilityResult(prev, targetVoiceId, {
          available: false,
          diagnostic: result?.error || null
        }));
      }
    }
    if (result?.status === 'success' && result?.deliveryStatus === 'browser-direct-triggered') {
      await recordAudioDownloadHistoryDurably({
        mode,
        mapKey: result.mapKey,
        vocabId: mode === 'table' ? getVocabIdentity(item) : null,
        bookId: mode === 'table' ? resolveTableAudioBookId(item) : null,
        displayId: mode === 'table' ? (item.displayId ?? null) : null,
        part: result.part || part,
        engine: result.engine || generatorEngine,
        voice: result.voice || (generatorEngine === 'edge' ? (isIndonesianAudioPart(part) ? edgeIndonesianVoice : edgeVoice) : aiVoiceName),
        filename: result.filename,
        delivery: 'browser-direct'
      });
    }
    return result;
  };

  const cancelActiveAudioGeneration = useCallback(() => {
    generationAbortControllerRef.current?.abort();
  }, []);

  const stopTableJob = () => {
    if (!isBatchDownloading) return;
    batchStopSignalRef.current = true;
    generationAbortControllerRef.current?.abort();
    setIsBatchStopping(true);
    setBatchStatusText('Stopping...');
  };
  const runBatchDownload = async (options = {}) => {
    if (isBatchDownloading) return options.card || options.retry ? undefined : stopTableJob();
    if (tableBusy()) return;
    const exactOnly = options.exactOnly ?? options.retry?.session.exactOnly ?? false;
    const missingOnly = options.retry?.session.missingOnly ?? (options.missingOnly !== false);
    if ((!library.ready || library.stats?.error) && missingOnly && !exactOnly) {
      window.alert('Wait for the audio library before checking missing recordings.');
      return;
    }
    if (options.retry?.session.missingOnly === false &&
        !window.confirm('Regenerate these targets even if a recording is ready? This can incur provider charges.')) return;

    if (bookQaMode) return null;
    if (mode !== 'table') {
      addLog?.('Info', 'Blocked Table Batch download outside Table mode.');
      return { status: 'table-only-r2' };
    }
    if (generatorEngine === 'gemini' && !geminiOwnerState.unlocked && !geminiOwnerState.byokRegistered) {
      alert('Gemini terkunci. Daftarkan API key Anda atau unlock Owner Access.');
      return;
    }
    if (generatorEngine === 'edge' && !options.card && !options.retry) {
      const blockedVoices = resolveTableBatchUnavailableVoices({
        batchConfig,
        generatorEngine,
        edgeVoice,
        edgeIndonesianVoice,
        edgeVoices,
        slots: Array.isArray(tableAudioBatchCoverage?.slots) ? tableAudioBatchCoverage.slots : null,
        missingOnly, exactOnly
      });
      if (blockedVoices.length) {
        const diagnostic = blockedVoices
          .map(voiceId => `${voiceId} (${getEdgeVoiceDiagnostic(voiceId, edgeVoices) || 'Unavailable'})`)
          .join('; ');
        addLog('Error', `Table Batch blocked: ${diagnostic}`);
        alert(`Edge voice tidak tersedia untuk Batch (${blockedVoices.join(', ')}). Pilih voice Edge lain yang aktif sebelum menjalankan Batch.`);
        return { status: 'unavailable-voice', blockedVoices, error: diagnostic };
      }
    }
    return executeAudioBatchDownloadService({
      settings: { generatorEngine, edgeVoice, edgeIndonesianVoice, aiVoiceName, edgeRate, edgePitch },
      retry: options.retry, card: options.card,
      inventory: tableAudioVariantInventory, exactOnly,
      isBatchDownloading,
      batchStopSignalRef,
      generationAbortControllerRef,
      setIsBatchStopping,
      setBatchStatusText,
      addLog,
      batchConfig,
      mode,
      playlist,
      generatorEngine,
      edgeVoice,
      edgeIndonesianVoice,
      setIsBatchDownloading,
      generateAIAudio,

      missingOnly,
      onBatchSessionsChanged: refreshTableAudioBatchSessions,
      onStagingChanged: refreshTableAudioStaging,
      onBatchDelivered: async (records) => {
        await recordAudioDownloadHistoryDurably(records);
        const updates = {};
        records.forEach(record => {
          const metaKey = `${record.mode || 'table'}:${record.mapKey}`;
          const current = generatedAudioMetaRef.current?.[metaKey] || {};
          updates[metaKey] = { ...current, ...record, deliveryStatus: 'browser-package-triggered' };
        });
        if (Object.keys(updates).length) {
          generatedAudioMetaRef.current = { ...generatedAudioMetaRef.current, ...updates };
          setGeneratedAudioMeta(prev => ({ ...prev, ...updates }));
        }
      }
    });
  };

  const resolveSelectedTableAudioVariant = useCallback((item, part) => {
    const expectedRender = recordingIntent(item, part, { generatorEngine, edgeVoice, edgeIndonesianVoice, aiVoiceName, edgeRate, edgePitch })?.render;
    const mapKey = `${getStableAudioIdentity(item)}_${part}`;
    const wanted = { vocabId: getVocabIdentity(item), bookId: resolveTableAudioBookId(item) };
    const requiredVoiceId = generatorEngine === 'edge'
      ? (isIndonesianAudioPart(part) ? edgeIndonesianVoice : edgeVoice)
      : aiVoiceName;
    const scoped = (tableAudioVariantInventory?.[mapKey] || []).filter(variant =>
      variant.render && variant.render === expectedRender && variant.engine === generatorEngine && isTableAudioScopeMatch(variant, wanted)
      && String(variant?.voiceId || '').toLowerCase() === String(requiredVoiceId || '').toLowerCase()
    );
    return resolveTableAudioPlaybackVariant({
      variants: scoped,
      voiceMode: requiredVoiceId || 'auto',
      voicePriority: requiredVoiceId ? [requiredVoiceId] : tableAudioVoicePriority
    });
  }, [tableAudioVariantInventory, generatorEngine, edgeRate, edgePitch, edgeVoice, edgeIndonesianVoice, aiVoiceName, tableAudioVoicePriority]);

  const readTableAudioVariantBlob = useCallback(async variant => {
    if (!variant) return null;
    if (variant.sourceType === 'staging') return getAudioStagingBlob(variant.stagingId);
    if (variant.sourceType === 'zip') return readTableAudioZipVariantBlob(variant);
    if (variant.file instanceof Blob) return variant.file;
    if (variant.url) {
      const response = await fetch(variant.url);
      if (!response.ok) throw new Error(`Unable to read local audio (${response.status}).`);
      return response.blob();
    }
    return null;
  }, []);

  const exportTableAudioMp3 = useCallback(async (item, part) => {
    if (bookQaMode) return null;
    const mapKey = `${getStableAudioIdentity(item)}_${part}`;
    const variant = resolveSelectedTableAudioVariant(item, part);
    if (!variant) {
      alert('No exact matching recording is ready for the current voice and speed/pitch settings. Generate audio first, or open Table Data → Audio to export retained or legacy recordings.');
      return { status: 'missing' };
    }
    try {
      const blob = await readTableAudioVariantBlob(variant);
      if (!blob) throw new Error('Audio binary is currently unavailable.');
      const filename = variant.filename || `${sanitizeFilename(getAudioFilenameIdentity(item))}_${sanitizeFilename(part)}.mp3`;
      const url = URL.createObjectURL(blob);
      triggerBrowserDownload(url, filename);
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      if (variant.sourceType === 'staging' && variant.stagingId) {
        await markAudioStagingExported(variant.stagingId, { kind: 'mp3', filename });
        await refreshTableAudioStaging();
      }
      await recordAudioDownloadHistoryDurably({
        mode: 'table', mapKey, part, engine: variant.engine || null, voice: variant.voiceId || null,
        vocabId: getVocabIdentity(item), bookId: resolveTableAudioBookId(item), displayId: item.displayId ?? null,
        filename, delivery: 'browser-mp3'
      });
      addLog('Audio', `MP3 export: ${filename} (${variant.sourceType || 'local'} source).`);
      return { status: 'download-triggered', filename, sourceType: variant.sourceType };
    } catch (error) {
      addLog('Error', `MP3 export failed: ${error?.message || error}`);
      alert(`MP3 export failed: ${error?.message || error}`);
      return { status: 'error', error };
    }
  }, [resolveSelectedTableAudioVariant, readTableAudioVariantBlob, refreshTableAudioStaging, addLog, recordAudioDownloadHistoryDurably, bookQaMode]);

  const getTableCardExportParts = useCallback((item) => {
    if (!item) return [];
    const parts = ['word', 'word_idn', 'sentence', 'meaning'];
    for (const pair of getAdvancedExpressionPairs(item)) {
      parts.push(`exp${pair.number}_en`, `exp${pair.number}_idn`);
    }
    return parts.filter(part => String(getItemPartText(item, part) || '').trim());
  }, []);

  const exportTableCardMp3 = useCallback(async (item) => {
    if (bookQaMode) return null;
    const parts = getTableCardExportParts(item);
    const ready = parts.filter(part => Boolean(resolveSelectedTableAudioVariant(item, part)));
    if (!ready.length) return { status: 'empty', ready: 0, missing: parts.length };
    const totalWaves = Math.max(1, Math.ceil(ready.length / DIRECT_MP3_BATCH_LIMIT));
    const results = [];
    for (let index = 0; index < ready.length; index += 1) {
      const part = ready[index];
      results.push(await exportTableAudioMp3(item, part));
      const isEndOfWave = (index + 1) % DIRECT_MP3_BATCH_LIMIT === 0;
      const hasMore = index + 1 < ready.length;
      if (isEndOfWave && hasMore) await new Promise(resolve => window.setTimeout(resolve, 650));
      else if (hasMore) await new Promise(resolve => window.setTimeout(resolve, 60));
    }
    addLog('Audio', `Card direct MP3 export: ${ready.length} Ready audio • ${totalWaves} wave(s) of max ${DIRECT_MP3_BATCH_LIMIT}.`);
    return { status: 'completed', results, ready: ready.length, missing: Math.max(0, parts.length - ready.length), waves: totalWaves };
  }, [getTableCardExportParts, resolveSelectedTableAudioVariant, exportTableAudioMp3, addLog, bookQaMode]);

  const exportTableCardZip = useCallback(async (item) => {
    if (bookQaMode) return null;
    const parts = getTableCardExportParts(item);
    const resolved = parts.map(part => ({ part, variant: resolveSelectedTableAudioVariant(item, part) })).filter(entry => entry.variant);
    if (!resolved.length) return { status: 'empty', ready: 0, missing: parts.length };

    const entries = [];
    const historyRecords = [];
    const stagedIds = [];
    const voiceLabels = new Set();
    for (const { part, variant } of resolved) {
      const blob = await readTableAudioVariantBlob(variant);
      if (!blob) continue;
      const filename = variant.filename || `${sanitizeFilename(getAudioFilenameIdentity(item))}_${sanitizeFilename(part)}.mp3`;
      entries.push({ filename, blob });
      if (variant.voiceId) voiceLabels.add(compactVoiceFilenameLabel(variant.voiceId));
      if (variant.sourceType === 'staging' && variant.stagingId) stagedIds.push(variant.stagingId);
      historyRecords.push({
        mode: 'table', mapKey: `${getStableAudioIdentity(item)}_${part}`, part,
        engine: variant.engine || null, voice: variant.voiceId || null,
        vocabId: getVocabIdentity(item), bookId: resolveTableAudioBookId(item), displayId: item.displayId ?? null,
        filename, delivery: 'browser-zip'
      });
    }
    if (!entries.length) return { status: 'empty-binary', ready: 0, missing: parts.length };

    const book = sanitizeFilename(resolveTableAudioBookId(item) || 'TABLE');
    const number = Number.isFinite(Number(item?.displayId)) ? String(Number(item.displayId)).padStart(4, '0') : sanitizeFilename(getAudioFilenameIdentity(item));
    const voice = [...voiceLabels].filter(Boolean).join('-') || 'Voice';
    const zipFilename = `${book}__${number}__${voice}__CARD_AUDIO.zip`;
    const result = await triggerBrowserZipDownload({ entries, filename: zipFilename });
    if (stagedIds.length) {
      await Promise.all(stagedIds.map(id => markAudioStagingExported(id, { kind: 'zip', filename: zipFilename })));
      await refreshTableAudioStaging();
    }
    if (historyRecords.length) await recordAudioDownloadHistoryDurably(historyRecords.map(record => ({ ...record, filename: zipFilename })));
    addLog('Audio', `Card ZIP export: ${entries.length} Ready audio → ${zipFilename}.`);
    return { status: 'completed', result, filename: zipFilename, ready: entries.length, missing: Math.max(0, parts.length - entries.length) };
  }, [getTableCardExportParts, resolveSelectedTableAudioVariant, readTableAudioVariantBlob, refreshTableAudioStaging, recordAudioDownloadHistoryDurably, addLog, bookQaMode]);

  const removeTableStagedAudio = useCallback(async (item, part) => {
    if (bookQaMode) return null;
    const expectedRender = recordingIntent(item, part, { generatorEngine, edgeVoice, edgeIndonesianVoice, aiVoiceName, edgeRate, edgePitch })?.render;
    const mapKey = `${getStableAudioIdentity(item)}_${part}`;
    const wanted = { vocabId: getVocabIdentity(item), bookId: resolveTableAudioBookId(item) };
    const requiredVoiceId = generatorEngine === 'edge'
      ? (isIndonesianAudioPart(part) ? edgeIndonesianVoice : edgeVoice)
      : aiVoiceName;
    const candidates = (tableAudioVariantInventory?.[mapKey] || []).filter(variant =>
      variant.render && variant.render === expectedRender && variant.engine === generatorEngine && variant?.sourceType === 'staging'
      && isTableAudioScopeMatch(variant, wanted)
      && String(variant?.voiceId || '').toLowerCase() === String(requiredVoiceId || '').toLowerCase()
    );
    const selected = resolveTableAudioPlaybackVariant({ variants: candidates, voiceMode: requiredVoiceId || 'auto', voicePriority: requiredVoiceId ? [requiredVoiceId] : tableAudioVoicePriority });
    if (!selected?.stagingId) return { status: 'not-staged' };
    if (selected.shared) {
      window.alert('Shared recording. Review it in Table Data → Audio.');
      return { status: 'protected' };
    }
    const released = await tableOperation(() => releaseAudioStagingBlobs([selected.stagingId],
      { tableOwner: selected.batchSessionId, reason: 'per-card-manual-release' }), { release: true });
    if (released !== 1) {
      if (selected.shared || tableAudioStagingRecords.find(row=>row.id === selected.stagingId)?.metadata?.content)
        window.alert('Shared recording. Review all decks before releasing it from Table Data → Audio.');
      return { status: 'protected' };
    }
    await refreshTableAudioStaging();
    addLog('Audio', `Staged audio released: ${mapKey}.`);
    return { status: 'released', id: selected.stagingId };
  }, [tableAudioStagingRecords, tableAudioVariantInventory, generatorEngine, edgeRate, edgePitch, edgeVoice, edgeIndonesianVoice, aiVoiceName, tableAudioVoicePriority, refreshTableAudioStaging, addLog, bookQaMode]);

  const resolveTableAudioVariantForSpec = useCallback((spec) => {
    if (!spec?.mapKey) return null;
    const variants = (tableAudioVariantInventory?.[spec.mapKey] || []).filter(variant => {
      return Boolean(spec.render && variant.render === spec.render && isTableAudioScopeMatch(variant, spec));
    });
    const requiredVoiceId = String(spec.requiredVoiceId || spec.voiceId || '').trim();
    if (requiredVoiceId) {
      const exact = variants.filter(variant => String(variant?.voiceId || '').toLowerCase() === requiredVoiceId.toLowerCase());
      return resolveTableAudioPlaybackVariant({ variants: exact, voiceMode: requiredVoiceId, voicePriority: [requiredVoiceId] });
    }
    return resolveTableAudioPlaybackVariant({ variants, voiceMode: 'auto', voicePriority: tableAudioVoicePriority });
  }, [tableAudioVariantInventory, tableAudioVoicePriority]);

  const buildExportRecordFromSpec = useCallback((spec, variant) => {
    if (!spec?.mapKey || !variant) return null;
    return {
      id: variant.stagingId || `${variant.sourceType || 'local'}:${variant.sourceId || 'source'}:${spec.mapKey}:${variant.voiceId || 'unknown'}`,
      render: spec.render, mapKey: spec.mapKey,
      part: spec.part || variant.part || null,
      vocabId: spec.vocabId || variant.vocabId || null,
      bookId: spec.bookId || resolveTableAudioBookId(spec.stableId || spec.mapKey),
      displayId: Number.isFinite(Number(spec.displayId)) ? Number(spec.displayId) : null,
      voiceId: variant.voiceId || spec.requiredVoiceId || spec.voiceId || null,
      engine: variant.engine || spec.engine || null,
      filename: variant.filename || `${sanitizeFilename(spec.mapKey)}.mp3`,
      size: Number(variant.size || variant.file?.size || variant.zipEntry?.uncompressedSize || 0),
      hasBlob: true,
      sourceType: variant.sourceType || 'local',
      variant
    };
  }, []);

  const exportCurrentSelectionMp3 = useCallback(async () => {
    if (bookQaMode) return null;
    const slots = tableAudioBatchCoverage?.slots || [];
    const logicalSeen = new Set();
    const selected = [];
    for (const slot of slots) {
      const spec = {
        ...slot,
        voiceId: slot.requiredVoiceId || null,
        vocabId: slot.vocabId || null,
        bookId: slot.bookId || resolveTableAudioBookId(slot.vocabId || slot.stableId || slot.mapKey)
      };
      const variant = resolveTableAudioVariantForSpec(spec);
      if (!variant) continue;
      const key = spec.render;
      if (logicalSeen.has(key)) continue;
      logicalSeen.add(key);
      selected.push({ spec, variant });
    }
    if (!selected.length) {
      alert('No exact matching recordings are ready for the current Batch selection and generator settings. Generate missing audio first, or open Table Data → Audio to export retained or legacy recordings.');
      return { status: 'empty' };
    }

    const results = [];
    const historyRecords = [];
    const totalWaves = Math.max(1, Math.ceil(selected.length / DIRECT_MP3_BATCH_LIMIT));
    for (let index = 0; index < selected.length; index += 1) {
      const { spec, variant } = selected[index];
      const wave = Math.floor(index / DIRECT_MP3_BATCH_LIMIT) + 1;
      setBatchStatusText(`MP3 wave ${wave}/${totalWaves} • ${index + 1}/${selected.length}`);
      const blob = await readTableAudioVariantBlob(variant);
      if (!blob) continue;
      const filename = variant.filename || `${sanitizeFilename(spec.mapKey)}.mp3`;
      const url = URL.createObjectURL(blob);
      triggerBrowserDownload(url, filename);
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      if (variant.sourceType === 'staging' && variant.stagingId) {
        await markAudioStagingExported(variant.stagingId, { kind: 'mp3', filename });
      }
      historyRecords.push({
        mode: 'table', mapKey: spec.mapKey, part: spec.part, engine: variant.engine || null,
        voice: variant.voiceId || null, vocabId: spec.vocabId || variant.vocabId || null,
        bookId: spec.bookId || variant.bookId || null, displayId: spec.displayId ?? variant.displayId ?? null,
        filename, delivery: 'browser-mp3'
      });
      results.push({ status: 'download-triggered', filename, sourceType: variant.sourceType, size: blob.size });

      // Direct MP3 export is intentionally throttled in waves of 10 browser
      // downloads. The limit is a dispatch size, not a cap on the selected
      // export. This avoids repeatedly exporting only the first 10 files while
      // still preventing a large selection from being fired at once.
      const isEndOfWave = (index + 1) % DIRECT_MP3_BATCH_LIMIT === 0;
      const hasMore = index + 1 < selected.length;
      if (isEndOfWave && hasMore) {
        await new Promise(resolve => window.setTimeout(resolve, 650));
      } else if (hasMore) {
        await new Promise(resolve => window.setTimeout(resolve, 60));
      }
    }
    if (historyRecords.length) await recordAudioDownloadHistoryDurably(historyRecords);
    setBatchStatusText('');
    await refreshTableAudioStaging();
    addLog('Batch', `Direct MP3 export: ${results.length}/${selected.length} Ready file • dispatched in ${totalWaves} wave(s) of max ${DIRECT_MP3_BATCH_LIMIT}.`);
    return { status: 'completed', results, availableCount: selected.length, waves: totalWaves };
  }, [tableAudioBatchCoverage, resolveTableAudioVariantForSpec, readTableAudioVariantBlob, refreshTableAudioStaging, addLog, setBatchStatusText, recordAudioDownloadHistoryDurably, bookQaMode]);

  const exportCurrentSelectionZip = useCallback(async () => {
    if (bookQaMode) return null;
    const slots = tableAudioBatchCoverage?.slots || [];
    if (!slots.length) return { status: 'empty-selection' };
    const exportRecords = [];
    const unavailable = [];
    const logicalSeen = new Set();
    for (const slot of slots) {
      const spec = {
        ...slot,
        voiceId: slot.requiredVoiceId || null,
        vocabId: slot.vocabId || null,
        bookId: slot.bookId || resolveTableAudioBookId(slot.vocabId || slot.stableId || slot.mapKey)
      };
      const variant = resolveTableAudioVariantForSpec(spec);
      if (!variant) { unavailable.push(spec); continue; }
      const key = spec.render;
      if (logicalSeen.has(key)) continue;
      logicalSeen.add(key);
      const record = buildExportRecordFromSpec(spec, variant);
      if (record) exportRecords.push(record);
    }
    if (unavailable.length || exportRecords.length !== slots.length) {
      const missing = slots.length - exportRecords.length;
      alert('Consolidated ZIP requires exact recordings. ' + missing + ' missing. No files dispatched.');
      return { status: 'incomplete', ready: exportRecords.length, total: slots.length, available: exportRecords.length,
        missing, unavailableCount: missing, unreadable: 0, packaged: 0, dispatched: 0, exportedCount: 0 };
    }

    const sessionId = `CONSOLIDATE_${Date.now()}`;
    setBatchStatusText(`Consolidate ZIP • ${exportRecords.length} Ready audio`);
    const outcome = await dispatchTableZip({
      records: exportRecords, total: slots.length, sessionId,
      readBlob: record => readTableAudioVariantBlob(record.variant),
      recordHistory: recordAudioDownloadHistoryDurably
    });
    const message = 'ZIP ' + outcome.status + ' - dispatched ' + outcome.dispatched + '/' + outcome.total;
    setBatchStatusText(message);
    addLog('Batch', message);
    if (outcome.status !== 'completed') window.alert(message + (outcome.error ? ' - ' + outcome.error.message : ''));
    await refreshTableAudioStaging();
    return outcome;
  }, [tableAudioBatchCoverage, resolveTableAudioVariantForSpec, buildExportRecordFromSpec, readTableAudioVariantBlob, refreshTableAudioStaging, addLog, setBatchStatusText, recordAudioDownloadHistoryDurably, bookQaMode]);

  const exportBatchSessions = useCallback(async (sessionIds) => {
    if (bookQaMode) return null;
    const ids = [...new Set((Array.isArray(sessionIds) ? sessionIds : [sessionIds]).filter(Boolean))];
    if (!ids.length) return { status: 'empty-selection' };
    const sessions = (await listAudioBatchSessions({ mode: 'table' })).filter(session => ids.includes(session.id));
    if (!sessions.length) return { status: 'missing-session' };

    const specMap = new Map();
    sessions.flatMap(session => session.requestedSpecs || []).forEach(spec => {
      if (!spec?.mapKey) return;
      const voiceKey = String(spec.voiceId || spec.requiredVoiceId || '').toLowerCase();
      specMap.set(`${spec.render}|${spec.mapKey}|${voiceKey}|${String(spec.vocabId || spec.bookId || '').toUpperCase()}`, spec);
    });

    const exportRecords = [];
    for (const spec of specMap.values()) {
      const variant = resolveTableAudioVariantForSpec(spec);
      if (!variant) continue;
      const record = buildExportRecordFromSpec(spec, variant);
      if (record) exportRecords.push(record);
    }
    const outcome = await dispatchTableZip({
      records: exportRecords, total: specMap.size, sessionId: ids.length === 1 ? ids[0] : 'MERGE_' + Date.now(),
      readBlob: record => readTableAudioVariantBlob(record.variant),
      recordHistory: recordAudioDownloadHistoryDurably
    });
    const message = 'ZIP ' + outcome.status + ' - dispatched ' + outcome.dispatched + '/' + outcome.total;
    setBatchStatusText(message);
    addLog('Batch', message);
    if (outcome.status !== 'completed') window.alert(message + (outcome.error ? ' - ' + outcome.error.message : ''));
    await refreshTableAudioStaging();

    for (const session of sessions) {
      const specs = session.requestedSpecs || [];
      const targets = new Set(specs.map(spec => spec.render).filter(Boolean));
      const groups = outcome.results.filter(group => group.records.some(row => targets.has(row.render)));
      const sent = groups.flatMap(group => group.records).filter(row => targets.has(row.render));
      await saveAudioBatchSession({
        ...session, ...(sent.length ? { lastManualZipExportAt: Date.now() } : {}),
        manualZipExportCount: Number(session.manualZipExportCount || 0) + groups.length,
        lastManualZipDispatchedCount: sent.length,
        lastManualZipUnavailableCount: targets.size + specs.filter(spec => !spec.render).length - sent.length
      });
    }
    await refreshTableAudioBatchSessions();
    return outcome;
  }, [resolveTableAudioVariantForSpec, buildExportRecordFromSpec, readTableAudioVariantBlob, refreshTableAudioStaging, refreshTableAudioBatchSessions, addLog, setBatchStatusText, recordAudioDownloadHistoryDurably, bookQaMode]);

  const clearBatchSessionStaging = useCallback(async sessionId => {
    if (bookQaMode) return null;
    const session = (await listAudioBatchSessions({ mode: 'table' })).find(row => row.id === sessionId);
    if (!session) return { status: 'missing-session' };
    const released = await releaseAudioStagingBlobs(session.audioIds || [], { tableOwner: session.id, reason: `batch-session-release:${sessionId}` });
    await saveAudioBatchSession({ ...session, stagedReleasedAt: Date.now(), stagedReleasedCount: released });
    await refreshTableAudioStaging();
    await refreshTableAudioBatchSessions();
    addLog('Batch', `Batch ${sessionId}: released ${released} staged binary.`);
    return { status: 'released', released };
  }, [refreshTableAudioStaging, refreshTableAudioBatchSessions, addLog, bookQaMode]);

  const deleteBatchSessionHistory = useCallback(async sessionId => {
    if (bookQaMode) return null;
    await deleteAudioBatchSession(sessionId);
    await refreshTableAudioBatchSessions();
    addLog('Batch', `Batch history deleted: ${sessionId}. Staged binary is unchanged.`);
  }, [refreshTableAudioBatchSessions, addLog, bookQaMode]);

  const handleCSVUpload = (e) => {
    if (bookQaMode) return null;
    return executeCsvImportFileService({
      e,
      savedDecks,
      setSequenceHighWater,
      setManualIdHighWater,
      setImportedRowCount,
      setSourcePack,
      setCsvBaselineContent,
      setTableContent: value => { setTableContent(value); forceStopAll(); },
      setUndoStack,
      setMasterSearch,
      setMasterFilter,
      setExpandedAdvancedId,
      handleModeSwitch,
      setCurrentDeckName,
      setLockedStates,
      commitDeck,
      setSelectedDeckId: activateImportedDeck,
      resetFullState,
      addLog
    });
  };

  const clearGeneratedAudioMetaForMode = (targetMode) => {
    generatedAudioMetaRef.current = Object.fromEntries(
      Object.entries(generatedAudioMetaRef.current || {}).filter(([key]) => !key.startsWith(`${targetMode}:`))
    );
    setGeneratedAudioMeta(prev => Object.fromEntries(
      Object.entries(prev || {}).filter(([key]) => !key.startsWith(`${targetMode}:`))
    ));
  };

  const handleMatchedAudioInventory = (meta) => {
    if (!meta?.mapKey) return;
    const metaKey = `${meta.mode || mode}:${meta.mapKey}`;
    generatedAudioMetaRef.current = { ...generatedAudioMetaRef.current, [metaKey]: meta };
    setGeneratedAudioMeta(prev => ({ ...prev, [metaKey]: meta }));
  };

  const revokeTableFolderVariantUrls = () => {
    // Folder inventory stores File references only. Playback URLs are created
    // lazily in a bounded cache and can be released independently.
    clearTableAudioFolderRuntimeCache();
  };

  const currentRows = useRef(playlist);
  currentRows.current = playlist;
  const loadAudioFolderFiles = async (files, _folderName = '', options = {}) => {
    const liveScope = latestAudioFolderScopeRef.current;
    if (
      !isLegacyAudioFolderSupported({ mode, activeTextEditorModel })
      || !isLegacyAudioFolderSupported(liveScope)
      || liveScope.mode !== mode
      || (mode === 'table' && currentRows.current !== playlist)
      || (mode === 'text' && (
        liveScope.activeTextEditorModel !== activeTextEditorModel
        || (activeTextDocumentId && liveScope.activeTextDocumentId !== activeTextDocumentId)
      ))
    ) {
      addLog?.('Info', 'Skipped Legacy Audio Folder load: workspace scope changed before scan completed.');
      return { count: 0, orphanCount: 0, blocked: true, stale: true, reason: 'legacy-audio-folder-unsupported' };
    }
    clearGeneratedAudioMetaForMode(mode);
    if (mode === 'table') revokeTableFolderVariantUrls();
    const result = executeAudioFolderSelectService({
      e: { target: { files, value: '' } },
      mode,
      activeTextEditorModel: liveScope.activeTextEditorModel,
      localAudioMapTable,
      localAudioMapText,
      playlist,
      getRecordAudioNo,
      getVocabIdentity,
      getStableAudioIdentity,
      setLocalAudioMapTable,
      setAudioStatusTable,
      setLocalAudioMapText,
      setAudioStatusText,
      silent: !!options.automatic,
      onMatchedAudio: handleMatchedAudioInventory,
      edgeVoices
    });
    if (mode === 'table') {
      const inventory = tableAudioVariantsFromRecords(result?.variants || []);
      const candidates = attachToRows(inventory, playlist);
      const count = Object.values(candidates).flat().length;
      const approved = count && !options.automatic && window.confirm('Attach ' + count + ' folder recordings to ' +
        currentDeckName + ' for playback? Verify the spoken text first. Filenames alone cannot prove a match.');
      setPendingFolder(!approved && count ? { playlist, candidates, count, name: _folderName } : null);
      setTableAudioFolderVariantInventory(approved ? candidates : {});
      setAudioStatusTable(approved ? 'success' : 'empty');
    }
    return result;
  };

  const handleAudioZipSelect = async (event) => {
    if (bookQaMode) return null;
    const selectedFiles = [...(event?.target?.files || [])];
    if (event?.target) event.target.value = '';
    if (!selectedFiles.length) return;
    if (mode !== 'table') {
      alert('Audio ZIP import is currently available for Table decks.');
      return;
    }
    try {
      const scan = await scanTableAudioZipFiles({
        files: selectedFiles,
        playlist,
        getRecordAudioNo,
        getVocabIdentity,
        getStableAudioIdentity,
        edgeVoices
      });
      if (playlist !== currentRows.current || latestAudioFolderScopeRef.current.mode !== 'table') return;
      const attached = attachToRows(scan.inventory, playlist);
      const matches = Object.values(attached).flat().length;
      if (!matches) return window.alert('No unambiguous matching recordings.');
      if (!window.confirm('Attach ' + matches + ' archive recordings to ' + currentDeckName + ' for playback? Verify spoken text first.')) return;
      setTableAudioZipVariantInventory(prev => mergeTableAudioVariantInventories(attached, prev));
      setTableAudioZipSources(prev => {
        const byIdentity = new Map((prev || []).map(item => [item.id, item]));
        scan.archives.forEach(item => byIdentity.set(item.id, item));
        return [...byIdentity.values()];
      });
      setAudioStatusTable(scan.matchedCount > 0 ? 'success' : (Object.keys(tableAudioFolderVariantInventory || {}).length ? 'success' : 'empty'));

      addLog('System', `Table Audio ZIP: ${scan.archiveCount} archive, ${scan.matchedCount} matched audio, ${scan.orphanCount} orphan, ${scan.unsupportedCount} unsupported.`);
      alert(`Table Audio ZIP attached: ${scan.archiveCount} archive(s) · ${scan.matchedCount} matched · ${scan.orphanCount} unmatched · ${scan.unsupportedCount} unsupported.\nProLingo reads recordings lazily from the archive during playback.`);
      return scan;
    } catch (error) {
      console.error(error);
      addLog('Error', `Table Audio ZIP failed: ${error?.message || error}`);
      alert(`Could not read Audio ZIP: ${error?.message || error}`);
      return { status: 'error', error };
    }
  };

  const clearTableAudioCoverageHistory = () => changeDeliveryHistory({ type: 'clear-table' });

  const resetTableAudioCoverageMemory = async () => {
    if (bookQaMode || !await clearTableAudioCoverageHistory()) return;
    clearGeneratedAudioMetaForMode('table');
    const stagedExportRowsCleared = await clearAudioStagingExportHistoryForMode('table');
    await refreshTableAudioStaging();
    addLog('System', `Table Audio coverage memory reset. Downloaded*/Exported* history cleared (${stagedExportRowsCleared} staged ledger row${stagedExportRowsCleared === 1 ? '' : 's'}); attached Folder/ZIP and Staged binary availability remain active.`);
  };

  const clearTableGeneratedAudioRam = () => {
    const releasedCount = tableGeneratedSessionAudioCount;
    clearAudioStagingRuntimeCacheForMode('table');
    clearTableAudioFolderRuntimeCache();
    clearTableAudioZipRuntimeCache();
    clearLibraryUrls();
    resetTableAudioTransientCoverageStatePreservingFolder();
    addLog('System', `Table runtime audio cache cleared. Released ${releasedCount} legacy generated ObjectURL slot${releasedCount === 1 ? '' : 's'} plus bounded Staging/Folder/ZIP/Library playback ObjectURL caches; IndexedDB Staging binaries, Folder/ZIP sources, and export history remain unchanged.`);
  };

  const clearTableAudioStaging = async () => {
    if (bookQaMode) return null;
    // Only the standalone publications shown at confirmation time are candidates.
    const ids = tableAudioStagingRecords.filter(r => r.hasBlob && r.publication && !r.batchSessionId).map(r => r.id);
    const released = await tableOperation(() => releaseAudioStagingBlobs(ids, {
      tableOwner: null, reason: 'manual-standalone-release'
    }), { release: true });
    await refreshTableAudioStaging();
    window.alert(typeof released === 'number' ? 'Released ' + released + ' standalone recordings. Batch, shared and unverified recordings are retained.' : 'Audio is in use. Try again when idle.');
    return { released: Number(released) || 0 };
  };

  const resetTableAudioTransientCoverageStatePreservingFolder = () => {
    if (bookQaMode) return null;
    // Folder availability lives in tableAudioFolderVariantInventory and no
    // longer requires one ObjectURL per slot in localAudioMapTable.
    Object.values(localAudioMapTable || {}).forEach(url => {
      if (!url) return;
      try { URL.revokeObjectURL(url); } catch { /* noop */ }
    });
    setLocalAudioMapTable({});
    clearGeneratedAudioMetaForMode('table');
  };

  const clearTableAudioZipSources = async () => {
    if (bookQaMode || !await clearTableAudioCoverageHistory()) return;
    clearTableAudioZipRuntimeCache();
    setTableAudioZipVariantInventory({});
    setTableAudioZipSources([]);
    // Detach means the removed source must stop contributing to coverage.
    // Downloaded* is intentionally reset so an old package/history cannot keep
    // slots looking covered after the ZIP itself has been detached.
    resetTableAudioTransientCoverageStatePreservingFolder();
    if (!Object.keys(tableAudioFolderVariantInventory || {}).length) setAudioStatusTable('idle');
    addLog('System', 'Table Audio ZIP sources detached. ZIP inventory + Table Downloaded* coverage history cleared. Audio Folder remains unchanged.');
  };

  const detachTableAudioFolderSource = async () => {
    if (bookQaMode || !await clearTableAudioCoverageHistory()) return;
    revokeTableFolderVariantUrls();
    setPendingFolder(null);
    setTableAudioFolderVariantInventory({});
    // Legacy Table folder scan still owns the one-URL-per-slot map. Clear it so
    // detached folder files cannot survive through that compatibility path.
    Object.values(localAudioMapTable || {}).forEach(url => {
      try { if (url) URL.revokeObjectURL(url); } catch { /* noop */ }
    });
    setLocalAudioMapTable({});
    clearGeneratedAudioMetaForMode('table');
    try { await forgetRememberedAudioFolderHandle('table'); } catch (error) { console.warn('Unable to forget Table audio folder handle:', error); }
    const restoreState = getAudioAutoRestoreState();
    restoreState.generations.table = (restoreState.generations.table || 0) + 1;
    delete restoreState.signatures.table;
    setAudioStatusTable(Object.keys(tableAudioZipVariantInventory || {}).length ? 'success' : 'idle');
    addLog('System', 'Table Audio Folder detached. Folder inventory, remembered handle, legacy local map, and Table Downloaded* coverage history cleared. ZIP sources remain unchanged.');
  };



  // Remembered folders are matched against the ACTIVE dataset, not against the
  // folder alone. Re-scan when dataset identity changes (import/add/delete), but
  // not for search/filter/sort because those do not change `playlist` identity.
  const audioDatasetIdentitySignature = useMemo(() => {
    if (!isLegacyAudioFolderSupported({ mode, activeTextEditorModel })) return '';
    if (mode === 'table') {
      if (!playlist.length) return '';
      return playlist
        .filter(item => item?.isStructured)
        .map(item => `${getVocabIdentity(item)}:${getRecordAudioNo(item) || ''}`)
        .join('|');
    }
    return buildLegacyTextAudioDatasetSignature({
      mode,
      activeTextEditorModel,
      activeTextDocumentId,
      textDatabaseStatus,
      textIdentityState,
      playlist
    });
  }, [mode, activeTextEditorModel, activeTextDocumentId, textDatabaseStatus, textIdentityState, playlist]);

  const getAudioAutoRestoreState = () => {
    if (!folderInputRef.audioAutoRestoreState) {
      folderInputRef.audioAutoRestoreState = { signatures: {}, generations: {} };
    }
    return folderInputRef.audioAutoRestoreState;
  };

  const localAudioMapTableRef = useRef(localAudioMapTable);
  const localAudioMapTextRef = useRef(localAudioMapText);
  const previousLegacyAudioDocumentIdRef = useRef(activeTextDocumentId);
  useLayoutEffect(() => {
    localAudioMapTableRef.current = localAudioMapTable;
    localAudioMapTextRef.current = localAudioMapText;
  });

  useEffect(() => () => {
    Object.values(localAudioMapTableRef.current || {}).forEach(url => {
      if (url) { try { URL.revokeObjectURL(url); } catch { /* noop */ } }
    });
    Object.values(localAudioMapTextRef.current || {}).forEach(url => {
      if (url) { try { URL.revokeObjectURL(url); } catch { /* noop */ } }
    });
    clearTableAudioFolderRuntimeCache();
    clearTableAudioZipRuntimeCache();
    clearLibraryUrls();
    clearAudioStagingRuntimeCacheForMode('table');
  }, []);

  const handleFolderSelect = (e) => {
    const liveScope = latestAudioFolderScopeRef.current;
    if (
      !isLegacyAudioFolderSupported({ mode, activeTextEditorModel })
      || !isLegacyAudioFolderSupported(liveScope)
    ) {
      if (e?.target) e.target.value = '';
      addLog?.('Info', 'Legacy Audio Folder is only available in Table or Legacy Text mode.');
      return { count: 0, orphanCount: 0, blocked: true, reason: 'legacy-audio-folder-unsupported' };
    }
    const files = e?.target?.files;
    if (!files) return;
    const result = loadAudioFolderFiles(files, '', { automatic: false });
    if (e?.target) e.target.value = '';
    return result;
  };

  const handleRememberedAudioFolderOpen = ({ forcePicker = false } = {}) => {
    if (bookQaMode) return null;
    const liveScope = latestAudioFolderScopeRef.current;
    if (
      !isLegacyAudioFolderSupported({ mode, activeTextEditorModel })
      || !isLegacyAudioFolderSupported(liveScope)
    ) {
      addLog?.('Info', 'Legacy Audio Folder is disabled for Structured Text; use Audio Library / Portable ZIP in the Audio tab.');
      return { status: 'blocked', reason: 'legacy-audio-folder-unsupported' };
    }
    // Manual reconnect/change always supersedes any slower automatic scan.
    const restoreState = getAudioAutoRestoreState();
    const generation = (restoreState.generations[mode] || 0) + 1;
    restoreState.generations[mode] = generation;
    const expectedMode = mode;
    const expectedEditorModel = liveScope.activeTextEditorModel;
    const expectedDocumentId = expectedMode === 'text' ? liveScope.activeTextDocumentId : null;
    const shouldContinue = () => (
      getAudioAutoRestoreState().generations[expectedMode] === generation
      && isMatchingAudioFolderScope(latestAudioFolderScopeRef.current, expectedMode, expectedEditorModel, expectedDocumentId)
    );
    return executeRememberedAudioFolderOpenService({
      mode,
      activeTextEditorModel: expectedEditorModel,
      forcePicker,
      shouldContinue,
      onFiles: (files, folderName, options = {}) => {
        if (!shouldContinue()) return { stale: true };
        return loadAudioFolderFiles(files, folderName, options);
      },
      fallbackOpen: () => {
        if (!shouldContinue()) return;
        folderInputRef.current?.click();
      },
      addLog
    });
  };

  const handleRememberedAudioFolderRefresh = () => {
    if (bookQaMode) return null;
    const liveScope = latestAudioFolderScopeRef.current;
    if (
      !isLegacyAudioFolderSupported({ mode, activeTextEditorModel })
      || !isLegacyAudioFolderSupported(liveScope)
    ) {
      addLog?.('Info', 'Legacy Audio Folder is disabled for Structured Text; use Audio Library / Portable ZIP in the Audio tab.');
      return { status: 'blocked', reason: 'legacy-audio-folder-unsupported' };
    }
    // Re-scan the remembered folder against the current dataset without forcing
    // the user to pick the folder again. This also supersedes slower auto scans.
    const restoreState = getAudioAutoRestoreState();
    const generation = (restoreState.generations[mode] || 0) + 1;
    restoreState.generations[mode] = generation;
    const expectedMode = mode;
    const expectedEditorModel = liveScope.activeTextEditorModel;
    const expectedDocumentId = expectedMode === 'text' ? liveScope.activeTextDocumentId : null;
    const shouldContinue = () => (
      getAudioAutoRestoreState().generations[expectedMode] === generation
      && isMatchingAudioFolderScope(latestAudioFolderScopeRef.current, expectedMode, expectedEditorModel, expectedDocumentId)
    );

    return executeRememberedAudioFolderOpenService({
      mode,
      activeTextEditorModel: expectedEditorModel,
      forcePicker: false,
      shouldContinue,
      onFiles: (files, folderName, options = {}) => {
        if (!shouldContinue()) return { stale: true };
        return loadAudioFolderFiles(files, folderName, { ...options, automatic: true });
      },
      fallbackOpen: () => {
        if (!shouldContinue()) return;
        folderInputRef.current?.click();
      },
      addLog
    });
  };

  // Keep existing prop plumbing intact: controls already receive folderInputRef.
  // The ref exposes remembered-folder open/change plus an explicit re-scan action.
  folderInputRef.openAudioFolder = handleRememberedAudioFolderOpen;
  folderInputRef.refreshAudioFolder = handleRememberedAudioFolderRefresh;
  folderInputRef.openAudioZip = () => audioZipInputRef.current?.click();
  folderInputRef.clearAudioZip = clearTableAudioZipSources;
  folderInputRef.detachAudioFolder = detachTableAudioFolderSource;
  folderInputRef.resetAudioCoverageMemory = resetTableAudioCoverageMemory;
  folderInputRef.clearGeneratedAudioRam = clearTableGeneratedAudioRam;
  folderInputRef.clearAudioStaging = clearTableAudioStaging;
  folderInputRef.tableGeneratedAudioSummary = { count: tableGeneratedSessionAudioCount };
  folderInputRef.tableAudioStagingSummary = tableAudioStagingSummary;
  folderInputRef.tableAudioBatchHistoryCount = activeTableAudioBatchSessions.length;
  folderInputRef.tableAudioFolderSummary = { active: externalCounts.folder > 0, matchedCount: externalCounts.folder };
  folderInputRef.tableAudioZipSummary = tableAudioZipSummary;

  useEffect(() => {
    const previousDocumentId = previousLegacyAudioDocumentIdRef.current;
    previousLegacyAudioDocumentIdRef.current = activeTextDocumentId;

    const { shouldClear, reason } = shouldClearLegacyTextAudioOnDocumentState({
      previousDocumentId,
      activeTextDocumentId,
      mode,
      activeTextEditorModel,
      textDatabaseStatus,
      textIdentityState
    });
    if (!shouldClear) return;

    const currentMap = localAudioMapTextRef.current || {};
    const urls = Object.values(currentMap);
    const restoreState = getAudioAutoRestoreState();
    const hasLegacyMeta = Object.keys(generatedAudioMetaRef.current || {}).some(key => key.startsWith('text:'));
    const hasStaleLegacyRuntime = urls.length > 0 || Boolean(restoreState.signatures.text) || hasLegacyMeta;
    if (reason === 'empty-legacy-workspace' && !hasStaleLegacyRuntime) return;

    urls.forEach(url => {
      try { URL.revokeObjectURL(url); } catch (err) { console.warn('Failed to revoke URL:', err); }
    });
    localAudioMapTextRef.current = {};
    restoreState.signatures.text = '';
    restoreState.generations.text = (restoreState.generations.text || 0) + 1;
    if (urls.length > 0) setLocalAudioMapText({});
    setAudioStatusText(prev => (prev === 'idle' ? prev : 'idle'));
    if (hasLegacyMeta) clearGeneratedAudioMetaForMode('text');
  // Clears stale Legacy Text local-audio state on document switch or empty-line
  // state while leaving remembered IndexedDB handles, original files, Table, and
  // Structured Text audio untouched.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, activeTextEditorModel, activeTextDocumentId, textDatabaseStatus, textIdentityState]);

  useEffect(() => {
    if (!isLegacyAudioFolderSupported({ mode, activeTextEditorModel })) return;
    if (!playlist.length || !audioDatasetIdentitySignature) return;

    const restoreState = getAudioAutoRestoreState();
    if (restoreState.signatures[mode] === audioDatasetIdentitySignature) return;

    restoreState.signatures[mode] = audioDatasetIdentitySignature;
    const generation = (restoreState.generations[mode] || 0) + 1;
    restoreState.generations[mode] = generation;
    const expectedMode = mode;
    const expectedEditorModel = activeTextEditorModel;
    const expectedDocumentId = expectedMode === 'text' ? activeTextDocumentId : null;
    const shouldContinue = () => (
      getAudioAutoRestoreState().generations[expectedMode] === generation
      && isMatchingAudioFolderScope(latestAudioFolderScopeRef.current, expectedMode, expectedEditorModel, expectedDocumentId)
    );

    executeRememberedAudioFolderRestoreService({
      mode,
      activeTextEditorModel: expectedEditorModel,
      shouldContinue,
      onFiles: (files, folderName, options = {}) => {
        if (!shouldContinue()) {
          return { stale: true };
        }
        return loadAudioFolderFiles(files, folderName, options);
      },
      addLog
    });
  // Auto-rescan only when the dataset's audio identities change. Search/filter/sort
  // do not change this signature, while CSV import/add/delete do.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, activeTextEditorModel, audioDatasetIdentitySignature]);

  const structuredTextAudioInventorySummary = useMemo(() => summarizeTextStructuredAudioRuntimeInventory({
    documentTree: activeTextDocumentTree,
    audioVariants: textLibrarySnapshot?.audioVariants || [],
    runtimeAudioUrls: structuredTextAudioRuntimeUrls
  }), [activeTextDocumentTree, textLibrarySnapshot?.audioVariants, structuredTextAudioRuntimeUrls]);

  const structuredTextAudioLibraryControls = useMemo(() => ({
    staging: structuredTextAudioStagingSummary,
    folderState: structuredTextAudioFolderState,
    zipState: structuredTextAudioZipState,
    coverage: structuredTextDocumentCoverage,
    inventory: structuredTextAudioInventorySummary,
    onChooseFolder: handleStructuredTextChooseAudioFolder,
    onReconnectFolder: handleStructuredTextReconnectAudioFolder,
    onAddZipFiles: handleStructuredTextAddAudioZipFiles,
    onClearZip: handleStructuredTextClearAudioZipFiles,
    onClearStaging: handleStructuredTextClearStaging,
    onClearRuntimeCache: handleStructuredTextClearRuntimeCache
  }), [structuredTextAudioStagingSummary, structuredTextAudioFolderState, structuredTextAudioZipState, structuredTextDocumentCoverage, structuredTextAudioInventorySummary, handleStructuredTextChooseAudioFolder, handleStructuredTextReconnectAudioFolder, handleStructuredTextAddAudioZipFiles, handleStructuredTextClearAudioZipFiles, handleStructuredTextClearStaging, handleStructuredTextClearRuntimeCache]);

  const structuredTextRuntimeAudioCount = Object.keys(structuredTextAudioRuntimeUrls || {}).length;
  const currentAudioStatus = structuredTextModeActive
    ? (structuredTextRuntimeAudioCount > 0 ? 'success' : 'idle')
    : (mode === 'table' ? (externalCounts.folder || externalCounts.zip || externalCounts.library ? 'success' : audioStatusTable === 'success' ? 'empty' : audioStatusTable) : audioStatusText);
  const currentMapCount = structuredTextModeActive
    ? structuredTextRuntimeAudioCount
    : (mode === 'table' ? Number(tableAudioInventorySummary?.variants || 0) : Object.keys(localAudioMapText).length);
  const activePreferLocalAudio = structuredTextModeActive
    ? textStructuredPreferences.audioSourceMode !== TEXT_STRUCTURED_AUDIO_SOURCE_MODES.TTS_ONLY
    : preferLocalAudio;
  const handleActivePreferLocalAudioChange = (value) => {
    if (structuredTextModeActive) {
      setTextStructuredPreferences(prev => ({
        ...prev,
        audioSourceMode: value ? TEXT_STRUCTURED_AUDIO_SOURCE_MODES.LOCAL_FIRST : TEXT_STRUCTURED_AUDIO_SOURCE_MODES.TTS_ONLY
      }));
      return;
    }
    setPreferLocalAudio(value);
  };

  const renderStatusBadge = () => {
      if (currentAudioStatus === 'idle' && currentMapCount === 0) return <span className="text-[10px] bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400 px-2 py-0.5 rounded">Not loaded</span>;
      if (currentMapCount > 0) return <span className="text-[10px] bg-green-100 dark:bg-green-900 text-green-700 dark:text-green-300 px-2 py-0.5 rounded font-bold flex items-center gap-1"><CheckCircle className="w-3 h-3"/> {mode === 'table' ? `${currentMapCount} Audio` : `${currentMapCount} File Aktif`}</span>;
      return <span className="text-[10px] bg-red-100 dark:bg-red-900 text-red-600 dark:text-red-300 px-2 py-0.5 rounded font-bold flex items-center gap-1"><AlertTriangle className="w-3 h-3"/> 0 File</span>;
  };

  const handleScroll = (e) => {
     // R2: coalesce raw desktop virtual-list scroll events to at most one React
     // state update per animation frame. The DOM scroll itself remains native.
     tableAudioPendingScrollTopRef.current = e.currentTarget.scrollTop;
     if (tableAudioScrollFrameRef.current !== null) return;
     tableAudioScrollFrameRef.current = requestAnimationFrame(() => {
       tableAudioScrollFrameRef.current = null;
       setScrollTop(tableAudioPendingScrollTopRef.current);
     });
  };

  useEffect(() => () => {
    if (tableAudioScrollFrameRef.current !== null) cancelAnimationFrame(tableAudioScrollFrameRef.current);
    tableAudioScrollFrameRef.current = null;
  }, []);

  const structuredTextBatchControls = structuredTextModeActive ? {
    preferences: structuredTextAudioGenerationPreferences,
    voices: edgeVoices,
    // Existing Split export coverage stays separate until P6. P5 generation uses the
    // explicit multi-voice Split/Full plan below.
    coverage: structuredTextBatchSelection?.coverage || structuredTextDocumentCoverage,
    generationCoverage: structuredTextBulkGenerationPlan?.coverage || {},
    operationVoiceValidation: structuredTextBulkGenerationPlan?.operationVoiceValidation || null,
    exportCoverage: structuredTextBulkExportPlan?.coverage || {},
    exportPlan: structuredTextBulkExportPlan,
    bulkTextVoicesResolved: structuredTextBulkGenerationPlan?.selectedVoices?.text || [],
    bulkMeaningVoicesResolved: structuredTextBulkGenerationPlan?.selectedVoices?.meaning || [],
    bulkRepresentations: structuredTextBulkGenerationPlan?.representations || { split: true, full: false },
    scope: structuredTextBatchScope,
    cardCount: activeTextDocumentTree?.blocks?.length || 0,
    workspaceTitle: activeTextDocumentTree?.title || 'Text Workspace',
    documentTitle: activeTextDocumentTree?.title || 'Text Workspace',
    activeWorkspaceId: activeTextDocumentTree?.id || null,
    activeDocumentId: activeTextDocumentTree?.id || null,
    activeCollectionId: activeTextDocumentTree?.collectionId || null,
    activeCollectionTitle: structuredTextBatchDocumentOptions.find(document => document.id === activeTextDocumentTree?.id)?.collectionTitle || 'Unfiled / Library Root',
    cardOptions: structuredTextBatchCardOptions,
    workspaceOptions: structuredTextBatchDocumentOptions,
    documentOptions: structuredTextBatchDocumentOptions,
    collectionOptions: structuredTextBatchCollectionOptions,
    workspacesResolved: structuredTextBatchSelection?.workspaces || structuredTextBatchSelection?.documents || [],
    documentsResolved: structuredTextBatchSelection?.documents || [],
    targetWorkspaceIds: structuredTextBatchTargetDocumentIds,
    targetDocumentIds: structuredTextBatchTargetDocumentIds,
    voicesResolved: structuredTextBatchSelection?.voices || [],
    speakersResolved: structuredTextBatchSelection?.speakers || [],
    running: Boolean(structuredTextAudioGenerationState.running),
    statusText: structuredTextAudioGenerationState.running
      ? `${structuredTextAudioGenerationState.processed ?? structuredTextAudioGenerationState.completed ?? 0}/${structuredTextAudioGenerationState.total || 0}`
      : structuredTextAudioGenerationState.lastStatus || '',
    generationState: structuredTextAudioGenerationState,
    onPreferencesChange: handleStructuredTextAudioGenerationPreferenceChange,
    onScopeChange: patch => setStructuredTextBatchScope(prev => ({ ...prev, ...(patch || {}) })),
    downloadMissing: () => runStructuredTextAudioGenerationBatch(null, { selectionMode: 'missing' }),
    downloadMissingAndStale: () => runStructuredTextAudioGenerationBatch(null, { selectionMode: 'missing-and-stale' }),
    redownloadAll: () => runStructuredTextAudioGenerationBatch(null, { selectionMode: 'all' }),
    exportBulk: options => handleStructuredTextBulkExport(options),
    exportReadyMp3: handleStructuredTextBatchExportReadyMp3,
    exportFullZip: () => handleStructuredTextBatchExportConsolidatedZip({ partial: false }),
    exportPartialZip: () => handleStructuredTextBatchExportConsolidatedZip({ partial: true }),
    directMp3Limit: DIRECT_MP3_BATCH_LIMIT,
    cancel: handleStructuredTextCancelGeneration,
    retryFailed: handleStructuredTextRetryFailedGeneration,
    resetDisabled: !structuredTextResetGuard.allowed || Boolean(structuredTextAudioGenerationState.running),
    resetPreferences: handleStructuredTextResetBulkOnly
  } : null;

  const renderBatchPopup = (options = {}) => bookQaMode ? null : renderBatchPopupView({
    batchPanelRef, mode, activeTextEditorModel, setIsBatchOpen: setBatchOpenGuarded, isBatchDownloading, batchConfig, setBatchConfig,
    generatorEngine, edgeVoice, edgeIndonesianVoice, aiVoiceName, advancedDatasetStats, handleBatchRangeBlur, runBatchDownload,
    isBatchStopping, batchStatusText,
    tableCoverage: tableAudioBatchCoverage, structuredTextBatch: structuredTextBatchControls,
    batchSessions: activeTableAudioBatchSessions, stagingRecords: activeTableAudioStagingRecords, stagingSummary: activeTableAudioStagingSummary, allStagingSummary: tableAudioStagingSummary, batchAvailabilityById: tableAudioBatchAvailabilityById,
    onExportCurrentMp3: () => tableOperation(() => exportCurrentSelectionMp3()),
    onExportCurrentZip: () => tableOperation(() => exportCurrentSelectionZip()),
    onExportBatchSessions: ids => tableOperation(() => exportBatchSessions(ids)),
    onClearBatchStaging: id => tableOperation(() => clearBatchSessionStaging(id), { release: true }), onClearAllStaging: clearTableAudioStaging, onDeleteBatchHistory: id => tableOperation(() => deleteBatchSessionHistory(id)), directMp3Limit: DIRECT_MP3_BATCH_LIMIT,
    edgeVoices,
    inline: Boolean(options.inline),
    showClose: options.showClose !== false
  });

  const togglePlaybackSequencePart = (key) => executeTogglePlaybackSequencePart({ key, setPlaybackSequence });

  const setPlaybackSequencePartRepeat = (key, repeat) => executeSetPlaybackSequencePartRepeat({ key, repeat, setPlaybackSequence });

  const setPlaybackDelay = (field, value) => executeSetPlaybackDelay({ field, value, setPlaybackDelays });

  const resetPlaybackDelays = () => executeResetPlaybackDelays({ setPlaybackDelays });

  const changeVocabularyPlayOrder = (nextMode) => executeChangeVocabularyPlayOrder({
    nextMode, vocabularyPlayOrder, isPlaying, forceStopAll, activeVocabularyOrderRef,
    setActiveVocabularyOrder, setVocabularyPlayOrder, addLog
  });

  const reshuffleVocabularyPlayback = () => executeReshuffleVocabularyPlayback({
    isPlaying, vocabularyPlayOrderRef, playingContext, mode, tableViewMode,
    getBasePlaybackListForContext, playingIndex, currentIndex, resolveVocabularyPlaybackList, addLog
  });

  const movePlaybackSequencePart = (key, direction) => executeMovePlaybackSequencePart({ key, direction, setPlaybackSequence });

  const shufflePlaybackSequence = () => executeShufflePlaybackSequence({ setPlaybackSequence });

  const resetPlaybackSequence = () => executeResetPlaybackSequence({ setPlaybackSequence });

  const applyPlaybackPreset = (presetKey) => executeApplyPlaybackPreset({
    presetKey, setPlaybackSequence, setPlaybackDelays, addLog
  });

  const activePlaybackPreset = useMemo(() => {
    const currentSignature = playbackConfigSignature(playbackSequence, playbackDelays);
    const match = Object.entries(V511_PLAYBACK_PRESETS).find(([, preset]) =>
      playbackConfigSignature(createPlaybackPresetSequence(preset), preset.delays) === currentSignature
    );
    return match?.[0] || 'custom';
  }, [playbackSequence, playbackDelays]);

  const isPlaybackSequencePartAvailable = (key) => resolvePlaybackSequencePartAvailable({ key, advancedDatasetStats });

  const renderPlaybackSequenceBuilder = (compact = false) => renderPlaybackSequenceBuilderView({
    compact,
    playbackSequence,
    isPlaybackSequencePartAvailable,
    vocabularyPlayOrder,
    activeVocabularyOrder,
    changeVocabularyPlayOrder,
    isPlaying,
    reshuffleVocabularyPlayback,
    activePlaybackPreset,
    applyPlaybackPreset,
    shufflePlaybackSequence,
    resetPlaybackSequence,
    togglePlaybackSequencePart,
    setPlaybackSequencePartRepeat,
    movePlaybackSequencePart,
    playbackDelays,
    resetPlaybackDelays,
    setPlaybackDelay
  });

  useEffect(() => {
    if (productionBook) return;
    if (mode === 'text' && (sidebarSection === 'player' || sidebarSection === 'learn')) setSidebarSection('audio');
    if (mode === 'table' && sidebarSection === 'audio') setSidebarSection('player');
  }, [productionBook, mode, sidebarSection, setSidebarSection]);

  useEffect(() => {
    if (!isolatedBook) return;
    setSidebarSection('data');
    if (isMobile) setMobileTab('player');
  }, [isolatedBook, isMobile, setSidebarSection, setMobileTab]);

  // A4-UI Package A (Book QA only): session-only Global Audio mutations, Quick Audio popover,
  // single Audio Control Center overlay section, and explicit on-demand Edge Health check.
  const [bookQaQuickAudioOpen, setBookQaQuickAudioOpen] = useState(false);
  const [tableDataOpen, setTableDataOpen] = useState(false);
  const [tableDataTab, setTableDataTab] = useState('library');
  useEffect(() => {
    if (mode !== 'table') setTableDataOpen(false);
  }, [mode]);
  const openTableDataManager = useCallback((tab = 'library') => {
    setTableDataTab(typeof tab === 'string' ? tab : 'library');
    setTableDataOpen(true);
  }, []);
  const [bookQaAudioStudioRequest, setBookQaAudioStudioRequest] = useState(null);
  const [bookAudioLibraryFilters, setBookAudioLibraryFilters] = useState({});
  const [bookQaEdgeHealth, setBookQaEdgeHealth] = useState({ status: 'idle', message: 'Not checked' });
  const bookGlobalPrefsRef = useRef({
    playback: textStructuredPreferences,
    generation: structuredTextAudioGenerationPreferences
  });
  bookGlobalPrefsRef.current = {
    playback: textStructuredPreferences,
    generation: structuredTextAudioGenerationPreferences
  };

  const handleApplyBookGlobalAudio = useCallback(change => {
    if (!bookQaMode) return null;
    const next = applyBookGlobalAudioChange(bookGlobalPrefsRef.current, change);
    bookGlobalPrefsRef.current = next;
    setTextStructuredPreferences(next.playback);
    setStructuredTextAudioGenerationPreferences(next.generation);
    return next;
  }, [bookQaMode, setTextStructuredPreferences, setStructuredTextAudioGenerationPreferences]);

  const handleToggleBookQaQuickAudio = useCallback(() => {
    if (!bookQaQuickAudioOpen) announcePresentationOverlayOpen(OVERLAY_SOURCES.QUICK_AUDIO);
    setBookQaQuickAudioOpen(prev => !prev);
  }, [bookQaQuickAudioOpen]);

  const handleOpenBookQaAudioStudio = useCallback((section = 'workspace', cardTarget = null, generateRequest = null) => {
    if (!prepareDeparture('studio-request')?.()) return;
    setBookQaQuickAudioOpen(false);
    announcePresentationOverlayOpen(OVERLAY_SOURCES.AUDIO_STUDIO);
    setBookQaAudioStudioRequest({ section, cardTarget, ...(generateRequest ? { generateRequest } : {}) });
  }, []);

  const handleCloseBookQaAudioStudio = useCallback(() => {
    bookSampleAuditionHostRef.current?.stop();
    setBookQaAudioStudioRequest(previous => previous && { ...previous, closed: true });
  }, []);

  const handleBookQaEdgeHealthCheck = useCallback(async () => {
    if (!bookQaMode || bookQaEdgeHealth.status === 'testing') return null;
    const generationVoiceState = resolveTextStructuredGenerationVoiceState({
      channel: 'text',
      requestedDownloadVoiceId: structuredTextAudioGenerationPreferences.edgeTextVoiceId,
      fallbackVoiceId: defaultStructuredTextVoiceId,
      edgeVoices
    });
    setBookQaEdgeHealth({ status: 'testing', message: `Checking ${generationVoiceState.engineVoiceId}…` });
    try {
      const result = await executeTextStructuredEdgeHealthCheck({ voiceId: generationVoiceState.engineVoiceId });
      const testedVoiceId = result?.voiceId || generationVoiceState.engineVoiceId;
      const message = `${testedVoiceId} · ${Math.max(1, Math.round((result?.size || 0) / 1024))} KB`;
      setBookQaEdgeHealth({ status: 'online', message });
      addLog('Book QA Edge', `Online · ${message}`);
      return result;
    } catch (error) {
      const message = error?.message || 'Edge backend unreachable';
      setBookQaEdgeHealth({ status: 'error', message });
      addLog('Error', `Book QA Edge health: ${message}`);
      return { status: 'error', error: message };
    }
  }, [bookQaMode, bookQaEdgeHealth.status, structuredTextAudioGenerationPreferences.edgeTextVoiceId, defaultStructuredTextVoiceId, edgeVoices, addLog]);

  const bookQaQuickAudioSpeedLabel = useMemo(() => {
    const system = ordinaryBookPlayback?.system ?? packagePlayback?.ordinary?.system;
    if (bookQaConnection?.presetAudio && !system && packagePlayback?.source === 'tts-only') return 'Choose audio';
    if (bookQaConnection?.presetAudio && activeAudioPackage && getBookPresetSourceType(activeAudioPackage) === 'live') return 'Preset';
    if (bookQaConnection?.presetAudio && !system && !activeAudioPackage) return 'Choose audio';
    const speeds = ['text', 'meaning'].map(channel => {
      const inherited = resolveTextStructuredPlaybackRate(textStructuredPreferences, channel);
      if (bookQaConnection?.presetAudio && (system === 'local' || activeAudioPackage)) {
        return readBookScopedLocalRate(packagePlayback, null, null, channel, 'global', null) ?? (activeAudioPackage ? 1 : inherited);
      }
      return packagePlayback?.ordinary?.browser.speed?.[channel] ?? inherited;
    });
    const [en, id] = speeds.map(speed => Number(speed.toFixed(2)));
    return en === id ? `${en}×` : `${en}/${id}×`;
  }, [bookQaConnection, ordinaryBookPlayback?.system, packagePlayback, activeAudioPackage, textStructuredPreferences]);

  const studioDocumentId = bookQaSessionState?.view?.selection?.workspaceId;
  const studioWorkspace = useMemo(() => {
    if (bookQaMode) return activeTextDocumentTree;
    if (!bookQaAudioStudioRequest || !bookQaSnapshot || !studioDocumentId) return null;
    return resolveTextLibraryDocumentTree(bookQaSnapshot, studioDocumentId);
  }, [bookQaMode, activeTextDocumentTree, bookQaSnapshot, studioDocumentId, bookQaAudioStudioRequest]);
  const bookPlaybackReadiness = useBookQaPlaybackReadiness({ connection: bookQaConnection, workspace: activeTextDocumentTree,
    snapshot: textLibrarySnapshot, sessionState: bookQaSessionState, playbackState: packagePlaybackState,
    studioOpen: Boolean(bookQaAudioStudioRequest && !bookQaAudioStudioRequest.closed), synth });
  const bookQaNavProps = bookQaMode ? {
    navigationState,
    bookQaConnection,
    packagePlaybackState,
    readiness: bookPlaybackReadiness,
    onUpdatePlaybackBehaviour: handleStructuredTextPlaybackFeelChange,
    representationLocked: structuredTextAudioGenerationState.running,
    activeAudioPackage,
    textLibraryCatalog,
    textLibrarySnapshot,
    activeTextDocumentId,
    activeTextDocumentTree: textLibraryShellDocumentTree,
    textLibraryCommandBusy: (textLibraryCommandBusy || structuredTextAudioGenerationState.running),
    onSelectWorkspace: handleTextLibrarySelectDocument,
    bookBodyCoverage: structuredTextAudioCoverageMap,
    bookCoverageLabel,
    playbackPreferences: bookPlaybackPreferences,
    generationPreferences: structuredTextAudioGenerationPreferences,
    onApplyGlobalAudio: handleApplyBookGlobalAudio,
    onOpenAudioStudio: handleOpenBookQaAudioStudio,
    onOpenBookQaData,
    theme,
    setTheme,
    bookQaDatabaseName: productionBook ? '' : bookQaConnection?.dbName || '',
    bookQaRefreshing,
    bookQaPending: Boolean(bookQaSessionState?.pending),
    onBookQaRefresh,
    edgeHealth: bookQaEdgeHealth,
    onCheckEdgeHealth: handleBookQaEdgeHealthCheck,
    systemLogs,
    onCreateBookQaSample: isolatedBook ? requestBookQaSample : null
  } : null;

  const renderControlSectionTabs = (compact = false) => renderControlSectionTabsView({
    compact, sidebarSection, setSidebarSection, mode
  });

  const scopedStructuredTextPlaybackSourceStatus = resolveScopedStructuredTextPlaybackSourceStatus({
    status: structuredTextPlaybackSourceStatus,
    mode,
    activeEditorModel: activeTextEditorModel,
    activeDocumentId: activeTextDocumentTree?.id || activeTextDocumentId || null,
    activeSessionId: playbackSessionRef.current
  });

  const structuredTextAudioSidebarControls = {
    documentTree: activeTextDocumentTree,
    preferences: textStructuredPreferences,
    englishVoices: voices,
    indonesianVoices,
    defaultTextVoiceName: defaultStructuredTextVoiceId,
    defaultMeaningVoiceName: defaultStructuredMeaningVoiceId,
    globalTextRate: textStructuredPreferences.browserTextRate || 1,
    globalMeaningRate: textStructuredPreferences.browserMeaningRate || 1,
    availableLocalVoices: structuredTextAvailableLocalVoices,
    disabled: isSystemBusy || structuredTextAudioGenerationState.running,
    onAudioSourceModeChange: handleStructuredTextAudioSourceModeChange,
    onDocumentVoiceChange: handleStructuredTextDocumentVoiceChange,
    onGlobalBrowserTtsVoiceChange: handleStructuredTextGlobalBrowserTtsVoiceChange,
    onSpeakerVoiceChange: handleStructuredTextSpeakerVoiceChange,
    onDocumentRateChange: handleStructuredTextDocumentRateChange,
    onSpeakerRateChange: handleStructuredTextSpeakerRateChange,
    onSyncSpeakerVoice: handleStructuredTextSyncSpeakerVoice,
    onSyncSpeakerRate: handleStructuredTextSyncSpeakerRate,
    onDocumentLocalAudioVoiceChange: handleStructuredTextDocumentLocalAudioVoiceChange,
    onSpeakerLocalAudioVoiceChange: handleStructuredTextSpeakerLocalAudioVoiceChange,
    generationPreferences: structuredTextDownloadResolutionPreferences,
    edgeGenerationVoices: edgeVoices,
    onGenerationPreferencesChange: handleStructuredTextAudioGenerationPreferenceChange,
    onDocumentDownloadVoiceChange: handleStructuredTextDocumentDownloadVoiceChange,
    onDocumentDownloadModeChange: handleStructuredTextDocumentDownloadModeChange,
    playbackOrder: structuredTextAudioPlaybackOrder,
    onGlobalPlaybackOrderChange: handleStructuredTextGlobalPlaybackOrderChange,
    onGlobalTtsOnlyChange: handleStructuredTextGlobalTtsOnlyChange,
    onCardPlaybackOrderChange: handleStructuredTextCardPlaybackOrderChange,
    onSpeakerDownloadVoiceChange: handleStructuredTextSpeakerDownloadVoiceChange,
    edgeHealth: structuredTextEdgeHealth,
    onEdgeHealthCheck: handleStructuredTextEdgeHealthCheck,
    audioLibrary: structuredTextAudioLibraryControls,
    playbackSourceStatus: scopedStructuredTextPlaybackSourceStatus,
    resetDisabled: !structuredTextResetGuard.allowed || Boolean(structuredTextAudioGenerationState.running),
    onResetGlobalBrowserTts: handleStructuredTextResetGlobalBrowserTts,
    onResetGlobalEdge: handleStructuredTextResetGlobalEdgeOnly,
    onResetWorkspaceAudio: handleStructuredTextResetWorkspaceDefault,
    onResetWorkspaceEdgePreset: handleStructuredTextResetWorkspaceEdgePreset,
    onResetSpeakersAudio: handleStructuredTextResetSpeakerAudioPreferences
  };

  const retained = useMemo(() => tableAudioStagingRecords.filter(row => row.hasBlob).reverse(), [tableAudioStagingRecords]);
  const readLegacyMatches = useMemo(() => {
    let cached;
    return () => {
      if (cached) return cached;
      const inventory = buildTableAudioStagingVariantInventory(retained.filter(row => !row.publication));
      cached = Object.values(attachToRows(inventory, playlist)).flat();
      return cached;
    };
  }, [retained, playlist]);
  const reviewRecordings = useCallback(() => {
    const settings = { generatorEngine, edgeVoice, edgeIndonesianVoice, aiVoiceName, edgeRate, edgePitch };
    const rows = new Map(playlist.map(item => [getVocabIdentity(item), item]));
    const playable = new Map();
    const intents = new Map();
    for (const variants of Object.values(tableAudioVariantInventory)) {
      for (const v of variants) {
        if (!v.stagingId) continue;
        const item = rows.get(v.vocabId);
        const key = JSON.stringify([v.vocabId, v.part]);
        if (item && !intents.has(key)) intents.set(key, recordingIntent(item, v.part, settings)?.render);
        playable.set(v.stagingId, v.attachedSpeech ? 'Attached for playback' :
          v.render && v.render === intents.get(key) ? 'Exact generation match' : 'Playback compatible');
      }
    }
    const protectedIds = new Set();
    const owners = new Set();
    for (const job of tableAudioBatchSessions) {
      if (!job.status?.startsWith('running') && job.status !== 'interrupted') continue;
      owners.add(job.id);
      for (const id of job.audioIds || []) protectedIds.add(id);
      for (const outcome of job.outcomes || []) if (outcome.id) protectedIds.add(outcome.id);
    }
    return retained.map(row => ({
      row, isGenerated: Boolean(row.publication), label: playable.get(row.id),
      protectedJob: owners.has(row.batchSessionId) || protectedIds.has(row.id),
      category: !row.publication ? 'legacy' : playable.has(row.id) ? 'active' : 'other'
    }));
  }, [playlist, retained, tableAudioVariantInventory, tableAudioBatchSessions, generatorEngine,
    edgeVoice, edgeIndonesianVoice, aiVoiceName, edgeRate, edgePitch]);
  const requestDeck = kind => setDeckDialog({ kind, initial: kind === 'rename' ? selectedDeckId :
    kind === 'duplicate' ? freeDeckName(savedDecks, currentDeckName + ' copy') : '' });
  const submitDeck = async (name, add) => {
    const { kind } = deckDialog;
    if (kind === 'import') {
      setDeckDialog(null);
      deckDialog.resolve(name);
      return;
    }
    const template = kind === 'rename' ? null : kind === 'duplicate' ? savedEntry()
      : buildSavedEntry('', createEmptySourcePack(), 0, 0, 0);
    const result = await manageDeck(name, template, { duplicate: kind === 'duplicate' });
    if (!result) return;
    setDeckDialog(null);
    if (kind === 'rename') {
      setSelectedDeckId(result.name);
      setCurrentDeckName(result.name);
    } else {
      setTableDataOpen(false);
      loadTableEntry(result.name, result.next);
      if (add) executeOpenManualAdd({ setManualForm, setManualEditingId, setManualAdvancedOpen, setIsManualEditorOpen, tableContent: '', sequenceHighWater: 0, manualIdHighWater: 0 });
    }
  };
  const hasSavedCards = useMemo(() => parseTableRecords(csvBaselineContent).length > 0, [csvBaselineContent]);
  const tableData = {
    uid: progress.id, decks: savedDecks, content: tableContent, dirty: isCsvDirty, changes: csvChangeSummary,
    library, flush:canLeave, pendingSource:!!pendingFolder,
    connected: Object.keys(tableAudioFolderVariantInventory).length > 0 || Object.keys(tableAudioZipVariantInventory).length > 0,
    external: () => [...Object.values(tableAudioFolderVariantInventory), ...Object.values(tableAudioZipVariantInventory)].flat(),
    attachments: legacyAttachment,
    hasSaved: hasSavedCards,
    autosaved: savedDecks[selectedDeckId]?.content === tableContent,
    review: () => setIsChangeReviewOpen(true), undo: undoLastDataChange, canUndo: undoStack.length > 0,
    open: openTableDataManager, create: () => requestDeck('create'), duplicate: () => requestDeck('duplicate'),
    rename: () => requestDeck('rename'), queueCount: visibleQueue.length,

    pendingFolder: pendingFolder?.playlist === playlist ? pendingFolder : null,
    approveFolder() {
      if (playlist !== currentRows.current || pendingFolder?.playlist !== playlist) return;
      if (!window.confirm('Trust ' + pendingFolder.count + ' files from ' + pendingFolder.name +
        ' for playback in ' + currentDeckName + '? Verify speech before attaching.')) return;
      setTableAudioFolderVariantInventory(pendingFolder.candidates);
      setPendingFolder(null);
    },
    reviewRecordings,
    get legacyMatches() { return readLegacyMatches(); },
    async release(rows) {
      if (!rows.length || rows.length > 30 || !window.confirm('Permanently remove these ' + rows.length +
        ' local recordings from all decks? Other decks and historical jobs may use them. Files outside ProLingo stay intact.\n' +
        rows.map(row => (row.filename || row.mapKey) + ' / ' + row.id).join('\n'))) return;
      const count = await releaseReviewedTableAudio(rows);
      window.alert(typeof count === 'number' ? 'Released ' + count + ' of ' + rows.length + '. Changed or protected items were kept.' :
        'Release blocked. Stop playback and finish active work first.');
      await refreshTableAudioStaging();
    },
    async reviewLegacy(action, selectedId) {
      const variants = readLegacyMatches().filter(v => !selectedId || v.stagingId === selectedId);
      const ids = new Set(variants.map(v => v.stagingId));
      const rows = retained.filter(row => ids.has(row.id));
      if (!rows.length) return window.alert('Load matching rows first. Ambiguous files cannot be attached.');
      const voices = [...new Set(rows.map(row => row.voiceId || 'unknown'))];
      if (!window.confirm((action === 'attach' ? 'Trust for session playback' : 'Export ZIP') + ' - ' +
        rows.length + ' unverified files for ' + currentDeckName + ' (' + voices.join(', ') +
        '). Check speech and dataset first. No generation credit will be given.')) return;
      const result = await tableOperation(async () => {
        if (!await currentTableSelection(rows) || playlist !== currentRows.current) return { status: 'changed' };
        if (action === 'attach') {
          setLegacyAttachment(prev => mergeTableAudioVariantInventories(tableAudioVariantsFromRecords(variants), prev));
          return { status: 'attached' };
        }
        return dispatchTableZip({ records: rows, total: rows.length, sessionId: 'LEGACY_' + Date.now(),
          readBlob: row => getAudioStagingBlob(row.id), recordHistory: recordAudioDownloadHistoryDurably });
      });
      if (result.status !== 'attached') window.alert('Legacy selection - ' + result.status +
        (result.total ? ' (' + result.dispatched + '/' + result.total + ' dispatched)' : ''));
      await refreshTableAudioStaging();
    },
    busy: isSystemBusy, available: deckStatus === 'available', selected: selectedDeckId, retained,
    state: deckStatus !== 'available' ? 'unavailable' : currentPlayerList.length ? 'populated'
      : tableViewMode === 'study' ? 'queue-empty' : playlist.length ? 'filtered-empty'
      : selectedDeckId ? 'selected-empty' : Object.keys(savedDecks).length ? 'inactive'
      : retained.length ? 'retained' : 'fresh',
    load: name => handleLoadDeck({ target: { value: name } }), save: saveChanges,
    remove: handleDeleteDeckInit, clear: () => setIsClearDialogOpen(true), add: openManualAdd,
    importCsv: () => csvInputRef.current?.click(), importPack: openFullPackPicker, openSourcePicker,
    removeSourceLayer, exportSource, exportTableCSV,
    async demo(full) {
      const result = await manageDeck(full ? 'Demo Full + EXP' : 'Demo Standard', buildProLingoDemoDeckEntry(full), { autoName: true });
      return Boolean(result && loadTableEntry(result.name, result.next));
    },
    exportRecording(row) {
      return tableOperation(async () => {
        const blob = await getAudioStagingBlob(row.id);
        if (!blob) return window.alert('Recording is unavailable. Refresh before retrying.');
        const url = URL.createObjectURL(blob);
        triggerBrowserDownload(url, sanitizeFilename(row.filename || row.mapKey));
        setTimeout(() => URL.revokeObjectURL(url), 30000);
      });
    },

  };
  const dataCommands = mode === 'table' ? <TableDataCommands data={tableData} /> : null;

  const renderMobileTools = () => renderMobileToolsView({
    dataCommands,
    bookQaMode, handleCreateBookQaSample: requestBookQaSample,
    bookQaMobileDrawerSlot: bookQaMode && BookQaMobileDrawerComponent ? (
      <BookQaMobileDrawerComponent
        {...bookQaNavProps}
        onAfterNavigate={() => handleMobileTabSwitch?.('player')}
      />
    ) : null,
    sidebarSection, renderControlSectionTabs, currentMapCount, legacyTextAudioCount, mode, renderStatusBadge,
    tableAudioVoiceOptions, tableLocalAudioVoiceMode, setTableLocalAudioVoiceMode, tableAudioVoicePriority, moveTableLocalAudioVoicePriority,
    preferLocalAudio: activePreferLocalAudio, setPreferLocalAudio: handleActivePreferLocalAudioChange, isSystemBusy, voices, selectedVoice: activeBrowserTtsVoice,
    setSelectedVoice: handleActiveBrowserTtsVoiceChange, indonesianVoices, selectedIndonesianVoice: activeBrowserTtsIndonesianVoice,
    setSelectedIndonesianVoice: handleActiveBrowserTtsIndonesianVoiceChange, rate: activeBrowserTtsRate,
    setRate: (value) => handleActiveBrowserTtsRateChange(value, 'text'), meaningRate: activeBrowserTtsMeaningRate, setMeaningRate: (value) => handleActiveBrowserTtsRateChange(value, 'meaning'), ratesLinked: activeBrowserTtsRatesLinked, setRatesLinked: handleActiveBrowserTtsRatesLinkedChange, showIndonesianBrowserVoice: (mode === 'table' || structuredTextModeActive),
    structuredTextModeActive, textStructuredPreferences, defaultStructuredTextVoiceId, defaultStructuredMeaningVoiceId, handleStructuredTextDocumentVoiceChange, handleStructuredTextSpeakerVoiceChange, handleStructuredTextDisplayModeChange, handleStructuredTextPlaybackChannelModeChange, handleStructuredTextPlaybackRepresentationModeChange, handleStructuredTextPlaybackFeelChange,
    renderPlaybackSequenceBuilder, isMemoryMode, setIsMemoryMode, memorySettings,
    setMemorySettings, advancedDatasetStats, setIsClearDialogOpen, generatorEngine,
    setGeneratorEngine, aiVoiceName, setAiVoiceName, aiVoices,
    userApiKey, onUserApiKeyChange: handleUserApiKeyChange,
    geminiOwnerConfigured: geminiOwnerState.configured, geminiOwnerUnlocked: geminiOwnerState.unlocked,
    onGeminiOwnerUnlock: handleGeminiOwnerUnlock, onGeminiOwnerLock: handleGeminiOwnerLock, geminiByokAvailable: geminiOwnerState.byokAvailable,
    geminiByokRegistered: geminiOwnerState.byokRegistered, onGeminiByokRegister: handleGeminiByokRegister,
    onGeminiByokClear: handleGeminiByokClear, edgeVoices, edgeVoice, setEdgeVoice,
    edgeIndonesianVoice, setEdgeIndonesianVoice, edgeRate, setEdgeRate, edgePitch,
    setEdgePitch, testEdgeBackend, edgeHealth, folderInputRef, isBatchDownloading, isBatchStopping, batchStatusText,
    batchConfig, setBatchConfig, runBatchDownload, tableCoverage: tableAudioBatchCoverage, structuredTextBatch: structuredTextBatchControls,
    batchSessions: activeTableAudioBatchSessions, stagingRecords: activeTableAudioStagingRecords, stagingSummary: activeTableAudioStagingSummary, batchAvailabilityById: tableAudioBatchAvailabilityById,
    onExportCurrentMp3: () => tableOperation(() => exportCurrentSelectionMp3()),
    onExportCurrentZip: () => tableOperation(() => exportCurrentSelectionZip()),
    onExportBatchSessions: ids => tableOperation(() => exportBatchSessions(ids)), onClearBatchStaging: id => tableOperation(() => clearBatchSessionStaging(id), { release: true }), onDeleteBatchHistory: id => tableOperation(() => deleteBatchSessionHistory(id)), directMp3Limit: DIRECT_MP3_BATCH_LIMIT,
    isBatchOpen: effectiveIsBatchOpen, setIsBatchOpen: setBatchOpenGuarded, showLogs, setShowLogs,
    systemLogs, logContainerRef, storageRefreshToken,
    onDatasetCacheCleared: handleStorageDatasetCacheCleared, currentVocabIds: currentProgressVocabIds,
    textLibraryCatalog, activeTextDocument, activeTextDocumentTree: textLibraryShellDocumentTree, activeTextDocumentId, activeTextEditorModel,
    textLibraryCommandBusy: (textLibraryCommandBusy || isSystemBusy || structuredTextAudioGenerationState.running), textLibraryCommandError, handleTextLibrarySelectDocument, handleTextLibraryCreateDocument,
    handleTextLibraryCreateCollection, handleTextLibraryRenameDocument, handleTextLibraryMoveDocument, handleTextLibraryDeleteDocument, handleTextLibraryRenameCollection, handleTextLibraryDeleteCollection, handleTextLibraryStructuredCommand,
    structuredTextAudioSidebarControls,
    structuredTextAudioLibraryControls, structuredTextAudioCoverageMap
  });

  const renderWorkspaceTabs = (mobileContext = false) => renderWorkspaceTabsView({
    mobileContext, handleTabSwitch, tableViewMode, studyQueue: visibleQueue, clearStudyQueue
  });

  const renderMasterDataToolbar = (extraClass = '') => renderMasterDataToolbarView({
    tableLayout, extraClass, mode, tableViewMode, playlist, masterSearch, setMasterSearch,
    masterFilter, setMasterFilter, masteryFilter, setMasteryFilter, masteryProgressStats, studyActivityStats,
    isCsvDirty, draftRequiresSave, setIsChangeReviewOpen, csvChangeSummary,
    undoStack, undoLastDataChange, masterFilteredPlaylist, lastDraftAutoSaveAt,
    rangeInput, setRangeInput, handleRangeAdd
  });

  const sharedTextPlaybackCursor = resolveNowPlayingReaderCursor({ presentation: textMainReader.presentation, nowPlaying: readNowPlaying() });
  const inlineSharedTextShell = mode === 'text' && activeTextEditorModel === 'structured-v1' && sharedTextReaderActive && textDatabaseStatus === 'ready';
  const mobileTextWorkspaceDocuments = mode === 'text' ? [
    ...(textLibraryCatalog?.rootDocuments || []),
    ...(textLibraryCatalog?.collections || []).flatMap(collection => (collection.documents || []).map(document => ({ ...document, collectionTitle: collection.title })))
  ] : [];

  const studyBoxFullOwner = bookQaMode ? readStudyBoxFullOwner() : null;
  const readerBookPlan = playbackContextRef.current?.book?.plan;
  const visibleBookReading = bookReading && resolveBookReading(bookReading,
    readerBookPlan?.workspaceUid === activeTextDocumentTree?.uid ? readerBookPlan : null);
  const renderPlaylistContent = () => {
    if (mode === 'text' && textDatabaseStatus !== 'ready') {
      return <TextHydrationGate status={textDatabaseStatus} error={textDatabaseError} />;
    }
    if (mode === 'text' && activeTextEditorModel === 'structured-v1') {
      return <TextStructuredPlayer
        documentTree={activeTextDocumentTree}
        bookQaAudioDisabled={bookQaMode}
        bookHeadingSession={bookQaMode ? bookQaConnection?.session : null}
        onBookHeadingVisibilityChange={setBookHeadingVisibility}
        onPlayBookHeading={bookQaMode && bookQaConnection?.audio ? playBookHeading : null}
        onOpenBookQaCardAudio={bookQaMode && BookQaAudioStudioComponent && bookQaConnection?.audio && activeTextDocumentTree ? cardId => {
          const block = activeTextDocumentTree.blocks.find(item => item.id === cardId);
          if (!block) return;
          handleOpenBookQaAudioStudio('cards', {
            workspaceId: activeTextDocumentTree.id, workspaceUid: activeTextDocumentTree.uid,
            cardId: block.id, cardUid: block.uid
          });
        } : null}
        bookHeadingsEnabled={bookQaMode}
        bookInteraction={bookQaMode ? { ...bookInteraction, activate: activateBookText,
          reading: visibleBookReading,
          updateVisibility: visibleBookReading
            ? value => updateBookReading({ [visibleBookReading.visibilityKey]: value })
            : null,
          segmentAllowed: bookReading?.representation !== 'full',
          unitFrom: playBookFromHeader,
          togglePause() {
            const owner = readOwnedPlaybackSession(nowPlayingRefs);
            if (owner?.book?.plan.workspaceUid === activeTextDocumentTree?.uid) handlePlayerGlobalPlay();
          },
          setBoundary: boundary => setBookInteraction(previous => normalizeBookInteraction({ ...previous, boundary })),
          pending: getExplicitBookTarget(), selected: getSelectedBookTarget(),
          fullAudioLocked: Boolean(studyBoxFullOwner && studyBoxFullOwner !== bookReplacementGrant),
          allowFullReplacement: () => {
            if (studyBoxFullOwner && studyBoxFullOwner === readStudyBoxFullOwner()) setBookReplacementGrant(studyBoxFullOwner);
          },
          fromSelection: (blockId = null) => {
            if (bookReading && !resolveBookReading(bookReading).sentence) return;
            const selection = getSelectedBookTarget();
            if (selection && (blockId === null || selection.blockId === blockId)) playStructuredFromHere(selection.segmentId);
          } } : null}
        bookHasActivePackage={Boolean(activeAudioPackage)}
        bookActiveAudioPackage={activeAudioPackage}
        bookPackagePlaybackState={packagePlaybackState}
        bookHasAudioControlCenter={Boolean(bookQaConnection?.presetAudio)}
        onOpenControlsWorkspace={() => setTextPlayerWorkspaceOpen(true)}
        bookTiming={bookTiming}
        bookResumeRevision={bookResumeRevision}
        onBookInteractionChange={patch => setBookInteraction(previous => normalizeBookInteraction({ ...previous, ...patch }))}
        onBookTimingChange={updateBookTiming}
        bookHeadingVisibility={bookHeadingVisibility}
        bookCanPlayHeadings={Boolean(bookQaConnection?.audio && activeTextDocumentTree
          && [null, ...activeTextDocumentTree.blocks].some(block => bookHeadingBoundarySteps(activeTextDocumentTree, block,
            resolveStructuredTextPlaybackChannelOrder(bookPlaybackPreferences.playbackChannelMode)).length))}
        readPlayer={readGlobalPlayer}
        useSharedCardReader={sharedTextReaderActive}
        mobileWorkspaceMeta={{
          documents: mobileTextWorkspaceDocuments,
          activeDocumentId: activeTextDocumentId,
          onSelectDocument: handleTextLibrarySelectDocument,
          onOpenData: () => {
            if (productionBook) return onOpenBookQaData?.();
            setSidebarSection('data');
            handleMobileTabSwitch('tools');
          },
          busy: textLibraryCommandBusy || structuredTextAudioGenerationState.running || isSystemBusy
        }}
        readerSwitchSlot={!productionBook && sharedTextReaderActive ? (
          <TextMainReaderControl
            compact
            reader="shared"
            eligible={Boolean(textMainReader.presentation) && textDatabaseStatus === 'ready'}
            reason={null}
            onChange={reader => updateTextMainReaderPreference({ reader })}
          />
        ) : null}
        sharedPresentation={textMainReader.presentation}
        sharedPresentationState={visibleBookReading ? { ...textMainReaderPreference.view, readingLanguage: visibleBookReading.display,
          bilingualStyle: visibleBookReading.style } : textMainReaderPreference.view}
        onSharedPresentationStateChange={view => {
          if (visibleBookReading) {
            const reading = visibleBookReading;
            const patch = {};
            if (view.readingLanguage !== bookReading.display) patch.display = view.readingLanguage;
            if (view.bilingualStyle !== reading.style && reading.styles.includes(view.bilingualStyle)) patch[reading.styleKey] = view.bilingualStyle;
            if (Object.keys(patch).length) updateBookReading(patch);
          }
          updateTextMainReaderPreference({ view });
        }}
        sharedReaderMode={textMainReaderPreference.readerMode}
        bookDesktopLayout={bookQaMode && !isMobile ? textMainReaderPreference.bookDesktopLayout ?? 'standard' : null}
        onBookDesktopLayoutChange={bookQaMode ? bookDesktopLayout => updateTextMainReaderPreference({ bookDesktopLayout }) : null}
        onSharedReaderModeChange={readerMode => {
          if (readerMode === 'segment' && bookReading?.representation === 'full') return;
          updateTextMainReaderPreference({ readerMode });
        }}
        sharedWorkspaceStyle={activeTextWorkspaceStyleResolution.effectiveStyle}
        sharedWorkspaceStyleControlValue={
          effectiveTextWorkspaceStyleScope === TEXT_WORKSPACE_STYLE_SCOPES.WORKSPACE
            ? activeTextWorkspaceStyleResolution.effectiveStyle
            : sharedTextWorkspaceStyleResolution.sharedStyle
        }
        sharedWorkspaceStyleDefaults={
          effectiveTextWorkspaceStyleScope === TEXT_WORKSPACE_STYLE_SCOPES.WORKSPACE
            ? activeTextWorkspaceStyleResolution.effectiveDefaults
            : sharedTextWorkspaceStyleResolution.effectiveDefaults
        }
        sharedWorkspaceStyleScope={effectiveTextWorkspaceStyleScope}
        onSharedWorkspaceStyleScopeChange={setTextWorkspaceStyleScope}
        sharedWorkspaceStyleHasOverride={activeTextWorkspaceStyleResolution.hasWorkspaceOverride}
        sharedWorkspaceStyleCanOverride={Boolean(activeTextWorkspacePreferenceKey)}
        onSharedWorkspaceStyleChange={updateTextMainReaderWorkspaceStylePreference}
        onResetSharedWorkspaceStyle={resetTextMainReaderWorkspaceStylePreference}
        sharedPlaybackCursor={sharedTextPlaybackCursor}
        isPlaying={isPlaying}
        isPaused={isPaused}
        speakingPart={speakingPart}
        playingContext={playingContext}
        playingScope={playbackContextRef.current?.context === TEXT_STRUCTURED_PLAYBACK_CONTEXT ? playbackContextRef.current?.scope || null : null}
        playingIndex={playingIndex}
        activeCursorSegmentId={sharedTextPlaybackCursor.precision !== 'heading' && playbackContextRef.current?.context === TEXT_STRUCTURED_PLAYBACK_CONTEXT && playbackContextRef.current?.documentId === activeTextDocumentTree?.id ? currentIndex : null}
        activeSessionRepresentationMode={playbackContextRef.current?.context === TEXT_STRUCTURED_PLAYBACK_CONTEXT && playbackContextRef.current?.documentId === activeTextDocumentTree?.id ? playbackContextRef.current?.playbackRepresentationMode : null}
        displayMode={textStructuredPreferences.displayMode}
        playbackChannelMode={bookPlaybackPreferences.playbackChannelMode}
        playbackRepresentationMode={bookPlaybackPreferences.playbackRepresentationMode}
        playbackPreferences={bookPlaybackPreferences}
        onDisplayModeChange={handleStructuredTextDisplayModeChange}
        onPlaybackChannelModeChange={handleStructuredTextPlaybackChannelModeChange}
        onPlaybackRepresentationModeChange={handleStructuredTextPlaybackRepresentationModeChange}
        onPlaybackFeelChange={handleStructuredTextPlaybackFeelChange}
        onPlayDocument={handleStructuredTextPlayDocument}
        onPlayCard={handleStructuredTextPlayCard}
        onPlaySegment={!bookReading || resolveBookReading(bookReading).sentence ? handleStructuredTextPlaySegment : null}
        onPlaySegmentChannel={!bookReading || resolveBookReading(bookReading).sentence ? handleStructuredTextPlaySegment : null}
        onPlayUnit={!bookReading || resolveBookReading(bookReading).unit ? handleStructuredTextPlayUnit : null}
        onPlayContinueFromSegment={!bookReading || resolveBookReading(bookReading).sentence ? handleStructuredTextPlayContinue : null}
        onStartFromSegment={!bookReading || resolveBookReading(bookReading).sentence ? handleStructuredTextStartFromSegment : null}
        audioRuntimeStatusMap={structuredTextAudioRuntimeStatusMap}
        runtimeFullAudio={structuredTextFullAudioRuntimeUrls}
        playbackSourceStatus={scopedStructuredTextPlaybackSourceStatus}
        audioCoverageMap={structuredTextAudioCoverageMap}
        documentCoverage={structuredTextDocumentCoverage}
        bookCoverageLabel={bookCoverageLabel}
        bookBrowserReadiness={bookQaMode ? bookPlaybackReadiness.browser : null}
        onAttachAudioFile={handleStructuredTextAttachAudioFile}
        onRemoveAudioVariant={handleStructuredTextRemoveAudioVariant}
        englishVoices={voices}
        indonesianVoices={indonesianVoices}
        defaultTextVoiceName={defaultStructuredTextVoiceId}
        defaultMeaningVoiceName={defaultStructuredMeaningVoiceId}
        speakerVoiceMap={structuredTextSpeakerVoiceMap}
        onDocumentVoiceChange={handleStructuredTextDocumentVoiceChange}
        onDocumentDownloadVoiceChange={handleStructuredTextDocumentDownloadVoiceChange}
        onDocumentDownloadModeChange={handleStructuredTextDocumentDownloadModeChange}
        playbackOrder={structuredTextAudioPlaybackOrder}
        availableLocalVoices={structuredTextAvailableLocalVoices}
        onGlobalPlaybackOrderChange={handleStructuredTextGlobalPlaybackOrderChange}
        onGlobalTtsOnlyChange={handleStructuredTextGlobalTtsOnlyChange}
        onCardPlaybackOrderChange={handleStructuredTextCardPlaybackOrderChange}
        onApplyCardPlayerChanges={handleStructuredTextApplyCardPlayerChanges}
        onSpeakerVoiceChange={handleStructuredTextSpeakerVoiceChange}
        onSpeakerDownloadVoiceChange={handleStructuredTextSpeakerDownloadVoiceChange}
        onCardVoiceChange={handleStructuredTextCardVoiceChange}
        onSegmentVoiceChange={handleStructuredTextSegmentVoiceChange}
        onCardDownloadVoiceChange={handleStructuredTextCardDownloadVoiceChange}
        onCardDownloadModeChange={handleStructuredTextCardDownloadModeChange}
        onSegmentDownloadVoiceChange={handleStructuredTextSegmentDownloadVoiceChange}
        onSegmentDownloadModeChange={handleStructuredTextSegmentDownloadModeChange}
        onPreviewTts={handleStructuredTextPreviewTts}
        generationPreferences={structuredTextDownloadResolutionPreferences}
        onGenerationPreferencesChange={handleStructuredTextAudioGenerationPreferenceChange}
        edgeGenerationVoices={edgeVoices}
        edgeHealth={structuredTextEdgeHealth}
        onEdgeHealthCheck={handleStructuredTextEdgeHealthCheck}
        generationState={structuredTextAudioGenerationState}
        folderState={structuredTextAudioFolderState}
        onChooseGenerationFolder={handleStructuredTextChooseAudioFolder}
        onReconnectGenerationFolder={handleStructuredTextReconnectAudioFolder}
        onGenerateDocumentAudio={(options = {}) => runStructuredTextAudioGenerationBatch(null, { missingOnly: options.missingOnly !== false })}
        onGenerateCardAudio={handleStructuredTextGenerateCardAudio}
        onGenerateSpeakerAudio={handleStructuredTextGenerateSpeakerAudio}
        onCancelGeneration={handleStructuredTextCancelGeneration}
        onRetryFailedGeneration={handleStructuredTextRetryFailedGeneration}
        onGenerateAudio={handleStructuredTextGenerateAudio}
        onExportSegmentAudio={handleStructuredTextExportAudioMp3}
        onExportCardZip={handleStructuredTextExportCardZip}
        onExportFullCardAudio={handleStructuredTextExportFullCardAudio}
        focusTarget={textLibrarySearchFocusTarget}
        onFocusConsumed={handleTextLibrarySearchFocusConsumed}
        controlsWorkspaceOpen={textPlayerWorkspaceOpen}
        onCloseControlsWorkspace={() => setTextPlayerWorkspaceOpen(false)}
        onStopPlayback={forceStopAll}
        resetDisabled={!structuredTextResetGuard.allowed || Boolean(structuredTextAudioGenerationState.running)}
        onResetPlaybackPreferences={handleStructuredTextResetGlobalPlaybackOnly}
        onResetCardAudioPreferences={handleStructuredTextResetCardAudioPreferences}
        onResetSegmentAudioPreferences={handleStructuredTextResetSegmentAudioPreferences}
      />;
    }
    const observed = mode === 'table' ? readNowPlaying() : null;
    const audible = observed?.state === 'playing' && observed.item?.id === playingIndex && observed.source;
    return renderPlaylistViewport({
    tableData, emptyCommands: <TableDataCommands data={tableData} compact />, tableLayout,
    rowHeights,
    mode,
    currentPlayerList,
    tableViewMode,
    setTableViewMode,
    playlist,
    newItemTextareaRef,
    isSystemBusy,
    isBatchDownloading,
    newTextItem,
    setNewTextItem,
    handleAddTextItem,
    renderMasterDataToolbar,
    isMobile,
    scrollTop,
    containerHeight,
    listContainerRef,
    handleScroll,
    playingIndex,
    isPlaying,
    independentPlayingId,
    playingContext,
    studyQueueSet,
    localAudioMapTable: tableAudioUiMap,
    toggleStudyItem,
    handleIndependentPlay,
    handleManualRowClick,
    speakingPart: mode === 'table' ? (audible ? observed.item.part : null) : speakingPart,
    isMemoryMode,
    memorySettings,
    revealedCells,
    toggleCellReveal,
    preferLocalAudio,
    generateAIAudio: mode !== 'table' ? generateAIAudio : (item, part, options) => runBatchDownload({
      card: { id: item.id, displayId: item.displayId, parts: Array.isArray(part) ? part : [part] },
      exactOnly: options?.exactOnly ?? !Array.isArray(part),
      missingOnly: !options?.skipReplaceConfirm
    }),
    aiLoadingId,
    activeMenuId,
    handleMenuToggle,
    csvChangeSummary,
    generatorEngine,
    openManualEdit,
    deleteStructuredItem,
    expandedAdvancedId,
    setExpandedAdvancedId,
    localAudioMapText,
    handleDeleteTextItem,
    masteryByVocabId,
    cycleMasteryState,
    playbackSequence,
    generatedAudioMeta,
    tableAudioVariantInventory, edgeRate, edgePitch,
    tableLocalAudioVoiceMode,
    tableAudioVoicePriority,
    edgeVoice,
    edgeIndonesianVoice,
    aiVoiceName,
    audioDownloadHistory,
    exportTableAudioMp3: (...args) => tableOperation(() => exportTableAudioMp3(...args)),
    exportTableCardMp3: item => tableOperation(() => exportTableCardMp3(item)),
    exportTableCardZip: item => tableOperation(() => exportTableCardZip(item)),
    removeTableStagedAudio,
    cancelActiveAudioGeneration: mode === 'table' ? stopTableJob : cancelActiveAudioGeneration
    });
  };

  const renderPlaylist = () => {
    if (productionBook && mode === 'legacy') return (
      <section data-legacy-placeholder="true" className="flex h-full min-h-[50vh] items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl border border-slate-200/90 bg-white p-6 text-center shadow-xs dark:border-slate-700/80 dark:bg-slate-800/80 space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200/90 bg-slate-100 text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
            <AlignLeft aria-hidden="true" className="h-6 w-6" />
          </div>
          <div className="space-y-1.5">
            <span className="inline-flex items-center rounded-full border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Coming soon
            </span>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Legacy Pronunciation</h2>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              This space is reserved for the earlier line-based pronunciation workflow. Existing Legacy archives remain safely preserved while Table and Book lead ProLingo V6.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => handleModeSwitch('table')}
              className="min-h-10 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 transition-colors"
            >
              Open Table
            </button>
            <button
              type="button"
              onClick={() => handleModeSwitch('text')}
              className="min-h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-indigo-300 dark:hover:border-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 transition-colors"
            >
              Open Book
            </button>
          </div>
        </div>
      </section>
    );
    if (productionBook && mode === 'text' && !bookQaMode) {
      const startupMeta = bookStartupStatus === 'migration-required'
        ? {
            badge: 'Migration required',
            tone: 'border-amber-200/90 dark:border-amber-800/80 bg-amber-50/90 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200',
            title: 'Legacy Text library detected',
            body: 'Existing Text library data is safely preserved in this browser. Keep this data intact and run the approved migration and backup process before opening Book.'
          }
        : bookStartupStatus === 'source-review'
          ? {
              badge: 'Recovery review',
              tone: 'border-amber-200/90 dark:border-amber-800/80 bg-amber-50/90 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200',
              title: 'Existing Book storage needs review',
              body: 'Incomplete or unverified legacy storage markers were found. ProLingo kept your browser data untouched—request a safe recovery review rather than overwriting it.'
            }
          : bookStartupStatus === 'maintenance'
            ? {
                badge: 'Maintenance',
                tone: 'border-sky-200/90 dark:border-sky-800/80 bg-sky-50/90 dark:bg-sky-950/50 text-sky-800 dark:text-sky-200',
                title: 'Book storage maintenance pending',
                body: 'A storage recovery or cutover checkpoint is currently pending. Reload once maintenance completes or continue using Table safely.'
              }
            : bookStartupStatus === 'error'
              ? {
                  badge: 'Storage error',
                  tone: 'border-rose-200/90 dark:border-rose-800/80 bg-rose-50/90 dark:bg-rose-950/50 text-rose-800 dark:text-rose-200',
                  title: 'Book storage could not be opened',
                  body: 'Browser storage was unavailable or locked. Reload to retry, or switch to Table while checking browser storage permissions.'
                }
              : {
                  badge: 'Loading',
                  tone: 'border-indigo-200/90 dark:border-indigo-800/80 bg-indigo-50/90 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-200',
                  title: 'Opening Book storage…',
                  body: 'Verifying your local Book library route and preferences.'
                };
      return (
        <section
          data-book-startup={bookStartupStatus}
          className="flex h-full min-h-0 overflow-y-auto p-4 sm:p-6"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200/90 dark:border-slate-700/80 bg-white dark:bg-slate-900/90 p-6 text-center shadow-xs space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200/80 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-indigo-600 dark:text-indigo-300">
              <BookOpen aria-hidden="true" className="h-6 w-6" />
            </div>
            <div className="space-y-1.5">
              <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${startupMeta.tone}`}>
                {startupMeta.badge}
              </span>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">{startupMeta.title}</h2>
              <p role="status" className="text-xs sm:text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">
                {startupMeta.body}
              </p>
            </div>
            {bookStartupStatus !== 'opening' && (
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                {bookStartupStatus === 'error' && (
                  <button
                    type="button"
                    onClick={() => window.location.reload()}
                    className="min-h-10 rounded-xl bg-indigo-600 hover:bg-indigo-700 px-4 py-2 text-xs font-bold text-white shadow-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 transition-colors"
                  >
                    Reload to retry
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleModeSwitch('table')}
                  className="min-h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-indigo-300 dark:hover:border-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 transition-colors"
                >
                  Open Table
                </button>
              </div>
            )}
          </div>
        </section>
      );
    }
    if (productionBook && mode === 'text' && activeTextDocumentId) {
      return sharedTextReaderActive ? renderPlaylistContent() : <p role="status" className="p-4 text-sm">This Workspace cannot be opened in Book.</p>;
    }
    if (bookQaMode && !activeTextDocumentId) return (
      <section data-book-empty-state="true" className="flex h-full min-h-0 overflow-y-auto p-4 sm:p-6">
        <div className="m-auto w-full max-w-lg rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-6 text-center shadow-xs dark:border-slate-700/80 dark:bg-slate-900/90 space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-indigo-200/80 dark:border-indigo-800/70 bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300">
            <BookOpen aria-hidden="true" className="h-6 w-6" />
          </div>
          <div className="space-y-1.5">
            <span className="inline-flex items-center rounded-full border border-indigo-200/80 dark:border-indigo-800/70 bg-indigo-50/80 dark:bg-indigo-950/50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
              Empty Book Library
            </span>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">Start your first Book Workspace</h2>
            <p className="text-xs sm:text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">
              Build structured bilingual Paragraphs, Conversations, or Mixed Books with Full, Card, Focus, and Segment views, synchronized Split/Full playback, and portable ZIP backups.
            </p>
          </div>
          {typeof onOpenBookQaData === 'function' && (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                data-book-empty-create="true"
                onClick={() => onOpenBookQaData('library')}
                className="min-h-10 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 transition-colors"
              >
                Create Workspace in Book Data
              </button>
              <button
                type="button"
                data-book-empty-import="true"
                onClick={() => onOpenBookQaData('json')}
                className="min-h-10 rounded-xl border border-indigo-200 dark:border-indigo-700/80 bg-indigo-50/80 dark:bg-indigo-950/40 px-4 py-2 text-xs font-bold text-indigo-700 dark:text-indigo-200 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 transition-colors"
              >
                Import Book JSON
              </button>
            </div>
          )}
          {productionBook && bookQaSession && <BookDemos empty session={bookQaSession}
            blocked={textLibraryCommandBusy || isSystemBusy || bookQaSessionState.pending || bookQaConnection.requiresRefresh}
            dispatch={(command, options) => runTextLibraryUiCommand(() => bookQaSession.dispatch(command, options), { bookQaCapability: 'native-command' })}
            onCreated={workspaceId => bookQaSession.navigate({ workspaceId })} />}
        </div>
      </section>
    );
    if (mode !== 'text') return renderPlaylistContent();
    const inlineSharedSwitch = activeTextEditorModel === 'structured-v1' && sharedTextReaderActive && textDatabaseStatus === 'ready';
    return (
      <div className="h-full min-h-0 flex flex-col" data-text-main-reader={sharedTextReaderActive ? 'shared' : 'legacy'}>
        {!inlineSharedSwitch && (
          <TextMainReaderControl
            reader={sharedTextReaderActive ? 'shared' : 'legacy'}
            eligible={Boolean(textMainReader.presentation) && textDatabaseStatus === 'ready'}
            reason={textDatabaseStatus === 'ready' ? textMainReader.reason : textDatabaseStatus === 'error'
              ? 'Workspace Text gagal dimuat; Shared Beta tidak tersedia.' : 'Workspace Text sedang dimuat.'}
            onChange={reader => updateTextMainReaderPreference({ reader })}
          />
        )}
        <div className="flex-1 min-h-0">{renderPlaylistContent()}</div>
      </div>
    );
  };

  const handleGoHome = typeof goHome === 'function' ? () => changeEnvironment('landing') : null;
  const closeSidebar = () => {
    if (isMobile) handleMobileTabSwitch('player');
    else setIsSidebarOpen(false);
    requestAnimationFrame(() => document.querySelector('[data-sidebar-trigger], [data-mobile-controls-toggle]')?.focus({ preventScroll: true }));
  };
  const shellAvailable = mode === 'table' || bookQaMode;
  useLayoutEffect(() => {
    if (!productionBook || shellAvailable || (mode === 'text' && bookStartupStatus === 'opening' && !isMobile)) return;
    setIsSidebarOpen(false);
    setPlayerDetails(false);
  }, [productionBook, shellAvailable, mode, bookStartupStatus, isMobile, setIsSidebarOpen]);
  useNavigationLayer(productionBook && appVisible && shellAvailable && isSidebarOpen, closeSidebar, 'sidebar');
  useLayoutEffect(() => {
    if (!productionBook || !appVisible || !isSidebarOpen || !shellAvailable) return;
    const scroller = document.querySelector(isMobile ? '[data-mobile-tools-surface]' : '[data-nav-sidebar] > *');
    if (!scroller) return;
    scroller.scrollTop = sidebarScroll.current[mode] ?? 0;
    const remember = () => { sidebarScroll.current[mode] = scroller.scrollTop; };
    scroller.addEventListener('scroll', remember);
    return () => scroller.removeEventListener('scroll', remember);
  }, [isMobile, appVisible, isSidebarOpen, mode, productionBook, bookQaMode]);
  const deckRevision = useMemo(() => Symbol(), [tableContent, selectedDeckId, progress.id]);
  const connectionVisit = useMemo(() => bookQaConnection ? navigationId() : null, [bookQaConnection]);
  useLayoutEffect(() => {
    if (resumeMode) resumeMode.current = handleModeSwitch;
  });
  useNavigationLayer(appVisible && effectiveIsBatchOpen, () => setBatchOpenGuarded(false), 'batch');
  useNavigationLayer(appVisible && isChangeReviewOpen, () => setIsChangeReviewOpen(false), 'changes');
  useNavigationLayer(appVisible && activeMenuId != null, () => setActiveMenuId(null), 'menu');
  useUnloadGuard(Boolean(productionBook && (isSystemBusy || bookQaSessionState?.pending
    || textLibraryCommandBusy || structuredTextZipImportBusy || isPlaying || isPaused || independentPlayingId)));
  useAppNavigation(productionBook && !uatTable, {
    mode: appVisible ? mode : 'landing',
    navigate: target => changeEnvironment(target, true),
    warn: setNavigationWarning,
    scope(kind) {
      if (kind === 'sidebar') return mode;
      if (mode === 'table') return deckRevision;
      return connectionVisit + '/' + (activeTextDocumentTree?.uid ?? '');
    },
    reopen(kind) {
      if (kind === 'sidebar' && (mode === 'table' || bookQaMode)) {
        if (isMobile) handleMobileTabSwitch('tools');
        else setIsSidebarOpen(true);
        return;
      }
      if (kind === 'data' && mode === 'table') { openTableDataManager(); return; }
      if (kind === 'changes' && mode === 'table' && isCsvDirty) setIsChangeReviewOpen(true);
      if (!bookQaMode || bookQaRefreshing || bookQaSessionState?.pending) return;
      if (kind === 'data') onOpenBookQaData?.();
      if (kind === 'studio' && activeTextDocumentTree) handleOpenBookQaAudioStudio();
      if (kind === 'quick' && activeTextDocumentTree) setBookQaQuickAudioOpen(true);
    }
  });

  return <DeckProgress.Provider value={progress}><PlaybackViewport.Provider value={viewport}><NowPlayingContext.Provider value={readNowPlaying}>{renderMainAppShellView({
    playerDetails, setPlayerDetails, dataCommands, tableData, tablePendingFolderCount: tableData.pendingFolder?.count || 0, onOpenTableData: mode === 'table' ? openTableDataManager : null, tableDataOpen, tableDataTab, onCloseTableData: () => setTableDataOpen(false), isMobile, showAppBar, isSidebarOpen, setIsSidebarOpen, goHome: handleGoHome, navigationWarning,
    bookQaMode, productionBook, handleCreateBookQaSample: requestBookQaSample, bookQaRefreshError, onOpenBookQaData: bookQaMode ? onOpenBookQaData : null, uatTabSlot, uatTable,
    bookQaDatabaseName: productionBook ? '' : bookQaConnection?.dbName || '',
    bookQaRefreshing,
    bookQaPending: Boolean(bookQaSessionState?.pending),
    onBookQaRefresh,
    isSystemBusy, savedDecks, selectedDeckId, handleLoadDeck,
    currentDeckName, mode, isCsvDirty,
    csvChangeSummary, saveChanges, folderInputRef, audioZipInputRef, sourceInputRef, fullPackInputRef,
    handleFolderSelect, handleAudioZipSelect, handleSourceUpload, handleFullPackUpload, mobileTab, handleMobileTabSwitch,
    renderWorkspaceTabs, theme, setTheme, handleModeSwitch, sidebarSection, setSidebarSection,
    renderControlSectionTabs, currentMapCount, legacyTextAudioCount, renderStatusBadge, tableAudioVoiceOptions, tableLocalAudioVoiceMode, setTableLocalAudioVoiceMode, tableAudioVoicePriority, moveTableLocalAudioVoicePriority, preferLocalAudio: activePreferLocalAudio, setPreferLocalAudio: handleActivePreferLocalAudioChange,
    generatorEngine, setGeneratorEngine, aiVoiceName, setAiVoiceName, aiVoices,
    edgeVoices, edgeVoice, setEdgeVoice, edgeIndonesianVoice, setEdgeIndonesianVoice,
    edgeRate, setEdgeRate, edgePitch, setEdgePitch, edgeHealth,
    testEdgeBackend, userApiKey, onUserApiKeyChange: handleUserApiKeyChange,
    geminiOwnerConfigured: geminiOwnerState.configured, geminiOwnerUnlocked: geminiOwnerState.unlocked,
    onGeminiOwnerUnlock: handleGeminiOwnerUnlock, onGeminiOwnerLock: handleGeminiOwnerLock, geminiByokAvailable: geminiOwnerState.byokAvailable,
    geminiByokRegistered: geminiOwnerState.byokRegistered, onGeminiByokRegister: handleGeminiByokRegister,
    onGeminiByokClear: handleGeminiByokClear, batchButtonRef,
    stopTableJob, isBatchDownloading, setIsBatchOpen: setBatchOpenGuarded, isBatchOpen: effectiveIsBatchOpen, renderBatchPopup, debugButtonRef,
    setShowLogs, showLogs, logContainerRef, systemLogs, voices,
    selectedVoice: activeBrowserTtsVoice, setSelectedVoice: handleActiveBrowserTtsVoiceChange,
    indonesianVoices, selectedIndonesianVoice: activeBrowserTtsIndonesianVoice,
    setSelectedIndonesianVoice: handleActiveBrowserTtsIndonesianVoiceChange,
    rate: activeBrowserTtsRate, setRate: (value) => handleActiveBrowserTtsRateChange(value, 'text'), meaningRate: activeBrowserTtsMeaningRate, setMeaningRate: (value) => handleActiveBrowserTtsRateChange(value, 'meaning'), ratesLinked: activeBrowserTtsRatesLinked, setRatesLinked: handleActiveBrowserTtsRatesLinkedChange,
    showIndonesianBrowserVoice: (mode === 'table' || structuredTextModeActive),
    textStructuredPreferences, defaultStructuredTextVoiceId, defaultStructuredMeaningVoiceId, handleStructuredTextDocumentVoiceChange, handleStructuredTextSpeakerVoiceChange, handleStructuredTextDisplayModeChange, handleStructuredTextPlaybackChannelModeChange, handleStructuredTextPlaybackRepresentationModeChange, handleStructuredTextPlaybackFeelChange,
    renderPlaybackSequenceBuilder, isMemoryMode, setIsMemoryMode,
    memorySettings, setMemorySettings, advancedDatasetStats, csvInputRef, handleCSVUpload,
    playlist, tableViewMode, rangeInput, setRangeInput, handleRangeAdd, setIsClearDialogOpen,
    setIsChangeReviewOpen, undoStack, undoLastDataChange, isMultiSourceMode, textareaRef,
    isLocked, textContent, handleInputContentChange, handleInsertTab, setLockedStates,
    dirtySourceKeys, openFullPackPicker, sourceDiagnostics, sourcePack,
    openSourcePicker, removeSourceLayer, exportSource, lastDraftAutoSaveAt,
    renderMobileTools, renderPlaylist, readGlobalPlayer,
    handleSmartNav: handlePlayerSmartNav, handleGlobalPlay: handlePlayerGlobalPlay, forceStopAll, playbackMode,
    cyclePlaybackMode, setPlaybackMode, setShowAppBar, structuredTextModeActive,
    textPlaybackRepresentationMode: bookPlaybackPreferences.playbackRepresentationMode,
    textPlaybackOrder: structuredTextAudioPlaybackOrder,
    textPlaybackChannelMode: bookPlaybackPreferences.playbackChannelMode,
    onTextPlaybackRepresentationModeChange: handleStructuredTextPlaybackRepresentationModeChange,
    onOpenTextPlayer: () => setTextPlayerWorkspaceOpen(true),
    isChangeReviewOpen,
    applyChangeRevert, setIsRevertAllConfirmOpen, isRevertAllConfirmOpen, revertAllChanges, isManualEditorOpen,
    closeManualEditor, manualEditingId, importedRowCount, sequenceHighWater, manualForm,
    setManualForm, manualAdvancedOpen, setManualAdvancedOpen, saveManualVocabulary, isClearDialogOpen,
    detachTable: async () => {
      if (tableBusy() || !await canLeave()) return false;
      progress.activate('');
      forgetActiveDeck(selectedDeckId);
      setSelectedDeckId('');
      setCurrentDeckName('Untitled Sheet');
      setMasteryFilter('all');
      setExpandedAdvancedId(null);
      return true;
    },
    setTableContent, setCsvBaselineContent, setSourcePack, setSequenceHighWater, setManualIdHighWater,
    setImportedRowCount, setUndoStack, setMasterSearch, setMasterFilter, setLocalAudioMapTable,
    setAudioStatusTable, setTextContent, setLocalAudioMapText, setAudioStatusText, resetFullState, resetTextState, pendingDeleteItem,
    setPendingDeleteItem, confirmDeleteStructuredItem, isDeleteDialogOpen, setIsDeleteDialogOpen, confirmDeleteDeck,
    storageRefreshToken, onDatasetCacheCleared: handleStorageDatasetCacheCleared, currentVocabIds: currentProgressVocabIds,
    textLibraryCatalog, activeTextDocument, activeTextDocumentTree: textLibraryShellDocumentTree, activeTextDocumentId, activeTextEditorModel,
    textLibraryCommandBusy: (textLibraryCommandBusy || structuredTextAudioGenerationState.running), textLibraryCommandError, handleTextLibrarySelectDocument, handleTextLibraryCreateDocument,
    handleTextLibraryCreateCollection, handleTextLibraryRenameDocument, handleTextLibraryMoveDocument, handleTextLibraryDeleteDocument, handleTextLibraryRenameCollection, handleTextLibraryDeleteCollection, handleTextLibraryStructuredCommand,
    structuredTextAudioSidebarControls, structuredTextAudioLibraryControls, structuredTextAudioCoverageMap,
    hideMobileTextDocumentStrip: inlineSharedTextShell,
    bookQaSidebarSlot: bookQaMode && BookQaSidebarComponent ? <BookQaSidebarComponent {...bookQaNavProps} /> : null,
    bookQaQuickAudioSlot: bookQaMode && BookQaQuickAudioPopoverComponent ? (
      <BookQaQuickAudioPopoverComponent
        open={bookQaQuickAudioOpen}
        isMobile={isMobile}
        onClose={() => setBookQaQuickAudioOpen(false)}
        returnFocus={() => document.querySelector(`[data-book-qa-quick-audio-trigger="${isMobile ? 'mobile' : 'desktop'}"]`)}
        connection={bookQaConnection}
        packagePlaybackState={packagePlaybackState}
        readiness={bookPlaybackReadiness}
        onUpdatePlaybackBehaviour={handleStructuredTextPlaybackFeelChange}
        representationLocked={structuredTextAudioGenerationState.running}
        activeAudioPackage={activeAudioPackage}
        playbackPreferences={bookPlaybackPreferences}
        generationPreferences={structuredTextAudioGenerationPreferences}
        activeDocumentTree={textLibraryShellDocumentTree}
        onApplyGlobalAudio={handleApplyBookGlobalAudio}
        onOpenAudioStudio={handleOpenBookQaAudioStudio}
      />
    ) : null,
    bookQaAudioStudioSlot: bookQaSession && BookQaAudioStudioComponent && bookQaAudioStudioRequest ? (
      <BookQaAudioStudioComponent
        open={bookQaMode && !bookQaAudioStudioRequest.closed}
        request={bookQaAudioStudioRequest}
        onClose={handleCloseBookQaAudioStudio}
        connection={bookQaConnection}
        workspace={studioWorkspace}
        sessionState={bookQaSessionState}
        packagePlaybackState={packagePlaybackState}
        readiness={bookPlaybackReadiness}
        activeAudioPackage={activeAudioPackage}
        playbackPreferences={bookPlaybackPreferences}
        onUpdatePlaybackBehaviour={handleStructuredTextPlaybackFeelChange}
        representationLocked={structuredTextAudioGenerationState.running}
        libraryFilters={bookAudioLibraryFilters}
        onLibraryFiltersChange={setBookAudioLibraryFilters}
        generationPreferences={structuredTextAudioGenerationPreferences}
        onApplyGlobalAudio={handleApplyBookGlobalAudio}
        optionsFor={bookBodyOptionsForChannel}
        getBrowserVoice={resolveStructuredTextChannelVoiceState}
        getPackageAuditionOptions={getPackageAuditionOptions}
        englishBrowserVoices={voices}
        indonesianBrowserVoices={indonesianVoices}
        edgeVoices={edgeVoices}
        bookBodyCoverage={structuredTextAudioCoverageMap}
        onBookQaRefresh={onBookQaRefresh}
        bookQaRefreshing={bookQaRefreshing}
        structuredTextDownloadResolutionPreferences={structuredTextDownloadResolutionPreferences}
        sampleAudition={bookSampleAuditionApi}
      />
    ) : null,
    bookQaQuickAudioOpen,
    onToggleBookQaQuickAudio: handleToggleBookQaQuickAudio,
    bookQaQuickAudioSpeedLabel,
    onOpenBookQaAudioStudio: handleOpenBookQaAudioStudio
  })}
    {bookQaMode && bookSampleRequest?.connection === bookQaConnection && (
      <BookConfirmationDialog title="Create QA Sample Workspace?" confirmLabel="Create sample"
        onCancel={() => setBookSampleRequest(null)} onConfirm={() => {
          const { type } = bookSampleRequest;
          setBookSampleRequest(null);
          void handleCreateBookQaSample(type);
        }}>
        Add a {bookSampleRequest.type} sample to this Book QA Library. Existing Workspaces stay in place.
      </BookConfirmationDialog>
    )}
    {deckDialog && <DeckDialog {...deckDialog} decks={savedDecks} submit={submitDeck} cancel={() => { deckDialog.resolve?.(null); setDeckDialog(null); }} />}
  </NowPlayingContext.Provider></PlaybackViewport.Provider></DeckProgress.Provider>;
};

// --- APP WRAPPER (Theme, Startup Preferences & View Logic) ---
const App = ({
  bookQaConnection = null,
  BookQaSidebarComponent = null,
  BookQaMobileDrawerComponent = null,
  BookQaQuickAudioPopoverComponent = null,
  BookQaAudioStudioComponent = null,
  onBookQaRefresh = null,
  onOpenBookQaData = null,
  bookQaRefreshing = false,
  bookQaRefreshError = null,
  uatTabSlot = null,
  uatTable = false,
  productionBook = false,
  requestBook,
  bookStartupStatus = null
}) => {
    const bookQaMode = !productionBook && Boolean(bookQaConnection?.session);
    const [startupResolved] = useState(() => resolveInitialStartupState({
      isolatedBook: bookQaMode,
      uatTable
    }));
    const [view, setView] = useState(startupResolved.view);
    const resumeMode = useRef(null);
    const [entered, setEntered] = useState(view === 'app' || bookQaMode || uatTable);
    const [initialMode, setInitialMode] = useState(startupResolved.mode);

    const openAppView = (targetMode = null) => {
        if (bookQaMode) return;
        const nextMode = typeof targetMode === 'string' && ['table', 'text', 'legacy'].includes(targetMode)
          ? targetMode
          : (initialMode || 'table');
        if (entered && resumeMode.current && !resumeMode.current(nextMode)) return;
        setEntered(true);
        setInitialMode(nextMode);
        setView('app');
        writeSessionNavigation({ view: 'app', mode: nextMode });
        if (nextMode === 'table' || nextMode === 'text') recordStartupEnvironmentActivity(nextMode);
    };

    const openLandingView = () => {
        if (bookQaMode) return;
        setView('landing');
        writeSessionNavigation({ view: 'landing' });
    };
    
    // Theme State: 'light' | 'dark' | 'system'
    const [theme, setTheme] = useState(() => {
        if (!bookQaMode && typeof window !== 'undefined') {
            try {
                const saved = localStorage.getItem('theme');
                return ['light', 'dark'].includes(saved) ? saved : 'system';
            } catch { return 'system'; }
        }
        return 'system';
    });

    // --- REVISED THEME LOGIC: Handles Real-time System Changes ---
    useEffect(() => {
        const root = window.document.documentElement;
        
        // Function to apply the correct class
        const applyTheme = (targetTheme) => {
            root.classList.remove('light', 'dark');
            if (targetTheme === 'system') {
                const systemIsDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
                root.classList.add(systemIsDark ? 'dark' : 'light');
            } else {
                root.classList.add(targetTheme);
            }
        };

        // 1. Apply immediately
        applyTheme(theme);
        
        // 2. Save preference
        executeBodyThemeBackgroundEffect({ theme });
        try { if (!bookQaMode) localStorage.setItem('theme', theme); } catch { /* session only */ }

        // 3. Listen for system changes IF theme is 'system'
        if (theme === 'system') {
            const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
            
            const handleSystemChange = (e) => {
                root.classList.remove('light', 'dark');
                root.classList.add(e.matches ? 'dark' : 'light');
                executeBodyThemeBackgroundEffect({ theme });
            };

            // Modern event listener
            if (mediaQuery.addEventListener) {
                mediaQuery.addEventListener('change', handleSystemChange);
            } else {
                // Deprecated fallback
                mediaQuery.addListener(handleSystemChange);
            }

            // Cleanup listener
            return () => {
                if (mediaQuery.removeEventListener) {
                    mediaQuery.removeEventListener('change', handleSystemChange);
                } else {
                    mediaQuery.removeListener(handleSystemChange);
                }
            };
        }
    }, [theme, bookQaMode]);

    return (
        <div className="antialiased transition-colors duration-300">
            {entered && (
              <div style={{ display: view === 'app' || bookQaMode || uatTable ? 'contents' : 'none' }}>
                <MainApp
                    appVisible={view === 'app' || bookQaMode || uatTable}
                    resumeMode={resumeMode}
                    showApp={() => setView('app')}
                    goHome={bookQaMode || uatTable ? null : openLandingView}
                    initialMode={initialMode}
                    theme={theme}
                    setTheme={setTheme}
                    bookQaConnection={bookQaConnection}
                    BookQaSidebarComponent={BookQaSidebarComponent}
                    BookQaMobileDrawerComponent={BookQaMobileDrawerComponent}
                    BookQaQuickAudioPopoverComponent={BookQaQuickAudioPopoverComponent}
                    BookQaAudioStudioComponent={BookQaAudioStudioComponent}
                    onBookQaRefresh={onBookQaRefresh}
                    onOpenBookQaData={onOpenBookQaData}
                    bookQaRefreshing={bookQaRefreshing}
                    bookQaRefreshError={bookQaRefreshError}
                    uatTabSlot={uatTabSlot}
                    uatTable={uatTable}
                    productionBook={productionBook}
                    requestBook={requestBook}
                    bookStartupStatus={bookStartupStatus}
                />
              </div>
            )}
            {view === 'landing' && !bookQaMode && !uatTable ? (
                <LandingPage 
                    onStart={openAppView} 
                    theme={theme}
                    setTheme={setTheme}
                />
            ) : null}
        </div>
    );
};

export default App;

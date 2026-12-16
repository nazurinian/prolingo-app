import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, SlidersHorizontal, Library } from 'lucide-react';
import {
  OVERLAY_SOURCES,
  subscribeOtherPresentationOverlayOpen
} from '../presentation/sharedOverlayCoordinator.js';
import { usePresentationOverlayFocus } from '../presentation/usePresentationOverlayFocus.js';
import { SHARED_CONTROL_TOKENS } from '../presentation/sharedDesignTokens.js';
import BookQaQuickAudio from './BookQaQuickAudio.jsx';

export default function BookQaQuickAudioPopover({
  open,
  isMobile,
  onClose,
  returnFocus,
  connection = null,
  packagePlaybackState = null,
  readiness,
  onUpdatePlaybackBehaviour,
  representationLocked,
  activeAudioPackage = null,
  playbackPreferences,
  generationPreferences,
  activeDocumentTree,
  onApplyGlobalAudio,
  onOpenAudioStudio,
  disabled = false
}) {
  const panelRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    return subscribeOtherPresentationOverlayOpen(OVERLAY_SOURCES.QUICK_AUDIO, onClose);
  }, [open, onClose]);

  usePresentationOverlayFocus({
    open,
    panelRef,
    onClose,
    kind: 'quick', contain: true,
    returnFocus
  });

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <>
      <button
        type="button"
        aria-label="Close Quick Audio"
        tabIndex={-1}
        onClick={onClose}
        data-book-qa-quick-audio-backdrop="true"
        className="fixed inset-0 z-[80] bg-slate-950/35 backdrop-blur-[1px]"
      />
      <section
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Quick Audio"
        data-book-qa-quick-audio-popover={isMobile ? 'mobile' : 'desktop'}
        style={isMobile
          ? {
              bottom: 'calc(var(--prolingo-player-height, 108px) + var(--prolingo-vv-bottom, 0px) + 64px)',
              maxHeight: 'calc(100dvh - var(--prolingo-player-height, 108px) - 82px)'
            }
          : {
              bottom: 'calc(var(--prolingo-player-height, 74px) + var(--prolingo-vv-bottom, 0px) + 66px)',
              maxHeight: 'calc(100dvh - var(--prolingo-player-height, 74px) - 86px)'
            }}
        className={isMobile
          ? 'fixed inset-x-2 z-[85] overflow-y-auto overscroll-contain custom-scrollbar rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 p-3.5 shadow-2xl space-y-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/75'
          : 'fixed right-5 z-[85] w-80 max-w-[calc(100vw-1.5rem)] overflow-y-auto overscroll-contain custom-scrollbar rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 p-4 shadow-2xl space-y-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/75'}
      >
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
          <div className="min-w-0">
            <h2 className="text-xs font-black text-slate-900 dark:text-white">Quick Audio</h2>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
              {activeDocumentTree?.title || 'Global session defaults'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Quick Audio"
            className={`h-9 w-9 rounded-lg border border-slate-200 dark:border-slate-700 inline-flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 ${SHARED_CONTROL_TOKENS.focusRing}`}
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <BookQaQuickAudio
          connection={connection}
          packagePlaybackState={packagePlaybackState}
          readiness={readiness}
          onUpdatePlaybackBehaviour={onUpdatePlaybackBehaviour}
          representationLocked={representationLocked}
          activeAudioPackage={activeAudioPackage}
          playbackPreferences={playbackPreferences}
          generationPreferences={generationPreferences}
          activeDocumentTree={activeDocumentTree}
          onApplyGlobalAudio={onApplyGlobalAudio}
          onOpenWorkspaceAudio={connection?.presetAudio ? undefined : () => {
            onClose();
            onOpenAudioStudio?.('workspace');
          }}
          onNavigateSystem={section => { onClose(); onOpenAudioStudio?.(section); }}
          onOpenGenerate={genReq => {
            onClose();
            onOpenAudioStudio?.('library', null, genReq);
          }}
          disabled={disabled}
        />

        <div className={`${connection?.presetAudio ? 'grid grid-cols-1' : 'grid grid-cols-2'} gap-1.5 border-t border-slate-100 dark:border-slate-800 pt-2.5`}>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenAudioStudio?.('workspace');
            }}
            className={`min-h-10 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white px-2.5 text-[11px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${SHARED_CONTROL_TOKENS.focusRing}`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">Audio Control Center</span>
          </button>
          {!connection?.presetAudio && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAudioStudio?.('library');
              }}
              className={`min-h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-indigo-300 px-2.5 text-[11px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              <Library className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">Packages &amp; Library</span>
            </button>
          )}
        </div>
      </section>
    </>,
    document.body
  );
}


import React from 'react';
import { createPortal } from 'react-dom';
import { usePresentationOverlayFocus } from '../text/presentation/usePresentationOverlayFocus.js';
import { capitalizeDisplayText } from '../../utils/displayTextUtils';
import { SHARED_CONTROL_TOKENS } from '../text/presentation/sharedDesignTokens.js';


export const SafetyConfirmDialog = ({
  open,
  title,
  message,
  confirmLabel = 'Continue',
  cancelLabel = 'Cancel',
  tone = 'red',
  onCancel,
  onConfirm
}) => {
  const panelRef = React.useRef(null);
  usePresentationOverlayFocus({ open, panelRef, onClose: onCancel, kind: 'confirmation' });
  if (!open || typeof document === 'undefined') return null;
  const confirmClass = tone === 'indigo'
    ? 'bg-indigo-600 hover:bg-indigo-700'
    : tone === 'amber'
      ? 'bg-amber-600 hover:bg-amber-700'
      : 'bg-red-600 hover:bg-red-700';
  // Render outside animated/scroll-clipped Card and Bulk sheets so "fixed"
  // means viewport-fixed. Stop React's portal event propagation into Card's
  // overlay click-to-close listener.
  return createPortal(
    <div
      className="fixed inset-0 bg-slate-950/55 z-[190] flex items-center justify-center overflow-y-auto overscroll-contain p-4 backdrop-blur-xs animate-in fade-in duration-150"
      ref={panelRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={title || 'Confirm action'}
      onClick={event => {
        event.stopPropagation();
        if (event.target === event.currentTarget) onCancel?.();
      }}
    >
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl max-w-sm w-full max-h-[calc(100dvh-2rem)] overflow-y-auto custom-scrollbar p-5 border border-slate-200 dark:border-slate-800 animate-in fade-in zoom-in-95 duration-200">
        <h3 className="text-base font-bold text-slate-900 dark:text-white text-center">{title}</h3>
        {message && <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400 text-center mt-2 whitespace-pre-line">{message}</p>}
        <div className="flex gap-2 mt-5">
          <button type="button" onClick={onCancel} className={`flex-1 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-medium text-slate-700 dark:text-slate-200 transition-colors ${SHARED_CONTROL_TOKENS.focusRing}`}>{cancelLabel}</button>
          <button type="button" onClick={onConfirm} className={`flex-1 py-2 rounded-lg text-white text-sm font-semibold transition-colors ${confirmClass} ${SHARED_CONTROL_TOKENS.focusRing}`}>{confirmLabel}</button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export const RevertAllConfirmModal = ({ isRevertAllConfirmOpen, setIsRevertAllConfirmOpen, revertAllChanges }) => (
  <SafetyConfirmDialog open={isRevertAllConfirmOpen} title="Revert all unsaved deck changes?"
    message="This restores the last saved deck. You can still use Undo immediately afterwards."
    confirmLabel="Revert All" onCancel={() => setIsRevertAllConfirmOpen(false)} onConfirm={revertAllChanges} />
);

export const ClearViewModal = ({ onCancel, onConfirm }) => (
  <SafetyConfirmDialog
    open
    title="Clear Table View?"
    message="Clears the active workspace view only. Saved decks, drafts, queues and study progress remain preserved."
    cancelLabel="Cancel"
    confirmLabel="Clear View"
    tone="amber"
    onCancel={onCancel}
    onConfirm={onConfirm}
  />
);

export const DeleteVocabularyModal = ({ pendingDeleteItem: item, setPendingDeleteItem, confirmDeleteStructuredItem }) => (
  <SafetyConfirmDialog open={Boolean(item)} title="Delete Vocabulary?" confirmLabel="Delete"
    message={item && <>#{item.displayId} &bull; {item.vocabId || item.id} {capitalizeDisplayText(item.word)}<br />
      Audio slot #{item.displayId} will not be reused. Existing disk audio becomes orphan until removed manually.</>}
    onCancel={() => setPendingDeleteItem(null)} onConfirm={confirmDeleteStructuredItem} />
);

export const DeleteDeckModal = ({ onCancel, onConfirm }) => (
  <SafetyConfirmDialog
    open
    title="Delete Saved Deck?"
    message="Permanently removes this deck and its draft. Recordings are retained. Its progress and queue remain available for recovery in System."
    cancelLabel="Cancel"
    confirmLabel="Delete Deck"
    onCancel={onCancel}
    onConfirm={onConfirm}
  />
);

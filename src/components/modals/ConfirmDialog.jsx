import React from 'react';
import { createPortal } from 'react-dom';
import { usePresentationOverlayFocus } from '../text/presentation/usePresentationOverlayFocus.js';
import { capitalizeDisplayText } from '../../utils/displayTextUtils';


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
      ? 'bg-amber-500 hover:bg-amber-600'
      : 'bg-red-600 hover:bg-red-700';
  // Render outside animated/scroll-clipped Card and Bulk sheets so "fixed"
  // means viewport-fixed. Stop React's portal event propagation into Card's
  // overlay click-to-close listener.
  return createPortal(
    <div className="fixed inset-0 bg-black/50 z-[190] flex items-center justify-center overflow-y-auto overscroll-contain p-4 backdrop-blur-sm animate-in fade-in duration-150" ref={panelRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title || 'Confirm action'} onClick={event => event.stopPropagation()}>
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-2xl max-w-sm w-full max-h-[calc(100dvh-2rem)] overflow-y-auto custom-scrollbar p-5 border border-slate-200 dark:border-slate-700 animate-in fade-in zoom-in-95 duration-200">
        <h3 className="font-bold text-slate-800 dark:text-white text-center">{title}</h3>
        {message && <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400 text-center mt-2 whitespace-pre-line">{message}</p>}
        <div className="flex gap-2 mt-5">
          <button type="button" onClick={onCancel} className="flex-1 py-2 rounded border border-slate-200 dark:border-slate-600 text-sm text-slate-600 dark:text-slate-300">{cancelLabel}</button>
          <button type="button" onClick={onConfirm} className={`flex-1 py-2 rounded text-white text-sm font-bold ${confirmClass}`}>{confirmLabel}</button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export const RevertAllConfirmModal = ({ isRevertAllConfirmOpen, setIsRevertAllConfirmOpen, revertAllChanges }) => (
  <SafetyConfirmDialog open={isRevertAllConfirmOpen} title="Revert all unsaved CSV changes?"
    message="This restores the last saved/imported CSV snapshot. You can still use Undo immediately afterwards."
    confirmLabel="Revert All" onCancel={() => setIsRevertAllConfirmOpen(false)} onConfirm={revertAllChanges} />
);

export const ClearViewModal = ({ onCancel, onConfirm }) => (
  <SafetyConfirmDialog open title="Bersihkan Tampilan?" cancelLabel="Batal" confirmLabel="Ya"
    tone="amber" onCancel={onCancel} onConfirm={onConfirm} />
);

export const DeleteVocabularyModal = ({ pendingDeleteItem: item, setPendingDeleteItem, confirmDeleteStructuredItem }) => (
  <SafetyConfirmDialog open={Boolean(item)} title="Delete Vocabulary?" confirmLabel="Delete"
    message={item && <>#{item.displayId} &bull; {item.vocabId || item.id} {capitalizeDisplayText(item.word)}<br />
      Audio slot #{item.displayId} will not be reused. Existing disk audio becomes orphan until removed manually.</>}
    onCancel={() => setPendingDeleteItem(null)} onConfirm={confirmDeleteStructuredItem} />
);

export const DeleteDeckModal = ({ onCancel, onConfirm }) => (
  <SafetyConfirmDialog open title="Hapus Deck?" cancelLabel="Batal" confirmLabel="Hapus"
    onCancel={onCancel} onConfirm={onConfirm} />
);

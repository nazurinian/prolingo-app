import { usePresentationOverlayFocus } from '../text/presentation/usePresentationOverlayFocus.js';
import { useWorkOwner } from '../../hooks/useWorkOwner.js';
import { useUnloadGuard } from '../../services/navigation/appNavigation.js';
import React, { useState } from 'react';
import { X, ChevronDown, Save } from 'lucide-react';
import { SafetyConfirmDialog } from './ConfirmDialog.jsx';
import { SHARED_CONTROL_TOKENS } from '../text/presentation/sharedDesignTokens.js';

export const ManualEditorModal = props => props.isManualEditorOpen ? <Editor {...props} /> : null;

const INPUT_CLASS = `mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 ${SHARED_CONTROL_TOKENS.focusRing}`;
const READONLY_CLASS = 'mt-1 w-full rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/70 px-2.5 py-2 text-sm text-slate-600 dark:text-slate-300 font-mono disabled:opacity-100';

const Editor = ({
  closeManualEditor,
  manualEditingId,
  importedRowCount,
  sequenceHighWater,
  manualForm,
  setManualForm,
  manualAdvancedOpen,
  setManualAdvancedOpen,
  saveManualVocabulary
}) => {
  const panelRef = React.useRef(null);
  const [initial] = useState(() => JSON.stringify(manualForm));
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);
  const dirty = initial !== JSON.stringify(manualForm);
  const question = dirty ? 'Discard unsaved vocabulary changes?' : null;
  const requestClose = () => {
    if (!dirty) {
      closeManualEditor();
      return;
    }
    setConfirmDiscardOpen(true);
  };

  useWorkOwner(reason => reason === 'environment' ? { question, token: manualForm, commit: closeManualEditor } : null);
  useUnloadGuard(dirty);
  const opener = React.useRef(document.activeElement);
  usePresentationOverlayFocus({
    open: true, onClose: requestClose, kind: 'editor', panelRef,
    returnFocus: () => {
      const trigger = opener.current;
      if (trigger?.isConnected && trigger !== document.body && trigger.getClientRects().length) return trigger;
      const replacement = manualEditingId
        ? document.getElementById('row-' + manualEditingId)?.querySelector('[title="Edit vocabulary"]')
        : document.querySelector('[data-table-add-manual]');
      return replacement || document.querySelector('[data-table-data-trigger]');
    }
  });

  return (
    <>
      <div
        className="fixed inset-0 bg-slate-950/55 z-[120] flex items-center justify-center p-3 md:p-6 backdrop-blur-xs animate-in fade-in duration-150"
        onClick={requestClose}
      >
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-label={manualEditingId ? 'Edit vocabulary' : 'Add manual vocabulary'}
          tabIndex={-1}
          className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-4xl max-h-[92dvh] overflow-hidden flex flex-col overscroll-contain animate-in fade-in zoom-in-95 duration-200"
          onClick={e => e.stopPropagation()}
        >
          <div className="px-4 py-3 border-b border-slate-200/90 dark:border-slate-800 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                {manualEditingId ? 'Edit Vocabulary' : 'Add Manual Vocabulary'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Imported baseline: {importedRowCount} &middot; Highest audio slot: #{sequenceHighWater} &middot; Next slot: #{sequenceHighWater + 1}
              </p>
            </div>
            <button
              type="button"
              aria-label="Close vocabulary editor"
              onClick={requestClose}
              className={`h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 overflow-y-auto overscroll-contain custom-scrollbar space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Vocabulary ID
                <input value={manualForm.vocabId} readOnly disabled className={READONLY_CLASS} />
              </label>
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Audio Slot (NO)
                <input type="number" min="1" value={manualForm.no} readOnly disabled className={READONLY_CLASS} />
                <span className="block mt-1 font-normal text-[10px] text-slate-500 dark:text-slate-400">
                  Auto-assigned &middot; used slot numbers are never reused.
                </span>
              </label>
              <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 md:col-span-2">
                Word (EN) *
                <input
                  autoFocus
                  value={manualForm.word}
                  onChange={e => setManualForm(p => ({ ...p, word: e.target.value }))}
                  placeholder="English word or phrase"
                  className={`mt-1 w-full rounded-lg border border-indigo-300 dark:border-indigo-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 ${SHARED_CONTROL_TOKENS.focusRing}`}
                />
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Part of Speech
                <input
                  value={manualForm.partOfSpeech}
                  onChange={e => setManualForm(p => ({ ...p, partOfSpeech: e.target.value }))}
                  placeholder="noun, verb, adjective..."
                  className={INPUT_CLASS}
                />
              </label>
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Meaning (ID)
                <input
                  value={manualForm.meaningWord}
                  onChange={e => setManualForm(p => ({ ...p, meaningWord: e.target.value }))}
                  placeholder="Indonesian meaning"
                  className={INPUT_CLASS}
                />
              </label>
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Notes / Register
                <input
                  value={manualForm.info}
                  onChange={e => setManualForm(p => ({ ...p, info: e.target.value }))}
                  placeholder="Optional usage note"
                  className={INPUT_CLASS}
                />
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <label className="text-[11px] font-semibold text-blue-700 dark:text-blue-300">
                Example Sentence (EN)
                <textarea
                  rows="3"
                  value={manualForm.sentence}
                  onChange={e => setManualForm(p => ({ ...p, sentence: e.target.value }))}
                  placeholder="English example sentence"
                  className={`${INPUT_CLASS} resize-y`}
                />
              </label>
              <label className="text-[11px] font-semibold text-violet-700 dark:text-violet-300">
                Sentence Translation (ID)
                <textarea
                  rows="3"
                  value={manualForm.meaning}
                  onChange={e => setManualForm(p => ({ ...p, meaning: e.target.value }))}
                  placeholder="Indonesian translation"
                  className={`${INPUT_CLASS} resize-y`}
                />
              </label>
            </div>

            <button
              type="button"
              aria-expanded={manualAdvancedOpen}
              onClick={() => setManualAdvancedOpen(v => !v)}
              className={`w-full min-h-10 flex items-center justify-between px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/60 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              <span>Advanced Expressions (EXP1–EXP5)</span>
              <ChevronDown className={`w-4 h-4 transition-transform ${manualAdvancedOpen ? 'rotate-180' : ''}`} />
            </button>

            {manualAdvancedOpen && (
              <div className="space-y-3">
                {[1, 2, 3, 4, 5].map(n => (
                  <div key={n} className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/45 border border-slate-200/80 dark:border-slate-800">
                    <label className="text-[11px] font-semibold text-blue-700 dark:text-blue-300">
                      EXP{n} (EN)
                      <textarea
                        rows="2"
                        value={manualForm[`exp${n}En`]}
                        onChange={e => setManualForm(p => ({ ...p, [`exp${n}En`]: e.target.value }))}
                        className={`${INPUT_CLASS} resize-y`}
                      />
                    </label>
                    <label className="text-[11px] font-semibold text-violet-700 dark:text-violet-300">
                      EXP{n} (ID)
                      <textarea
                        rows="2"
                        value={manualForm[`exp${n}Idn`]}
                        onChange={e => setManualForm(p => ({ ...p, [`exp${n}Idn`]: e.target.value }))}
                        className={`${INPUT_CLASS} resize-y`}
                      />
                    </label>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="px-4 py-3 border-t border-slate-200/90 dark:border-slate-800 flex justify-end gap-2 bg-slate-50/80 dark:bg-slate-950/50">
            <button
              type="button"
              onClick={requestClose}
              className={`min-h-9 px-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={saveManualVocabulary}
              className={`min-h-9 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              <Save className="w-3.5 h-3.5" />
              <span>{manualEditingId ? 'Save Changes' : 'Add Vocabulary'}</span>
            </button>
          </div>
        </div>
      </div>

      <SafetyConfirmDialog
        open={confirmDiscardOpen}
        title="Discard unsaved vocabulary changes?"
        message="Your edits to this card have not been saved yet. Closing now will discard them."
        confirmLabel="Discard Changes"
        onCancel={() => setConfirmDiscardOpen(false)}
        onConfirm={() => {
          setConfirmDiscardOpen(false);
          closeManualEditor();
        }}
      />
    </>
  );
};

export default ManualEditorModal;

import { useNavigationLayer } from '../../../services/navigation/appNavigation.js';
import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';

export default function BookConfirmationDialog({ title, children, onCancel, onConfirm, confirmLabel, destructive = false }) {
  useNavigationLayer(true, onCancel, 'confirmation', 60);
  const dialog = useRef(null);
  const cancel = useRef(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const node = dialog.current;
    if (!node) return undefined;
    node.showModal();
    cancel.current?.focus({ preventScroll: true });
    return () => {
      if (node.open) node.close();
    };
  }, []);

  const content = (
    <dialog ref={dialog} aria-labelledby={titleId} aria-describedby={descriptionId}
      onCancel={event => { event.preventDefault(); event.stopPropagation(); onCancel(); }}
      className="prolingo-modal-dialog fixed inset-0 !m-auto w-[calc(100%_-_2rem)] max-w-[26rem] max-h-[calc(100dvh-2rem)] overflow-y-auto custom-scrollbar rounded-xl border border-slate-200 bg-white p-5 text-slate-900 shadow-xl backdrop:bg-black/50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
      <h3 id={titleId} className="text-base font-bold">{title}</h3>
      <p id={descriptionId} className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{children}</p>
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <button ref={cancel} type="button" onClick={onCancel}
          className="min-h-9 rounded-lg border border-slate-300 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800">Cancel</button>
        <button type="button" onClick={onConfirm}
          className={`min-h-9 rounded-lg px-3 text-sm font-semibold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${destructive ? 'bg-red-700 hover:bg-red-800' : 'bg-indigo-700 hover:bg-indigo-800'}`}>
          {confirmLabel}
        </button>
      </div>
    </dialog>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : content;
}

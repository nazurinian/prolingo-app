import React, { useEffect, useId, useRef } from 'react';

export default function BookConfirmationDialog({ title, children, onCancel, onConfirm, confirmLabel, destructive = false }) {
  const dialog = useRef(null);
  const cancel = useRef(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    cancel.current.focus({ preventScroll: true });
    return () => node.close();
  }, []);

  return <dialog ref={dialog} aria-labelledby={titleId} aria-describedby={descriptionId}
    onCancel={event => { event.preventDefault(); event.stopPropagation(); onCancel(); }}
    className="m-auto w-[calc(100%_-_2rem)] max-w-[26rem] max-h-[calc(100dvh-2rem)] overflow-y-auto custom-scrollbar rounded-xl border border-slate-200 bg-white p-5 text-slate-900 shadow-xl backdrop:bg-black/50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
    <h3 id={titleId} className="text-base font-bold">{title}</h3>
    <p id={descriptionId} className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{children}</p>
    <div className="mt-5 flex flex-wrap justify-end gap-2">
      <button ref={cancel} type="button" onClick={onCancel}
        className="min-h-9 rounded-lg border border-slate-300 px-3 text-sm font-semibold dark:border-slate-600">Cancel</button>
      <button type="button" onClick={onConfirm}
        className={`min-h-9 rounded-lg px-3 text-sm font-semibold text-white ${destructive ? 'bg-red-700 hover:bg-red-800' : 'bg-indigo-700 hover:bg-indigo-800'}`}>
        {confirmLabel}
      </button>
    </div>
  </dialog>;
}

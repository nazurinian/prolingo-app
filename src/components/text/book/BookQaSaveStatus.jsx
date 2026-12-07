import { CheckCircle2 } from 'lucide-react';
import { SHARED_CONTROL_TOKENS } from '../presentation/sharedDesignTokens.js';

export default function BookQaSaveStatus({ pending, notice, onDismiss, ...attributes }) {
  const active = Boolean(pending || notice);
  return (
    <div
      className="pointer-events-none fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-[95] max-w-[calc(100vw-2rem)] sm:max-w-md !m-0 [&+*]:!mt-0"
      {...attributes}
    >
      {active && (
        <div className="pointer-events-auto flex min-h-8 min-w-0 items-center justify-between gap-2.5 rounded-xl border border-emerald-300/90 dark:border-emerald-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs shadow-lg px-3 py-1.5">
          <span role="status" className="inline-flex min-w-0 items-center gap-1.5 text-xs">
            {pending ? (
              <span className="font-semibold text-slate-600 dark:text-slate-300">Saving changes…</span>
            ) : (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-300" aria-hidden="true" />
                <span className="truncate font-medium text-emerald-800 dark:text-emerald-200" title={notice}>{notice}</span>
              </>
            )}
          </span>
          {notice && !pending && (
            <button type="button" onClick={onDismiss} className={`shrink-0 text-[11px] font-semibold text-slate-600 dark:text-slate-300 underline ${SHARED_CONTROL_TOKENS.focusRing}`}>
              Dismiss
            </button>
          )}
        </div>
      )}
    </div>
  );
}

import { CheckCircle2 } from 'lucide-react';
import { SHARED_CONTROL_TOKENS } from '../presentation/sharedDesignTokens.js';

export default function BookQaSaveStatus({ pending, notice, onDismiss, ...attributes }) {
  return (
    <div className="flex h-8 min-w-0 items-center gap-2" {...attributes}>
      <span role="status" className="inline-flex min-w-0 items-center gap-1.5 text-xs">
        {pending ? (
          <span className="font-semibold text-slate-600 dark:text-slate-300">Saving changes…</span>
        ) : notice && (
          <>
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-300" aria-hidden="true" />
            <span className="truncate text-emerald-800 dark:text-emerald-200" title={notice}>{notice}</span>
          </>
        )}
      </span>
      {notice && !pending && (
        <button type="button" onClick={onDismiss} className={`shrink-0 text-[11px] font-semibold underline ${SHARED_CONTROL_TOKENS.focusRing}`}>
          Dismiss
        </button>
      )}
    </div>
  );
}

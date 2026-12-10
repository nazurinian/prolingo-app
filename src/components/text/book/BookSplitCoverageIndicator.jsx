import { describeBookSplitCoverage } from '../../../domain/text/textStructuredAudioCoverageDomain.js';

export default function BookSplitCoverageIndicator({ coverage, label, workspaceCard = false }) {
  const { ready, total, verifying } = coverage;
  if (!total) return null;
  const checking = verifying > 0;
  const details = describeBookSplitCoverage(coverage);
  const count = checking ? 'Checking…' : `${ready}/${total} ready`;
  const tone = !checking && ready > 0
    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200'
    : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200';
  return <span role="status" title={details || undefined}
    data-book-qa-active-readiness={workspaceCard ? 'true' : undefined}
    data-book-split-coverage={checking ? 'checking' : 'settled'}
    className={`flex min-h-[1.125rem] min-w-0 items-center gap-1.5 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[9px] font-semibold tabular-nums ${tone}`}>
    <span className="min-w-0 truncate">{label}</span>
    <span className="shrink-0">{count}</span>
    {details && <span className="sr-only">. {details}</span>}
  </span>;
}

import { describeBookSplitCoverage } from '../../../domain/text/textStructuredAudioCoverageDomain.js';

export const bookCoverageSystemTone = system => ({
  browser: 'bg-purple-100 text-purple-800 dark:bg-purple-950/50 dark:text-purple-200',
  local: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200',
  preset: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-200'
})[system];

const neutralTone = 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200';

export default function BookSplitCoverageIndicator({ coverage, label, workspaceCard = false, system, browserReadiness }) {
  const { ready = 0, total = 0, verifying = 0 } = coverage ?? {};
  const browser = system === 'browser';
  if (!browser && !total) return null;
  const checking = browser ? !browserReadiness || browserReadiness.status === 'checking' : verifying > 0;
  const channels = browserReadiness?.channels ?? [];
  const liveLanguages = channels.map(channel => channel === 'text' ? 'EN' : 'ID').join('+');
  const partial = Object.values(browserReadiness?.byChannel ?? {}).some(channel => channel.unavailable);
  const liveReady = browserReadiness?.status === 'ready' && channels.length > 0;
  const details = browser
    ? 'Browser voice availability for this Workspace, not downloaded recordings.' +
      (liveReady ? ' Available paths: ' + liveLanguages + '.' : '') +
      (partial ? ' Some configured voice paths are unavailable.' : '')
    : describeBookSplitCoverage(coverage);
  const count = checking ? 'Checking…' : browser
    ? liveReady ? partial ? 'Partially ready' : liveLanguages + ' ready' : 'Unavailable'
    : ready + '/' + total + ' recorded';
  const displaySystem = system ?? (label === 'Preset Split' ? 'preset' : 'local');
  const tone = checking ? neutralTone : browser && (!liveReady || partial)
    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200'
    : (browser || ready > 0) ? bookCoverageSystemTone(displaySystem) ?? neutralTone : neutralTone;
  return <span role="status" title={details || undefined}
    data-book-qa-active-readiness={workspaceCard ? 'true' : undefined}
    data-book-coverage-system={system}
    data-book-split-coverage={checking ? 'checking' : 'settled'}
    className={`flex min-h-[1.125rem] min-w-0 items-center gap-1.5 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[9px] font-semibold tabular-nums ${tone}`}>
    <span className="min-w-0 truncate">{browser ? 'Live' : label}</span>
    <span className="shrink-0">{count}</span>
    {details && <span className="sr-only">. {details}</span>}
  </span>;
}

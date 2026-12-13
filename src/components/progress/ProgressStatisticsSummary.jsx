import React from 'react';

const StatMetric = ({ label, value, suffix = '', accent = '' }) => (
  <span className="inline-flex items-baseline gap-1 text-[11px] text-slate-600 dark:text-slate-300">
    <span>{label}</span>
    <strong className={`font-semibold tabular-nums ${accent || 'text-slate-800 dark:text-slate-100'}`}>{value}{suffix}</strong>
  </span>
);

export const ProgressStatisticsSummary = ({ stats }) => {
  if (!stats) return null;

  return (
    <div aria-label="Mastery progress statistics" className="space-y-1">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50 px-2 py-1">
        <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Mastery progress</span>
        <StatMetric label="Total" value={stats.total} />
        <StatMetric label="New" value={stats.new} />
        <StatMetric label="Learning" value={stats.learning} accent="text-amber-700 dark:text-amber-300" />
        <StatMetric label="Familiar" value={stats.familiar} accent="text-sky-700 dark:text-sky-300" />
        <StatMetric label="Mastered" value={stats.mastered} accent="text-emerald-700 dark:text-emerald-300" />
        <span className="hidden sm:inline text-slate-300 dark:text-slate-700" aria-hidden="true">|</span>
        <StatMetric label="Started" value={stats.startedPercentage} suffix="%" />
        <StatMetric label="Mastery" value={stats.masteredPercentage} suffix="%" accent="text-indigo-700 dark:text-indigo-300" />
      </div>
      {stats.untrackable > 0 && (
        <div className="text-[11px] text-slate-400 dark:text-slate-500">
          {stats.untrackable} structured row{stats.untrackable === 1 ? '' : 's'} without VOCAB_ID excluded from mastery statistics.
        </div>
      )}
    </div>
  );
};

export default ProgressStatisticsSummary;

import React from 'react';
import { Activity, Clock3 } from 'lucide-react';

const formatLastStudied = (timestamp) => {
  if (!timestamp) return '—';
  try {
    return new Date(timestamp).toLocaleString(undefined, {
      day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'
    });
  } catch {
    return '—';
  }
};

export default function StudyActivitySummary({ stats }) {
  if (!stats) return null;
  return (
    <div className="rounded-lg border border-slate-200/70 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/35 px-2.5 py-1.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-500 dark:text-slate-400">
        <span className="font-semibold text-indigo-700 dark:text-indigo-300 flex items-center gap-1"><Activity className="w-3 h-3"/> Study activity</span>
        <span><strong className="font-semibold text-slate-700 dark:text-slate-200 tabular-nums">{stats.studied}</strong> studied</span>
        <span><strong className="font-semibold text-slate-700 dark:text-slate-200 tabular-nums">{stats.unstudied}</strong> unstudied</span>
        <span><strong className="font-semibold text-slate-700 dark:text-slate-200 tabular-nums">{stats.totalStudyEvents}</strong> events</span>
        <span><strong className="font-semibold text-slate-700 dark:text-slate-200 tabular-nums">{stats.studiedPercentage}%</strong> coverage</span>
        <span className="flex items-center gap-1"><Clock3 className="w-3 h-3"/>Last: <strong className="font-semibold text-slate-700 dark:text-slate-200">{formatLastStudied(stats.lastStudiedAt)}</strong></span>
      </div>
    </div>
  );
}

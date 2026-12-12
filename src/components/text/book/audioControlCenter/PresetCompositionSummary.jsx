import React from 'react';
import { describePresetComposition } from './audioControlCenterUtils.js';

export default function PresetCompositionSummary({ model, inventoryStatus, label = 'Book preset composition' }) {
  const summary = describePresetComposition(model, inventoryStatus);
  if (!summary) return null;
  const detail = [
    summary.recordedCoverage && `Recorded coverage ${summary.recordedCoverage}`,
    !summary.settled && (summary.verification === 'error' ? 'Local verification failed' : 'Checking local recordings…'),
    summary.unavailableLive > 0 && `${summary.unavailableLive} Live targets include an unavailable voice`
  ].filter(Boolean).join(' · ');
  return <div className="space-y-1 text-[11px] leading-snug text-slate-600 dark:text-slate-300">
    <p className="font-semibold">{label} · {summary.total
      ? `${summary.total} language and format targets${summary.settled ? ' (100%)' : ''}` : 'No applicable targets'}</p>
    {summary.total > 0 && <ul className="flex flex-wrap gap-x-3 gap-y-1">
      {summary.buckets.map(({ label: bucket, count, percent }) =>
        <li key={bucket}><strong>{bucket}</strong> {count} ({percent}%)</li>)}
    </ul>}
    {detail && <p>{detail}</p>}
  </div>;
}

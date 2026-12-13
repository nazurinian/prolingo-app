import React, { useEffect, useId, useState } from 'react';
import {
  STARTUP_MODE_OPTIONS,
  getStartupModeMeta,
  loadStartupPreference,
  subscribeStartupPreference,
  updateStartupMode
} from '../../services/persistence/startupPreferenceService.js';
import { SHARED_CONTROL_TOKENS } from '../text/presentation/sharedDesignTokens.js';

export default function StartupPreferenceControl({ compact = false, showDescription = true, className = '' }) {
  const selectId = useId();
  const [pref, setPref] = useState(() => loadStartupPreference());

  useEffect(() => {
    const sync = () => setPref(loadStartupPreference());
    const unsub = subscribeStartupPreference(sync);
    const onStorage = event => {
      if (!event.key || event.key === 'prolingo:startup-preferences:v1') sync();
    };
    window.addEventListener('storage', onStorage);
    return () => {
      unsub();
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const meta = getStartupModeMeta(pref.mode);
  const handleChange = event => {
    const updated = updateStartupMode(event.target.value);
    setPref(updated);
  };

  return (
    <div data-startup-preference-control="true" className={`space-y-1 ${className}`}>
      <div className={compact ? 'space-y-1' : 'flex flex-wrap items-center justify-between gap-2'}>
        <label
          htmlFor={selectId}
          className={compact
            ? 'block text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500'
            : 'text-xs font-semibold text-slate-700 dark:text-slate-200'}
        >
          Startup
        </label>
        <select
          id={selectId}
          value={pref.mode}
          onChange={handleChange}
          aria-label="Startup preference"
          data-startup-preference-select="true"
          className={`rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold ${SHARED_CONTROL_TOKENS.focusRing} ${
            compact ? 'w-full min-h-8 px-2 text-[11px]' : 'min-h-9 px-2.5 text-xs'
          }`}
        >
          {STARTUP_MODE_OPTIONS.map(option => (
            <option key={option.id} value={option.id}>{option.label}</option>
          ))}
        </select>
      </div>
      {showDescription && (
        <p className={compact
          ? 'text-[10px] leading-snug text-slate-500 dark:text-slate-400'
          : 'text-[11px] leading-snug text-slate-500 dark:text-slate-400'}>
          {meta.description}
        </p>
      )}
    </div>
  );
}

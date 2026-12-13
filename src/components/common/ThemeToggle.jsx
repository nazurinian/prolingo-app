import React from 'react';
import { Sun, Monitor, Moon } from 'lucide-react';
import { SHARED_CONTROL_TOKENS } from '../text/presentation/sharedDesignTokens.js';

const THEME_OPTIONS = Object.freeze([
  { id: 'light', label: 'Light', ariaLabel: 'Light theme', icon: Sun },
  { id: 'system', label: 'Auto', ariaLabel: 'System theme', icon: Monitor },
  { id: 'dark', label: 'Dark', ariaLabel: 'Dark theme', icon: Moon }
]);

export default function ThemeToggle({ theme, setTheme, compact = false, showLabels = false, className = '' }) {
  if (typeof setTheme !== 'function') return null;

  return (
    <div
      role="group"
      aria-label="Theme"
      data-theme-toggle="true"
      className={`inline-flex shrink-0 items-center gap-0.5 rounded-lg border border-slate-200/90 dark:border-slate-700 bg-slate-100/90 dark:bg-slate-800/90 p-0.5 ${className}`}
    >
      {THEME_OPTIONS.map(({ id, label, ariaLabel, icon }) => {
        const Icon = icon;
        const active = theme === id;
        return (
          <button
            key={id}
            type="button"
            aria-label={ariaLabel}
            aria-pressed={active}
            title={ariaLabel}
            data-theme-option={id}
            onClick={() => setTheme(id)}
            className={`inline-flex items-center justify-center gap-1 rounded-md font-semibold transition-colors motion-reduce:transition-none ${SHARED_CONTROL_TOKENS.focusRing} ${
              compact ? 'h-7 px-1.5 text-[11px]' : 'h-8 px-2 text-xs'
            } ${
              active
                ? 'bg-white dark:bg-slate-700 text-indigo-700 dark:text-indigo-200 shadow-xs'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Icon aria-hidden="true" className={compact ? 'h-3.5 w-3.5 shrink-0' : 'h-3.5 w-3.5 shrink-0'} />
            {showLabels && <span>{label}</span>}
          </button>
        );
      })}
    </div>
  );
}

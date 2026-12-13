import { useNavigationLayer } from '../../../../services/navigation/appNavigation.js';
import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ChevronDown, Check, Search } from 'lucide-react';
import { SHARED_CONTROL_TOKENS } from '../../presentation/sharedDesignTokens.js';

/**
 * B7 §5 Custom Accessible Two-Column Voice Dropdown:
 * - Left column: voice name
 * - Right column: concise status ONLY when disabled ("Ready" in green or "Batch N")
 * - Eligible options display cleanly with NO numeric coverage counts, progress bars, or technical strings
 * - Disabled options remain visible for clarity
 * - Full keyboard navigation (ArrowUp/ArrowDown/Home/End/Enter/Escape), outside-click close, focus restoration
 */
export default function CompactVoiceDropdown({
  label,
  value,
  options = [],
  placeholder = 'Choose a voice…',
  disabled = false,
  onChange,
  testId
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const searchRef = useRef(null);
  const listboxId = useId();

  const selectedOption = useMemo(
    () => options.find(opt => opt.id === value) || null,
    [options, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(opt => opt.label.toLowerCase().includes(q));
  }, [options, query]);

  const showSearch = options.length > 10;

  const toggleOpen = () => {
    setOpen(prev => {
      const next = !prev;
      if (next) {
        const idx = options.findIndex(opt => opt.id === value && !opt.disabled);
        const fallbackIdx = options.findIndex(opt => !opt.disabled);
        setActiveIndex(idx >= 0 ? idx : fallbackIdx);
        if (showSearch) {
          requestAnimationFrame(() => searchRef.current?.focus());
        }
      } else {
        setQuery('');
      }
      return next;
    });
  };

  const closeMenu = () => {
    setOpen(false);
    setQuery('');
  };

  useNavigationLayer(open, () => {
    closeMenu();
    triggerRef.current?.focus({ preventScroll: true });
  }, 'voice');

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = event => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        closeMenu();
      }
    };
    const handleEsc = event => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        closeMenu();
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handleOutside);
    // Keyboard focus can move to another channel without a pointer event.
    // Retire this listbox before its sibling can claim the voice layer.
    document.addEventListener('focusin', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('focusin', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const moveActive = delta => {
    if (!filtered.length) return;
    let next = activeIndex;
    for (let step = 0; step < filtered.length; step++) {
      next = (next + delta + filtered.length) % filtered.length;
      if (!filtered[next].disabled) {
        setActiveIndex(next);
        return;
      }
    }
  };

  const commitOption = opt => {
    if (!opt || opt.disabled) return;
    onChange?.(opt.id);
    closeMenu();
    triggerRef.current?.focus();
  };

  const handleKeyDown = event => {
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
        event.preventDefault();
        toggleOpen();
      }
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      moveActive(1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      moveActive(-1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      const firstIdx = filtered.findIndex(opt => !opt.disabled);
      if (firstIdx >= 0) setActiveIndex(firstIdx);
    } else if (event.key === 'End') {
      event.preventDefault();
      for (let i = filtered.length - 1; i >= 0; i--) {
        if (!filtered[i].disabled) { setActiveIndex(i); break; }
      }
    } else if (event.key === 'Enter' && activeIndex >= 0 && filtered[activeIndex]) {
      event.preventDefault();
      commitOption(filtered[activeIndex]);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      closeMenu();
      triggerRef.current?.focus();
    }
  };

  const renderStatusPill = opt => {
    if (!opt?.statusText) return null;
    if (opt.statusTone === 'ready') {
      return (
        <span className="shrink-0 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
          {opt.statusText}
        </span>
      );
    }
    if (opt.statusTone === 'batch') {
      return (
        <span className="shrink-0 text-[11px] font-semibold text-indigo-600 dark:text-indigo-300">
          {opt.statusText}
        </span>
      );
    }
    if (opt.statusTone === 'warn') {
      return (
        <span className="shrink-0 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
          {opt.statusText}
        </span>
      );
    }
    return <span className="shrink-0 text-[11px] text-slate-500 dark:text-slate-400">{opt.statusText}</span>;
  };

  return (
    <div ref={containerRef} className="relative w-full" onKeyDown={handleKeyDown}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={label}
        data-b7-voice-dropdown={testId || undefined}
        onClick={toggleOpen}
        className={`w-full min-h-10 rounded-lg border px-3 py-2 text-left text-xs font-semibold flex items-center justify-between gap-2 transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${
          selectedOption?.disabled
            ? 'border-amber-400 dark:border-amber-600 bg-amber-50/70 dark:bg-amber-950/30 text-slate-900 dark:text-slate-100'
            : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:border-indigo-400 dark:hover:border-indigo-500'
        } disabled:opacity-50`}
      >
        <span className="min-w-0 truncate">
          {selectedOption ? selectedOption.label : <span className="text-slate-400 dark:text-slate-500 font-normal">{placeholder}</span>}
        </span>
        <span className="flex items-center gap-2 shrink-0">
          {selectedOption?.statusText && renderStatusPill(selectedOption)}
          <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
        </span>
      </button>

      {open && (
        <div
          id={listboxId}
          role="listbox"
          aria-label={label}
          data-b7-voice-listbox={testId || undefined}
          className="absolute z-40 mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl overflow-hidden"
        >
          {showSearch && (
            <div className="p-2 border-b border-slate-100 dark:border-slate-800">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  ref={searchRef}
                  type="text"
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  placeholder="Search voices…"
                  aria-label="Search voices"
                  className="w-full min-h-8 pl-8 pr-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
          )}

          <div className="max-h-60 overflow-y-auto custom-scrollbar py-1">
            {filtered.length === 0 ? (
              <div className="px-3 py-2.5 text-xs text-slate-500 dark:text-slate-400">No matching voices.</div>
            ) : (
              filtered.map((opt, idx) => {
                const isSelected = opt.id === value;
                const isActive = idx === activeIndex;
                const showGroupHeader = Boolean(opt.groupLabel) && (idx === 0 || filtered[idx - 1]?.groupLabel !== opt.groupLabel);
                return (
                  <React.Fragment key={opt.id}>
                    {showGroupHeader && (
                      <div
                        role="presentation"
                        data-d2-voice-group={opt.groupLabel}
                        className={`px-3 pt-2 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 bg-slate-50/90 dark:bg-slate-800/80 ${
                          idx > 0 ? 'mt-1 border-t border-slate-100 dark:border-slate-800' : ''
                        }`}
                      >
                        {opt.groupLabel}
                      </div>
                    )}
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      aria-disabled={opt.disabled ? 'true' : 'false'}
                      data-b7-voice-option={opt.id}
                      data-b7-voice-status={opt.statusText || 'eligible'}
                      title={opt.title || opt.label}
                      disabled={opt.disabled}
                      onMouseEnter={() => { if (!opt.disabled) setActiveIndex(idx); }}
                      onClick={() => commitOption(opt)}
                      className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-3 transition-colors ${
                        opt.disabled
                          ? 'opacity-60 cursor-not-allowed bg-slate-50/70 dark:bg-slate-900/60 text-slate-500 dark:text-slate-400'
                          : isActive
                            ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-900 dark:text-indigo-100'
                            : 'text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                      }`}
                    >
                      <span className="min-w-0 flex items-center gap-1.5 truncate font-semibold">
                        {isSelected && <Check className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" aria-hidden="true" />}
                        <span className="truncate">{opt.label}</span>
                      </span>
                      {renderStatusPill(opt)}
                    </button>
                  </React.Fragment>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

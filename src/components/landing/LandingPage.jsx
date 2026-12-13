import React from 'react';
import {
  AlignLeft,
  ArrowRight,
  BookOpen,
  Brain,
  HardDrive,
  Languages,
  Table2,
  Volume2
} from 'lucide-react';
import { APP_VERSION_LABEL } from '../../constants/appMetadata';
import ProLingoLogo from '../common/ProLingoLogo.jsx';
import ThemeToggle from '../common/ThemeToggle.jsx';
import StartupPreferenceControl from '../common/StartupPreferenceControl.jsx';
import { SHARED_CONTROL_TOKENS } from '../text/presentation/sharedDesignTokens.js';

const CAPABILITIES = Object.freeze([
  { icon: HardDrive, title: 'Local-First Storage', detail: 'Browser IndexedDB & portable exports' },
  { icon: Volume2, title: 'AI Voices & Browser TTS', detail: 'Synchronized speech & recorded audio' },
  { icon: Languages, title: 'Bilingual EN ↔ ID', detail: 'Interlinear, notebook & contextual views' },
  { icon: Brain, title: 'Memory & Playback', detail: 'Adaptive drills, speed & sequence control' }
]);

export const LandingPage = ({ onStart, theme, setTheme }) => {
  const launch = (targetMode = 'table') => onStart?.(targetMode);

  return (
    <div
      data-landing-page="true"
      className="min-h-[100dvh] bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col transition-colors"
    >
      {/* Top Bar: Official Logo + Consistent Theme Control */}
      <header className="w-full border-b border-slate-200/80 dark:border-slate-800/80 bg-white/85 dark:bg-slate-900/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <ProLingoLogo className="h-8 w-8 rounded-lg shadow-xs" />
            <span className="text-base font-black tracking-tight text-slate-900 dark:text-white truncate">
              ProLingo
            </span>
            <span className="hidden sm:inline-flex items-center rounded-md border border-indigo-200/80 dark:border-indigo-800/80 bg-indigo-50/80 dark:bg-indigo-950/50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700 dark:text-indigo-300">
              {APP_VERSION_LABEL}
            </span>
          </div>
          <ThemeToggle theme={theme} setTheme={setTheme} compact showLabels={false} />
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-4 py-6 sm:px-6 sm:py-7">
        {/* Hero */}
        <section className="mx-auto max-w-2xl text-center space-y-2.5 mb-6">
          <p className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200/80 dark:border-indigo-800/80 bg-indigo-50/80 dark:bg-indigo-950/50 px-3 py-0.5 text-[11px] font-bold tracking-wide text-indigo-700 dark:text-indigo-300">
            <span>English ↔ Indonesian Language Studio</span>
          </p>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900 dark:text-white leading-[1.12]">
            Structured reading and vocabulary study, synchronized with audio.
          </h1>
          <p className="text-sm sm:text-[15px] text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl mx-auto">
            Choose an environment to start practicing. Your decks, bilingual books, and recordings stay private and portable inside your browser.
          </p>
        </section>

        {/* Primary Environments: Table & Book */}
        <section aria-label="Learning environments" className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
          {/* Table Environment */}
          <article
            data-landing-env="table"
            className="flex flex-col justify-between rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 sm:p-6 shadow-xs hover:border-sky-300 dark:hover:border-sky-700/80 transition-colors"
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-sky-200/90 dark:border-sky-800/80 bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300">
                    <Table2 aria-hidden="true" className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
                      Table
                    </h2>
                    <p className="text-xs font-semibold text-sky-700 dark:text-sky-300">
                      Vocabulary &amp; Sentence Study
                    </p>
                  </div>
                </div>
                <span className="shrink-0 rounded-full border border-emerald-200/90 dark:border-emerald-800/80 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                  Primary
                </span>
              </div>

              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                High-density bilingual vocabulary tables with multi-source CSV layers, Memory Mode recall drills, mastery tracking, and custom playback sequences.
              </p>

              <ul className="flex flex-wrap gap-1.5 pt-0.5">
                {['Multi-source CSV', 'Memory Drills', 'AI & Browser Voices'].map(tag => (
                  <li
                    key={tag}
                    className="rounded-md border border-slate-200/80 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-800/80 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300"
                  >
                    {tag}
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                data-landing-launch="table"
                onClick={() => launch('table')}
                className={`w-full min-h-11 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 text-sm font-bold inline-flex items-center justify-center gap-2 shadow-xs transition-colors ${SHARED_CONTROL_TOKENS.focusRing}`}
              >
                <span>Open Table</span>
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
          </article>

          {/* Book Environment */}
          <article
            data-landing-env="book"
            className="flex flex-col justify-between rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 sm:p-6 shadow-xs hover:border-indigo-300 dark:hover:border-indigo-700/80 transition-colors"
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-indigo-200/90 dark:border-indigo-800/80 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300">
                    <BookOpen aria-hidden="true" className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
                      Book
                    </h2>
                    <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                      Structured Bilingual Reading
                    </p>
                  </div>
                </div>
                <span className="shrink-0 rounded-full border border-indigo-200/90 dark:border-indigo-800/80 bg-indigo-50 dark:bg-indigo-950/50 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:text-indigo-300">
                  Primary
                </span>
              </div>

              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Bilingual Paragraph, Conversation, and Mixed Workspaces with Interlinear and Notebook reading modes, Split &amp; Full playback, and reusable voice Presets.
              </p>

              <ul className="flex flex-wrap gap-1.5 pt-0.5">
                {['Paragraph & Dialogue', 'Split & Full Audio', 'Full ZIP Backup'].map(tag => (
                  <li
                    key={tag}
                    className="rounded-md border border-slate-200/80 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-800/80 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300"
                  >
                    {tag}
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                data-landing-launch="book"
                onClick={() => launch('text')}
                className={`w-full min-h-11 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 text-sm font-bold inline-flex items-center justify-center gap-2 shadow-xs transition-colors ${SHARED_CONTROL_TOKENS.focusRing}`}
              >
                <span>Open Book</span>
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
          </article>
        </section>

        {/* Secondary Environment: Legacy (Coming Soon) */}
        <section
          aria-label="Legacy environment status"
          data-landing-env="legacy"
          className="mb-4 rounded-2xl border border-dashed border-slate-300/90 dark:border-slate-700/80 bg-white/70 dark:bg-slate-900/50 px-4 py-3 sm:px-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
        >
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
              <AlignLeft aria-hidden="true" className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100">Legacy</h2>
                <span className="rounded-full border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                  Coming soon
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 leading-snug">
                Reserved for the earlier line-based pronunciation workflow. Existing Legacy archives remain safely preserved.
              </p>
            </div>
          </div>
          <button
            type="button"
            data-landing-launch="legacy"
            onClick={() => launch('legacy')}
            className={`shrink-0 self-start sm:self-center min-h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600 hover:text-slate-900 dark:hover:text-white transition-colors ${SHARED_CONTROL_TOKENS.focusRing}`}
          >
            View status
          </button>
        </section>

        {/* Provider-Neutral Capability Summary */}
        <section aria-label="Core capabilities" className="grid grid-cols-2 md:grid-cols-4 gap-2.5 mb-4">
          {CAPABILITIES.map(({ icon, title, detail }) => {
            const Icon = icon;
            return (
              <div
                key={title}
                className="rounded-xl border border-slate-200/80 dark:border-slate-800/90 bg-white/80 dark:bg-slate-900/60 px-3 py-2.5 space-y-1"
              >
                <div className="flex items-center gap-1.5 text-indigo-600 dark:text-indigo-400">
                  <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">{title}</span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">{detail}</p>
              </div>
            );
          })}
        </section>

        {/* Startup Preferences Footer */}
        <section
          aria-label="Startup preferences"
          className="rounded-2xl border border-slate-200/85 dark:border-slate-800 bg-white/90 dark:bg-slate-900/80 px-4 py-3.5 sm:px-5"
        >
          <StartupPreferenceControl />
        </section>
      </main>
    </div>
  );
};

export default LandingPage;

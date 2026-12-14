import React from 'react';
import { ArrowRight, BookOpen, Table2 } from 'lucide-react';
import { APP_VERSION_LABEL } from '../../constants/appMetadata';
import ProLingoLogo from '../common/ProLingoLogo.jsx';
import ThemeToggle from '../common/ThemeToggle.jsx';
import { SHARED_CONTROL_TOKENS } from '../text/presentation/sharedDesignTokens.js';

export const LandingPage = ({ onStart, theme, setTheme }) => {
  const launch = (targetMode = 'table') => onStart?.(targetMode);

  return (
    <div
      data-landing-page="true"
      className="min-h-[100dvh] bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col justify-center px-4 py-8 sm:px-6 sm:py-12"
    >
      <main className="mx-auto w-full max-w-xl flex flex-col items-center gap-7 sm:gap-8">
        {/* Centered Studio Identity */}
        <section className="flex flex-col items-center text-center gap-3.5">
          <ProLingoLogo className="h-16 w-16 sm:h-[72px] sm:w-[72px] rounded-2xl shadow-sm" />

          <div className="space-y-1">
            <div className="inline-flex items-baseline justify-center gap-2">
              <h1 className="text-4xl sm:text-5xl font-black tracking-tight text-slate-900 dark:text-white">
                ProLingo
              </h1>
              <span className="rounded-md border border-indigo-200/90 dark:border-indigo-800/80 bg-indigo-50/90 dark:bg-indigo-950/50 px-1.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                {APP_VERSION_LABEL}
              </span>
            </div>
            <p className="text-base sm:text-lg font-semibold text-slate-700 dark:text-slate-200">
              Learn a word. Hear it in context.
            </p>
          </div>

          {/* Static Bilingual Example */}
          <div className="inline-flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 rounded-xl border border-slate-200/85 dark:border-slate-800 bg-white/85 dark:bg-slate-900/75 px-3.5 py-2 text-xs sm:text-sm">
            <span className="font-medium text-blue-700 dark:text-blue-300">
              I read every morning.
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">&middot;</span>
            <span lang="id" className="font-medium text-violet-700 dark:text-violet-300">
              Saya membaca setiap pagi.
            </span>
          </div>
        </section>

        {/* Primary Environment Choices */}
        <section aria-label="Application environments" className="w-full space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <article data-landing-env="table" className="flex">
              <button
                type="button"
                data-landing-launch="table"
                onClick={() => launch('table')}
                className={`group flex w-full flex-col justify-between gap-4 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 text-left shadow-xs hover:border-sky-300 dark:hover:border-sky-700/80 hover:bg-sky-50/25 dark:hover:bg-sky-950/20 transition-colors ${SHARED_CONTROL_TOKENS.focusRing}`}
              >
                <div className="space-y-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-200/90 dark:border-sky-800/80 bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300">
                    <Table2 aria-hidden="true" className="h-5 w-5" />
                  </div>
                  <div className="space-y-1">
                    <h2 className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
                      Table
                    </h2>
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      Practice vocabulary decks, example sentences, recall drills and synced audio.
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-700 dark:text-sky-300 group-hover:translate-x-0.5 transition-transform motion-reduce:transition-none">
                  <span>Open Table</span>
                  <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                </span>
              </button>
            </article>

            <article data-landing-env="book" className="flex">
              <button
                type="button"
                data-landing-launch="book"
                onClick={() => launch('text')}
                className={`group flex w-full flex-col justify-between gap-4 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 text-left shadow-xs hover:border-indigo-300 dark:hover:border-indigo-700/80 hover:bg-indigo-50/25 dark:hover:bg-indigo-950/20 transition-colors ${SHARED_CONTROL_TOKENS.focusRing}`}
              >
                <div className="space-y-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-indigo-200/90 dark:border-indigo-800/80 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300">
                    <BookOpen aria-hidden="true" className="h-5 w-5" />
                  </div>
                  <div className="space-y-1">
                    <h2 className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
                      Book
                    </h2>
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      Read and listen to bilingual paragraphs and dialogues with adaptive views.
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-700 dark:text-indigo-300 group-hover:translate-x-0.5 transition-transform motion-reduce:transition-none">
                  <span>Open Book</span>
                  <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                </span>
              </button>
            </article>
          </div>

          {/* Secondary Legacy Status */}
          <div
            data-landing-env="legacy"
            className="flex items-center justify-center gap-2 pt-0.5 text-xs text-slate-500 dark:text-slate-400"
          >
            <span>Legacy &middot; Coming soon</span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">|</span>
            <button
              type="button"
              data-landing-launch="legacy"
              onClick={() => launch('legacy')}
              className={`min-h-8 rounded-md px-1.5 font-semibold text-slate-700 dark:text-slate-300 hover:text-indigo-700 dark:hover:text-indigo-300 underline underline-offset-4 transition-colors ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              View status
            </button>
          </div>
        </section>

        {/* Balanced Theme Control & Quiet Privacy Note */}
        <footer className="flex flex-col items-center gap-3 text-center">
          <ThemeToggle theme={theme} setTheme={setTheme} showLabels />
          <p className="max-w-md text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            English &harr; Indonesian &middot; Decks and books stay in this browser. Configure startup in Settings.
          </p>
        </footer>
      </main>
    </div>
  );
};

export default LandingPage;

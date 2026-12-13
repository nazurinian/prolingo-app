import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlignLeft,
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Table2
} from 'lucide-react';
import { APP_VERSION_LABEL } from '../../constants/appMetadata';
import ProLingoLogo from '../common/ProLingoLogo.jsx';
import ThemeToggle from '../common/ThemeToggle.jsx';
import { SHARED_CONTROL_TOKENS } from '../text/presentation/sharedDesignTokens.js';

const ENV_CAROUSEL_SLIDES = Object.freeze([
  {
    id: 'table',
    env: 'Table',
    badge: 'Vocabulary & Drills',
    tone: 'sky',
    icon: Table2,
    headline: 'High-density bilingual tables built for rapid vocabulary practice',
    summary: 'Study words and example sentences with multi-source CSV layers, Memory Mode recall drills, mastery progress, and synchronized EN ↔ ID playback.',
    highlights: ['Multi-source CSV & Study Queue', 'Memory Mode & Mastery tracking', 'Local Audio Folder, ZIP & TTS']
  },
  {
    id: 'book',
    env: 'Book',
    badge: 'Structured Reading',
    tone: 'indigo',
    icon: BookOpen,
    headline: 'Adaptive bilingual reading across Paragraphs, Dialogues, and Mixed Books',
    summary: 'Read in Full, Card, Focus, or Segment views with Separated, Interlinear, Notebook, or Contextual styles paired with Split or Full-Unit/Card audio.',
    highlights: ['5 Split & Full playback levels', 'Reusable multi-voice Presets', 'Verified ZIP Backup & Restore']
  },
  {
    id: 'legacy',
    env: 'Legacy',
    badge: 'Coming Soon',
    tone: 'slate',
    icon: AlignLeft,
    headline: 'Dedicated home for the earlier line-based pronunciation workflow',
    summary: 'Reserved for future return without disrupting Table or Book. Any earlier Legacy browser data remains preserved safely in place.',
    highlights: ['Existing Legacy archives preserved', 'Isolated from Book V2 storage', 'Read-only status view available']
  }
]);

const AUTO_ADVANCE_MS = 6500;

const TONE_STYLES = Object.freeze({
  sky: {
    iconBox: 'border-sky-200/90 dark:border-sky-800/80 bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300',
    badge: 'border-sky-200/90 dark:border-sky-800/80 bg-sky-50/90 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300',
    dotActive: 'bg-sky-600 dark:bg-sky-400 w-5'
  },
  indigo: {
    iconBox: 'border-indigo-200/90 dark:border-indigo-800/80 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300',
    badge: 'border-indigo-200/90 dark:border-indigo-800/80 bg-indigo-50/90 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300',
    dotActive: 'bg-indigo-600 dark:bg-indigo-400 w-5'
  },
  slate: {
    iconBox: 'border-slate-200/90 dark:border-slate-700/80 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300',
    badge: 'border-slate-200/90 dark:border-slate-700/80 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300',
    dotActive: 'bg-slate-600 dark:bg-slate-300 w-5'
  }
});

const prefersReducedMotion = () => (
  typeof window !== 'undefined'
  && typeof window.matchMedia === 'function'
  && window.matchMedia('(prefers-reduced-motion: reduce)').matches
);

export const LandingPage = ({ onStart, theme, setTheme }) => {
  const launch = (targetMode = 'table') => onStart?.(targetMode);
  const [activeSlide, setActiveSlide] = useState(0);
  const [userPaused, setUserPaused] = useState(() => prefersReducedMotion());
  const [hoverOrFocusPaused, setHoverOrFocusPaused] = useState(false);
  const touchStartXRef = useRef(null);

  const slideCount = ENV_CAROUSEL_SLIDES.length;
  const goToSlide = useCallback((nextIndex, { pauseAuto = false } = {}) => {
    setActiveSlide(((nextIndex % slideCount) + slideCount) % slideCount);
    if (pauseAuto) setUserPaused(true);
  }, [slideCount]);

  useEffect(() => {
    if (userPaused || hoverOrFocusPaused || prefersReducedMotion()) return undefined;
    const timer = window.setInterval(() => {
      setActiveSlide(prev => (prev + 1) % slideCount);
    }, AUTO_ADVANCE_MS);
    return () => window.clearInterval(timer);
  }, [userPaused, hoverOrFocusPaused, slideCount]);

  const handleTouchStart = (event) => {
    touchStartXRef.current = event.touches?.[0]?.clientX ?? null;
  };

  const handleTouchEnd = (event) => {
    const startX = touchStartXRef.current;
    touchStartXRef.current = null;
    const endX = event.changedTouches?.[0]?.clientX;
    if (startX === null || endX === undefined) return;
    const delta = endX - startX;
    if (Math.abs(delta) < 36) return;
    goToSlide(activeSlide + (delta < 0 ? 1 : -1), { pauseAuto: true });
  };

  const handleCarouselKeyDown = (event) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      goToSlide(activeSlide + 1, { pauseAuto: true });
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      goToSlide(activeSlide - 1, { pauseAuto: true });
    }
  };

  const slide = ENV_CAROUSEL_SLIDES[activeSlide];
  const slideTone = TONE_STYLES[slide.tone] || TONE_STYLES.indigo;
  const SlideIcon = slide.icon;

  return (
    <div
      data-landing-page="true"
      className="min-h-[100dvh] bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col transition-colors"
    >
      {/* Top Bar: Official Logo + Version + Consistent Theme Control */}
      <header className="w-full border-b border-slate-200/80 dark:border-slate-800/80 bg-white/85 dark:bg-slate-900/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <ProLingoLogo className="h-8 w-8 rounded-lg shadow-xs shrink-0" />
            <span className="text-base font-black tracking-tight text-slate-900 dark:text-white truncate">
              ProLingo
            </span>
            <span className="inline-flex items-center rounded-md border border-indigo-200/80 dark:border-indigo-800/80 bg-indigo-50/80 dark:bg-indigo-950/50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700 dark:text-indigo-300 shrink-0">
              {APP_VERSION_LABEL}
            </span>
          </div>
          <ThemeToggle theme={theme} setTheme={setTheme} compact showLabels={false} />
        </div>
      </header>

      {/* Application Home Main */}
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center px-4 py-6 sm:px-6 sm:py-8 gap-5">
        {/* Compact Identity Header */}
        <section className="mx-auto max-w-2xl text-center space-y-2">
          <p className="inline-flex items-center rounded-full border border-indigo-200/80 dark:border-indigo-800/80 bg-indigo-50/80 dark:bg-indigo-950/50 px-3 py-0.5 text-[11px] font-bold tracking-wide text-indigo-700 dark:text-indigo-300">
            English ↔ Indonesian Learning Studio
          </p>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white leading-tight">
            Choose your study environment
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl mx-auto">
            Local-first vocabulary tables and bilingual reading with synchronized audio. Your decks and books stay in browser storage; online voice synthesis sends selected text only when requested.
          </p>
        </section>

        {/* Three Environment Launchers: Table, Book, Legacy */}
        <section aria-label="Application environments" className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <article
            data-landing-env="table"
            className="flex flex-col justify-between rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-4 sm:p-5 shadow-xs hover:border-sky-300 dark:hover:border-sky-700/80 transition-colors"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-sky-200/90 dark:border-sky-800/80 bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300">
                  <Table2 aria-hidden="true" className="h-5 w-5" />
                </div>
                <span className="rounded-full border border-sky-200/80 dark:border-sky-800/80 bg-sky-50/80 dark:bg-sky-950/50 px-2 py-0.5 text-[10px] font-bold text-sky-700 dark:text-sky-300">
                  Primary
                </span>
              </div>
              <div>
                <h2 className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
                  Table
                </h2>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Compact vocabulary decks, memory drills, and audio sequences.
                </p>
              </div>
            </div>
            <button
              type="button"
              data-landing-launch="table"
              onClick={() => launch('table')}
              className={`mt-4 w-full min-h-10 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-2 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 shadow-xs transition-colors ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              <span>Open Table</span>
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </button>
          </article>

          <article
            data-landing-env="book"
            className="flex flex-col justify-between rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-4 sm:p-5 shadow-xs hover:border-indigo-300 dark:hover:border-indigo-700/80 transition-colors"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-indigo-200/90 dark:border-indigo-800/80 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300">
                  <BookOpen aria-hidden="true" className="h-5 w-5" />
                </div>
                <span className="rounded-full border border-indigo-200/80 dark:border-indigo-800/80 bg-indigo-50/80 dark:bg-indigo-950/50 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:text-indigo-300">
                  Primary
                </span>
              </div>
              <div>
                <h2 className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
                  Book
                </h2>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Structured bilingual paragraphs, dialogues, and adaptive reading.
                </p>
              </div>
            </div>
            <button
              type="button"
              data-landing-launch="book"
              onClick={() => launch('text')}
              className={`mt-4 w-full min-h-10 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-2 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 shadow-xs transition-colors ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              <span>Open Book</span>
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </button>
          </article>

          <article
            data-landing-env="legacy"
            className="flex flex-col justify-between rounded-2xl border border-dashed border-slate-300/90 dark:border-slate-700/80 bg-white/75 dark:bg-slate-900/55 p-4 sm:p-5 transition-colors"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                  <AlignLeft aria-hidden="true" className="h-5 w-5" />
                </div>
                <span className="rounded-full border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:text-slate-300">
                  Coming soon
                </span>
              </div>
              <div>
                <h2 className="text-base font-extrabold tracking-tight text-slate-800 dark:text-slate-100">
                  Legacy
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Earlier line-based workflow. Saved Legacy archives stay intact.
                </p>
              </div>
            </div>
            <button
              type="button"
              data-landing-launch="legacy"
              onClick={() => launch('legacy')}
              className={`mt-4 w-full min-h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 hover:border-slate-300 dark:hover:border-slate-600 text-slate-700 dark:text-slate-200 px-3.5 py-2 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              <span>View status</span>
            </button>
          </article>
        </section>

        {/* Environment Overview Carousel (Auto + Manual, Zero Layout Shift) */}
        <section
          aria-roledescription="carousel"
          aria-label="Environment overview"
          data-landing-carousel="true"
          data-landing-carousel-slide={slide.id}
          onMouseEnter={() => setHoverOrFocusPaused(true)}
          onMouseLeave={() => setHoverOrFocusPaused(false)}
          onFocusCapture={() => setHoverOrFocusPaused(true)}
          onBlurCapture={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) {
              setHoverOrFocusPaused(false);
            }
          }}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onKeyDown={handleCarouselKeyDown}
          className="rounded-2xl border border-slate-200/85 dark:border-slate-800 bg-white/90 dark:bg-slate-900/80 p-4 sm:p-5 shadow-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800/90">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Environment overview
              </span>
              <span className="text-[11px] tabular-nums text-slate-400 dark:text-slate-500">
                {activeSlide + 1} / {slideCount}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label={userPaused ? 'Resume overview rotation' : 'Pause overview rotation'}
                title={userPaused ? 'Resume auto-advance' : 'Pause auto-advance'}
                onClick={() => setUserPaused(prev => !prev)}
                className={`h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:border-indigo-300 dark:hover:border-indigo-700 inline-flex items-center justify-center transition-colors ${SHARED_CONTROL_TOKENS.focusRing}`}
              >
                {userPaused ? <Play aria-hidden="true" className="h-3.5 w-3.5" /> : <Pause aria-hidden="true" className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                data-landing-carousel-prev="true"
                aria-label="Previous environment overview"
                onClick={() => goToSlide(activeSlide - 1, { pauseAuto: true })}
                className={`h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:border-indigo-300 dark:hover:border-indigo-700 inline-flex items-center justify-center transition-colors ${SHARED_CONTROL_TOKENS.focusRing}`}
              >
                <ChevronLeft aria-hidden="true" className="h-4 w-4" />
              </button>
              <button
                type="button"
                data-landing-carousel-next="true"
                aria-label="Next environment overview"
                onClick={() => goToSlide(activeSlide + 1, { pauseAuto: true })}
                className={`h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:border-indigo-300 dark:hover:border-indigo-700 inline-flex items-center justify-center transition-colors ${SHARED_CONTROL_TOKENS.focusRing}`}
              >
                <ChevronRight aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Stable-height slide body prevents layout shift across transitions */}
          <div className="pt-3.5 min-h-[144px] sm:min-h-[118px] flex flex-col justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${slideTone.iconBox}`}>
                <SlideIcon aria-hidden="true" className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-slate-900 dark:text-white">{slide.env}</span>
                  <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${slideTone.badge}`}>
                    {slide.badge}
                  </span>
                </div>
                <p className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 leading-snug">
                  {slide.headline}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {slide.summary}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <ul className="flex flex-wrap gap-1.5">
                {slide.highlights.map(item => (
                  <li
                    key={item}
                    className="rounded-md border border-slate-200/80 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-800/75 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300"
                  >
                    {item}
                  </li>
                ))}
              </ul>

              <div role="tablist" aria-label="Choose environment slide" className="flex items-center gap-1.5 shrink-0">
                {ENV_CAROUSEL_SLIDES.map((item, idx) => {
                  const selected = idx === activeSlide;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      aria-label={`Show ${item.env} overview`}
                      data-landing-carousel-dot={item.id}
                      onClick={() => goToSlide(idx, { pauseAuto: true })}
                      className={`h-2 rounded-full transition-all ${SHARED_CONTROL_TOKENS.focusRing} ${
                        selected
                          ? slideTone.dotActive
                          : 'w-2 bg-slate-300 dark:bg-slate-700 hover:bg-slate-400 dark:hover:bg-slate-600'
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Compact Application Footer */}
        <footer className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-slate-500 dark:text-slate-400">
          <span>ProLingo {APP_VERSION_LABEL} · Local-first English ↔ Indonesian study studio</span>
          <span>Change default startup view anytime in Table or Book System Settings</span>
        </footer>
      </main>
    </div>
  );
};

export default LandingPage;

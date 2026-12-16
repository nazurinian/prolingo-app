import React, { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import BookReadingControls from './book/audioControlCenter/BookReadingControls.jsx';
import { normalizeBookReading } from '../../domain/text/bookReadingPreferencesDomain.js';
import { BOOK_TIMING_DEFAULTS, normalizeBookInteraction } from '../../domain/text/bookPlaybackDomain.js';
import { bookHeadingBoundarySteps } from '../../domain/text/bookQaHeadingAudioDomain.js';
import { projectBookHeadings, resolveBookHeadingRead } from '../../domain/text/textBookHeadingDomain.js';
import { DEFAULT_TEXT_STRUCTURED_PREFERENCES, resolveStructuredTextPlaybackChannelOrder } from '../../domain/text/textStructuredPlaybackPreferenceDomain.js';
import { SHARED_CONTROL_TOKENS, SHARED_SURFACE_TOKENS } from './presentation/sharedDesignTokens.js';

const delayLabels = {
  channelDelayMs: 'Channel Delay', segmentDelayMs: 'Sentence Delay', unitDelayMs: 'Section / Turn Delay',
  cardDelayMs: 'Card Delay', mainTitleDelayMs: 'Main Title Delay', headingDelayMs: 'Card Heading Delay', repeatDelayMs: 'Repeat Delay'
};
const sequences = [['text-only', 'EN only'], ['meaning-only', 'ID only'], ['text-meaning', 'EN → ID'], ['meaning-text', 'ID → EN']];
const repeats = [['once', 'Once'], ['twice', '2×'], ['custom', 'Custom'], ['loop', 'Loop']];
const delays = Array.from({ length: 101 }, (_, index) => [index * 50, `${index * 50} ms`]);
const passes = Array.from({ length: 20 }, (_, index) => [index + 1, `${index + 1}×`]);

const FIELDSET_CLASS = 'min-w-0 h-full rounded-xl border border-slate-200/85 dark:border-slate-700/85 bg-white dark:bg-slate-900/75 px-3 pb-3 pt-1.5 text-slate-800 dark:text-slate-100';
const LEGEND_CLASS = 'px-1.5 text-xs font-bold text-slate-800 dark:text-slate-100';
const CONTROL_CLASS = `mt-1 min-h-9 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 [color-scheme:light] dark:[color-scheme:dark] disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`;
const RESET_BUTTON_CLASS = `min-h-9 rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed ${SHARED_CONTROL_TOKENS.secondaryButton} ${SHARED_CONTROL_TOKENS.focusRing}`;
const DETAILS_CLASS = 'group rounded-xl border border-slate-200/90 dark:border-slate-700/90 bg-slate-50/60 dark:bg-slate-900/50';
const SUMMARY_CLASS = `flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2.5 text-xs font-bold text-slate-800 dark:text-slate-100 select-none ${SHARED_CONTROL_TOKENS.focusRing} rounded-xl`;
const DISCLOSURE_FOOTER_CLASS = 'flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 dark:border-slate-800 pt-2.5';

const readerInteractionOptions = [
  ['tap', 'Tap to Play', 'Play when you activate a Sentence in the Reader.'],
  ['continueFromHere', 'Continue From Here', 'Use the From Here sequence and boundary when starting from a Sentence.'],
  ['follow', 'Follow Playback', 'Move the Reader to the audio that is playing.']
];

export function BookReaderInteractionControls({ settings, onChange, detailed = false }) {
  return <div className={detailed ? 'grid gap-1.5 sm:grid-cols-3' : 'flex flex-wrap items-center gap-1.5'}>
    {readerInteractionOptions.map(([key, label, help]) => (
      <label key={key} title={help} className={`min-w-0 cursor-pointer rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors ${
        detailed ? 'block' : 'inline-flex items-center min-h-8 sm:min-h-7'
      } ${settings[key]
        ? 'border-indigo-300 bg-indigo-50/90 text-indigo-800 dark:border-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-200'
        : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:border-indigo-700'}`}>
        <span className="flex items-center gap-1.5">
          <input type="checkbox" checked={Boolean(settings[key])} disabled={settings.reading && (key === 'continueFromHere'
            ? !settings.reading.sentence : key === 'tap' && (!settings.reading.unit
              || settings.reading.lookupOnly))}
            className={`shrink-0 accent-indigo-600 dark:accent-indigo-400 [color-scheme:light] dark:[color-scheme:dark] ${SHARED_CONTROL_TOKENS.focusRing}`}
            onChange={event => onChange({ [key]: event.target.checked })} aria-label={label} />
          <span>{label}</span>
        </span>
        {detailed && <span className="mt-1 block font-normal text-slate-600 dark:text-slate-300">{help}</span>}
      </label>
    ))}
  </div>;
}

function Choice({ label, value, items, onChange }) {
  return (
    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
      {label}
      <select className={CONTROL_CLASS} value={value} onChange={event => onChange(event.target.value)}>
        {items.map(([id, title]) => <option key={id} value={id}>{title}</option>)}
      </select>
    </label>
  );
}

const defaults = normalizeBookInteraction();
const preferenceDefaults = DEFAULT_TEXT_STRUCTURED_PREFERENCES;

function Profile({ label, trigger, sequence, repeat, count, onChange, useGlobalLanguage }) {
  return (
    <fieldset className={FIELDSET_CLASS}>
      <legend className={LEGEND_CLASS}>{label}</legend>
      <div className="flex h-full flex-col justify-between gap-2.5 pt-0.5">
        <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">{trigger}</p>
        <div className="space-y-2">
          {!useGlobalLanguage && <Choice label="Channel sequence" value={sequence} items={[['inherit-global', 'Follow Global'], ...sequences]}
            onChange={value => onChange({ sequence: value })} />}
          <Choice label="Repeat" value={repeat} items={repeats} onChange={value => onChange({ repeat: value })} />
          {repeat === 'custom' && <Choice label="Passes" value={count} items={passes} onChange={value => onChange({ count: value })} />}
        </div>
      </div>
    </fieldset>
  );
}

function HeadingPlaybackSettings({ workspace, labels, session, channelMode, onPlay, readLocked }) {
  const [targetId, setTargetId] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const read = resolveBookHeadingRead(workspace);
  const { cards } = projectBookHeadings(workspace);
  const targets = Object.entries(cards).filter(([, heading]) => heading.en || heading.id);
  const target = targets.some(([id]) => id === targetId) ? workspace.blocks.find(block => block.id === targetId) : null;
  const playbackModes = [
    ['text-only', 'Play EN'], ['meaning-only', 'Play ID'], [channelMode, 'Play saved language order']
  ];

  const changeRead = async (key, checked) => {
    setPending(true);
    setError('');
    try {
      const result = await session.dispatch({
        type: 'document.update',
        payload: { id: workspace.id, headingRead: { workspaceUid: workspace.uid, key, read: checked } }
      });
      if (!result.ok) setError(result.error.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  };

  return (
    <fieldset className={`${FIELDSET_CLASS} space-y-2.5`} data-book-heading-playback>
      <legend className={LEGEND_CLASS}>Title and Heading playback</legend>
      {readLocked && <p className="text-[11px] text-amber-700 dark:text-amber-300">Stop playback to change what the Book reads automatically.</p>}
      <div className="flex flex-wrap gap-1.5">
        {labels.map(([key, label]) => (
          <label
            key={key}
            className={`inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-lg border border-transparent px-2.5 text-xs font-semibold has-disabled:cursor-default has-disabled:opacity-50 ${
              read[key] ? SHARED_CONTROL_TOKENS.segmentActiveNeutral : SHARED_CONTROL_TOKENS.segmentInactive
            }`}
          >
            <input
              type="checkbox"
              checked={read[key]}
              disabled={pending || readLocked}
              className={`accent-indigo-600 dark:accent-indigo-400 [color-scheme:light] dark:[color-scheme:dark] ${SHARED_CONTROL_TOKENS.focusRing}`}
              onChange={event => { void changeRead(key, event.target.checked); }}
            />
            Read {label}
          </label>
        ))}
      </div>
      {error && <p role="alert" className="text-xs font-semibold text-red-700 dark:text-red-300">{error}</p>}
      <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_auto] gap-2 items-end pt-1">
        <Choice label="Audio target" value={target?.id || ''} onChange={setTargetId}
          items={[['', 'Main Title'], ...targets.map(([id, heading]) => [id, heading.en || heading.fallback])]} />
        <div className="flex flex-wrap gap-1.5">
          {playbackModes.map(([mode, label]) => (
            <button
              key={label}
              type="button"
              disabled={!bookHeadingBoundarySteps(workspace, target, resolveStructuredTextPlaybackChannelOrder(mode), { explicit: true }).length}
              className={`min-h-9 rounded-lg px-2.5 text-xs font-semibold disabled:opacity-40 ${SHARED_CONTROL_TOKENS.secondaryButton} ${SHARED_CONTROL_TOKENS.focusRing}`}
              onClick={() => onPlay(target?.id, mode)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </fieldset>
  );
}

export default function BookPlaybackSettings({
  settings, preferences, timing, onSettings, onPreferences, onTiming,
  workspace, headingLabels, headingSession, onPlayHeading, disabled, headingReadLocked
}) {
  const delayDirty = Object.keys(delayLabels).some(key => timing[key] !== BOOK_TIMING_DEFAULTS[key]);
  const manualProfileKeys = [
    'manualSegmentPlaybackChannelMode', 'manualSegmentRepeatMode', 'manualSegmentRepeatCount',
    'manualCardPlaybackChannelMode', 'manualCardRepeatMode', 'manualCardRepeatCount'
  ];
  const profileKeys = [
    'playbackChannelMode', 'playbackOrderMode', 'repeatMode', 'playbackRepresentationMode', 'resumeMode',
    ...manualProfileKeys
  ];
  const perActionDirty = manualProfileKeys.some(key => preferences[key] !== preferenceDefaults[key])
    || ['unit', 'from'].some(group => Object.keys(defaults[group]).some(key => settings[group][key] !== defaults[group][key]));
  const readingDefaults = normalizeBookReading();
  const playbackKeys = ['playback', 'representation', 'splitLevel', 'fullLevel'];
  const profileDirty = profileKeys.some(key => preferences[key] !== preferenceDefaults[key])
    || preferences.bookReading && playbackKeys.some(key => preferences.bookReading[key] !== readingDefaults[key])
    || settings.globalCustom || settings.globalCount !== defaults.globalCount || settings.boundary !== defaults.boundary
    || perActionDirty;
  const resetProfiles = () => {
    const patch = Object.fromEntries(profileKeys.map(key => [key, preferenceDefaults[key]]));
    if (preferences.bookReading) patch.bookReading = Object.fromEntries(playbackKeys.map(key => [key, readingDefaults[key]]));
    onPreferences(patch);
    onSettings({ globalCustom: false, globalCount: defaults.globalCount, boundary: defaults.boundary, unit: defaults.unit, from: defaults.from });
  };
  const updateProfile = (group, patch) => onSettings({ [group]: { ...settings[group], ...patch } });
  const updateManual = (kind, patch) => {
    const prefix = kind === 'Segment' ? 'manualSegment' : 'manualCard';
    onPreferences(Object.fromEntries(Object.entries(patch).map(([key, value]) => [
      prefix + ({ sequence: 'PlaybackChannelMode', repeat: 'RepeatMode', count: 'RepeatCount' })[key], value
    ])));
  };
  return (
    <fieldset disabled={disabled} className="min-w-0 space-y-3.5 text-sm text-slate-800 dark:text-slate-100" data-book-playback-settings>
      <p className="text-xs text-slate-600 dark:text-slate-400">
        These settings apply to the next Book playback start. Pause and Resume keep the current session.
      </p>

      {preferences.bookReading && <fieldset className={`${FIELDSET_CLASS} space-y-2.5`}>
        <legend className={LEGEND_CLASS}>Language and reading</legend>
        <BookReadingControls settings={preferences.bookReading} update={onPreferences} />
      </fieldset>}

      {/* Everyday Playback Defaults */}
      <div className="grid gap-3 sm:grid-cols-2 items-stretch">
        <fieldset className={FIELDSET_CLASS}>
          <legend className={LEGEND_CLASS}>Global Play All</legend>
          <div className="flex h-full flex-col justify-between gap-2.5 pt-0.5">
            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              Play All starts a fresh Workspace session. Idle Player Play uses a selected target or Ready session first.
            </p>
            <div className="space-y-2">
              {!preferences.bookReading && <Choice label="Global sequence" value={preferences.playbackChannelMode} items={sequences} onChange={playbackChannelMode => onPreferences({ playbackChannelMode })} />}
              <Choice label="Global order" value={preferences.playbackOrderMode} items={[['sequential', 'Authored'], ['shuffle', 'Shuffle Cards']]}
                onChange={playbackOrderMode => onPreferences({ playbackOrderMode })} />
              <Choice label="Global repeat" value={settings.globalCustom ? 'custom' : preferences.repeatMode} items={repeats}
                onChange={repeat => {
                  onSettings({ globalCustom: repeat === 'custom' });
                  if (repeat !== 'custom') onPreferences({ repeatMode: repeat });
                }} />
              {settings.globalCustom && <Choice label="Global passes" value={settings.globalCount} items={passes}
                onChange={globalCount => onSettings({ globalCount })} />}
            </div>
          </div>
        </fieldset>

        <fieldset className={FIELDSET_CLASS}>
          <legend className={LEGEND_CLASS}>Audio, boundary and resume</legend>
          <div className="flex h-full flex-col justify-between gap-2.5 pt-0.5">
            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              Choose how Play resumes after Stop and where From Here stops.
            </p>
            <div className="space-y-2">
              {!preferences.bookReading && <Choice label="Requested audio representation" value={preferences.playbackRepresentationMode} items={[['split', 'Split Sentences'], ['full', 'Full Card']]}
                onChange={playbackRepresentationMode => onPreferences({ playbackRepresentationMode })} />}
              <Choice label="Play after Stop" value={preferences.resumeMode} items={[['restart', 'Restart session start'], ['continue', 'Continue last step']]}
                onChange={resumeMode => onPreferences({ resumeMode })} />
              <Choice label="From Here boundary" value={settings.boundary} items={[['unit', 'Section / Turn'], ['card', 'Card'], ['document', 'Workspace']]}
                onChange={boundary => onSettings({ boundary })} />
            </div>
          </div>
        </fieldset>
      </div>

      <fieldset className={`${FIELDSET_CLASS} space-y-2.5`}>
        <legend className={LEGEND_CLASS}>Reader interaction</legend>
        <BookReaderInteractionControls settings={settings} onChange={onSettings} detailed />
      </fieldset>

      {workspace && headingSession && onPlayHeading && (
        <HeadingPlaybackSettings
          key={workspace.uid}
          workspace={workspace}
          labels={headingLabels}
          session={headingSession}
          channelMode={preferences.playbackChannelMode}
          onPlay={onPlayHeading}
          readLocked={headingReadLocked}
        />
      )}

      {/* Progressive Disclosure: Per-Action Playback Profiles */}
      <details className={DETAILS_CLASS} data-book-advanced-profiles>
        <summary className={SUMMARY_CLASS}>
          <span className="inline-flex items-center gap-1.5">
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 transition-transform group-open:rotate-90" aria-hidden="true" />
            <span>Advanced · Per-Action Profiles (Sentence, Card, Section / Turn, From Here)</span>
          </span>
          {(perActionDirty || profileDirty) && (
            <span className="rounded-full bg-indigo-100 dark:bg-indigo-950/70 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:text-indigo-200">
              Custom
            </span>
          )}
        </summary>
        <div className="px-3 pb-3 pt-1 space-y-3">
          <div className="grid gap-2.5 sm:grid-cols-2 items-stretch">
            {['Segment', 'Card'].map(kind => {
              const prefix = kind === 'Segment' ? 'manualSegment' : 'manualCard';
              return (
                <Profile
                  key={kind}
                  label={kind === 'Segment' ? 'Manual Sentence' : 'Manual Card'}
                  trigger={kind === 'Segment'
                    ? 'Play Sentence or start a selected Sentence with Continue off. Direct EN / ID plays that channel once.'
                    : 'Play Card runs through that Card only.'}
                  useGlobalLanguage={Boolean(preferences.bookReading)} sequence={preferences[prefix + 'PlaybackChannelMode']}
                  repeat={preferences[prefix + 'RepeatMode']}
                  count={preferences[prefix + 'RepeatCount']}
                  onChange={patch => updateManual(kind, patch)}
                />
              );
            })}
            <Profile useGlobalLanguage={Boolean(preferences.bookReading)} label="Manual Section / Turn" trigger="Play Section or Turn runs through that Unit only." {...settings.unit} onChange={patch => updateProfile('unit', patch)} />
            <Profile useGlobalLanguage={Boolean(preferences.bookReading)} label="From Here" trigger="From Here or a text selection with Continue on starts at the anchor and runs to the chosen boundary in authored order." {...settings.from} onChange={patch => updateProfile('from', patch)} />
          </div>
          <div className={DISCLOSURE_FOOTER_CLASS}>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Restores everyday playback defaults and per-action profiles.
            </span>
            <button type="button" disabled={!profileDirty} className={RESET_BUTTON_CLASS} onClick={resetProfiles}>
              Reset playback profiles
            </button>
          </div>
        </div>
      </details>

      {/* Progressive Disclosure: 7 Timing Delays */}
      <details className={DETAILS_CLASS} data-book-timing-disclosure>
        <summary className={SUMMARY_CLASS}>
          <span className="inline-flex items-center gap-1.5">
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 transition-transform group-open:rotate-90" aria-hidden="true" />
            <span>Advanced · Playback Delays between Steps (7 settings)</span>
          </span>
          {delayDirty && (
            <span className="rounded-full bg-indigo-100 dark:bg-indigo-950/70 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:text-indigo-200">
              Custom
            </span>
          )}
        </summary>
        <div className="px-3 pb-3 pt-1 space-y-3">
          <fieldset data-book-timing className={`${FIELDSET_CLASS} space-y-2.5`}>
            <legend className={LEGEND_CLASS}>Playback delays (ms)</legend>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3 pt-0.5">
              {Object.entries(delayLabels).map(([key, label]) => (
                <Choice key={key} label={label} value={timing[key]} items={delays} onChange={value => onTiming({ [key]: value })} />
              ))}
            </div>
          </fieldset>
          <div className={DISCLOSURE_FOOTER_CLASS}>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Restores all 7 step delay intervals to defaults.
            </span>
            <button type="button" disabled={!delayDirty} className={RESET_BUTTON_CLASS} onClick={() => onTiming(BOOK_TIMING_DEFAULTS)}>
              Reset playback delays
            </button>
          </div>
        </div>
      </details>
    </fieldset>
  );
}

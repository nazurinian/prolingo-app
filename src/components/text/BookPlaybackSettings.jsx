import React, { useState } from 'react';
import { BOOK_TIMING_DEFAULTS } from '../../domain/text/bookPlaybackDomain.js';
import { bookHeadingBoundarySteps } from '../../domain/text/bookQaHeadingAudioDomain.js';
import { projectBookHeadings, resolveBookHeadingRead } from '../../domain/text/textBookHeadingDomain.js';
import { resolveStructuredTextPlaybackChannelOrder } from '../../domain/text/textStructuredPlaybackPreferenceDomain.js';

const delayLabels = {
  channelDelayMs: 'Channel Delay', segmentDelayMs: 'Sentence Delay', unitDelayMs: 'Section / Turn Delay',
  cardDelayMs: 'Card Delay', mainTitleDelayMs: 'Main Title Delay', headingDelayMs: 'Card Heading Delay', repeatDelayMs: 'Repeat Delay'
};
const sequences = [['text-only', 'EN only'], ['meaning-only', 'ID only'], ['text-meaning', 'EN → ID'], ['meaning-text', 'ID → EN']];
const repeats = [['once', 'Once'], ['twice', '2×'], ['custom', 'Custom'], ['loop', 'Loop']];
const delays = Array.from({ length: 101 }, (_, index) => [index * 50, index * 50]);
const passes = Array.from({ length: 20 }, (_, index) => [index + 1, index + 1]);
const control = 'min-h-9 w-full rounded border border-slate-300 bg-white px-2 dark:border-slate-700 dark:bg-slate-900';

function Choice({ label, value, items, onChange }) {
  return <label className="block">{label}
    <select className={control} value={value} onChange={event => onChange(event.target.value)}>
      {items.map(([id, title]) => <option key={id} value={id}>{title}</option>)}
    </select>
  </label>;
}

function Profile({ label, sequence, repeat, count, onChange }) {
  return <fieldset className="space-y-1 rounded border border-slate-300 p-2 dark:border-slate-700">
    <legend>{label}</legend>
    <Choice label="Channel sequence" value={sequence} items={ [['inherit-global', 'Follow Global'], ...sequences] }
      onChange={value => onChange({ sequence: value })} />
    <Choice label="Repeat" value={repeat} items={repeats} onChange={value => onChange({ repeat: value })} />
    {repeat === 'custom' && <Choice label="Passes" value={count} items={passes} onChange={value => onChange({ count: value })} />}
  </fieldset>;
}

function HeadingPlaybackSettings({ workspace, labels, session, channelMode, onPlay }) {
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

  return <fieldset className="mt-3 space-y-2 rounded border border-slate-300 p-2 dark:border-slate-700" data-book-heading-playback>
    <legend>Title and Heading playback</legend>
    <div className="flex flex-wrap gap-x-4">
      {labels.map(([key, label]) => <label key={key} className="inline-flex min-h-9 items-center gap-1">
        <input type="checkbox" checked={read[key]} disabled={pending}
          onChange={event => { void changeRead(key, event.target.checked); }} />
        Read {label}
      </label>)}
    </div>
    {error && <p role="alert">{error}</p>}
    <Choice label="Audio target" value={target?.id || ''} onChange={setTargetId}
      items={ [['', 'Main Title'], ...targets.map(([id, heading]) => [id, heading.en || heading.fallback])] } />
    <div className="flex flex-wrap gap-2">
      {playbackModes.map(([mode, label]) => <button key={label} type="button"
        disabled={!bookHeadingBoundarySteps(workspace, target, resolveStructuredTextPlaybackChannelOrder(mode), { explicit: true }).length}
        className="min-h-9 rounded border border-slate-300 px-2 font-semibold disabled:opacity-45 dark:border-slate-700"
        onClick={() => onPlay(target?.id, mode)}>{label}</button>)}
    </div>
  </fieldset>;
}

export default function BookPlaybackSettings({
  settings, preferences, timing, onSettings, onPreferences, onTiming,
  workspace, headingLabels, headingSession, onPlayHeading
}) {
  const dirty = Object.keys(delayLabels).some(key => timing[key] !== BOOK_TIMING_DEFAULTS[key]);
  const updateProfile = (group, patch) => onSettings({ [group]: { ...settings[group], ...patch } });
  const updateManual = (kind, patch) => {
    const prefix = kind === 'Segment' ? 'manualSegment' : 'manualCard';
    onPreferences(Object.fromEntries(Object.entries(patch).map(([key, value]) => [
      prefix + ({ sequence: 'PlaybackChannelMode', repeat: 'RepeatMode', count: 'RepeatCount' })[key], value
    ])));
  };
  return <details className="mx-2 mb-2 rounded-lg border border-slate-300 p-2 text-sm dark:border-slate-700" data-book-playback-settings>
    <summary className="cursor-pointer font-semibold">Book playback settings</summary>
    <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
      <fieldset className="space-y-1 rounded border border-slate-300 p-2 dark:border-slate-700">
        <legend>Play All</legend>
        <Choice label="Global sequence" value={preferences.playbackChannelMode} items={sequences} onChange={playbackChannelMode => onPreferences({ playbackChannelMode })} />
        <Choice label="Global order" value={preferences.playbackOrderMode} items={ [['sequential', 'Authored'], ['shuffle', 'Shuffle Cards']] }
          onChange={playbackOrderMode => onPreferences({ playbackOrderMode })} />
        <Choice label="Global repeat" value={settings.globalCustom ? 'custom' : preferences.repeatMode} items={repeats}
          onChange={repeat => {
            onSettings({ globalCustom: repeat === 'custom' });
            if (repeat !== 'custom') onPreferences({ repeatMode: repeat });
          }} />
        {settings.globalCustom && <Choice label="Global passes" value={settings.globalCount} items={passes}
          onChange={globalCount => onSettings({ globalCount })} />}
      </fieldset>
      {['Segment', 'Card'].map(kind => {
        const prefix = kind === 'Segment' ? 'manualSegment' : 'manualCard';
        return <Profile key={kind} label={'Manual ' + kind} sequence={preferences[prefix + 'PlaybackChannelMode']}
          repeat={preferences[prefix + 'RepeatMode']} count={preferences[prefix + 'RepeatCount']} onChange={patch => updateManual(kind, patch)} />;
      })}
      <Profile label="Manual Section / Turn" {...settings.unit} onChange={patch => updateProfile('unit', patch)} />
      <Profile label="From Here" {...settings.from} onChange={patch => updateProfile('from', patch)} />
      <fieldset className="space-y-1 rounded border border-slate-300 p-2 dark:border-slate-700">
        <legend>Audio and Stop</legend>
        <Choice label="Requested audio" value={preferences.playbackRepresentationMode} items={ [['split', 'Split'], ['full', 'Full']] }
          onChange={playbackRepresentationMode => onPreferences({ playbackRepresentationMode })} />
        <Choice label="Play after Stop" value={preferences.resumeMode} items={ [['restart', 'Restart session start'], ['continue', 'Continue last step']] }
          onChange={resumeMode => onPreferences({ resumeMode })} />
        <Choice label="From Here boundary" value={settings.boundary} items={ [['unit', 'Section / Turn'], ['card', 'Card'], ['document', 'Workspace']] }
          onChange={boundary => onSettings({ boundary })} />
      </fieldset>
    </div>
    {workspace && headingSession && onPlayHeading && <HeadingPlaybackSettings key={workspace.uid} workspace={workspace}
      labels={headingLabels} session={headingSession} channelMode={preferences.playbackChannelMode} onPlay={onPlayHeading} />}
    <fieldset data-book-timing className="mt-3 rounded border border-slate-300 p-2 dark:border-slate-700">
      <legend>Playback delays (ms)</legend>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {Object.entries(delayLabels).map(([key, label]) => <Choice key={key} label={label}
          value={timing[key]} items={delays} onChange={value => onTiming({ [key]: value })} />)}
      </div>
      <button type="button" disabled={!dirty} className="mt-2 min-h-9 rounded border px-3 disabled:opacity-40"
        onClick={() => onTiming(BOOK_TIMING_DEFAULTS)}>Reset playback delays</button>
    </fieldset>
  </details>;
}

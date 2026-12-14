import { browserSelectionKey } from '../../domain/audio/browserTtsVoiceDecisionDomain.js';
import React from 'react';
import { Link2, Unlink } from 'lucide-react';
import { GroupedVoiceSelect } from '../common/GroupedVoiceSelect';
import CommitOnReleaseRange from '../common/CommitOnReleaseRange';
import { SHARED_CONTROL_TOKENS } from '../text/presentation/sharedDesignTokens.js';

const memoComponent = typeof React.memo === 'function' ? React.memo : fn => fn;
const EMPTY_VOICES = Object.freeze([]);

const PlayerBrowserTtsControls = memoComponent(function PlayerBrowserTtsControls({
  voices,
  selectedVoice,
  setSelectedVoice,
  isSystemBusy,
  mode,
  indonesianVoices,
  selectedIndonesianVoice,
  setSelectedIndonesianVoice,
  showIndonesianVoice = mode === 'table',
  structuredTextModeActive = false,
  rate,
  setRate,
  meaningRate = rate,
  setMeaningRate,
  ratesLinked = true,
  setRatesLinked
}) {
  const safeVoices = Array.isArray(voices) ? voices : EMPTY_VOICES;
  const safeIndonesianVoices = Array.isArray(indonesianVoices) ? indonesianVoices : EMPTY_VOICES;
  const handleEnglishChange = React.useCallback(
    e => setSelectedVoice?.(safeVoices.find(v => browserSelectionKey(v) === e.target.value)),
    [setSelectedVoice, safeVoices]
  );
  const handleIndonesianChange = React.useCallback(
    e => setSelectedIndonesianVoice?.(safeIndonesianVoices.find(v => browserSelectionKey(v) === e.target.value)),
    [setSelectedIndonesianVoice, safeIndonesianVoices]
  );
  const selectClassName = `w-full min-h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-100 ${SHARED_CONTROL_TOKENS.focusRing} ${isSystemBusy ? 'opacity-50 cursor-not-allowed' : ''}`;

  const [previewRate, setPreviewRate] = React.useState(null);
  const [previewMeaningRate, setPreviewMeaningRate] = React.useState(null);
  const renderRate = ({ label, value, previewValue, onPreview, onCommit, accent = 'accent-indigo-600' }) => {
    const shownRate = previewValue === null ? value : previewValue;
    return (
      <label className="block rounded-lg border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-800/75 px-2.5 py-2">
        <span className="mb-1.5 flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
          <span>{label}</span>
          <span className="font-mono text-xs font-bold tabular-nums text-slate-800 dark:text-slate-100">{Number(shownRate || 1).toFixed(1)}×</span>
        </span>
        <CommitOnReleaseRange
          min={0.5}
          max={2}
          step={0.1}
          value={value}
          disabled={isSystemBusy}
          onPreview={onPreview}
          onCommit={next => onCommit?.(String(next))}
          className={`w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg cursor-pointer ${accent} disabled:opacity-40`}
          aria-label={label}
        />
      </label>
    );
  };

  return (
    <div className="space-y-2.5 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/55 p-3" data-player-browser-tts-controls="true">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-bold tracking-wide text-slate-600 dark:text-slate-300">
          Browser TTS (Playback)
        </p>
        {structuredTextModeActive && (
          <button
            type="button"
            disabled={isSystemBusy}
            onClick={() => setRatesLinked?.(!ratesLinked)}
            className={`min-h-8 px-2 rounded-lg border text-[10px] font-semibold transition disabled:opacity-40 ${SHARED_CONTROL_TOKENS.focusRing} ${
              ratesLinked
                ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
            title={ratesLinked ? 'EN and ID playback speed are linked' : 'EN and ID playback speed are independent'}
            data-text-player-rate-sync={ratesLinked ? 'on' : 'off'}
          >
            {ratesLinked ? <Link2 className="w-3 h-3 inline mr-1" /> : <Unlink className="w-3 h-3 inline mr-1" />}
            Sync {ratesLinked ? 'On' : 'Off'}
          </button>
        )}
      </div>

      {structuredTextModeActive && (
        <p className="text-[10px] leading-relaxed text-slate-500 dark:text-slate-400">
          Playback settings only. Generation voices, rate and pitch stay independent in Audio settings.
        </p>
      )}

      <div className="space-y-1">
        <span className="block text-[10px] font-semibold text-blue-700 dark:text-blue-300">
          English Voice (EN)
        </span>
        <GroupedVoiceSelect
          voices={safeVoices}
          browserKey={browserSelectionKey} requestedName={selectedVoice?.name} selectedValue={browserSelectionKey(selectedVoice)}
          onChange={handleEnglishChange}
          disabled={isSystemBusy}
          className={selectClassName}
          context="main"
        />
      </div>

      {showIndonesianVoice && (
        <div className="space-y-1">
          <span className="block text-[10px] font-semibold text-violet-700 dark:text-violet-300">
            Indonesian Voice (ID)
          </span>
          {safeIndonesianVoices.length > 0 || selectedIndonesianVoice ? (
            <GroupedVoiceSelect
              voices={safeIndonesianVoices}
              browserKey={browserSelectionKey} requestedName={selectedIndonesianVoice?.name} selectedValue={browserSelectionKey(selectedIndonesianVoice)}
              onChange={handleIndonesianChange}
              disabled={isSystemBusy}
              className={selectClassName}
              context="meaning"
            />
          ) : (
            <div className="rounded-lg border border-amber-200 dark:border-amber-800/80 bg-amber-50/80 dark:bg-amber-950/30 px-2.5 py-1.5 text-[11px] text-amber-800 dark:text-amber-200">
              No Indonesian browser voice is available on this device.
            </div>
          )}
        </div>
      )}

      {structuredTextModeActive ? (
        <div className="grid gap-2 pt-0.5" data-text-player-channel-rates="true">
          {renderRate({ label: 'EN / Text speed', value: rate, previewValue: previewRate, onPreview: setPreviewRate, onCommit: setRate })}
          {renderRate({ label: 'ID / Meaning speed', value: meaningRate, previewValue: previewMeaningRate, onPreview: setPreviewMeaningRate, onCommit: setMeaningRate, accent: 'accent-violet-600' })}
        </div>
      ) : renderRate({ label: 'Playback speed', value: rate, previewValue: previewRate, onPreview: setPreviewRate, onCommit: setRate })}
    </div>
  );
});

export default PlayerBrowserTtsControls;

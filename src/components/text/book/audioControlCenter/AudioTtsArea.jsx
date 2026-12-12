import React, { useMemo, useState } from 'react';
import { resolveDefaultBookBrowserVoice } from '../../../../domain/text/bookQaOrdinaryPlaybackDomain.js';
import { bookBrowserVoiceIdentity, bookBrowserVoiceKey, isBookAudioPackageRecipe, suggestBookPresetName } from '../../../../domain/text/bookQaAudioPackageDomain.js';
import { copyBookBrowserPreset } from '../../../../domain/text/bookQaBrowserPresetCopyDomain.js';
import { resolveTextStructuredPlaybackRate } from '../../../../domain/text/textStructuredPlaybackPreferenceDomain.js';
import { Volume2, AlertTriangle, CheckCircle2, BookmarkPlus } from 'lucide-react';
import { SHARED_CONTROL_TOKENS } from '../../presentation/sharedDesignTokens.js';
import {
  formatLiveVoiceOptionLabel,
  formatPresetSourceLabel,
  getRoleListForBook,
  groupBrowserVoicesByEngine,
  groupLiveVoicesByEngineAndRegion,
  summarizeBrowserEnvironment
} from './audioControlCenterUtils.js';

const findBankEntry = (entries = [], scope, channel, representation = undefined, speakerId = undefined) => (
  entries.find(e => (
    e.scope === scope
    && e.channel === channel
    && (representation === undefined ? e.representation === undefined : e.representation === representation)
    && (speakerId === undefined ? e.speakerId === undefined : e.speakerId === speakerId)
  )) || null
);

const roleToOrdinaryTarget = (roleMeta, channel) => {
  if (roleMeta.kind === 'title' || roleMeta.kind === 'heading') {
    return { scope: 'heading', channel, representation: 'heading' };
  }
  if (roleMeta.key === 'narratorSplit') return { scope: 'narrator', channel, representation: 'split' };
  if (roleMeta.key === 'narratorFull') return { scope: 'narrator', channel, representation: 'full' };
  if (roleMeta.kind === 'speaker') return { scope: 'speaker', speakerId: roleMeta.speakerId, channel, representation: 'split' };
  return { scope: 'all', channel };
};

/**
 * Area 2: Audio TTS (Preserves accepted Gemini C3-A design per B7 §1):
 * - Compact Live Voice Overview (browser/platform, truthful engine grouping, EN/ID counts)
 * - Default (Ordinary Browser TTS): Single Voice | Voice Combination (independent durable C1 banks),
 *   clickable top overview -> lower focused role editor, live speed & pitch, preserved unavailable voice identities
 * - Preset: contextual entry to the single Shared Contextual Preset Editor (no 2nd store)
 */
export default function AudioTtsArea({
  connection,
  workspace,
  presetAudioState,
  readiness,
  playbackPreferences,
  presets = [],
  englishBrowserVoices = [],
  indonesianBrowserVoices = [],
  initialRole = null,
  onOpenPresetEditor
}) {
  const [subTab, setSubTab] = useState('default'); // 'default' | 'preset'
  const [engineFilter, setEngineFilter] = useState('all');
  const [focusedRole, setFocusedRole] = useState(initialRole || 'narratorSplit');
  const [prevInitialRole, setPrevInitialRole] = useState(initialRole);
  if (initialRole !== prevInitialRole) {
    setPrevInitialRole(initialRole);
    if (initialRole) {
      setFocusedRole(initialRole);
      setSubTab('default');
    }
  }
  const [errorMsg, setErrorMsg] = useState('');

  const roleList = useMemo(() => getRoleListForBook(workspace), [workspace]);
  const browserConfig = presetAudioState?.banks?.browser || {
    selected: 'single',
    single: { entries: [] },
    combination: { entries: [] }
  };
  const arrangement = browserConfig.selected || 'single';
  const envLabel = useMemo(() => summarizeBrowserEnvironment(), []);

  const allLiveVoices = useMemo(() => {
    const map = new Map();
    [...(englishBrowserVoices || []), ...(indonesianBrowserVoices || [])].forEach(v => {
      if (!map.has(bookBrowserVoiceKey(v))) map.set(bookBrowserVoiceKey(v), v);
    });
    return [...map.values()];
  }, [englishBrowserVoices, indonesianBrowserVoices]);

  const groupedAll = useMemo(() => groupBrowserVoicesByEngine(allLiveVoices), [allLiveVoices]);
  const filterByEngine = list => (
    engineFilter === 'all'
      ? list
      : list.filter(v => {
          const label = v.localService === false ? 'Online / Cloud Speech'
            : v.localService === true ? 'OS / Device Speech' : 'Browser Speech';
          return label === engineFilter;
        })
  );

  const enVoices = useMemo(() => filterByEngine(englishBrowserVoices || []), [englishBrowserVoices, engineFilter]); // eslint-disable-line react-hooks/exhaustive-deps
  const idVoices = useMemo(() => filterByEngine(indonesianBrowserVoices || []), [indonesianBrowserVoices, engineFilter]); // eslint-disable-line react-hooks/exhaustive-deps

  const isAvailableOnDevice = voice => Boolean(
    voice?.voiceURI && allLiveVoices.some(v => bookBrowserVoiceKey(v) === bookBrowserVoiceKey(voice))
  );

  const handleSelectArrangement = async nextArr => {
    if (!connection?.ordinaryPlayback || !workspace || nextArr === arrangement) return;
    setErrorMsg('');
    try {
      await connection.ordinaryPlayback.dispatch(workspace.uid, {
        type: 'select-arrangement',
        system: 'browser',
        arrangement: nextArr,
        expected: arrangement
      });
    } catch (err) {
      setErrorMsg(err?.message || 'Could not switch arrangement.');
    }
  };

  const handleUpdateEntry = async (arr, target, currentEntry, nextValue) => {
    if (!connection?.ordinaryPlayback || !workspace) return;
    setErrorMsg('');
    try {
      await connection.ordinaryPlayback.dispatch(workspace.uid, {
        type: 'set-entry',
        system: 'browser',
        arrangement: arr,
        target,
        expected: currentEntry?.value ?? null,
        value: nextValue
      });
    } catch (err) {
      setErrorMsg(err?.message || 'Could not save live voice setting.');
    }
  };

  const handleCopyToLivePreset = () => {
    if (!connection?.presetDrafts || !workspace) return;
    setErrorMsg('');
    if (connection.presetDrafts.get(workspace.uid)) {
      onOpenPresetEditor?.({
        packageId: null,
        originLabel: 'Audio TTS · Copy as Live Preset',
        forceGuard: true,
        onRetryAfterDiscard: handleCopyToLivePreset
      });
      return;
    }
    let draft;
    try {
      const config = connection.ordinaryPlayback.get(workspace.uid).value.ordinary?.browser;
      const { recipe, hasAssignment, unavailable, omitted } = copyBookBrowserPreset(workspace, config, readiness.voices, playbackPreferences);
      if (!hasAssignment) {
        setErrorMsg('No Browser voice can be copied yet. Check available voices or select a compatible voice.');
        return;
      }
      draft = connection.presetDrafts.open(workspace.uid, null);
      const next = { ...draft.recipe, ...recipe, name: suggestBookPresetName(workspace, `${workspace.title.slice(0, 115)} · Live Setup`) };
      if (!isBookAudioPackageRecipe({ ...next, packageId: crypto.randomUUID(), workspaceUid: workspace.uid, revision: 1 }, workspace, true)) {
        throw new Error('The current assignments exceed what a preset can store. Simplify the Browser setup before copying.');
      }
      const notice = [unavailable && 'Some Browser voices are unavailable on this device. Saved voice choices were kept.',
        omitted && 'Settings whose owner or language no longer applies were omitted.'].filter(Boolean).join(' ');
      const replaced = connection.presetDrafts.replace(draft, next);
      onOpenPresetEditor?.({ packageId: null, existingDraft: replaced, originLabel: 'Audio TTS · Copy as Live Preset', notice });
    } catch (err) {
      if (draft && connection.presetDrafts.get(workspace.uid) === draft) connection.presetDrafts.discard(draft);
      if (err?.code === 'PRESET_DRAFT_OPEN') {
        onOpenPresetEditor?.({
          packageId: null,
          originLabel: 'Audio TTS · Copy as Live Preset',
          onRetryAfterDiscard: handleCopyToLivePreset
        });
        return;
      }
      setErrorMsg(err?.message || 'Could not initialize live preset draft.');
    }
  };

  const renderChannelEditor = (arr, target, entry, ch, voicesList) => {
    const saved = entry?.value || null;
    const inherited = !saved && arr === 'single';
    const defaultVoice = inherited ? resolveDefaultBookBrowserVoice(workspace, ch, allLiveVoices) : null;
    const savedAvail = saved?.voice ? isAvailableOnDevice(saved.voice) : true;
    const groupedByEngineRegion = groupLiveVoicesByEngineAndRegion(voicesList, ch);
    const rate = saved?.rate ?? browserConfig.speed?.[ch] ?? resolveTextStructuredPlaybackRate(playbackPreferences, ch);
    const pitch = saved?.pitch ?? 1;

    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-800/80 p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className={`rounded-md px-2 py-0.5 text-[10.5px] font-bold ${ch === 'text' ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-200' : 'bg-violet-100 text-violet-800 dark:bg-violet-950/70 dark:text-violet-200'}`}>
            {ch === 'text' ? 'English (EN)' : 'Indonesian (ID)'}
          </span>
          {saved?.voice ? (
            savedAvail
              ? <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> Available</span>
              : <span className="text-[11px] font-bold text-amber-700 dark:text-amber-300 inline-flex items-center gap-1"><AlertTriangle className="w-3.5 h-3.5" /> Unavailable on this browser</span>
          ) : (
            <span className="text-[11px] text-slate-500 dark:text-slate-400">{inherited ? (defaultVoice ? 'Browser default' : 'Voice unavailable') : 'Not configured'}</span>
          )}
        </div>

        {saved?.voice && !savedAvail && (
          <div className="rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50/80 dark:bg-amber-950/40 px-2.5 py-1.5 text-[11px] text-amber-800 dark:text-amber-200">
            Saved voice <strong>{saved.voice.name}</strong> ({saved.voice.lang}) is unavailable here and retained without silent replacement.
          </div>
        )}

        <select
          aria-label={`${ch === 'text' ? 'EN' : 'ID'} live voice`}
          title={saved?.voice?.name || undefined}
          value={bookBrowserVoiceKey(saved?.voice)}
          onChange={e => {
            const key = e.target.value;
            if (!key) {
              void handleUpdateEntry(arr, target, entry, null);
              return;
            }
            const picked = voicesList.find(v => bookBrowserVoiceKey(v) === key);
            if (!picked) return;
            void handleUpdateEntry(arr, target, entry, {
              voice: bookBrowserVoiceIdentity(picked),
              ...(saved?.rate === undefined ? {} : { rate: saved.rate }),
              pitch
            });
          }}
          className={`w-full min-h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 px-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100 ${SHARED_CONTROL_TOKENS.focusRing}`}
        >
          <option value="">{inherited ? (defaultVoice ? `Browser default · ${formatLiveVoiceOptionLabel(defaultVoice, allLiveVoices)}` : 'Browser default · Unavailable') : '— Not Configured —'}</option>
          {saved?.voice && !voicesList.some(voice => bookBrowserVoiceKey(voice) === bookBrowserVoiceKey(saved.voice)) && (
            <option value={bookBrowserVoiceKey(saved.voice)} disabled>
              {!savedAvail && '[Unavailable] '}{formatLiveVoiceOptionLabel(saved.voice, allLiveVoices)}
            </option>
          )}
          {groupedByEngineRegion.map(({ flatLabel, voices: list }) => (
            <optgroup key={flatLabel} label={flatLabel}>
              {list.map(v => (
                <option key={bookBrowserVoiceKey(v)} value={bookBrowserVoiceKey(v)} title={v.name}>
                  {formatLiveVoiceOptionLabel(v, allLiveVoices)}
                </option>
              ))}
            </optgroup>
          ))}
        </select>

        {saved?.voice && (
          <div className="grid grid-cols-2 gap-2.5">
            <div className="text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5">
              <label>
                <span>Live Speed: <strong>{Number(rate).toFixed(2)}×</strong>{saved.rate === undefined ? ' · Browser default' : ''}</span>
                <input type="range" min={0.5} max={2} step={0.05} value={rate}
                  onChange={e => void handleUpdateEntry(arr, target, entry, { ...saved, rate: Number(e.target.value) })}
                  className="w-full accent-purple-600" />
              </label>
              {saved.rate !== undefined && (
                <button
                  type="button"
                  onClick={() => {
                    const { voice, pitch: savedPitch } = saved;
                    void handleUpdateEntry(arr, target, entry, { voice, ...(savedPitch === undefined ? {} : { pitch: savedPitch }) });
                  }}
                  className="text-[10.5px] font-semibold text-purple-700 dark:text-purple-300 hover:underline"
                >
                  Use Browser default
                </button>
              )}
            </div>
            <label className="text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5">
              <span>Live Pitch: <strong>{Number(pitch).toFixed(2)}</strong></span>
              <input
                type="range" min={0.5} max={2} step={0.05} value={pitch}
                onChange={e => void handleUpdateEntry(arr, target, entry, { ...saved, pitch: Number(e.target.value) })}
                className="w-full accent-purple-600"
              />
            </label>
          </div>
        )}
      </div>
    );
  };

  return (
    <div data-b7-tts-area="true" className="space-y-4">
      {/* Compact Live Voice Overview */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-800/80 p-4 space-y-3 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Volume2 className="w-4 h-4 text-purple-600 dark:text-purple-400" aria-hidden="true" />
              <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">Live Voice Overview</h3>
              <span className="rounded-md bg-purple-100 dark:bg-purple-950/60 border border-purple-200 dark:border-purple-800 px-2 py-0.5 text-[10.5px] font-bold text-purple-800 dark:text-purple-200">
                {envLabel}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Detected live voices: <strong>{enVoices.length} EN</strong> · <strong>{idVoices.length} ID</strong>. Live voice edits never alter saved recordings or downloads.
            </p>
          </div>

          <div role="tablist" aria-label="Audio TTS Section" className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5">
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'default'}
              onClick={() => setSubTab('default')}
              className={`min-h-8 px-3 rounded-lg text-xs font-bold ${subTab === 'default' ? 'bg-purple-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-300'}`}
            >
              Default
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'preset'}
              onClick={() => setSubTab('preset')}
              className={`min-h-8 px-3 rounded-lg text-xs font-bold ${subTab === 'preset' ? 'bg-purple-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-300'}`}
            >
              Preset
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 pt-2.5">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-slate-500 dark:text-slate-400 font-semibold">Engine:</span>
            <button
              type="button"
              onClick={() => setEngineFilter('all')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${engineFilter === 'all' ? 'bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}
            >
              All ({allLiveVoices.length})
            </button>
            {groupedAll.map(([grp, list]) => (
              <button
                key={grp}
                type="button"
                onClick={() => setEngineFilter(grp)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${engineFilter === grp ? 'bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}
              >
                {grp} ({list.length})
              </button>
            ))}
          </div>

          <button
            type="button"
            data-hf3-copy-live-preset
            onClick={handleCopyToLivePreset}
            className="min-h-8 px-2.5 rounded-lg border border-purple-200 dark:border-purple-800 bg-purple-50/70 dark:bg-purple-950/40 text-purple-800 dark:text-purple-200 text-xs font-bold inline-flex items-center gap-1"
          >
            <BookmarkPlus className="w-3.5 h-3.5" />
            Save Copy as Live Preset
          </button>
        </div>
      </section>

      {errorMsg && (
        <div role="alert" className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/35 p-3 text-xs text-rose-800 dark:text-rose-200">
          {errorMsg}
        </div>
      )}

      {subTab === 'preset' ? (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-800/80 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-black text-slate-900 dark:text-white">Preset (Live Context)</h4>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Opens the shared preset editor without activating playback or visiting Audio Download.
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyToLivePreset}
              className="min-h-9 px-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold"
            >
              + New Live Preset
            </button>
          </div>
          {presets.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">No presets saved for this Book yet.</p>
          ) : (
            <div className="space-y-2">
              {presets.map(({ recipe }) => (
                <div key={recipe.packageId} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/35 p-3 flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <strong className="text-slate-900 dark:text-white">{recipe.name}</strong>
                    <span className="rounded bg-purple-100 dark:bg-purple-950/60 px-1.5 py-0.5 text-[10.5px] font-bold text-purple-800 dark:text-purple-200">
                      {formatPresetSourceLabel(recipe)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenPresetEditor?.({ packageId: recipe.packageId, originLabel: `Audio TTS · ${recipe.name}` })}
                    className="min-h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-indigo-600 dark:text-indigo-300"
                  >
                    Edit in Shared Editor →
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-800/80 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div role="tablist" aria-label="Ordinary TTS Arrangement" className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5">
              <button
                type="button"
                role="tab"
                aria-selected={arrangement === 'single'}
                data-b7-tts-arr="single"
                onClick={() => handleSelectArrangement('single')}
                className={`min-h-8 px-3 rounded-lg text-xs font-bold ${arrangement === 'single' ? 'bg-purple-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-300'}`}
              >
                Single Voice
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={arrangement === 'combination'}
                data-b7-tts-arr="combination"
                onClick={() => handleSelectArrangement('combination')}
                className={`min-h-8 px-3 rounded-lg text-xs font-bold ${arrangement === 'combination' ? 'bg-purple-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-300'}`}
              >
                Voice Combination
              </button>
            </div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Single and Combination banks are stored independently.
            </span>
          </div>

          {arrangement === 'single' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {renderChannelEditor('single', { scope: 'all', channel: 'text' }, findBankEntry(browserConfig.single.entries, 'all', 'text'), 'text', enVoices)}
              {renderChannelEditor('single', { scope: 'all', channel: 'meaning' }, findBankEntry(browserConfig.single.entries, 'all', 'meaning'), 'meaning', idVoices)}
            </div>
          ) : (
            <div className="space-y-3">
              {/* Clickable Top Overview -> Lower Role Editor */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {roleList.map(role => {
                    const enT = roleToOrdinaryTarget(role, 'text');
                    const idT = roleToOrdinaryTarget(role, 'meaning');
                    const enE = findBankEntry(browserConfig.combination.entries, enT.scope, 'text', enT.representation, enT.speakerId);
                    const idE = findBankEntry(browserConfig.combination.entries, idT.scope, 'meaning', idT.representation, idT.speakerId);
                    const active = focusedRole === role.key;
                    return (
                      <button
                        key={role.key}
                        type="button"
                        onClick={() => setFocusedRole(role.key)}
                        className={`w-full px-3 py-2.5 text-left text-xs flex flex-wrap items-center justify-between gap-2 transition-colors ${
                          active
                            ? 'bg-purple-50/80 dark:bg-purple-950/40 border-l-4 border-purple-600'
                            : 'bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <strong className="text-slate-900 dark:text-white">{role.label}</strong>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                          <span title={enE?.value?.voice?.name || undefined}>
                            EN: <strong>{enE?.value?.voice ? formatLiveVoiceOptionLabel(enE.value.voice, allLiveVoices) : 'Not set'}</strong>
                          </span>
                          <span>·</span>
                          <span title={idE?.value?.voice?.name || undefined}>
                            ID: <strong>{idE?.value?.voice ? formatLiveVoiceOptionLabel(idE.value.voice, allLiveVoices) : 'Not set'}</strong>
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Lower Focused Role Editor */}
              {(() => {
                const roleMeta = roleList.find(r => r.key === focusedRole) || roleList[0];
                const enT = roleToOrdinaryTarget(roleMeta, 'text');
                const idT = roleToOrdinaryTarget(roleMeta, 'meaning');
                const enE = findBankEntry(browserConfig.combination.entries, enT.scope, 'text', enT.representation, enT.speakerId);
                const idE = findBankEntry(browserConfig.combination.entries, idT.scope, 'meaning', idT.representation, idT.speakerId);
                return (
                  <div className="rounded-xl border border-purple-200 dark:border-purple-800/80 bg-purple-50/30 dark:bg-purple-950/15 p-3 space-y-2.5">
                    <div className="text-xs font-black text-slate-900 dark:text-white">
                      Editing: {roleMeta.label}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {renderChannelEditor('combination', enT, enE, 'text', enVoices)}
                      {renderChannelEditor('combination', idT, idE, 'meaning', idVoices)}
                    </div>
                  </div>
                );
              })()}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

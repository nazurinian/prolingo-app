import { collectBookPortableReferences, listBookPortableTargets } from '../../domain/text/bookPortableAudioDomain.js';
import {
  getBookRecordedProfileFromDescriptor,
  getBookRecordedProfileKey
} from '../../domain/text/bookQaRecordedProfileDomain.js';

const REPRESENTATION_PRIORITY = Object.freeze({
  split: 0,
  'main-title': 1,
  'paragraph-heading': 2,
  'scene-heading': 3,
  'full-paragraph': 4,
  'full-conversation': 5
});

const slotIdentity = ({ representation, ownerUid, channel }) => `${representation}|${ownerUid}|${channel}`;

export const buildSampleAuditionId = (workspaceUid, channel, profileKey, sampleScope = '') => (
  workspaceUid && channel && profileKey ? `${workspaceUid}|${channel}|${profileKey}${sampleScope ? `|${sampleScope}` : ''}` : ''
);

/**
 * Resolves a single verified local recording entry belonging to the exact selected
 * (workspace, channel, profileKey) from the connected Book QA read stamp and
 * canonical verified inventory. Never substitutes another voice or Browser TTS.
 */
export const resolveVerifiedBookProfileSample = ({
  connection,
  workspace,
  channel,
  profileKey,
  inventory,
  readySlots
}) => {
  if (!connection?.audio?.getPlaybackReadStamp || !workspace?.id || !workspace?.uid || !channel || !profileKey) {
    return null;
  }
  const channelProfiles = inventory?.byChannel?.[channel]?.profiles || [];
  const profileEntry = channelProfiles.find(item => item.key === profileKey);
  if (!profileEntry?.readySlots?.length) return null;

  let snapshot;
  try {
    snapshot = connection.audio.getPlaybackReadStamp();
  } catch {
    return null;
  }
  if (!snapshot) return null;

  const readySet = new Set(profileEntry.readySlots.map(slotIdentity));
  const allowedSlots = readySlots && new Set(readySlots.map(slotIdentity));
  const targets = listBookPortableTargets(snapshot, workspace.id);
  const references = collectBookPortableReferences(snapshot, targets);

  const candidates = references.filter(row => {
    if (!row?.entry?.descriptor || !row?.ref) return false;
    if (row.ref.channel !== channel) return false;
    const slot = slotIdentity(row.ref);
    if (!readySet.has(slot) || allowedSlots && !allowedSlots.has(slot)) return false;
    const key = getBookRecordedProfileKey(getBookRecordedProfileFromDescriptor(row.entry.descriptor));
    return key === profileKey;
  });

  if (!candidates.length) return null;

  candidates.sort((left, right) => {
    const leftPrio = REPRESENTATION_PRIORITY[left.ref.representation] ?? 99;
    const rightPrio = REPRESENTATION_PRIORITY[right.ref.representation] ?? 99;
    if (leftPrio !== rightPrio) return leftPrio - rightPrio;
    return String(left.ref.ownerUid || '').localeCompare(String(right.ref.ownerUid || ''));
  });

  const chosen = candidates[0];
  return {
    entry: chosen.entry,
    profile: profileEntry.profile,
    profileKey,
    channel,
    representation: chosen.ref.representation,
    ownerUid: chosen.ref.ownerUid
  };
};

export const INITIAL_SAMPLE_AUDITION_STATE = Object.freeze({
  status: 'idle', // 'idle' | 'loading' | 'playing' | 'error'
  sampleId: null,
  profileKey: null,
  channel: null,
  label: null,
  representation: null,
  fingerprint: null,
  error: null,
  pausedReaderForSample: false
});

/**
 * Single managed sample audition host coordinated with App-level Reader playback.
 * Guarantees at most one sample or Reader playback owner produces audio at a time,
 * preserves Reader transport/position via safe pause when active, never hijacks
 * Global Player or MediaSession state, and releases audio resources cleanly.
 */
export const createManagedBookSampleAuditionHost = ({
  onStateChange,
  isReaderPlaying,
  isReaderPaused,
  isReaderPending,
  pauseReaderForSample,
  resumeReaderAfterSample
}) => {
  let token = 0;
  let currentAudio = null;
  let state = INITIAL_SAMPLE_AUDITION_STATE;

  const emit = next => {
    state = Object.freeze(next);
    onStateChange?.(state);
  };

  const releaseByAudio = new WeakMap();
  const detachAudio = audio => {
    if (!audio) return;
    releaseByAudio.get(audio)?.();
    audio.onended = null;
    audio.onerror = null;
    audio.onpause = null;
    try { audio.pause(); } catch { /* ignore */ }
    try {
      audio.removeAttribute('src');
      audio.load();
    } catch { /* ignore */ }
  };

  const stop = ({ clearPausedReaderBanner = false } = {}) => {
    token += 1;
    if (currentAudio) {
      const target = currentAudio;
      currentAudio = null;
      detachAudio(target);
    }
    const keepPausedNotice = !clearPausedReaderBanner && state.pausedReaderForSample && Boolean(isReaderPaused?.());
    if (state.status !== 'idle' || state.error !== null || state.pausedReaderForSample !== keepPausedNotice) {
      emit({
        ...INITIAL_SAMPLE_AUDITION_STATE,
        pausedReaderForSample: keepPausedNotice
      });
    }
  };

  const notifyReaderTransportAction = () => {
    stop({ clearPausedReaderBanner: true });
  };

  const playSample = async ({ connection, workspace, channel, profileKey, label, inventory, readySlots, sampleScope }) => {
    const sampleId = buildSampleAuditionId(workspace?.uid, channel, profileKey, sampleScope);
    if (!sampleId) return { status: 'unavailable' };

    // Clicking Play on the currently active/loading sample acts as Stop.
    if ((state.status === 'playing' || state.status === 'loading') && state.sampleId === sampleId) {
      stop();
      return { status: 'stopped' };
    }

    // Stop any previous sample before preparing the next one.
    const previouslyPausedReader = state.pausedReaderForSample && Boolean(isReaderPaused?.());
    stop();
    const myToken = ++token;

    const resolved = resolveVerifiedBookProfileSample({
      connection,
      workspace,
      channel,
      profileKey,
      inventory,
      readySlots
    });
    if (!resolved) {
      emit({
        ...INITIAL_SAMPLE_AUDITION_STATE,
        status: 'error',
        sampleId,
        profileKey,
        channel,
        label: label || null,
        error: 'No verified local recording is available for this exact voice profile.',
        pausedReaderForSample: previouslyPausedReader
      });
      return { status: 'unavailable' };
    }
    if (isReaderPending?.()) {
      emit({ ...INITIAL_SAMPLE_AUDITION_STATE, status: 'error', sampleId, profileKey, channel, label: label || null,
        error: 'Wait for Reader to start, then try the sample again.' });
      return { status: 'reader-pending' };
    }

    // Safe pause-before-audition if Reader playback is actively producing audio.
    let pausedReaderNow = previouslyPausedReader;
    if (isReaderPlaying?.() && !isReaderPaused?.()) {
      pauseReaderForSample?.();
      pausedReaderNow = Boolean(isReaderPaused?.());
      if (!pausedReaderNow && isReaderPlaying?.()) return { status: 'reader-playing' };
    }

    emit({
      status: 'loading',
      sampleId,
      profileKey,
      channel,
      label: label || null,
      representation: resolved.representation,
      fingerprint: resolved.entry.fingerprint,
      error: null,
      pausedReaderForSample: pausedReaderNow
    });

    let runtime;
    try {
      runtime = await connection.audio.readRuntime(resolved.entry, { withUrl: true });
    } catch (err) {
      if (myToken !== token) return { status: 'cancelled' };
      emit({
        ...INITIAL_SAMPLE_AUDITION_STATE,
        status: 'error',
        sampleId,
        profileKey,
        channel,
        label: label || null,
        error: err?.message || 'Could not verify stored audio bytes for sample playback.',
        pausedReaderForSample: pausedReaderNow && Boolean(isReaderPaused?.())
      });
      return { status: 'error' };
    }

    if (myToken !== token) return { status: 'cancelled' };
    const lease = runtime?.status === 'ready' && runtime.acquire?.();
    if (runtime?.status !== 'ready' || (runtime.acquire ? !lease : !runtime.url)) {
      emit({
        ...INITIAL_SAMPLE_AUDITION_STATE,
        status: 'error',
        sampleId,
        profileKey,
        channel,
        label: label || null,
        error: 'Verified recording bytes are unavailable for this exact profile.',
        pausedReaderForSample: pausedReaderNow && Boolean(isReaderPaused?.())
      });
      return { status: 'unavailable' };
    }

    let audio;
    try { audio = new Audio(lease?.url ?? runtime.url); }
    catch (error) { lease?.release(); throw error; }
    if (lease) releaseByAudio.set(audio, lease.release);
    audio.preload = 'auto';
    currentAudio = audio;

    audio.onended = () => {
      if (myToken !== token) return;
      token += 1;
      if (currentAudio === audio) currentAudio = null;
      detachAudio(audio);
      emit({
        ...INITIAL_SAMPLE_AUDITION_STATE,
        pausedReaderForSample: pausedReaderNow && Boolean(isReaderPaused?.())
      });
    };

    audio.onerror = () => {
      if (myToken !== token) return;
      token += 1;
      if (currentAudio === audio) currentAudio = null;
      detachAudio(audio);
      emit({
        ...INITIAL_SAMPLE_AUDITION_STATE,
        status: 'error',
        sampleId,
        profileKey,
        channel,
        label: label || null,
        error: 'Sample recording could not be played on this device.',
        pausedReaderForSample: pausedReaderNow && Boolean(isReaderPaused?.())
      });
    };

    try {
      await audio.play();
    } catch {
      if (myToken !== token) {
        detachAudio(audio);
        return { status: 'cancelled' };
      }
      if (currentAudio === audio) currentAudio = null;
      detachAudio(audio);
      emit({
        ...INITIAL_SAMPLE_AUDITION_STATE,
        status: 'error',
        sampleId,
        profileKey,
        channel,
        label: label || null,
        error: 'Browser blocked or interrupted sample playback. Click Play again.',
        pausedReaderForSample: pausedReaderNow && Boolean(isReaderPaused?.())
      });
      return { status: 'error' };
    }

    if (myToken !== token) {
      if (currentAudio === audio) currentAudio = null;
      detachAudio(audio);
      return { status: 'cancelled' };
    }

    emit({
      status: 'playing',
      sampleId,
      profileKey,
      channel,
      label: label || null,
      representation: resolved.representation,
      fingerprint: resolved.entry.fingerprint,
      error: null,
      pausedReaderForSample: pausedReaderNow && Boolean(isReaderPaused?.())
    });
    return { status: 'playing', fingerprint: resolved.entry.fingerprint, representation: resolved.representation };
  };

  const resumePausedReader = () => {
    const canResume = state.pausedReaderForSample && Boolean(isReaderPaused?.());
    stop({ clearPausedReaderBanner: true });
    if (canResume) resumeReaderAfterSample?.();
  };

  const dismissPausedReaderBanner = () => {
    if (state.pausedReaderForSample) {
      emit({ ...state, pausedReaderForSample: false });
    }
  };

  const dispose = () => {
    stop({ clearPausedReaderBanner: true });
  };

  return {
    getState: () => state,
    playSample,
    stop,
    notifyReaderTransportAction,
    resumePausedReader,
    dismissPausedReaderBanner,
    dispose
  };
};

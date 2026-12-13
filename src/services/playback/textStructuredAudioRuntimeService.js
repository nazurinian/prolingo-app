export const executeStructuredTextRuntimeAudioPlaybackService = async ({
  url,
  currentAudioObjRef,
  playbackResolveRef,
  stopSignalRef,
  playbackSessionRef,
  pauseStateRef,
  waitWhilePaused,
  playbackRate = 1,
  onNowPlaying = null,
  onInterrupted = null,
  continuous = false,
  canStart = null,
  verifyStart = null,
  sourceEvidence = null,
  addLog,
  label = 'Structured Text audio'
}) => {
  const session = playbackSessionRef?.current;
  const isCurrent = () => !stopSignalRef.current && playbackSessionRef?.current === session;
  if (!isCurrent() || !url) return { status: 'stopped' };
  // Pause can arrive during the durable read, before transport owns an Audio.
  // Keep the lease and repeat the proof after each intervening pause.
  do {
    if (waitWhilePaused) await waitWhilePaused();
    if (!isCurrent()) return { status: 'stopped' };
    if (verifyStart) {
      try { await verifyStart(); }
      catch { return { status: 'stale' }; }
      if (!isCurrent()) return { status: 'stopped' };
    }
  } while (waitWhilePaused && pauseStateRef?.current);
  if (canStart && !canStart()) return { status: 'stale' };

  return new Promise(resolve => {
    const audio = new Audio(url);
    currentAudioObjRef.current = audio;
    audio.playbackRate = Number(playbackRate) || 1;
    let settled = false;
    let started = false;

    const cleanup = () => {
      if (currentAudioObjRef.current === audio) currentAudioObjRef.current = null;
      audio.onended = null;
      audio.onerror = null;
      audio.onpause = null;
      if (onNowPlaying) {
        audio.onplaying = null;
        audio.onwaiting = null;
        onNowPlaying(null);
      }
      if (playbackResolveRef.current === settleFromExternal) playbackResolveRef.current = null;
    };

    const finish = status => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve({ status });
    };

    const settleFromExternal = () => finish('stopped');
    playbackResolveRef.current = settleFromExternal;
    if (onNowPlaying || onInterrupted) audio.onplaying = () => {
      if (settled || !isCurrent()) return;
      started = true;
      onNowPlaying?.({ ...sourceEvidence, media: audio });
    };
    if (onInterrupted) audio.onpause = () => {
      if (started && !settled && isCurrent() && audio.paused && !audio.ended) onInterrupted();
    };
    if (continuous && onNowPlaying) audio.onwaiting = () => {
      if (!settled && isCurrent()) onNowPlaying(null);
    };
    audio.onended = () => finish(isCurrent() ? 'played' : 'stopped');
    audio.onerror = () => {
      if (settled || !isCurrent()) { finish('stopped'); return; }
      addLog?.('Warn', `${label} failed. Falling back to Browser TTS.`);
      finish('error');
    };
    audio.play().catch(() => {
      if (settled || !isCurrent()) { finish('stopped'); return; }
      addLog?.('Warn', `${label} could not start. Falling back to Browser TTS.`);
      finish('error');
    });
  });
};

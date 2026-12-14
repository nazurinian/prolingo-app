export const isBrowserTtsSpeechSupported = ({
  synth = typeof window !== 'undefined' ? window.speechSynthesis : null,
  Utterance = typeof SpeechSynthesisUtterance === 'function' ? SpeechSynthesisUtterance : null
} = {}) => typeof Utterance === 'function' && Boolean(synth) && typeof synth.speak === 'function';

export const executeBrowserTtsPlaybackService = ({
  textToRead,
  overrideVoice = null,
  selectedVoiceRef,
  stopSignalRef,
  playbackSessionRef,
  pauseStateRef,
  synth,
  currentUtteranceRef,
  ttsReplayRef,
  playbackResolveRef,
  rateRef,
  rate,
  pitch,
  onError = null,
  onNowPlaying = null,
  continuous = false,
  language = null,
  canStart = null,
  resolveVoice = null,
  allowNativeDefault = false,
  watchdog = continuous ? {} : null
}) => {
    const session = playbackSessionRef?.current;
    const isCurrent = () => !stopSignalRef.current && playbackSessionRef?.current === session;
    return new Promise((resolve) => {
      // When getVoices() exposes no named voice, let the device/browser use
      // its native speechSynthesis default rather than silently skipping TTS.
      const targetVoice = overrideVoice || selectedVoiceRef?.current || null;
      if (!isCurrent() || !String(textToRead || '').trim()
          || !isBrowserTtsSpeechSupported({ synth })) {
          resolve();
          return;
      }

      if (!continuous && typeof synth.cancel === 'function') {
          try { synth.cancel(); } catch { onError?.('cancel-failed'); resolve(); return; }
      }
      let settled = false;
      let utteranceGeneration = 0;
      let ownedUtterance = null;
      let watchdogTimer;
      let resetWatchClock = () => {};

      const finish = () => {
          if (settled) return;
          settled = true;
          clearInterval(watchdogTimer);
          if (playbackResolveRef.current === finish) playbackResolveRef.current = null;
          if (currentUtteranceRef.current === ownedUtterance) currentUtteranceRef.current = null;
          if (ttsReplayRef?.current?.finish === finish) ttsReplayRef.current = null;
          onNowPlaying?.(null);
          resolve();
      };

      const watch = (utterance, generation) => {
          clearInterval(watchdogTimer);
          if (!watchdog) return () => {};
          const terminalMs = watchdog.terminalMs ?? Math.max(20000, textToRead.length * 200 / utterance.rate + 10000);
          let remaining = watchdog.startMs ?? 8000;
          let started = false;
          let last = performance.now();
          resetWatchClock = () => { last = performance.now(); };
          watchdogTimer = setInterval(() => {
              if (settled || generation !== utteranceGeneration) { clearInterval(timer); return; }
              if (!isCurrent()) { finish(); return; }
              const now = performance.now();
              if (!pauseStateRef?.current && !ttsReplayRef?.current?.suspended && !synth.paused) remaining -= now - last;
              last = now;
              if (remaining > 0) return;
              // Invalidate before cancelling since some engines report a
              // terminal event synchronously from cancel().
              utteranceGeneration++;
              onError?.(started ? 'speech-terminal-timeout' : 'speech-start-timeout');
              finish();
              try { synth.cancel?.(); } catch { /* already settled */ }
          }, watchdog.pollMs ?? 250);
          const timer = watchdogTimer;
          return () => {
              started = true;
              remaining = terminalMs;
              last = performance.now();
          };
      };

      const handleUtteranceDone = (event, generation) => {
          if (settled || generation !== utteranceGeneration) return;
          if (!isCurrent()) { finish(); return; }
          const replayState = ttsReplayRef?.current;
          // Android background MediaSession Pause may terminate the native
          // utterance. That termination is not the logical end of this ProLingo
          // part; keep the promise pending so Resume can recreate the same part.
          if (replayState?.finish === finish && replayState.suspended) {
              currentUtteranceRef.current = null;
              return;
          }
          if (event?.type === 'error' || event?.error) onError?.(event.error || 'speech-error');
          finish();
      };

      const speakFreshUtterance = () => {
          if (settled || !isCurrent() || (canStart && !canStart())) {
              finish();
              return false;
          }

          const voice = resolveVoice ? resolveVoice() : targetVoice;
          if (resolveVoice && !voice && !allowNativeDefault) {
              onError?.('voice-unavailable');
              finish();
              return false;
          }
          const utterance = new SpeechSynthesisUtterance(textToRead);
          ownedUtterance = utterance;
          const generation = ++utteranceGeneration;
          currentUtteranceRef.current = utterance;
          if (voice) utterance.voice = voice;
          else if (language) utterance.lang = language;
          utterance.rate = Number(rateRef?.current ?? rate) || 1;
          utterance.pitch = Number(pitch) || 1;
          utterance.onend = event => handleUtteranceDone(event, generation);
          utterance.onerror = event => handleUtteranceDone(event, generation);
          const trackProgress = watch(utterance, generation);
          utterance.onstart = () => {
            if (settled || !isCurrent() || generation !== utteranceGeneration || ttsReplayRef?.current?.suspended) return;
            trackProgress();
            onNowPlaying?.({
              source: 'tts', provider: 'browser-tts',
              voice: utterance.voice?.name || null, rate: utterance.rate,
              ...(continuous && utterance.voice?.lang ? { voiceLocale: utterance.voice.lang } : {})
            });
          };
          if (watchdog) utterance.onboundary = () => {
              if (isCurrent() && generation === utteranceGeneration && !ttsReplayRef?.current?.suspended) trackProgress();
          };

          if (synth.paused && typeof synth.resume === 'function') synth.resume();
          try {
            synth.speak(utterance);
            return true;
          } catch (error) {
            onError?.(error?.message || 'speak-failed');
            finish();
            return false;
          }
      };

      playbackResolveRef.current = finish;
      if (ttsReplayRef) {
          ttsReplayRef.current = {
              finish,
              suspended: false,
              resetWatchClock: () => resetWatchClock(),
              restart: () => {
                  const replayState = ttsReplayRef.current;
                  if (settled || !isCurrent() || replayState?.finish !== finish) {
                      finish();
                      return false;
                  }
                  // Invalidate the cancelled native utterance before unsuspending:
                  // its delayed event can arrive before the replacement starts.
                  const generation = ++utteranceGeneration;
                  clearInterval(watchdogTimer);
                  replayState.suspended = false;
                  // Startup already owns the first utterance if Pause happened before speak().
                  if (!ownedUtterance) return true;
                  // Continuous playback retains the last identity while the replay is waiting to start.
                  if (continuous) onNowPlaying?.(null);
                  // Pause already cancelled the old Android utterance. Give the
                  // engine one task turn before queueing the replacement so the
                  // cancellation cannot consume the new utterance as well.
                  setTimeout(() => {
                      if (!settled && isCurrent() && generation === utteranceGeneration
                          && !replayState.suspended && !pauseStateRef?.current) {
                          speakFreshUtterance();
                      }
                  }, 25);
                  return true;
              }
          };
      }

      const startSpeechWhenActive = async () => {
          // Keep the short startup deferral from the frozen baseline, but do not
          // let a pending utterance start after the user has already pressed Pause.
          if (!continuous) await new Promise(resolveStart => setTimeout(resolveStart, 10));
          while (!settled && pauseStateRef?.current && isCurrent()) {
              await new Promise(resolvePause => setTimeout(resolvePause, 50));
          }
          if (!isCurrent()) {
              finish();
              return;
          }
          speakFreshUtterance();
      };

      startSpeechWhenActive();
    });
};

export const executeAudioSourcePlaybackService = ({
  textToRead,
  item,
  part,
  stopSignalRef,
  playbackSessionRef,
  preferLocalAudio,
  waitWhilePaused,
  getLocalAudioUrl,
  currentAudioObjRef,
  rateRef,
  rate,
  playbackResolveRef,
  shouldIgnoreLocalAudioFailure,
  shouldResolveLocalAudioFailure,
  resolveAudioFallbackVoice,
  selectedIndonesianVoiceRef,
  playTTS,
  addLog,
  onNowPlaying = null
}) => {
    const session = playbackSessionRef?.current;
    const isCurrent = () => !stopSignalRef.current && playbackSessionRef?.current === session;
    const fallbackToBrowserTts = () => {
      if (!isCurrent()) return Promise.resolve();
      const fallbackVoice = resolveAudioFallbackVoice(part, selectedIndonesianVoiceRef.current);
      return playTTS(textToRead, fallbackVoice, onNowPlaying, part);
    };

    if (!isCurrent() || !String(textToRead || '').trim()) return Promise.resolve();

    // C3.4.1: a local source can now be a lazy ZIP entry. Folder URLs remain
    // synchronous, while ZIP URLs resolve only when the requested audio is played.
    let sourceEvidence = { source: 'local', provider: null, voice: null };
    const localSource = preferLocalAudio ? getLocalAudioUrl(item, part, evidence => {
      sourceEvidence = evidence;
    }) : null;
    return Promise.resolve(localSource)
      .catch(error => {
        if (isCurrent()) addLog?.('Warn', `Audio source resolve fail ${item?.vocabId || item?.displayId}/${part}: ${error?.message || error}. Fallback TTS.`);
        return null;
      })
      .then(async audioUrl => {
        if (isCurrent() && waitWhilePaused) await waitWhilePaused();
        if (!isCurrent()) return undefined;
        if (!audioUrl) return fallbackToBrowserTts();

        return new Promise((resolve) => {
          const audio = new Audio(audioUrl);
          currentAudioObjRef.current = audio;
          audio.playbackRate = Number(rateRef?.current ?? rate) || 1;
          let settled = false;

          const cleanupAudio = () => {
              if (currentAudioObjRef.current === audio) currentAudioObjRef.current = null;
              audio.onended = null;
              audio.onerror = null;
              if (onNowPlaying) {
                audio.onplaying = null;
                onNowPlaying(null);
              }
              if (playbackResolveRef.current === finish) playbackResolveRef.current = null;
          };

          const finish = () => {
              if (settled) return;
              settled = true;
              cleanupAudio();
              resolve();
          };

          const fallbackFromLocalFailure = () => {
              if (!isCurrent()) { finish(); return; }
              if (shouldIgnoreLocalAudioFailure(settled)) return;
              settled = true;
              cleanupAudio();
              if (shouldResolveLocalAudioFailure(stopSignalRef.current)) {
                  resolve();
                  return;
              }
              fallbackToBrowserTts().then(resolve);
          };

          playbackResolveRef.current = finish;
          if (onNowPlaying) audio.onplaying = () => {
            if (!settled && isCurrent()) onNowPlaying({ ...sourceEvidence, media: audio });
          };
          audio.onended = finish;
          audio.onerror = () => {
            if (!settled && isCurrent()) addLog?.("Warn", `Audio fail ${item.vocabId || item.displayId}/${part}. Fallback TTS.`);
            fallbackFromLocalFailure();
          };

          audio.play().catch(() => fallbackFromLocalFailure());
        });
      });
};

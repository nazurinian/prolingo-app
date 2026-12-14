import { encodeWAV } from '../../utils/audioUtils.js';
import { resolveBrowserTtsVoiceState, resolveTableSpeech } from '../../domain/audio/browserTtsVoiceDecisionDomain.js';

export const executeSilentAudioAnchorEffect = ({ silentWavUrlRef, silentAudioRef }) => {
  const sampleRate = 24000;
  const silentWavBlob = new Blob([encodeWAV(new Int16Array(sampleRate * 30), sampleRate)], { type: 'audio/wav' });
  const url = URL.createObjectURL(silentWavBlob);
  const audio = new Audio(url);
  audio.loop = true;
  audio.volume = 0.01;
  silentAudioRef.current = audio;
  silentWavUrlRef.current = url;

  return () => {
    audio.pause();
    if (silentAudioRef.current === audio) silentAudioRef.current = null;
    if (silentWavUrlRef.current === url) silentWavUrlRef.current = null;
    URL.revokeObjectURL(url);
  };
};

export const executeBrowserTtsVoiceLifecycleEffect = ({
  synth,
  selectedVoiceRef,
  selectedIndonesianVoiceRef,
  selectedVoiceExplicitRef = null,
  selectedIndonesianVoiceExplicitRef = null,
  setVoices,
  setSelectedVoice,
  setIndonesianVoices,
  setSelectedIndonesianVoice
}) => {
    // Some browsers expose no speechSynthesis API at all. Leave the voice
    // lists empty and let the playback service exit safely in that case.
    if (!synth || typeof synth.getVoices !== 'function') {
      setVoices([]);
      setIndonesianVoices([]);
      return () => {};
    }
    const loadVoices = () => {
      const all = readBrowserVoices(synth);
      const state = resolveBrowserTtsVoiceState(all);
      setVoices(state?.engVoices ?? []);
      setIndonesianVoices(state?.idVoices ?? []);
      const sync = (id, ref, explicit, set) => {
        // Preserve an unavailable explicit request for display and later rebinding only.
        const request = explicit?.current ? ref.current : null;
        const next = resolveTableSpeech(all, id, request) ?? request;
        if (next !== ref.current) {
          ref.current = next;
          set(next);
        }
      };
      sync(false, selectedVoiceRef, selectedVoiceExplicitRef, setSelectedVoice);
      sync(true, selectedIndonesianVoiceRef, selectedIndonesianVoiceExplicitRef, setSelectedIndonesianVoice);
    };
    const previous = synth.onvoiceschanged;
    if (synth.addEventListener) synth.addEventListener('voiceschanged', loadVoices);
    else synth.onvoiceschanged = loadVoices;
    loadVoices();

    const pollInterval = setInterval(() => {
        const voices = readBrowserVoices(synth);
        if (voices.length > 0) {
            loadVoices();
            if (voices.length > 5) clearInterval(pollInterval); 
        }
    }, 500);

    const timeoutId = setTimeout(() => clearInterval(pollInterval), 5000);

    return () => {
        clearInterval(pollInterval);
        clearTimeout(timeoutId);
        if (synth.addEventListener) synth.removeEventListener('voiceschanged', loadVoices);
        else if (synth.onvoiceschanged === loadVoices) synth.onvoiceschanged = previous;
    };
};
export const readBrowserVoices = synth => {
  try { return Array.from(synth?.getVoices?.() ?? []); }
  catch { return []; }
};

export const waitForBrowserVoices = (synth, { signal, timeoutMs = 750, ready = voices => voices.length } = {}) => new Promise(resolve => {
  if (signal?.aborted) { resolve([]); return; }
  let timer;
  const finish = voices => {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
    synth?.removeEventListener?.('voiceschanged', check);
    resolve(voices);
  };
  const check = () => {
    const voices = readBrowserVoices(synth);
    if (ready(voices)) finish(voices);
  };
  const cancel = () => finish([]);
  timer = setTimeout(() => finish(readBrowserVoices(synth)), timeoutMs);
  signal?.addEventListener('abort', cancel, { once: true });
  synth?.addEventListener?.('voiceschanged', check);
  check();
});

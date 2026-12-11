import { encodeWAV } from '../../utils/audioUtils.js';
import { resolveBrowserTtsVoiceState } from '../../domain/audio/browserTtsVoiceDecisionDomain.js';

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
    let autoSelectedEngName = '';
    let autoSelectedIdName = '';
    const loadVoices = () => {
      const allVoices = synth.getVoices();
      const voiceState = resolveBrowserTtsVoiceState(allVoices);
      if (!voiceState) return;

      setVoices(voiceState.engVoices);
      const currentEngName = String(selectedVoiceRef.current?.name || '').trim();
      const canAutoUpdateEng = !currentEngName || (
        !selectedVoiceExplicitRef?.current
        && Boolean(autoSelectedEngName)
        && currentEngName === autoSelectedEngName
      );
      if (canAutoUpdateEng && voiceState.defaultEng && voiceState.defaultEng.name !== currentEngName) {
        autoSelectedEngName = String(voiceState.defaultEng.name || '').trim();
        setSelectedVoice(voiceState.defaultEng);
      }

      setIndonesianVoices(voiceState.idVoices);
      const currentIdName = String(selectedIndonesianVoiceRef.current?.name || '').trim();
      const canAutoUpdateId = !currentIdName || (
        !selectedIndonesianVoiceExplicitRef?.current
        && Boolean(autoSelectedIdName)
        && currentIdName === autoSelectedIdName
      );
      if (canAutoUpdateId && voiceState.defaultId && voiceState.defaultId.name !== currentIdName) {
        autoSelectedIdName = String(voiceState.defaultId.name || '').trim();
        setSelectedIndonesianVoice(voiceState.defaultId);
      }
    };
    
    loadVoices();
    if (synth.onvoiceschanged !== undefined) synth.onvoiceschanged = loadVoices;

    const pollInterval = setInterval(() => {
        const voices = synth.getVoices();
        if (voices.length > 0) {
            loadVoices();
            if (voices.length > 5) clearInterval(pollInterval); 
        }
    }, 500);

    const timeoutId = setTimeout(() => clearInterval(pollInterval), 5000);

    return () => {
        clearInterval(pollInterval);
        clearTimeout(timeoutId);
    };
};
export const readBrowserVoices = synth => {
  try { return Array.from(synth?.getVoices?.() ?? []); }
  catch { return []; }
};

export const waitForBrowserVoices = (synth, { signal, timeoutMs = 750 } = {}) => new Promise(resolve => {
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
    if (voices.length) finish(voices);
  };
  const cancel = () => finish([]);
  timer = setTimeout(() => finish(readBrowserVoices(synth)), timeoutMs);
  signal?.addEventListener('abort', cancel, { once: true });
  synth?.addEventListener?.('voiceschanged', check);
  check();
});

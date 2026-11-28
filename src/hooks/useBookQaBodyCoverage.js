import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { readBookSplitCoverageBinding } from '../domain/text/bookQaAudioDomain.js';
import { BOOK_BODY_CHANNELS, getBookBodyGenerationRequests } from '../domain/text/bookQaBodyAudioDomain.js';
import { buildTextStructuredRuntimeAudioKey } from '../domain/text/textStructuredAudioRuntimeDomain.js';
import { canonicalJsonStringify } from '../domain/text/textCanonicalFingerprintDomain.js';

const EMPTY = Object.freeze({});
const subscribeEmpty = () => () => {};
const getEmptyRevision = () => 0;

export function useBookQaBodyCoverage(audio, snapshot, document, preferences) {
  const revision = useSyncExternalStore(audio?.subscribeCoverage ?? subscribeEmpty, audio?.getCoverageRevision ?? getEmptyRevision);
  const workspaceUid = document?.uid;
  const scope = useMemo(() => ({ audio, revision, workspaceUid }), [audio, revision, workspaceUid]);
  const [readback, setReadback] = useState(null);
  const previousProofs = readback?.scope === scope ? readback.proofs : null;
  const planned = useMemo(() => {
    if (!audio || !snapshot || !document) return null;
    const checks = [], initial = {};
    for (const block of document.blocks) {
      for (const channel of BOOK_BODY_CHANNELS) {
        const entries = getBookBodyGenerationRequests(document, block, channel, { options: { preferences } });
        for (const entry of entries) {
          const key = buildTextStructuredRuntimeAudioKey(entry.target.segmentId, channel);
          let binding;
          try { binding = readBookSplitCoverageBinding(snapshot, entry); }
          catch { binding = { status: 'corrupt' }; }
          initial[key] = { status: binding.status === 'bound' ? 'verifying' : binding.status,
            requiredVoiceId: entry.descriptor.voiceId, expectedRenderFingerprint: entry.fingerprint };
          if (binding.status === 'bound') checks.push({ entry, key, proof: canonicalJsonStringify([entry.fingerprint, binding.binary]) });
        }
      }
    }
    return { initial, checks };
  }, [audio, snapshot, document, preferences]);
  useEffect(() => {
    if (readback?.scope === scope && readback.planned === planned) return undefined;
    if (!planned?.checks.some(({ proof }) => !previousProofs?.has(proof) || previousProofs.get(proof) === 'unverified')) return undefined;
    let cancelled = false;
    const verify = async () => {
      const proofs = new Map();
      for (const { entry, proof } of planned.checks) {
        if (cancelled) return;
        if (proofs.has(proof)) continue;
        let status = previousProofs?.get(proof);
        if (!status || status === 'unverified') {
          try { status = await audio.readCoverage(entry, snapshot); }
          catch { status = 'unverified'; }
        }
        proofs.set(proof, status);
      }
      if (!cancelled) setReadback({ scope, planned, proofs });
    };
    void verify();
    return () => { cancelled = true; };
  }, [audio, planned, scope, snapshot, previousProofs, readback]);
  return useMemo(() => {
    if (!planned) return EMPTY;
    const map = { ...planned.initial };
    for (const { key, proof } of planned.checks) {
      const status = previousProofs?.get(proof);
      if (status && (status !== 'unverified' || readback?.planned === planned)) map[key] = { ...map[key], status };
    }
    return map;
  }, [planned, previousProofs, readback]);
}

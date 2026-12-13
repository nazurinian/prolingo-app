import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { readBookSplitCoverageBinding } from '../domain/text/bookQaAudioDomain.js';
import { BOOK_BODY_CHANNELS, getBookBodyGenerationRequests, getBookSplitPlaybackRequests } from '../domain/text/bookQaBodyAudioDomain.js';
import { buildTextStructuredRuntimeAudioKey } from '../domain/text/textStructuredAudioRuntimeDomain.js';
import { canonicalJsonStringify } from '../domain/text/textCanonicalFingerprintDomain.js';
import { resolveBookPackageSlot } from '../domain/text/bookQaAudioPackageDomain.js';

const EMPTY = Object.freeze({});
const subscribeEmpty = () => () => {};
const getEmptyRevision = () => 0;
const MAX_RETAINED_PROOFS = 2048;
const retainedByAudio = new WeakMap();
export const countReadyProofs = audio => [...(retainedByAudio.get(audio)?.values() ?? [])].reduce((n, map) => n + map.size, 0);
const getRetainedCache = audio => {
  if (!audio) return null;
  let cache = retainedByAudio.get(audio);
  if (!cache) {
    cache = new Map();
    retainedByAudio.set(audio, cache);
  }
  return cache;
};

export function useBookQaBodyCoverage(audio, snapshot, document, preferences, packageContext = null, ordinary = null) {
  const revision = useSyncExternalStore(audio?.subscribeCoverage ?? subscribeEmpty, audio?.getCoverageRevision ?? getEmptyRevision);
  const workspaceUid = document?.uid;
  const scopeKey = audio && workspaceUid ? `${workspaceUid}|${revision}` : null;
  const scope = useMemo(() => ({ audio, revision, workspaceUid, scopeKey }), [audio, revision, workspaceUid, scopeKey]);
  const [readback, setReadback] = useState(null);
  const cachedRetained = scopeKey ? getRetainedCache(audio)?.get(scopeKey) : null;
  const previousProofs = readback?.scope === scope ? readback.retained : cachedRetained ?? null;
  const planned = useMemo(() => {
    if (!audio || !snapshot || !document) return null;
    const checks = [], initial = {};
    for (const block of document.blocks) {
      for (const channel of BOOK_BODY_CHANNELS) {
        const options = { preferences, packageContext };
        const entries = ordinary
          ? block.segments.flatMap(segment => getBookSplitPlaybackRequests(document, block, segment, channel, { ordinaryPlayback: ordinary }))
          : getBookBodyGenerationRequests(document, block, channel, { options, coverage: true });
        if (ordinary || packageContext) for (const segment of block.segments) {
          if (!segment[channel]?.trim()) continue;
          const status = ordinary ? 'unassigned' : resolveBookPackageSlot(document, block, segment, channel, 'split', options)?.blocker;
          if (status) initial[buildTextStructuredRuntimeAudioKey(segment.id, channel)] = { status };
        }
        for (const entry of entries) {
          const key = buildTextStructuredRuntimeAudioKey(entry.target.segmentId, channel);
          let binding;
          try { binding = readBookSplitCoverageBinding(snapshot, entry); }
          catch { binding = { status: 'corrupt' }; }
          const generationBlocker = ordinary ? undefined : initial[key]?.status;
          initial[key] = { status: binding.status === 'bound' ? 'verifying' : generationBlocker ?? binding.status,
            generationBlocker,
            requiredVoiceId: entry.descriptor.voiceId, expectedRenderFingerprint: entry.fingerprint };
          if (binding.status === 'bound') checks.push({ entry, key, proof: canonicalJsonStringify([entry.fingerprint, binding.binary]) });
        }
      }
    }
    return { initial, checks };
  }, [audio, snapshot, document, preferences, packageContext, ordinary]);
  useEffect(() => {
    if (readback?.scope === scope && readback.planned === planned) return undefined;
    if (!planned?.checks.some(({ proof }) => !previousProofs?.has(proof))) return undefined;
    let cancelled = false;
    const verify = async () => {
      const proofs = new Map();
      for (const { entry, proof } of planned.checks) {
        if (cancelled) return;
        if (proofs.has(proof)) continue;
        let status = previousProofs?.get(proof);
        if (!status) {
          try { status = await audio.readCoverage(entry, snapshot); }
          catch { status = 'unverified'; }
        }
        proofs.set(proof, status);
      }
      if (cancelled) return;
      try { await audio.verifyRead?.(snapshot, revision); }
      catch {
        if (cancelled) return;
        getRetainedCache(audio)?.delete(scope.scopeKey);
        setReadback({ scope, planned, retained: new Map(),
          proofs: new Map(planned.checks.map(({ proof }) => [proof, 'unverified'])) });
        return;
      }
      if (!cancelled) {
        // Retain exact ready proofs for the current Book and coverage epoch.
        // Transient failures remain visible for this plan and can be retried.
        const retained = new Map(previousProofs);
        for (const [key, status] of proofs) {
          if (status !== 'ready') continue;
          retained.delete(key);
          retained.set(key, status);
        }
        for (const key of retained.keys()) {
          if (retained.size <= MAX_RETAINED_PROOFS) break;
          retained.delete(key);
        }
        if (scope.scopeKey) {
          const cache = getRetainedCache(audio);
          if (cache) {
            cache.set(scope.scopeKey, retained);
            if (cache.size > 6) {
              const oldest = cache.keys().next().value;
              cache.delete(oldest);
            }
          }
        }
        setReadback({ scope, planned, proofs, retained });
      }
    };
    void verify();
    return () => { cancelled = true; };
  }, [audio, planned, scope, snapshot, previousProofs, readback, revision]);
  return useMemo(() => {
    if (!planned) return EMPTY;
    const map = { ...planned.initial };
    for (const { key, proof } of planned.checks) {
      const status = (readback?.scope === scope && readback.planned === planned ? readback.proofs.get(proof) : null)
        || previousProofs?.get(proof);
      if (status) map[key] = { ...map[key], status };
    }
    return map;
  }, [planned, previousProofs, readback, scope]);
}

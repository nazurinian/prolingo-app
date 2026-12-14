import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { listBookPortableTargets } from '../domain/text/bookPortableAudioDomain.js';
import { BOOK_PORTABLE_KINDS } from '../domain/text/bookPortableAudioManifestDomain.js';
import { getBookFullPlaybackRequests, getBookSplitPlaybackRequests } from '../domain/text/bookQaBodyAudioDomain.js';
import { planBookAtomicPlayback, resolveBookAtomicHeading } from '../domain/text/bookQaHeadingAudioDomain.js';
import { readBookOrdinaryRuntime, resolveBookOrdinaryLive } from '../domain/text/bookQaOrdinaryPlaybackDomain.js';
import { bookBrowserVoiceKey, readRememberedBookPreset } from '../domain/text/bookQaAudioPackageDomain.js';
import { isBrowserTtsSpeechSupported } from '../services/audio/audioPlaybackSideEffectService.js';
import { readBrowserVoices, waitForBrowserVoices } from '../services/audio/audioRuntimeLifecycleService.js';

const channels = ['text', 'meaning'];
const zero = () => 0;
const noop = () => {};
const subscribeNoop = () => noop;
const noVoices = [];
const noVerifiedRecording = () => undefined;
const readyInventoryByApi = new WeakMap();
export const countInventories = api => readyInventoryByApi.get(api)?.size ?? 0;
const getReadyInventoryCache = api => {
  if (!api) return null;
  let cache = readyInventoryByApi.get(api);
  if (!cache) {
    cache = new Map();
    readyInventoryByApi.set(api, cache);
  }
  return cache;
};
const inventoryKey = (uid, revision, coverage) => `${uid}|${revision}|${coverage}`;
const recordingKey = (target, channel, fingerprint) => JSON.stringify([
  target.documentUid, target.cardUid, target.segmentUid, target.slot, channel, fingerprint
]);
const hasContent = ({ doc, block, segment, native }, channel) => native.slot
  ? resolveBookAtomicHeading(doc, block, native.slot, channel)
  : segment ? segment[channel]?.trim() : block.segments.some(item => item[channel]?.trim());

export default function useBookQaPlaybackReadiness({ connection, workspace, snapshot, sessionState, playbackState, studioOpen, synth }) {
  const api = connection?.presetAudio;
  const value = playbackState?.value;
  const localKey = useMemo(() => JSON.stringify(value?.ordinary?.local), [value?.ordinary?.local]);
  const browserKey = useMemo(() => JSON.stringify(value?.ordinary?.browser), [value?.ordinary?.browser]);
  const localConfig = useMemo(() => localKey && JSON.parse(localKey), [localKey]);
  const browserConfig = useMemo(() => browserKey && JSON.parse(browserKey), [browserKey]);
  const assigned = Boolean(localConfig?.[localConfig.selected]?.entries.length);
  const remembered = readRememberedBookPreset(workspace, value);
  const presetService = api && connection.presetPlayback;
  const workspaceId = workspace?.id;
  const workspaceUid = workspace?.uid;
  const scope = useMemo(() => ({ workspaceId, workspaceUid }), [workspaceId, workspaceUid]);
  const revision = sessionState?.revision;
  const subscribeCoverage = useCallback(listener => api ? connection.audio.subscribeCoverage(listener) : noop, [api, connection]);
  const readCoverage = useCallback(() => api ? connection.audio.getCoverageRevision() : 0, [api, connection]);
  const coverageRevision = useSyncExternalStore(subscribeCoverage, readCoverage, zero);
  const overrideRevision = useSyncExternalStore(presetService?.subscribeOverrides ?? subscribeNoop, presetService?.getOverrideRevision ?? zero, zero);
  const enabled = Boolean(api && workspaceUid && (studioOpen || assigned || remembered) && !sessionState?.disposed);
  const stamp = inventoryKey(workspaceUid, revision, coverageRevision);
  const [result, setResult] = useState(null);
  const inventoryWork = useRef(null);
  const verify = useCallback(({ force = false } = {}) => {
    if (!enabled || !api || connection.session.getState().view?.selection?.workspaceId !== workspaceId) return Promise.resolve(null);
    const expectedRevision = connection.session.getState().revision;
    const key = inventoryKey(workspaceUid, expectedRevision, connection.audio.getCoverageRevision());
    const cache = getReadyInventoryCache(api);
    if (force) cache?.delete(key);
    const cached = !force ? cache?.get(key) : null;
    if (cached?.api === api) {
      setResult(prev => (prev?.api === api && prev?.stamp === key && prev?.status === 'ready' ? prev : cached));
      return Promise.resolve(cached.inventory);
    }
    const work = inventoryWork.current;
    if (work?.api === api && work.stamp === key && !work.settled) return work.promise;
    work?.controller.abort();
    const controller = new AbortController();
    const next = { api, stamp: key, controller, settled: false, promise: null };
    inventoryWork.current = next;
    setResult({ api, stamp: key, status: 'checking' });
    next.promise = (async () => {
      try {
        const inventory = await api.verifyInventory({ scope, expectedRevision, signal: controller.signal,
          isCurrent: () => !controller.signal.aborted && connection.session.getState().view?.selection?.workspaceId === workspaceId });
        if (controller.signal.aborted) return null;
        const readyEntry = { api, stamp: key, status: 'ready', inventory };
        if (cache) {
          cache.set(key, readyEntry);
          if (cache.size > 8) {
            const oldest = cache.keys().next().value;
            cache.delete(oldest);
          }
        }
        setResult(readyEntry);
        return inventory;
      } catch (error) {
        if (!controller.signal.aborted) {
          cache?.delete(key);
          setResult({ api, stamp: key, status: 'error', error });
        }
        return null;
      } finally {
        next.settled = true;
      }
    })();
    return next.promise;
  }, [api, connection, enabled, scope, workspaceId, workspaceUid]);
  useEffect(() => {
    if (!enabled) return undefined;
    if (getReadyInventoryCache(api)?.get(stamp)?.api === api) return undefined;
    // An operation may finish without changing coverage (cancel, no-op or
    // failure). Wait for that edge rather than leaving Checking indefinitely.
    let disposed = false;
    let unsubscribe;
    const start = () => {
      if (disposed) return;
      if (connection.audio.pending && connection.audio.whenIdle) {
        unsubscribe = connection.audio.whenIdle(start);
      } else void verify();
    };
    const timer = setTimeout(start, 0);
    return () => { disposed = true; clearTimeout(timer); unsubscribe?.(); };
  }, [api, connection, enabled, stamp, verify]);
  useEffect(() => () => {
    inventoryWork.current?.controller.abort();
    inventoryWork.current = null;
  }, [api, scope]);

  const [catalog, setCatalog] = useState(() => {
    if (!api || !isBrowserTtsSpeechSupported({ synth })) return null;
    const initial = readBrowserVoices(synth);
    return initial.length ? { synth, voices: initial } : null;
  });
  useEffect(() => {
    if (!api || !isBrowserTtsSpeechSupported({ synth })) return undefined;
    const controller = new AbortController();
    const publish = voices => setCatalog(prev => (
      prev?.synth === synth && prev.voices.length === voices.length
      && prev.voices.every((v, idx) => bookBrowserVoiceKey(v) === bookBrowserVoiceKey(voices[idx])
          && v.default === voices[idx].default && v.localService === voices[idx].localService) ? prev : { synth, voices }
    ));
    const read = () => publish(readBrowserVoices(synth));
    const initial = readBrowserVoices(synth);
    if (initial.length) queueMicrotask(() => { if (!controller.signal.aborted) publish(initial); });
    else void waitForBrowserVoices(synth, { signal: controller.signal }).then(voices => {
      if (!controller.signal.aborted) publish(voices);
    });
    synth.addEventListener?.('voiceschanged', read, { signal: controller.signal });
    return () => controller.abort();
  }, [api, synth]);

  const cachedInventory = enabled ? getReadyInventoryCache(api)?.get(stamp) : null;
  const currentInventory = (result?.api === api && result?.stamp === stamp && enabled ? result : null)
    ?? (cachedInventory?.api === api ? cachedInventory : null);
  const inventory = currentInventory?.inventory ?? null;
  const verified = useMemo(() => {
    if (!inventory) return null;
    const bindings = new Map(inventory.slots.flatMap(slot => slot.stored.map(row => [recordingKey(slot.target, slot.channel, row.fingerprint), row])));
    return ({ target, descriptor, fingerprint }) => bindings.get(recordingKey(target, descriptor.channel, fingerprint));
  }, [inventory]);
  const targets = useMemo(() => api && workspaceId ? listBookPortableTargets(snapshot, workspaceId) : [], [api, snapshot, workspaceId]);
  const browser = useMemo(() => {
    if (!api || !isBrowserTtsSpeechSupported({ synth })) return { status: 'unavailable', channels: [] };
    if (!catalog || catalog.synth !== synth) return { status: 'checking', channels: [] };
    const runtime = readBookOrdinaryRuntime(browserConfig && { system: 'browser', browser: browserConfig }, !browserConfig);
    const byChannel = Object.fromEntries(channels.map(channel => {
      const choices = targets.filter(target => target.representation !== 'full-conversation' && hasContent(target, channel)).map(target =>
        resolveBookOrdinaryLive(runtime, target.doc, target.block, target.segment, channel,
          BOOK_PORTABLE_KINDS[target.representation], catalog.voices, true));
      const voices = [...new Map(choices.flatMap(({ voice }) => voice ? [[bookBrowserVoiceKey(voice), voice]] : [])).values()];
      return [channel, { voices, unavailable: choices.some(row => row.status !== 'unassigned' && !row.voice) }];
    }));
    const ready = channels.filter(channel => byChannel[channel].voices.length);
    return { status: ready.length ? 'ready' : 'unavailable', channels: ready, byChannel };
  }, [api, browserConfig, catalog, synth, targets]);
  const localProof = useMemo(() => {
    if (!assigned) return { status: 'unavailable', channels: [] };
    if (!verified) return { status: currentInventory?.status === 'error' ? 'unavailable' : 'checking', channels: [] };
    const options = { ordinaryPlayback: readBookOrdinaryRuntime({ system: 'local', local: localConfig, browser: browserConfig }), audioSourceMode: 'custom-local' };
    const ready = channels.filter(channel => targets.some(({ doc, block, segment, native, representation }) => {
      const requests = native.slot ? planBookAtomicPlayback(doc, block, native.slot, channel, options)
        : representation === 'split' ? getBookSplitPlaybackRequests(doc, block, segment, channel, options)
          : getBookFullPlaybackRequests(doc, block, channel, options);
      return requests.some(request => verified(request)?.status === 'ready');
    }));
    return { status: ready.length ? 'ready' : 'unavailable', channels: ready };
  }, [assigned, browserConfig, currentInventory?.status, localConfig, targets, verified]);
  const legacyFallback = JSON.stringify([value?.policy, value?.policies, value?.tts]);
  const rememberedId = remembered?.packageId;
  const rememberedRevision = remembered?.revision;
  const ordinaryActive = Boolean(value?.ordinary?.system &&
    (presetService?.hasOverrides?.({ workspaceUid, packageId: rememberedId, revision: rememberedRevision }) ?? true));
  const presetStamp = useMemo(() => ({ stamp, ordinaryActive, verified, rememberedId, rememberedRevision, catalog, overrideRevision, browserConfig, legacyFallback }),
    [stamp, ordinaryActive, verified, rememberedId, rememberedRevision, catalog, overrideRevision, browserConfig, legacyFallback]);
  const [presetProof, setPresetProof] = useState(null);
  useEffect(() => {
    if (!presetService || !rememberedId || (!verified && !catalog && isBrowserTtsSpeechSupported({ synth }))) return undefined;
    const controller = new AbortController();
    void presetService.isRememberedPlayable(scope, verified ?? noVerifiedRecording, controller.signal).then(ready => {
      if (!controller.signal.aborted) setPresetProof({ stamp: presetStamp, ready });
    }, () => {
      if (!controller.signal.aborted) setPresetProof({ stamp: presetStamp, ready: false });
    });
    return () => controller.abort();
  }, [presetService, presetStamp, rememberedId, scope, verified, catalog, synth]);
  const preset = !rememberedId ? 'unavailable'
    : presetProof?.stamp !== presetStamp ? 'checking' : presetProof.ready ? 'ready'
      : verified || currentInventory?.status === 'error' ? 'unavailable' : 'checking';
  const refreshing = Boolean(cachedInventory && currentInventory?.status === 'checking');
  return { browser, refreshing, previousSlots: refreshing ? cachedInventory.inventory.slots.length : null,
    local: localProof.status, localChannels: localProof.channels, preset, voices: catalog?.voices ?? noVoices, inventory, inventoryStatus: currentInventory?.status ?? 'checking',
    inventoryError: currentInventory?.error, coverageRevision, verify };
}

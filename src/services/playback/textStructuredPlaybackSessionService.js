import {
  TEXT_STRUCTURED_PLAYBACK_CONTEXT,
  TEXT_STRUCTURED_PLAYBACK_SCOPES,
  resolveStructuredTextPlaybackOrder,
  resolveStructuredTextPlaybackCommand
} from '../../domain/text/textStructuredPlaybackDomain.js';
import {
  TEXT_STRUCTURED_ORDER_MODES,
  TEXT_STRUCTURED_PLAYBACK_REPRESENTATION_MODES,
  TEXT_STRUCTURED_REPEAT_MODES,
  resolveStructuredTextPlaybackChannelOrder,
  resolveStructuredTextPlaybackChannelSteps
} from '../../domain/text/textStructuredPlaybackPreferenceDomain.js';
import { TEXT_STRUCTURED_RUNTIME_PLAYBACK_STEP_TYPES } from '../../domain/text/textStructuredRuntimePlaybackPlanDomain.js';
import { bookHeadingBoundarySteps } from '../../domain/text/bookQaHeadingAudioDomain.js';
import { bookNavigationGroup, bookStepIdentity, resolveBookStepDelay } from '../../domain/text/bookPlaybackDomain.js';

const FAST_SETTLE_STEP_THRESHOLD_MS = 15;
const FAST_SETTLE_PASS_THRESHOLD_MS = 60;
const FAST_STEP_YIELD_MS = 16;
const FAST_PASS_BACKOFF_STEP_MS = 40;
const FAST_PASS_MAX_YIELD_MS = 250;
const BOOK_SKIP_NOTICE_DELAY_MS = 400;
const BOOK_SKIP_NOTICE_REASONS = new Set(['missing', 'other-profile', 'unpaired', 'ambiguous', 'voice-unavailable', 'speech-unsupported']);

const waitPlaybackFeelDelay = async ({ durationMs, waitWhilePaused, stopSignalRef, playbackSessionRef, playbackSession, pauseStateRef }) => {
  let remaining = Math.max(0, Number(durationMs) || 0);
  while (remaining > 0) {
    if (stopSignalRef.current || playbackSession !== playbackSessionRef.current) return false;
    await waitWhilePaused();
    if (stopSignalRef.current || playbackSession !== playbackSessionRef.current) return false;
    const slice = Math.min(100, remaining);
    await new Promise(resolve => setTimeout(resolve, slice));
    if (!pauseStateRef?.current) remaining -= slice;
  }
  return !(stopSignalRef.current || playbackSession !== playbackSessionRef.current);
};

const buildScopedBlockGroups = ({ scopedList, documentTree }) => {
  const byBlock = new Map();
  scopedList.forEach(item => {
    if (!byBlock.has(item.blockId)) byBlock.set(item.blockId, []);
    byBlock.get(item.blockId).push(item);
  });
  return [...byBlock.entries()].map(([blockId, items]) => {
    const block = (documentTree?.blocks || []).find(candidate => candidate?.id === blockId) || null;
    return { blockId, block, items };
  }).filter(group => group.block && group.items.length);
};

const shouldStop = ({ stopSignalRef, playbackSessionRef, playbackSession }) =>
  stopSignalRef.current || playbackSession !== playbackSessionRef.current;

const resumeSilentAnchor = ({ silentAudioRef }) => {
  if (silentAudioRef.current?.paused) silentAudioRef.current.play().catch(() => {});
};

const bookCursor = (pass, index, step) => ({ pass, index, step });

export const readBookTransportTarget = (book, direction) => {
  const { plan, expanded } = book;
  const navigation = book.navigation ?? book.cursor;
  const index = navigation?.index ?? 0;
  const pass = navigation?.pass ?? 0;
  const current = navigation?.step ?? plan.entries[index];
  const key = bookStepIdentity(current);
  if (plan.playbackLevel && plan.playbackLevel !== 'sentence') {
    const group = step => bookNavigationGroup(step, plan.playbackLevel);
    const active = group(plan.entries[index]);
    if (direction === 'next') {
      const next = plan.entries.findIndex((step, i) => i > index && group(step) !== active);
      return next >= 0 ? bookCursor(pass, next, plan.entries[next])
        : pass + 1 < plan.repeatLimit ? bookCursor(pass + 1, 0, plan.entries[0]) : null;
    }
    let previous = index - 1;
    while (previous >= 0 && group(plan.entries[previous]) === active) previous--;
    if (previous < 0) return null;
    while (previous > 0 && group(plan.entries[previous - 1]) === group(plan.entries[previous])) previous--;
    return bookCursor(pass, previous, plan.entries[previous]);
  }
  const candidateAt = (entry, entryIndex, eligible) => {
    const steps = expanded.get(entryIndex) ?? [entry];
    if (direction === 'prev') {
      const match = steps.findLast(eligible);
      return match && steps.find(step => bookStepIdentity(step) === bookStepIdentity(match));
    }
    return steps.find(eligible);
  };
  const delta = direction === 'prev' ? -1 : 1;
  for (let slot = index; slot >= 0 && slot < plan.entries.length; slot += delta) {
    const entry = plan.entries[slot];
    const steps = expanded.get(slot) ?? [entry];
    const position = steps.findIndex(step => bookStepIdentity(step) === key && step.channel === current.channel);
    const next = candidateAt(entry, slot, (step, stepIndex) => bookStepIdentity(step) !== key
      && (slot !== index || (delta < 0 ? stepIndex < position : stepIndex > position)));
    if (next) return bookCursor(pass, slot, next);
  }
  return direction === 'next' && pass + 1 < plan.repeatLimit ? bookCursor(pass + 1, 0, plan.entries[0]) : null;
};

const executeBookPlan = (args, plan, start = null, previous = null, expanded = new Map()) => {
  const {
    documentTree, safePlayTransition, continuePlayback, playbackContextRef, playbackSessionRef, stopSignalRef,
    pauseStateRef, waitWhilePaused, silentAudioRef, setIsPlaying, setIsPaused, setPlayingContext, setPlayingIndex,
    setCurrentIndex, setSpeakingPart, playStructuredChannel, playHeadingStep, playStructuredFullStep,
    resolveBlockChannelPlaybackPlan, prepareSplitStep, getPreparationStamp, playFullUnit, readUnitView, unitLaunchView, readUnitSettingsStamp, unitLaunchSettings,
    bookContentStamp, readBookContentStamp, isBookAuthorityCurrent = () => true, bookConnection, bookPreset,
    onBookCompleted, onBookLaunch, onBookTargetChange, finishBookPlayback = () => args.forceStopAll()
  } = args;
  const hasControlCenter = Boolean(bookConnection?.presetAudio);
  const hasCurrentAuthority = () => readBookContentStamp() === bookContentStamp && isBookAuthorityCurrent();
  if (!plan.entries.length || !bookContentStamp || !hasCurrentAuthority()) {
    args.onBookOutcome?.(plan, { status: plan.entries.length && bookContentStamp ? 'stale' : 'rejected' });
    return false;
  }
  const book = { plan, stamp: bookContentStamp, connection: bookConnection, isAuthorityCurrent: isBookAuthorityCurrent,
    preset: bookPreset, cursor: previous?.book.cursor ?? start, navigation: start, expanded, cancel: new AbortController() };
  let skipNoticeTimer;
  let skipNoticeVisible = false;
  const cancelSkipNoticeTimer = () => {
    clearTimeout(skipNoticeTimer);
    skipNoticeTimer = undefined;
  };
  book.clearSkipNotice = () => {
    cancelSkipNoticeTimer();
    if (!skipNoticeVisible) return;
    skipNoticeVisible = false;
    if (playbackContextRef.current?.book === book) args.onBookOutcome?.(plan, null);
  };
  book.cancel.signal.addEventListener('abort', book.clearSkipNotice, { once: true });
  const context = {
    kind: 'text-structured', context: TEXT_STRUCTURED_PLAYBACK_CONTEXT, documentTree, documentId: plan.workspaceId,
    documentTitle: documentTree.title, scope: plan.scope, boundary: plan.target?.boundary, commandTarget: plan.target,
    requestedRepresentation: plan.requestedRepresentation, savedPlaybackRepresentationMode: args.savedPlaybackRepresentationMode,
    playbackRepresentationMode: plan.requestedRepresentation, playbackOrderMode: plan.policy.order, playbackChannelMode: plan.policy.sequence,
    repeatMode: plan.policy.repeat, repeatCount: Number.isFinite(plan.repeatLimit) ? plan.repeatLimit : null,
    ...plan.timing, orderedList: plan.ordered, continuousPresentation: true, book,
    repeatPass: (start?.pass ?? 0) + 1,
    canNavigateTo: direction => Boolean(readBookTransportTarget(book, direction)),
    navigate(direction) {
      const next = readBookTransportTarget(book, direction);
      const owner = playbackContextRef.current;
      if (!next || owner?.book !== book) return false;
      book.unitWork?.controller.abort();
      book.cancel.abort();
      return executeBookPlan(args, plan, next, owner, expanded);
    },
    acceptStarted() {
      if (!book.attempt) return;
      book.cursor = book.attempt;
      book.attemptIssue = null;
      book.navigation = null;
      book.clearSkipNotice();
      book.pendingSkips = 0;
      if (book.attemptOverrideUnavailable) {
        args.onBookOutcome?.(plan, { status: 'override-unavailable' });
      } else if (book.overrideNotice) {
        args.onBookOutcome?.(plan, null);
      }
      book.overrideNotice = book.attemptOverrideUnavailable;
      const { step, pass } = book.cursor;
      const owner = playbackContextRef.current;
      owner.cursorSegmentId = step.item?.id ?? null;
      owner.blockId = step.cardId;
      owner.repeatPass = pass + 1;
      setCurrentIndex(step.item?.id ?? (step.kind === 'full' ? step.items[0]?.id : null));
      setPlayingIndex(step.kind === 'split' ? step.item.id : null);
      setSpeakingPart(step.channel);
    }
  };
  const transition = previous ? continuePlayback : safePlayTransition;
  transition(async () => {
    const token = playbackSessionRef.current;
    const owner = playbackContextRef.current;
    if (bookPreset && !previous) {
      try { await bookPreset.assertStart(); }
      catch {
        if (playbackContextRef.current === owner) finishBookPlayback(plan, { status: 'stale' });
        return;
      }
      if (playbackContextRef.current !== owner || token !== playbackSessionRef.current || stopSignalRef.current) return;
    }
    if (!hasCurrentAuthority()) {
      finishBookPlayback(plan, { status: 'stale' });
      return;
    }
    owner.pending = false;
    onBookLaunch?.(Boolean(previous));
    setPlayingContext(TEXT_STRUCTURED_PLAYBACK_CONTEXT);
    setIsPlaying(true);
    if (!previous) setIsPaused(false);
    if (!pauseStateRef.current) resumeSilentAnchor({ silentAudioRef });
    const current = () => !stopSignalRef.current && token === playbackSessionRef.current && hasCurrentAuthority();
    const pause = async () => {
      if (!current()) return false;
      await waitWhilePaused();
      return current();
    };
    const wait = durationMs => waitPlaybackFeelDelay({
      durationMs, waitWhilePaused, stopSignalRef, playbackSessionRef, playbackSession: token, pauseStateRef
    });
    const expand = (entry, steps) => (steps ?? []).flatMap(runtime => {
      if (!runtime.segmentId) return [{ ...entry, runtime }];
      const item = entry.items.find(segment => segment.id === runtime.segmentId);
      return item ? [{ ...entry, kind: 'split', item, content: runtime.content, runtime }] : [];
    });
    const unitFallback = entry => entry.items.filter(item => String(item[entry.channel] ?? '').trim())
      .map(item => ({ ...entry, kind: 'split', item, content: item[entry.channel], unitFallback: true }));
    const beginUnitWork = () => {
      const view = readUnitView?.();
      const controller = new AbortController();
      const work = {
        controller,
        isCurrent: () => current() && !controller.signal.aborted && readUnitView?.() === view
          && (!unitLaunchView || view?.policy === unitLaunchView.policy)
          && (!readUnitSettingsStamp || readUnitSettingsStamp() === unitLaunchSettings)
      };
      book.unitWork = work;
      return work;
    };
    const resolve = async entry => entry.kind === 'full'
      ? expand(entry, (await resolveBlockChannelPlaybackPlan({
        block: entry.block, fullBlock: entry.block, channel: entry.channel, representationMode: 'full', items: entry.items
      }))?.steps)
      : [entry];
    let prepared = null;
    const prepare = (step, index) => {
      if (!step || !current() || step.kind === 'heading' || step.kind === 'full-unit') return;
      const stamp = getPreparationStamp?.();
      if (!stamp) return;
      prepared = { step, index, stamp, value: Promise.resolve().then(() => step.kind === 'full'
        ? resolve(step) : prepareSplitStep?.(step.item, step.channel, step.block)).catch(() => undefined) };
    };
    const take = async (step, index) => {
      if (prepared?.step !== step || prepared.index !== index) return undefined;
      const { value, stamp } = prepared;
      prepared = null;
      const result = await value;
      return current() && getPreparationStamp?.() === stamp ? result : undefined;
    };
    let last = null;
    let startedCount = 0;
    let missedCount = 0;
    let issue = null;
    const setAttempt = (pass, index, step) => {
      // The attempt can be prepared before the delay. Only acceptStarted advances the resume cursor.
      const previous = book.attempt;
      const previousStep = previous?.step ?? book.navigation?.step ?? plan.entries[0];
      book.attempt = bookCursor(pass, index, step);
      if ((previous && previous === book.cursor) || step.channel !== previousStep.channel
        || bookStepIdentity(step) !== bookStepIdentity(previousStep)) onBookTargetChange?.();
    };
    const recordMiss = (step, attemptedIssue) => {
      missedCount++;
      const reason = attemptedIssue ?? { reason: 'missing', channel: step.channel };
      if (!issue || issue.reason === 'policy-skip' || (hasControlCenter && issue.reason === 'missing' && reason.reason !== 'policy-skip')) issue = reason;
      if (hasControlCenter && reason.reason !== 'policy-skip' && !reason.failure) book.pendingSkips = (book.pendingSkips ?? 0) + 1;
      if (!hasControlCenter || reason.failure || !BOOK_SKIP_NOTICE_REASONS.has(reason.reason)
        || skipNoticeTimer !== undefined || skipNoticeVisible || pauseStateRef.current || !current()) return;
      skipNoticeTimer = setTimeout(() => {
        skipNoticeTimer = undefined;
        if (!current() || playbackContextRef.current?.book !== book || book.cancel.signal.aborted || pauseStateRef.current) return;
        skipNoticeVisible = true;
        args.onBookOutcome?.(plan, { status: 'continuing' });
      }, BOOK_SKIP_NOTICE_DELAY_MS);
    };
    for (let pass = start?.pass ?? 0; pass < plan.repeatLimit && current(); pass++) {
      const passStarted = Date.now();
      let played = false;
      const firstIndex = pass === start?.pass ? start.index : 0;
      for (let index = firstIndex; index < plan.entries.length && current(); index++) {
        const entry = plan.entries[index];
        if (entry.kind === 'full') setAttempt(pass, index, pass === start?.pass && index === start.index ? start.step : entry);
        let steps = (entry.kind === 'full' ? await take(entry, index) : undefined) ?? await resolve(entry);
        if (!current()) break;
        if (!steps.length) recordMiss(entry);
        expanded.set(index, steps);
        if (start && pass === start.pass && index === start.index) {
          const offset = steps.findIndex(step => bookStepIdentity(step) === bookStepIdentity(start.step) && step.channel === start.step.channel);
          if (offset >= 0) steps = steps.slice(offset);
          else if ((entry.kind === 'full' || entry.kind === 'full-unit') && start.step.kind === 'split') {
            // A newly available Full recording cannot restore a Sentence cursor.
            if (entry.kind === 'full-unit') {
              const fallback = unitFallback(entry);
              const first = fallback.findIndex(step => step.item.id === start.step.item.id);
              steps = fallback.slice(Math.max(0, first));
            } else {
              const first = entry.items.findIndex(item => item.id === start.step.item.id);
              steps = entry.items.slice(Math.max(0, first)).filter(item => String(item[entry.channel] ?? '').trim())
                .map(item => ({ ...entry, kind: 'split', item, content: item[entry.channel] }));
            }
            expanded.set(index, steps);
          }
        }
        let consumedEdge = false;
        let unitWork = null;
        for (let offset = 0; offset < steps.length && current(); offset++) {
          const step = steps[offset];
          setAttempt(pass, index, step);
          if (!consumedEdge && last && (!hasControlCenter || !last.delayConsumed)) {
            if (!await wait(resolveBookStepDelay(last.step, step, plan.timing, last.pass !== pass, plan.playbackLevel))) break;
            last.delayConsumed = true;
          }
          consumedEdge = false;
          if (!await pause()) break;
          book.attemptIssue = null;
          book.attemptOverrideUnavailable = false;
          resumeSilentAnchor({ silentAudioRef });
          const following = steps[offset + 1] ?? plan.entries[index + 1];
          const prepareFollowing = () => prepare(following, steps[offset + 1] ? index : index + 1);
          if (step.kind === 'heading') await playHeadingStep(step.heading, token, prepareFollowing);
          else if (step.kind === 'full-unit') {
            unitWork = beginUnitWork();
            const result = unitWork.isCurrent() && playFullUnit
              ? await playFullUnit(step, { signal: unitWork.controller.signal, isCurrent: unitWork.isCurrent, prepareFollowing })
              : { status: 'discarded' };
            if (result.status === 'discarded' || (result.status === 'fallback' && !unitWork.isCurrent())) {
              if (current()) finishBookPlayback(plan, { status: 'stale' });
              return;
            }
            if (result.status === 'fallback') {
              steps = unitFallback(entry);
              expanded.set(index, steps);
              consumedEdge = true;
              offset = -1;
              if (!steps.length) recordMiss(step, book.attemptIssue);
              continue;
            }
          }
          else if (step.kind === 'full') {
            const fallback = await playStructuredFullStep(step.runtime, step.block, step.items[0], { prepareFollowing, returnFallback: true });
            if (fallback?.length && current()) {
              const replacement = expand(entry, fallback);
              steps = [...steps.slice(0, offset), ...replacement, ...steps.slice(offset + 1)];
              expanded.set(index, steps);
              consumedEdge = true;
              offset--;
              continue;
            }
          } else {
            if (step.unitFallback) {
              unitWork ??= beginUnitWork();
              if (!unitWork.isCurrent()) {
                if (current()) finishBookPlayback(plan, { status: 'stale' });
                return;
              }
            }
            const preparedRuntime = await take(step, index);
            if (!await pause()) break;
            if (step.unitFallback && !unitWork.isCurrent()) {
              if (current()) finishBookPlayback(plan, { status: 'stale' });
              return;
            }
            await playStructuredChannel(step.content, step.item, step.channel, {
              block: step.block, step: step.runtime, preparedRuntime, prepareFollowing,
              ...(step.unitFallback ? { isPlaybackCurrent: unitWork.isCurrent } : {}),
              ...(step.runtime?.ignoreSegmentVoiceOverride ? { ignoreSegmentOverride: true, representationMode: 'full' } : {})
            });
          }
          if (book.cursor === book.attempt) {
            last = { ...book.cursor, delayConsumed: false };
            played = true;
            startedCount++;
          }
          if (book.cursor !== book.attempt || book.attemptIssue) recordMiss(step, book.attemptIssue);
        }
      }
      if (!played) break;
      if (pass + 1 < plan.repeatLimit && Date.now() - passStarted < FAST_SETTLE_PASS_THRESHOLD_MS && !plan.timing.repeatDelayMs) {
        setAttempt(pass + 1, 0, plan.entries[0]);
        if (!await wait(FAST_PASS_BACKOFF_STEP_MS)) break;
      }
    }
    if (token !== playbackSessionRef.current || stopSignalRef.current) return;
    if (!hasCurrentAuthority()) {
      finishBookPlayback(plan, { status: 'stale' });
      return;
    }
    book.completed = startedCount > 0;
    if (book.completed) onBookCompleted?.(book);
    setPlayingIndex(null);
    const single = hasControlCenter && missedCount === 1 && !['document', 'from-here'].includes(plan.scope) && !start;
    const status = startedCount ? (missedCount ? 'partial' : 'completed')
      : issue?.reason === 'policy-skip' ? 'skipped' : issue?.failure ? 'failed' : single ? 'single-unavailable' : 'zero-start';
    finishBookPlayback(plan, { status, issue, startedCount, missedCount, trailingSkips: book.pendingSkips, hasControlCenter });
  }, context, previous);
  return true;
};

export const executeStructuredTextPlaybackSessionService = args => {
  if (args.bookPlan) return executeBookPlan(args, args.bookPlan, args.bookStart);
  const {
  documentTree,
  workspaceId,
  workspaceUid,
  startSegmentId = null,
  cursorSegmentId = null,
  blockId = null,
  unitId = null,
  virtualUnit = false,
  scope = TEXT_STRUCTURED_PLAYBACK_SCOPES.FROM_HERE,
  // The original low-level From Here adapter was workspace-wide.
  boundary = TEXT_STRUCTURED_PLAYBACK_SCOPES.DOCUMENT,
  channel,
  cardChannel = null,
  documentChannel = null,
  playbackChannelMode: requestedChannelMode,
  playbackOrderMode = TEXT_STRUCTURED_ORDER_MODES.SEQUENTIAL,
  playbackRepresentationMode = TEXT_STRUCTURED_PLAYBACK_REPRESENTATION_MODES.SPLIT,
  savedPlaybackRepresentationMode = playbackRepresentationMode,
  repeatMode = TEXT_STRUCTURED_REPEAT_MODES.ONCE,
  repeatCount = null,
  orderedListOverride = null,
  transportSegmentId = null,
  onPlaybackCursor = null,
  onPlaybackAccepted = null,
  onPlaybackCompleted = null,
  channelDelayMs = 0,
  segmentDelayMs = 0,
  safePlayTransition,
  playbackSessionRef,
  playbackContextRef,
  setIsPlaying,
  setIsPaused,
  pauseStateRef,
  stopSignalRef,
  silentAudioRef,
  waitWhilePaused,
  setPlayingContext,
  setPlayingIndex,
  setCurrentIndex,
  setSpeakingPart,
  playStructuredChannel,
  resolveBlockChannelPlaybackPlan = null,
  playStructuredFullStep = null,
  playHeadingStep = null,
  trackFullFallback = false,
  prepareSplitStep = null,
  getPreparationStamp = null,
  continuePlayback = null,
  continuation = null,
  atomicOnly = false,
  forceStopAll,
  addLog,
  random = Math.random
  } = args;
  const { DOCUMENT, CARD, FROM_HERE, UNIT } = TEXT_STRUCTURED_PLAYBACK_SCOPES;
  const explicitCard = scope === CARD ? documentTree?.blocks?.find(block => block.id === blockId) : null;
  const freshWorkspace = scope === DOCUMENT && !cursorSegmentId && !startSegmentId && !transportSegmentId;
  const orderedChannels = resolveStructuredTextPlaybackChannelOrder(requestedChannelMode);
  const stepsFor = (block, explicit = false) => playHeadingStep
    ? bookHeadingBoundarySteps(documentTree, block, orderedChannels, { explicit }) : [];
  const opening = freshWorkspace ? stepsFor(null, atomicOnly) : [];
  const standaloneCard = explicitCard ? stepsFor(explicitCard, atomicOnly) : [];
  const standalone = explicitCard ? standaloneCard : [
    ...opening, ...(freshWorkspace && !atomicOnly && playHeadingStep ? (documentTree?.blocks ?? []).flatMap(block => stepsFor(block)) : [])
  ];
  const allowEmpty = Boolean(standalone.length) && (freshWorkspace || Boolean(explicitCard));
  const resolved = resolveStructuredTextPlaybackCommand({
    documentTree, workspaceId, workspaceUid, startSegmentId, cursorSegmentId, blockId, unitId, virtualUnit,
    scope, boundary, channel, playbackChannelMode: requestedChannelMode, playbackRepresentationMode, allowEmpty
  });
  if (!resolved || (atomicOnly && !allowEmpty)) {
    addLog?.('Text Player', 'Playback not started: invalid target or no content for the selected Text Play mode.');
    return false;
  }

  const { playbackChannelMode, commandRepresentation: normalizedRepresentation } = resolved;
  const scopedList = atomicOnly ? [] : resolved.scopedList;
  const cursorId = transportSegmentId ?? resolved.cursorId;
  if (transportSegmentId != null && !scopedList.some(item => item.id === transportSegmentId)) return false;
  const fullTraversal = normalizedRepresentation === TEXT_STRUCTURED_PLAYBACK_REPRESENTATION_MODES.FULL;
  const fullRuntimeEnabled = fullTraversal
    && typeof resolveBlockChannelPlaybackPlan === 'function'
    && typeof playStructuredFullStep === 'function';

  const repeatCountProvided = repeatCount !== null && repeatCount !== undefined && repeatCount !== '';
  const requestedRepeatCount = repeatCountProvided ? Number(repeatCount) : Number.NaN;
  const finiteRepeatCount = Number.isFinite(requestedRepeatCount) ? Math.min(20, Math.max(1, Math.round(requestedRepeatCount))) : null;
  const repeatLimit = channel !== undefined || !scopedList.length ? 1 : repeatMode === TEXT_STRUCTURED_REPEAT_MODES.LOOP
    ? Number.POSITIVE_INFINITY
    : finiteRepeatCount || (repeatMode === TEXT_STRUCTURED_REPEAT_MODES.TWICE ? 2 : 1);
  const shuffleOrderActive = playbackOrderMode === TEXT_STRUCTURED_ORDER_MODES.SHUFFLE;
  const validItems = new Map(scopedList.map(item => [item.id, item]));
  const overrideValid = (shuffleOrderActive || transportSegmentId != null) && Array.isArray(orderedListOverride)
    && orderedListOverride.length === scopedList.length
    && new Set(orderedListOverride.map(item => item.id)).size === validItems.size
    && orderedListOverride.every(item => validItems.has(item.id));
  const firstOrder = overrideValid
    ? [...new Set(orderedListOverride.map(item => validItems.get(item.id).blockId))]
      .flatMap(id => scopedList.filter(item => item.blockId === id))
    : resolveStructuredTextPlaybackOrder({ list: scopedList, orderMode: playbackOrderMode, anchorId: cursorId, random });
  const commandTarget = Object.freeze({
    scope, boundary: scope === TEXT_STRUCTURED_PLAYBACK_SCOPES.FROM_HERE ? boundary : null,
    blockId, unitId, virtualUnit, segmentId: startSegmentId, channel: channel ?? null, cardChannel, ...(documentChannel ? { documentChannel } : {})
  });
  const makeSession = (orderedList, startId, pass) => {
    const first = orderedList.find(item => item.id === startId) ?? orderedList[0];
    return {
      context: TEXT_STRUCTURED_PLAYBACK_CONTEXT, kind: 'text-structured', documentTree,
      documentId: documentTree.id, documentTitle: documentTree.title,
      nowPlayingCardOrder: fullTraversal ? [...new Set(orderedList.map(item => item.blockId))] : null,
      temporarySplitCardIds: fullTraversal ? [...resolved.partialCardIds] : [],
      scope: atomicOnly ? 'heading' : scope, boundary: commandTarget.boundary, commandTarget: atomicOnly ? null : commandTarget,
      requestedRepresentation: resolved.requestedRepresentation, savedPlaybackRepresentationMode,
      exactChannel: channel ?? null, scopeStartSegmentId: startSegmentId || null,
      cursorSegmentId: first?.id ?? null, blockId: first?.blockId ?? null,
      playbackChannelMode, playbackOrderMode, playbackRepresentationMode: normalizedRepresentation,
      repeatMode, repeatCount: repeatLimit === Number.POSITIVE_INFINITY ? null : repeatLimit,
      channelDelayMs, segmentDelayMs, repeatPass: pass + 1,
      continuousPresentation: Boolean(continuePlayback),
      presentationSessionId: continuation?.presentationSessionId,
      baseList: resolved.fullList, orderedList,
      restart: item => executeStructuredTextPlaybackSessionService({
        ...args, transportSegmentId: item.id, orderedListOverride: orderedList,
        continuation: continuePlayback ? playbackContextRef.current : null
      })
    };
  };

  if (firstOrder.length) onPlaybackAccepted?.({ segmentId: cursorId ?? firstOrder[0].id,
    orderedList: shuffleOrderActive ? firstOrder : null, continuing: Boolean(continuation) });
  const transition = continuation ? continuePlayback : safePlayTransition;
  transition(async () => {
    const playbackSession = playbackSessionRef.current;

    setPlayingContext(TEXT_STRUCTURED_PLAYBACK_CONTEXT);
    setIsPlaying(true);
    if (!continuation) {
      setIsPaused(false);
      pauseStateRef.current = false;
    }
    const repeatLabel = repeatMode === TEXT_STRUCTURED_REPEAT_MODES.LOOP ? repeatMode : `${repeatLimit}×`;
    const representationLabel = fullRuntimeEnabled ? 'full' : normalizedRepresentation === TEXT_STRUCTURED_PLAYBACK_REPRESENTATION_MODES.FULL ? 'full→split (runtime unavailable)' : 'split';
    addLog?.('Text Player', `${documentTree.title || documentTree.id} • ${scope} • ${scopedList.length} segment${scopedList.length === 1 ? '' : 's'} • ${playbackChannelMode} • ${representationLabel} • ${playbackOrderMode} • ${repeatLabel}.`);

    if (!pauseStateRef.current && silentAudioRef.current) silentAudioRef.current.play().catch(() => {});

    const stopArgs = { stopSignalRef, playbackSessionRef, playbackSession };
    const waitGap = durationMs => waitPlaybackFeelDelay({
      durationMs, waitWhilePaused, ...stopArgs, pauseStateRef: continuePlayback ? pauseStateRef : null
    });
    // A prepared result belongs to one execution and one readable snapshot.
    // Only the immediately following step is prepared. A stale read is retried
    // through the normal resolver with its full scope and byte checks.
    const lookAhead = () => {
      let next;
      return {
        prepare(key, read) {
          if (!getPreparationStamp || next?.key === key || shouldStop(stopArgs)) return;
          const stamp = getPreparationStamp();
          if (stamp) next = { key, stamp, result: Promise.resolve().then(read).catch(() => undefined) };
        },
        async take(key) {
          if (next?.key !== key) return undefined;
          const { stamp, result } = next;
          next = null;
          const value = await result;
          return !shouldStop(stopArgs) && stamp === getPreparationStamp() ? value : undefined;
        }
      };
    };
    const playHeadings = async (steps, intro = false) => {
      const context = playbackContextRef?.current;
      if (intro && context?.sessionId === playbackSession) context.headingIntro = true;
      for (const step of steps) {
        if (shouldStop(stopArgs)) break;
        await waitWhilePaused();
        if (shouldStop(stopArgs)) break;
        setPlayingIndex(null);
        setSpeakingPart(step.channel);
        await playHeadingStep(step, playbackSession);
      }
      if (context?.sessionId === playbackSession) context.headingIntro = false;
    };
    let pass = 0;
    let fastPassStreak = 0;
    while (pass < repeatLimit && !shouldStop({ stopSignalRef, playbackSessionRef, playbackSession })) {
      const passStartedAt = Date.now();
      let fastStepStreak = 0;
      const orderedList = pass === 0 ? firstOrder
        : resolveStructuredTextPlaybackOrder({ list: scopedList, orderMode: playbackOrderMode, random });
      if (playbackContextRef) {
        const previous = playbackContextRef.current;
        playbackContextRef.current = {
          ...makeSession(orderedList, pass === 0 ? cursorId : null, pass), sessionId: playbackSession,
          presentationSessionId: previous?.presentationSessionId ?? playbackSession,
          lastStarted: previous?.lastStarted
        };
      }
      if (!scopedList.length) {
        await playHeadings(standalone);
        break;
      }
      if (pass === 0 && opening.length) await playHeadings(opening, true);
      const persistedOrderedList = shuffleOrderActive ? orderedList : null;
      const autoHeadings = playHeadingStep && (scope === DOCUMENT || scope === CARD || (scope === FROM_HERE && boundary !== UNIT));
      const firstCard = (orderedList.find(item => item.id === (pass === 0 ? cursorId : null)) ?? orderedList[0])?.blockId;
      const skipFirstHeading = pass === 0 && Boolean(cursorId);
      const continuedCard = scope === FROM_HERE ? validItems.get(startSegmentId)?.blockId : null;
      const bodyCards = new Set(orderedList.map(item => item.blockId));
      const intervening = new Map();
      if (autoHeadings && freshWorkspace) {
        // Anchor heading-only Cards to an authored neighbour while Body shuffle keeps its existing order.
        let previous = null;
        for (const block of documentTree.blocks) {
          if (bodyCards.has(block.id)) previous = block.id;
          else {
            const steps = stepsFor(block);
            if (steps.length) intervening.set(previous, [...(intervening.get(previous) ?? []), ...steps]);
          }
        }
        if (intervening.has(null)) await playHeadings(intervening.get(null));
      }
      let previousCard = null;
      const enterCard = async (item, block) => {
        if (!autoHeadings || previousCard === item.blockId) return;
        if (intervening.has(previousCard) && previousCard) await playHeadings(intervening.get(previousCard));
        previousCard = item.blockId;
        if (item.blockId === continuedCard || (skipFirstHeading && item.blockId === firstCard)) return;
        const steps = stepsFor(block);
        if (!steps.length) return;
        const context = playbackContextRef?.current;
        if (context?.sessionId === playbackSession) {
          context.cursorSegmentId = item.id;
          context.blockId = item.blockId;
        }
        await playHeadings(steps);
      };
      const playSplitItems = async (items, firstItemIndex, { partialBlock = null, hasNextGroup = false, plans = null } = {}) => {
        const prepared = lookAhead();
        for (let itemIndex = firstItemIndex; itemIndex < items.length; itemIndex += 1) {
          const item = items[itemIndex];
          if (shouldStop({ stopSignalRef, playbackSessionRef, playbackSession })) break;
          await waitWhilePaused();
          if (shouldStop({ stopSignalRef, playbackSessionRef, playbackSession })) break;
          if (autoHeadings && !partialBlock && previousCard !== item.blockId) {
            await enterCard(item, documentTree.blocks.find(block => block.id === item.blockId));
            if (shouldStop(stopArgs)) break;
          }

          resumeSilentAnchor({ silentAudioRef });
          const suppressHighlight = !partialBlock && normalizedRepresentation === TEXT_STRUCTURED_PLAYBACK_REPRESENTATION_MODES.FULL;
          setPlayingIndex(suppressHighlight ? null : item.id);
          setCurrentIndex(item.id);
          if (playbackContextRef?.current?.sessionId === playbackSession) {
            playbackContextRef.current.cursorSegmentId = item.id;
            playbackContextRef.current.blockId = item.blockId;
          }
          onPlaybackCursor?.({ documentId: documentTree.id, segmentId: item.id, blockId: item.blockId, orderedList: persistedOrderedList });
          const channelSteps = resolveStructuredTextPlaybackChannelSteps(item, playbackChannelMode);

          for (let stepIndex = 0; stepIndex < channelSteps.length; stepIndex += 1) {
            const step = channelSteps[stepIndex];
            if (shouldStop({ stopSignalRef, playbackSessionRef, playbackSession })) break;
            await waitWhilePaused();
            if (shouldStop({ stopSignalRef, playbackSessionRef, playbackSession })) break;

            setSpeakingPart(step.channel);
            const stepStartedAt = Date.now();
            if (partialBlock || prepareSplitStep) {
              const nextItem = items[itemIndex + 1];
              const following = channelSteps[stepIndex + 1];
              const followingItem = following ? item : nextItem;
              const followingStep = following || (nextItem && resolveStructuredTextPlaybackChannelSteps(nextItem, playbackChannelMode)[0]);
              const preparedRuntime = await prepared.take(`${item.id}:${step.channel}`);
              if (shouldStop(stopArgs)) break;
              await playStructuredChannel(step.content, item, step.channel, {
                ...(partialBlock ? { block: partialBlock, step: plans.get(step.channel)?.get(item.id) } : {}),
                preparedRuntime,
                prepareFollowing: prepareSplitStep && followingStep ? () => prepared.prepare(
                  `${followingItem.id}:${followingStep.channel}`, () => prepareSplitStep(followingItem, followingStep.channel, partialBlock)
                ) : null
              });
            } else {
              await playStructuredChannel(step.content, item, step.channel);
            }
            const stepElapsedMs = Date.now() - stepStartedAt;
            fastStepStreak = stepElapsedMs < FAST_SETTLE_STEP_THRESHOLD_MS ? (fastStepStreak + 1) : 0;

            const hasNextChannel = stepIndex < channelSteps.length - 1;
            if (hasNextChannel) {
              const effectiveChannelDelayMs = Number(channelDelayMs) > 0
                ? channelDelayMs
                : (fastStepStreak >= 2 ? FAST_STEP_YIELD_MS : 0);
              if (effectiveChannelDelayMs > 0) {
                const keepGoing = await waitGap(effectiveChannelDelayMs);
                if (!keepGoing) break;
              }
            }
          }

          if (shouldStop({ stopSignalRef, playbackSessionRef, playbackSession })) break;
          if (itemIndex < items.length - 1 || hasNextGroup) {
            const effectiveSegmentDelayMs = Number(segmentDelayMs) > 0
              ? segmentDelayMs
              : (fastStepStreak >= 2 ? FAST_STEP_YIELD_MS : 0);
            if (effectiveSegmentDelayMs > 0) {
              const keepGoing = await waitGap(effectiveSegmentDelayMs);
              if (!keepGoing) break;
            }
          }
        }
      };
      if (fullRuntimeEnabled) {
        const groups = buildScopedBlockGroups({ scopedList: orderedList, documentTree });
        // Full navigation is card-based: a cursor anywhere in a card restarts that
        // card's single Full artifact from its beginning.
        const cursorGroupIndex = pass === 0 && cursorId
          ? groups.findIndex(group => group.items.some(item => item.id === cursorId))
          : 0;
        const firstGroupIndex = cursorGroupIndex >= 0 ? cursorGroupIndex : 0;
        const channelOrder = resolveStructuredTextPlaybackChannelOrder(playbackChannelMode);
        const preparedFull = lookAhead();
        const readFull = (group, channel) => resolveBlockChannelPlaybackPlan({
          block: group.block, fullBlock: group.block, channel, allowFullArtifact: true,
          representationMode: TEXT_STRUCTURED_PLAYBACK_REPRESENTATION_MODES.FULL, items: group.items, segmentIds: null
        });

        for (let groupIndex = firstGroupIndex; groupIndex < groups.length; groupIndex += 1) {
          const group = groups[groupIndex];
          if (autoHeadings) await enterCard(group.items[0], group.block);
          if (shouldStop(stopArgs)) break;
          if (shouldStop({ stopSignalRef, playbackSessionRef, playbackSession })) break;
          await waitWhilePaused();
          if (shouldStop({ stopSignalRef, playbackSessionRef, playbackSession })) break;
          const hasNextGroup = groupIndex < groups.length - 1;
          if (resolved.partialCardIds.has(group.blockId)) {
            const segmentIds = group.items.map(item => item.id);
            const plans = new Map(channelOrder.map(channel => {
              const plan = resolveBlockChannelPlaybackPlan({
                block: group.block, channel, segmentIds, allowFullArtifact: false,
                representationMode: TEXT_STRUCTURED_PLAYBACK_REPRESENTATION_MODES.SPLIT,
                items: group.items
              });
              const steps = Array.isArray(plan?.steps) ? plan.steps : [];
              const splitSteps = steps.filter(step => step.segmentId
                && step.type !== TEXT_STRUCTURED_RUNTIME_PLAYBACK_STEP_TYPES.FULL_LOCAL
                && step.type !== TEXT_STRUCTURED_RUNTIME_PLAYBACK_STEP_TYPES.FULL_TTS);
              return [channel, new Map(splitSteps.map(step => [step.segmentId, step]))];
            }));
            await playSplitItems(group.items, 0, { partialBlock: group.block, hasNextGroup, plans });
            continue;
          }
          resumeSilentAnchor({ silentAudioRef });
          const cardFirstSegment = group.items[0]?.id || null;
          const resumeIndex = trackFullFallback && pass === 0 && groupIndex === firstGroupIndex && cursorId
            ? Math.max(0, group.items.findIndex(item => item.id === cursorId)) : 0;
          const reportCursor = segmentId => {
            if (playbackContextRef?.current?.sessionId === playbackSession) {
              playbackContextRef.current.cursorSegmentId = segmentId;
              playbackContextRef.current.blockId = group.blockId;
            }
            onPlaybackCursor?.({ documentId: documentTree.id, segmentId, blockId: group.blockId, orderedList: persistedOrderedList });
          };
          const onFallbackStep = trackFullFallback ? segmentId => {
            setCurrentIndex(segmentId);
            setPlayingIndex(segmentId);
            reportCursor(segmentId);
          } : null;
          if (cardFirstSegment) reportCursor(group.items[resumeIndex].id);

          for (let channelIndex = 0; channelIndex < channelOrder.length; channelIndex += 1) {
            const channel = channelOrder[channelIndex];
            const cached = getPreparationStamp ? await preparedFull.take(`${group.blockId}:${channel}`) : undefined;
            if (shouldStop(stopArgs)) break;
            const candidate = cached ?? readFull(group, channel);
            const plan = typeof candidate?.then === 'function' ? await candidate : candidate;
            if (shouldStop({ stopSignalRef, playbackSessionRef, playbackSession })) break;
            const plannedSteps = Array.isArray(plan?.steps) ? plan.steps : [];
            const steps = resumeIndex ? plannedSteps.filter(step => !step.segmentId
              || group.items.findIndex(item => item.id === step.segmentId) >= resumeIndex) : plannedSteps;
            const nextGroup = channelIndex + 1 < channelOrder.length ? group : groups[groupIndex + 1];
            const nextChannel = channelOrder[channelIndex + 1] ?? channelOrder[0];
            const prepareNextFull = getPreparationStamp && nextGroup && !resolved.partialCardIds.has(nextGroup.blockId)
              ? () => preparedFull.prepare(`${nextGroup.blockId}:${nextChannel}`, () => readFull(nextGroup, nextChannel)) : null;
            const preparedSplit = lookAhead();

            for (let stepIndex = 0; stepIndex < steps.length; stepIndex += 1) {
              const step = steps[stepIndex];
              if (shouldStop({ stopSignalRef, playbackSessionRef, playbackSession })) break;
              await waitWhilePaused();
              if (shouldStop({ stopSignalRef, playbackSessionRef, playbackSession })) break;
              resumeSilentAnchor({ silentAudioRef });

              const item = step.segmentId
                ? group.items.find(candidate => candidate.id === step.segmentId) || group.items[0]
                : group.items[0];
              const nextStep = steps[stepIndex + 1];
              const nextItem = nextStep?.segmentId && group.items.find(candidate => candidate.id === nextStep.segmentId);
              const prepareFollowing = prepareSplitStep && nextItem && !Object.hasOwn(nextStep, 'bookRuntime')
                ? () => preparedSplit.prepare(nextItem.id, () => prepareSplitStep(nextItem, nextStep.channel || channel, group.block))
                : prepareNextFull;
              setSpeakingPart(step.channel || channel);

              const stepStartedAt = Date.now();
              if (step.type === TEXT_STRUCTURED_RUNTIME_PLAYBACK_STEP_TYPES.FULL_LOCAL
                || step.type === TEXT_STRUCTURED_RUNTIME_PLAYBACK_STEP_TYPES.FULL_TTS) {
                setCurrentIndex(cardFirstSegment || item?.id || null);
                setPlayingIndex(null);
                if (trackFullFallback && cardFirstSegment) reportCursor(cardFirstSegment);
                await playStructuredFullStep(step, group.block, item, { onFallbackStep, prepareFollowing });
              } else {
                const preparedRuntime = prepareSplitStep ? await preparedSplit.take(item.id) : undefined;
                if (shouldStop(stopArgs)) break;
                if (onFallbackStep && step.segmentId) onFallbackStep(step.segmentId);
                else {
                  setCurrentIndex(cardFirstSegment || item?.id || null);
                  setPlayingIndex(null);
                }
                await playStructuredChannel(step.content, item, step.channel || channel, {
                  representationMode: TEXT_STRUCTURED_PLAYBACK_REPRESENTATION_MODES.FULL,
                  ignoreSegmentOverride: step.ignoreSegmentVoiceOverride !== false,
                  block: group.block,
                  step,
                  preparedRuntime,
                  prepareFollowing
                });
              }
              const stepElapsedMs = Date.now() - stepStartedAt;
              fastStepStreak = stepElapsedMs < FAST_SETTLE_STEP_THRESHOLD_MS ? (fastStepStreak + 1) : 0;

              const hasNextStep = stepIndex < steps.length - 1;
              if (hasNextStep) {
                const effectiveStepDelayMs = Number(segmentDelayMs) > 0
                  ? segmentDelayMs
                  : (fastStepStreak >= 2 ? FAST_STEP_YIELD_MS : 0);
                if (effectiveStepDelayMs > 0) {
                  const keepGoing = await waitGap(effectiveStepDelayMs);
                  if (!keepGoing) break;
                }
              }
            }

            if (shouldStop({ stopSignalRef, playbackSessionRef, playbackSession })) break;
            const hasNextChannel = channelIndex < channelOrder.length - 1;
            if (hasNextChannel && channelDelayMs > 0) {
              const keepGoing = await waitGap(channelDelayMs);
              if (!keepGoing) break;
            }
          }

          if (shouldStop({ stopSignalRef, playbackSessionRef, playbackSession })) break;
          if (hasNextGroup && segmentDelayMs > 0) {
            const keepGoing = await waitGap(segmentDelayMs);
            if (!keepGoing) break;
          }
        }
      } else {
        // Split follows sentence units. Shuffle only rearranges cards; within
        // each card, all sentences retain their authored sequence.
        const cursorItem = pass === 0 && cursorId ? validItems.get(cursorId) : null;
        const scopedCursorIndex = cursorItem
          ? orderedList.findIndex(item => fullTraversal ? item.blockId === cursorItem.blockId : item.id === cursorId) : 0;
        await playSplitItems(orderedList, Math.max(0, scopedCursorIndex));
      }
      if (previousCard && intervening.has(previousCard)) await playHeadings(intervening.get(previousCard));

      if (shouldStop({ stopSignalRef, playbackSessionRef, playbackSession })) break;
      pass += 1;
      if (pass < repeatLimit) {
        // Yield progressively when a whole loop pass settles instantaneously (e.g. missing TTS/audio)
        // so Stop/Cancel remains responsive without adding latency to normal audio playback.
        const passElapsedMs = Date.now() - passStartedAt;
        fastPassStreak = passElapsedMs < FAST_SETTLE_PASS_THRESHOLD_MS ? (fastPassStreak + 1) : 0;
        const floorDelayMs = fastPassStreak > 0
          ? Math.min(FAST_PASS_MAX_YIELD_MS, FAST_PASS_BACKOFF_STEP_MS * fastPassStreak)
          : 0;
        const nextPassDelayMs = Math.max(Number(segmentDelayMs) || 0, floorDelayMs);
        if (nextPassDelayMs > 0) {
          const keepGoing = await waitGap(nextPassDelayMs);
          if (!keepGoing) break;
        }
      }
    }

    if (playbackSession !== playbackSessionRef.current) return;
    setSpeakingPart(null);
    setPlayingIndex(null);
    if (!stopSignalRef.current) {
      if (!atomicOnly && (scope === DOCUMENT || (scope === FROM_HERE && boundary === DOCUMENT))) {
        const firstId = resolved.fullList.find(item => resolveStructuredTextPlaybackChannelSteps(item, playbackChannelMode).length)?.id || null;
        if (firstId) setCurrentIndex(firstId);
        onPlaybackCompleted?.({ documentId: documentTree.id, segmentId: firstId });
      }
      addLog?.('Text Player', 'Structured Text playback finished.');
      forceStopAll();
    }
  }, makeSession(firstOrder, cursorId, 0), continuation);

  return true;
};

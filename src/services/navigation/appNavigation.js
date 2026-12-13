import { useLayoutEffect, useRef } from 'react';
import { flushSync } from 'react-dom';

// The shell owns history. Components own dismissal, guards and transient data.
// Reconcile once after the layout effects of a commit, including replacements.
const layers = [];
let owner;
let queued = false;
const schedule = () => {
  if (queued || !owner) return;
  queued = true;
  queueMicrotask(() => {
    queued = false;
    owner?.sync();
  });
};

// Ask the browser for its native warning only while work is at risk.
// This never adds a fake history entry at the root of the application.
export function useUnloadGuard(atRisk) {
  useLayoutEffect(() => {
    if (!atRisk) return;
    const guard = event => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', guard);
    return () => window.removeEventListener('beforeunload', guard);
  }, [atRisk]);
}

export function useNavigationLayer(open, dismiss, kind = 'temporary', priority = 20) {
  const ref = useRef(null);
  useLayoutEffect(() => { ref.current = dismiss; });
  const layer = useRef({ dismiss: () => ref.current?.() });
  useLayoutEffect(() => {
    if (!open) return;
    const entry = Object.assign(layer.current, { kind, priority });
    layers.push(entry);
    layers.sort((a, b) => a.priority - b.priority);
    schedule();
    return () => {
      layers.splice(layers.indexOf(entry), 1);
      schedule();
    };
  }, [open, kind, priority]);
  return () => layers.at(-1) === layer.current;
}

function connect(current) {
  const history = window.history;
  const previous = history.state?.prolingo;
  const session = previous?.session || Math.random().toString(36).slice(2);
  let cursor = previous || { session, index: 0, depth: 0 };
  let pending = null;
  // A reload starts a fresh presentation even if the browser kept the
  // previous panel entry. Use startup policy for the first environment.
  let first = true;
  const write = (push, mode, depth) => {
    const kind = layers[depth - 1]?.kind;
    if (!push && cursor.mode === mode && cursor.depth === depth && cursor.kind === kind) return;
    const next = { session, index: cursor.index + Number(push), mode, depth, kind };
    history[push ? 'pushState' : 'replaceState']({ ...history.state, prolingo: next }, '');
    cursor = next;
  };
  const travel = delta => {
    if (!delta) return;
    pending = history.state.prolingo.index + delta;
    history.go(delta);
  };
  const sync = () => {
    if (pending !== null) return;
    const { mode } = current.current;
    const changed = cursor.mode !== mode;
    const depth = mode === 'landing' ? 0 : layers.length;
    // X/Cancel or an explicit ENV change already released these owners.
    // Consume only their entries before writing the new destination.
    const excess = cursor.depth - (changed ? 0 : depth);
    if (excess > 0) return travel(-excess);
    const push = !first && changed && cursor.mode && ![mode, cursor.mode].includes('landing');
    first = false;
    write(Boolean(push), mode, cursor.depth);
    while (cursor.depth < depth) write(true, mode, cursor.depth + 1);
  };
  const pop = event => {
    const target = event.state?.prolingo;
    if (target?.session !== session) return;
    const internal = pending === target.index;
    pending = null;
    if (!internal) {
      const delta = cursor.index - target.index;
      const before = layers.at(-1);
      if (before && delta > 0) {
        // A rejected close or a new discard prompt must retain the old entry.
        flushSync(before.dismiss);
        if (layers.includes(before)) return travel(delta);
        if (target.depth < layers.length || target.mode !== cursor.mode) {
          // A skipped history entry must not bypass the next guard.
          if (delta > 1) return travel(delta - 1);
          return travel(delta);
        }
      } else if (target.depth) {
        // Only explicitly safe destinations may be reconstructed. Never replay
        // commands, file pickers, draft edits, confirmations or playback.
        if (target.mode === cursor.mode && target.depth === layers.length + 1) {
          flushSync(() => current.current.reopen(target.kind));
        }
        if (layers.length !== target.depth || layers.at(-1)?.kind !== target.kind) return travel(delta);
      } else if (target.mode !== current.current.mode) {
        let allowed;
        flushSync(() => { allowed = current.current.navigate(target.mode); });
        if (!allowed) return travel(delta);
      }
    }
    cursor = target;
    schedule();
  };
  const escape = event => {
    const layer = layers.at(-1);
    if (!layer || event.key !== 'Escape' || event.isComposing || event.defaultPrevented) return;
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) layer.dismiss();
  };
  window.addEventListener('popstate', pop);
  window.addEventListener('keydown', escape, true);
  return { sync, dispose() {
    window.removeEventListener('popstate', pop);
    window.removeEventListener('keydown', escape, true);
  } };
}

export function useAppNavigation(enabled, route) {
  const current = useRef(route);
  useLayoutEffect(() => { current.current = route; });
  useLayoutEffect(() => {
    if (!enabled) return;
    owner = connect(current);
    return () => {
      owner.dispose();
      owner = undefined;
    };
  }, [enabled]);
  useLayoutEffect(schedule, [enabled, route.mode]);
}

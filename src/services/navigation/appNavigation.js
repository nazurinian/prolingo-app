import { useLayoutEffect, useRef } from 'react';
import { flushSync } from 'react-dom';
import { createNavigationAdapter, navigationId, resolvePath } from './navigationPath.js';

const surfaces = new Map();
const destinations = new Map();

// Register only inert view-openers. Never retain a callback in history.
export function useViewDestination(kind, openView, available = true) {
  const ref = useRef(null);
  useLayoutEffect(() => { ref.current = openView; });
  useLayoutEffect(() => {
    if (!available) return;
    const open = () => ref.current();
    destinations.set(kind, open);
    return () => { if (destinations.get(kind) === open) destinations.delete(kind); };
  }, [kind, available]);
}

let owner, restoring, queued = false;
const path = () => resolvePath([...surfaces.values()]);
const top = () => path().at(-1);
function schedule() {
  if (queued) return;
  queued = true;
  queueMicrotask(() => { queued = false; owner?.sync(); });
}

export const isSurfaceTop = kind => top()?.kind === kind;

export function requestVisit(commit) {
  if (!owner) return commit();
  return owner.visit(() => {
    let accepted;
    flushSync(() => { accepted = commit(); });
    return accepted;
  });
}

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

// One logical identity per open surface. A registration supplies dismissal
// capability, while the product path determines the actual history entries.
export function useNavigationLayer(open, dismiss, kind = 'temporary') {
  const ref = useRef(null);
  const node = useRef(null);
  useLayoutEffect(() => { ref.current = dismiss; });
  useLayoutEffect(() => {
    if (!open) return;
    const id = restoring?.kind === kind ? restoring.id : navigationId();
    const value = { kind, id, dismiss: () => ref.current?.() };
    surfaces.set(id, value);
    node.current = value;
    schedule();
    return () => {
      if (surfaces.get(id) === value) surfaces.delete(id);
      node.current = null;
      schedule();
    };
  }, [open, kind]);
  return () => Boolean(node.current && top() === node.current);
}

export function dismissTop() {
  const target = top();
  if (!target) return false;
  target.dismiss();
  return true;
}

export function useAppNavigation(enabled, route) {
  const current = useRef(route);
  useLayoutEffect(() => { current.current = route; });
  useLayoutEffect(() => {
    if (!enabled) return;
    const read = () => {
      const { mode, scope } = current.current;
      return { mode, nodes: mode === 'landing' ? [] : path().map(node => ({ ...node, scope: scope?.(node.kind) })) };
    };
    owner = createNavigationAdapter({
      browser: window, read,
      dismiss: node => flushSync(node.dismiss),
      navigate(mode) {
        const commit = current.current.navigate(mode);
        return commit && (() => {
          let ok;
          flushSync(() => { ok = commit(); });
          return ok;
        });
      },
      reopen(kind, scope, id) {
        if (current.current.scope?.(kind) !== scope) return false;
        restoring = { kind, id };
        try { flushSync(() => destinations.has(kind) ? destinations.get(kind)() : current.current.reopen(kind)); }
        finally { restoring = null; }
        return top()?.id === id;
      },
      warn: message => current.current.warn?.(message)
    });
    const escape = event => {
      if (!top() || event.key !== 'Escape' || event.isComposing || event.defaultPrevented) return;
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) dismissTop();
    };
    window.addEventListener('keydown', escape, true);
    return () => {
      window.removeEventListener('keydown', escape, true);
      owner.dispose();
      owner = undefined;
    };
  }, [enabled]);
  useLayoutEffect(schedule, [enabled, route.mode]);
}

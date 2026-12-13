// Parent rules describe the product tree, independent of DOM nesting,
// portal placement, hook count or which layout effect ran first.
const parents = {
  sidebar: [], tools: [], study: ['sidebar'],
  context: ['studio'], download: ['context', 'studio'], preview: ['download'],
  preset: ['preview', 'download', 'context', 'studio'], naming: ['preset'],
  picker: ['preset', 'preview', 'download', 'context', 'studio', 'card', 'quick'],
  voice: ['picker', 'preset', 'download', 'context', 'studio', 'card', 'quick', 'sidebar'],
  review: ['quick', 'studio', 'data', 'card'], generate: ['studio', 'card'],
  notice: ['details'], menu: ['study', 'sidebar'], overflow: ['sidebar', 'tools']
};
const roots = ['sidebar', 'tools', 'study'];
export function resolvePath(open) {
  const byKind = new Map(open.map(node => [node.kind, node]));
  const parentOf = node => {
    if (node.kind === 'confirmation') return null;
    for (const kind of parents[node.kind] ?? roots) {
      if (byKind.has(kind)) return byKind.get(kind);
    }
    return null;
  };
  const branch = node => {
    const path = [];
    while (node && !path.includes(node)) {
      path.unshift(node);
      node = parentOf(node);
    }
    return path;
  };
  const views = [...byKind.values()].filter(node => node.kind !== 'confirmation');
  const ancestors = new Set(views.map(parentOf));
  const leaf = views.filter(node => !ancestors.has(node)).at(-1);
  const result = branch(leaf);
  if (byKind.has('confirmation')) result.push(byKind.get('confirmation'));
  return result;
}

let nonce = 0;
export const navigationId = () => globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + '-' + (++nonce) + '-' + Math.random().toString(36).slice(2);
const prefix = (a, b) => a.length <= b.length && a.every((id, i) => b[i] === id);
const restorable = new Set(['sidebar', 'tools', 'study', 'details', 'reading', 'card', 'data', 'quick', 'studio', 'changes']);
export function createNavigationAdapter({ browser, read, dismiss, navigate, reopen, warn, timeout = 1000 }) {
  const history = browser.history;
  const epoch = navigationId();
  const known = new Map();
  let cursor, pending, stopped = false, local = false, serial = 0;
  const current = () => history.state?.prolingo;
  const ids = nodes => nodes.map(node => node.id);
  const clear = () => {
    if (pending) clearTimeout(pending.timer);
    pending = null;
  };
  const degrade = () => {
    clear();
    if (!local) warn?.('Browser navigation is out of sync. Use the in-app controls for this session.');
    local = true;
  };
  const lookup = state => {
    const row = state?.epoch === epoch && known.get(state.id);
    return row && row.index === state.index && row.mode === state.mode && state.version === 2
      && Array.isArray(state.path) && state.path.length === row.path.length && prefix(state.path, row.path) ? row : null;
  };
  const write = (push, mode, nodes) => {
    const index = (cursor?.index ?? 0) + Number(push);
    const path = ids(nodes);
    const row = { version: 2, epoch, id: navigationId(), index, mode, path };
    try {
      history[push ? 'pushState' : 'replaceState']({ ...history.state, prolingo: row }, '');
      if (current()?.id !== row.id) return degrade();
    } catch { return degrade(); }
    for (const [key, entry] of known) {
      if (entry.index === index || (push && entry.index > index)) known.delete(key);
    }
    cursor = { ...row, nodes: nodes.map(({ kind, scope }) => ({ kind, scope })) };
    known.set(row.id, cursor);
    if (known.size > 160) known.delete(known.keys().next().value);
  };
  const at = index => [...known.values()].find(row => row.index === index);
  // Normalizing an expired Forward entry can leave two safe copies of a
  // view. Locate the actual parent by identity instead of guessing a delta.
  function ancestor(row, depth) {
    for (let i = row.index - 1; i >= 0; i--) {
      const candidate = at(i);
      if (!candidate || candidate.mode !== row.mode) return null;
      if (candidate.path.length === depth && prefix(candidate.path, row.path)) return candidate;
    }
  }
  const reconcile = () => {
    if (local || stopped || !pending) return;
    const actual = lookup(current());
    if (pending.requiresReceipt) return degrade();
    if (actual && actual.id === pending.target.id) receive();
    else if (actual && actual.id !== pending.from.id) { clear(); receive(); }
    else degrade(); // Never execute a timed-out approval.
  };
  function go(from, target, done, requiresReceipt = false) {
    if (!from || !target || target.index === from.index || current()?.id !== from.id) return degrade();
    const request = { from, target, done, requiresReceipt, deadline: Date.now() + timeout, serial: ++serial };
    pending = request;
    request.timer = setTimeout(() => {
      if (pending === request) reconcile();
    }, timeout);
    try { history.go(target.index - from.index); }
    catch { degrade(); }
  }
  function sync() {
    if (pending || stopped || local) return;
    const { mode, nodes } = read();
    if (!cursor) write(false, mode, []);
    if (local) return;
    if (current()?.id !== cursor.id) return receive();
    const changed = cursor.mode !== mode;
    const path = ids(nodes);
    let common = 0;
    if (!changed) while (common < cursor.path.length && path[common] === cursor.path[common]) common++;
    // Close descendants to their real ancestor. For a sibling handoff
    // replace the existing child slot, preserving the root visit.
    const keep = common + Number(!changed && common < path.length && common < cursor.path.length);
    if (cursor.path.length > keep) {
      const target = ancestor(cursor, keep);
      if (!target || target.mode !== cursor.mode) return degrade();
      return go(cursor, target, () => { cursor = target; sync(); });
    }
    if (changed) write(![mode, cursor.mode].includes('landing'), mode, []);
    else if (common < keep) write(false, mode, nodes.slice(0, keep));
    while (!local && cursor.path.length < nodes.length) write(true, mode, nodes.slice(0, cursor.path.length + 1));
  }
  // Direct ENV changes with open children must settle the collapse before
  // committing consent. Native traversal already moved the browser.
  function visit(commit) {
    if (stopped || pending) return false;
    if (local || !cursor?.path.length) return commit();
    const from = cursor;
    const root = ancestor(from, 0);
    go(from, root, () => {
      if (!matches(from) || commit() === false) return go(root, from, sync);
      cursor = root;
      sync();
    }, true);
    return false;
  }
  function matches(row) {
    const { mode, nodes } = read();
    return mode === row.mode && nodes.length === row.path.length && prefix(ids(nodes), row.path);
  }
  function receive() {
    if (local || stopped || !cursor) return;
    const target = lookup(current());
    if (!target) return degrade();
    if (pending) {
      const request = pending;
      if (target.id === request.from.id) return;
      clear();
      if (target.id === request.target.id) {
        if (request.requiresReceipt && Date.now() >= request.deadline) return degrade();
        return request.done();
      }
    }
    if (target.id === cursor.id) return;
    const from = cursor;
    const { nodes, mode } = read();
    const restore = () => go(target, from, sync);
    if (!matches(from)) return restore();
    if (target.mode !== mode) {
      // Review possible stop/discard only from the actual source slot.
      // Once approved, require the real destination receipt before commit.
      return go(target, from, () => {
        if (!matches(from)) return sync();
        const commit = navigate(target.mode);
        if (!commit) return;
        go(from, target, () => {
          if (!matches(from) || !commit()) return restore();
          cursor = target;
          if (target.path.length) write(false, target.mode, []);
          sync();
        }, true);
      }, true);
    }
    if (target.index < from.index && nodes.length) {
      if (target.path.length === nodes.length && prefix(target.path, from.path)) {
        cursor = target;
        return;
      }
      if (!prefix(target.path, from.path)) return restore();
      const leaf = nodes.at(-1);
      const leaving = nodes.slice(target.path.length);
      // A jump through an editor must take its real guarded close path.
      // Keep the remaining parents until that dismissal has settled.
      if (leaving.some(node => !['sidebar', 'tools', 'study', 'details', 'notice', 'overflow', 'menu'].includes(node.kind))) {
        return go(target, from, () => {
          if (matches(from)) dismiss(leaf);
          sync();
        }, true);
      }
      for (const node of leaving.reverse()) {
        if (read().nodes.at(-1)?.id !== node.id) break;
        dismiss(node);
      }
      if (!matches(target)) return restore();
    } else if (target.path.length) {
      const next = target.nodes.at(-1);
      if (!prefix(from.path, target.path) || target.path.length !== nodes.length + 1 ||
          !restorable.has(next.kind) || !reopen(next.kind, next.scope, target.path.at(-1))) {
        cursor = target;
        write(false, mode, read().nodes);
        return;
      }
    }
    cursor = target;
    sync();
  }
  function resume() {
    if (pending) reconcile();
    else receive();
  }
  const visible = () => { if (browser.document?.visibilityState === 'visible') resume(); };
  browser.addEventListener('popstate', receive);
  browser.addEventListener('pageshow', resume);
  browser.document?.addEventListener('visibilitychange', visible);
  return { sync, visit, dispose() {
    stopped = true;
    clear();
    known.clear();
    browser.removeEventListener('popstate', receive);
    browser.removeEventListener('pageshow', resume);
    browser.document?.removeEventListener('visibilitychange', visible);
  } };
}

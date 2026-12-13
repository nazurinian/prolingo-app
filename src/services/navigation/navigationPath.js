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

const prefix = (a, b) => a.length <= b.length && a.every((id, i) => b[i] === id);
const restorable = new Set(['sidebar', 'tools', 'study', 'details', 'reading', 'card', 'data', 'quick', 'studio', 'changes']);
export function createNavigationAdapter({ browser, read, dismiss, navigate, reopen, warn, timeout = 1000 }) {
  const history = browser.history;
  const epoch = crypto.randomUUID();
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
    return row && row.index === state.index && row.mode === state.mode ? row : null;
  };
  const write = (push, mode, nodes) => {
    const index = (cursor?.index ?? 0) + Number(push);
    const path = ids(nodes);
    const row = { epoch, id: crypto.randomUUID(), index, mode, path };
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
  const reconcile = () => {
    if (local || stopped || !pending) return;
    const actual = lookup(current());
    if (actual && actual.id === pending.target.id) receive();
    else if (actual && actual.id !== pending.from.id) { clear(); receive(); }
    else degrade(); // Never execute a timed-out approval.
  };
  function go(from, target, done) {
    if (!from || !target || target.index === from.index || current()?.id !== from.id) return degrade();
    const request = { from, target, done, serial: ++serial };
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
      const target = at(cursor.index - cursor.path.length + keep);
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
    const root = at(from.index - from.path.length);
    go(from, root, () => {
      if (commit() === false) return go(root, from, sync);
      cursor = root;
      sync();
    });
    return false;
  }
  function receive() {
    if (local || stopped || !cursor) return;
    const target = lookup(current());
    if (!target) return degrade();
    if (pending) {
      const request = pending;
      if (target.id === request.from.id) return;
      clear();
      if (target.id === request.target.id) return request.done();
    }
    if (target.id === cursor.id) return;
    const from = cursor;
    const { nodes, mode } = read();
    const restore = () => go(target, from, sync);
    if (from.mode !== mode || !prefix(ids(nodes), from.path) || from.path.length !== nodes.length) return restore();
    if (target.mode !== mode) {
      if (target.path.length || !navigate(target.mode)) return restore();
    } else if (target.index < from.index && nodes.length) {
      if (!prefix(target.path, from.path)) return restore();
      // A history jump never bypasses an intermediate dirty or busy owner.
      if (from.index - target.index > 1) {
        const parent = at(from.index - 1);
        return go(target, parent, receive);
      }
      dismiss(nodes.at(-1));
      if (read().nodes.some(node => node.id === nodes.at(-1).id)) return restore();
    } else if (target.path.length) {
      const next = target.nodes.at(-1);
      if (!prefix(from.path, target.path) || target.path.length !== nodes.length + 1 ||
          !restorable.has(next.kind) || !reopen(next.kind, next.scope, target.path.at(-1))) return restore();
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

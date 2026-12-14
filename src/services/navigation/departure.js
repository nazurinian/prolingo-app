// Domain owners return decisions without releasing anything. Consent is
// valid only for the same set of owners and the same captured work.
const owners = new Set();
export function registerWork(inspect) {
  owners.add(inspect);
  return () => owners.delete(inspect);
}

export function prepareDeparture(reason, ask = message => window.confirm(message)) {
  const collect = () => [...owners].map(owner => ({ owner, ...owner(reason) }));
  const rows = collect();
  if (rows.some(row => row.busy)) return null;
  if (reason === 'reconnect') {
    const questions = rows.map(row => row.question).filter(Boolean);
    if (!ask(['Reconnect to the new library and end this Book session? Copy unsaved drafts first.', ...questions].join('\n\n'))) return null;
  } else {
    for (const row of rows) if (row.question && !ask(row.question)) return null;
  }
  let consumed = false;
  return () => {
    if (consumed) return false;
    consumed = true;
    const now = collect();
    if (now.length !== rows.length || now.some(({ owner, busy, token, question }, i) =>
      owner !== rows[i].owner || busy || token !== rows[i].token || question !== rows[i].question)) return false;
    for (const row of now) row.commit?.();
    return true;
  };
}

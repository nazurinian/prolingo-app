// A completion proof must start after the work being certified. Never
// borrow an in-flight preview, prefetch or inventory proof here.
export async function verifyBookCompletion(readCurrent, fingerprint, checkScope) {
  checkScope();
  const loaded = await readCurrent();
  checkScope();
  if (loaded.snapshotFingerprint !== fingerprint) {
    throw Object.assign(Error('Book changed. Refresh before continuing.'), { code: 'STALE_RESULT' });
  }
}

export function requireBookRoute(state, route) {
  if (state.pending || state.active?.library !== route.library || state.active?.generation !== route.generation) {
    throw Object.assign(Error('Book storage changed or maintenance is pending. Reconnect before continuing.'), { code: 'ROUTE_CHANGED' });
  }
}

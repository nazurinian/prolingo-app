// A single writer covers generation, packaging, recovery and release across tabs.
// Playback takes only the shared lifetime lock, so generation need not stop it.
let owner;
export const tableBusy = () => Boolean(owner);
export async function tableOperation(run, { release = false } = {}) {
  if (owner || !globalThis.navigator?.locks) return { status: 'busy' };
  const token = { cancelled: false };
  owner = token;
  try {
    return await navigator.locks.request('prolingo-table-audio', { ifAvailable: true }, lock => {
      if (!lock) return { status: 'busy' };
      if (!release) return run(token);
      return navigator.locks.request('prolingo-table-media', { ifAvailable: true },
        media => media ? run(token) : { status: 'protected' });
    });
  } finally {
    owner = null;
  }
}

export function withTableMedia(play) {
  if (!globalThis.navigator?.locks) return play();
  return navigator.locks.request('prolingo-table-media', { mode: 'shared' }, play);
}

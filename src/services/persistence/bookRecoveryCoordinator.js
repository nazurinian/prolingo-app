const sameRoute = (left, right) => left?.library === right?.library && left?.generation === right?.generation;

/** The host must send all Book mutations through runWrite and reserve candidate names. */
export const createBookRecoveryCoordinator = ({ locks, name, journal, capture }) => {
  if (typeof locks?.request !== 'function') throw Error('Book recovery requires cross-tab locking');
  const exclusive = operation => locks.request(name, { mode: 'exclusive' }, operation);
  const shared = operation => locks.request(name, { mode: 'shared' }, operation);
  const requireActive = (state, route) => {
    if (!route || !sameRoute(state.active, route)) throw Error('Book route changed; reconnect before writing or restoring');
  };
  const requireIntent = (state, id) => {
    const intent = state.pending;
    if (!intent || intent.id !== id) throw Error('Book recovery intent is no longer current');
    requireActive(state, intent.source);
    return intent;
  };
  const verify = async (library, proof) => {
    if ((await capture(library)).proof !== proof) throw Error('Book recovery proof changed; review a fresh checkpoint');
  };

  return {
    async readStartup() {
      return shared(() => journal.read());
    },
    async runWrite(route, operation) {
      return shared(async () => {
        const state = await journal.read();
        requireActive(state, route);
        if (state.pending) throw Error('Book recovery is pending; finish or cancel the restore');
        return operation(state.active.library);
      });
    },
    async begin({ id, route, candidate, safetyProof, expectedCandidateProof }) {
      return exclusive(async () => {
        const state = await journal.read();
        requireActive(state, route);
        if (state.pending || !id || !candidate || candidate === state.active.library
          || candidate === state.previous?.library || !safetyProof || !expectedCandidateProof) {
          throw Error('Book recovery requires a fresh candidate and verified safety checkpoint');
        }
        await verify(state.active.library, safetyProof);
        const pending = { id, source: state.active, candidate, safetyProof, expectedCandidateProof };
        await journal.commit(state.revision, { ...state, pending });
        return pending;
      });
    },
    async restoreCandidate(id, restore) {
      return exclusive(async () => {
        const state = await journal.read();
        const intent = requireIntent(state, id);
        const receipt = await restore(intent.candidate);
        if (receipt !== intent.expectedCandidateProof) throw Error('Restored Book candidate differs from the approved checkpoint');
      });
    },
    async publish(id) {
      return exclusive(async () => {
        const state = await journal.read();
        if (!state.pending && state.active.operationId === id) return state.active;
        const intent = requireIntent(state, id);
        await verify(intent.candidate, intent.expectedCandidateProof);
        await verify(intent.source.library, intent.safetyProof);
        const active = { library: intent.candidate, generation: intent.source.generation + 1, operationId: id };
        await journal.commit(state.revision, { ...state, active, previous: intent.source, pending: null });
        return active;
      });
    },
    async cancel(id) {
      return exclusive(async () => {
        const state = await journal.read();
        requireIntent(state, id);
        await journal.commit(state.revision, { ...state, pending: null });
      });
    },
    async rollback({ route, safetyProof, previousProof }) {
      return exclusive(async () => {
        const state = await journal.read();
        requireActive(state, route);
        if (state.pending || !state.previous || !safetyProof || !previousProof) throw Error('Book rollback requires both verified checkpoints');
        await verify(state.previous.library, previousProof);
        await verify(state.active.library, safetyProof);
        const active = { library: state.previous.library, generation: state.active.generation + 1 };
        await journal.commit(state.revision, { ...state, active, previous: state.active });
        return active;
      });
    }
  };
};

import { getBookBodyGenerationRequests } from '../../../src/domain/text/bookQaBodyAudioDomain.js';
import { planBookAtomicGeneration, planBookAtomicPlayback } from '../../../src/domain/text/bookQaHeadingAudioDomain.js';
import { resolveTextLibraryDocumentTree } from '../../../src/domain/text/textLibraryDomain.js';
import { readBookBodyAvailability } from '../../../src/services/audio/bookQaBodyAudioService.js';

export async function inspectAtomicRecording(connection, { cardId, channel, options }) {
  const snapshot = connection.session.getSnapshot();
  const workspace = resolveTextLibraryDocumentTree(snapshot, connection.session.getState().view.selection.workspaceId);
  const card = workspace.blocks.find(block => block.id === cardId);
  const slot = card ? 'heading' : 'mainTitle';
  const exact = planBookAtomicGeneration(workspace, card, slot, channel, options.preferences);
  const read = entry => readBookBodyAvailability(connection.audio, snapshot, entry, { withUrl: false });
  const selected = (await read(exact)).status;
  const playable = (await Promise.all(planBookAtomicPlayback(workspace, card, slot, channel, options).map(read)))
    .some(row => row.status === 'ready');
  return { selected, playable };
}

export async function checkLegacyCompositionPrerequisite(connection, cardId, options) {
  const snapshot = connection.session.getSnapshot();
  const workspace = resolveTextLibraryDocumentTree(snapshot, connection.session.getState().view.selection.workspaceId);
  const card = workspace.blocks.find(block => block.id === cardId);
  try {
    const requests = getBookBodyGenerationRequests(workspace, card, 'text', { full: true, options });
    return (await connection.audio.generateSequence(requests)).stopped?.code;
  } catch (error) {
    return error.code;
  }
}

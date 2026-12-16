import { bookDemoContent } from './bookDemoContent.js';
import { applyTextLibraryCommand } from './textLibraryCommandDomain.js';
import { createBookJsonExport } from './bookQaTransferDomain.js';

// Build a temporary authored library with fresh identities. Publish only via
// the normal import-copy command, including when all three demos are selected.
export function bookDemoCommand(type, documents, now = Date.now()) {
  let snapshot = { schemaVersion: 2, initialized: true, activeDocumentId: null, counters: {},
    collections: [], documents: [], blocks: [], contentUnits: [], segments: [], audioVariants: [] };
  const apply = (command, payload) => {
    const result = applyTextLibraryCommand(snapshot, { type: command, payload }, now);
    snapshot = result.snapshot;
    return result.result.id;
  };
  const names = new Set(documents.map(d => d.title));
  const packs = bookDemoContent.filter(d => type === 'all' || d.type === type).map(demo => {
    let title = demo.title;
    for (let i = 2; names.has(title); i++) title = demo.title + ' ' + i;
    const documentId = apply('document.create', { title, documentType: demo.type, textLanguage: 'en', meaningLanguage: 'id' });
    apply('document.update', { id: documentId, metadata: { bookMainTitleV1: { mode: 'custom', en: demo.title, id: demo.translation } } });
    const speakers = new Map();
    for (const card of demo.cards) {
      const blockId = apply('block.create', { documentId, title: card.title, blockType: card.type });
      const block = snapshot.blocks.find(row => row.id === blockId);
      apply('block.update', { id: blockId, metadata: { ...block.metadata, bookHeadingV1: { id: card.translation } } });
      let first = snapshot.contentUnits.find(u => u.blockId === blockId)?.id;
      for (const { speaker, pairs } of card.units) {
        if (speaker && !speakers.has(speaker)) speakers.set(speaker, apply('speaker.register', { documentId, label: speaker }));
        const unitId = first ?? apply('contentUnit.create', { blockId, kind: speaker ? 'turn' : 'paragraph', speakerId: speakers.get(speaker) });
        first = null;
        for (const [text, meaning] of pairs) apply('segment.create', { blockId, unitId, text, meaning });
      }
    }
    return createBookJsonExport(snapshot, { workspaceId: documentId }, 'workspace', now);
  });
  if (!packs.length) throw Error('Choose a Book demo.');
  const candidate = { packageType: 'prolingo-book-library', packageVersion: 1, textSchemaVersion: 2,
    audioBinaryIncluded: false, exportedAt: new Date(now).toISOString(), scope: 'root', packs };
  return { type: 'bookPack.import', payload: { candidate, destination: { kind: 'root' } } };
}

import { V510_SOURCE_LABELS, V510_SOURCE_KEYS } from '../../constants/datasetConstants';
import { downloadTextFile, sanitizeFilename } from '../../utils/audioUtils';
import { parseTableRecords, serializeTableRecords, validateTableRecords, canonicalizeTableContent } from '../../utils/csvUtils';
import { createEmptySourcePack, mergeSourcePackBaselines, serializeSourceFromMerged, parseLayerSourceRecords, normalizeDeckEntry } from '../../utils/multiSourceUtils';
import { resolveExportSourceMetadata } from '../../domain/dataset/exportSourceMetadataDomain';
import { readDecks, withTableWriter } from './tableWriter.js';

// Preserve values in MAIN hidden by attached layers. Sparse layers only own
// their existing rows and newly provided translations.
function rebuildSources(records, sources) {
  if (!sources.main) return createEmptySourcePack();
  const next = { ...sources };
  const main = new Map(parseTableRecords(sources.main.baselineContent).map(r => [r.id, r]));
  const embedded = records.map(row => ({ ...row }));
  let extended = false;
  for (const key of V510_SOURCE_KEYS.filter(k => k !== 'main')) {
    const fields = key === 'sentence' ? ['sentence', 'meaning'] : [key + 'En', key + 'Idn'];
    const layer = sources[key];
    if (!layer) {
      if (key === 'sentence') continue;
      if ([...main.values()].some(r => fields.some(f => r[f]))) { extended = true; continue; }
      if (!records.some(r => fields.some(f => r[f]))) continue;
    }
    const owned = new Set(parseLayerSourceRecords(layer?.baselineContent || '', key).map(r => r.vocabId));
    const rows = records.map((row, i) => {
      const original = main.get(row.id);
      if (!owned.has(row.id) && fields.every(f => (original?.[f] || '') === (row[f] || ''))) {
        if (key !== 'sentence' && fields.some(f => row[f])) extended = true;
        return { ...row, [fields[0]]: '', [fields[1]]: '' };
      }
      for (const f of fields) {
        embedded[i][f] = owned.has(row.id) ? original?.[f] || '' : '';
        if (key !== 'sentence' && embedded[i][f]) extended = true;
      }
      return row;
    });
    next[key] = { ...layer, filename: layer?.filename || key.toUpperCase() + '.csv',
      baselineContent: serializeSourceFromMerged(rows, key, sources) };
  }
  next.main = { ...sources.main, baselineContent: extended
    ? serializeTableRecords(embedded) : serializeSourceFromMerged(embedded, 'main') };
  if (serializeTableRecords(mergeSourcePackBaselines(next)) !== serializeTableRecords(records))
    throw Error('Source layers did not reproduce all card fields. The saved deck is unchanged.');
  return next;
}

export function buildSavedEntry(tableContent, sourcePack, sequenceHighWater, manualIdHighWater, importedRowCount) {
  const content = canonicalizeTableContent(tableContent);
  const records = parseTableRecords(content);
  const validation = validateTableRecords(records);
  if (records.length && !validation.isValid) throw Error(validation.errors.slice(0, 8).join('\n'));
  return { content, baselineContent: content, sources: rebuildSources(records, sourcePack),
    meta: resolveExportSourceMetadata(records, sequenceHighWater, manualIdHighWater, importedRowCount) };
}

export function exportStamp(date) {
  const pad = n => String(n).padStart(2, '0');
  return date.getFullYear() + '-' + pad(date.getMonth()+1) + '-' + pad(date.getDate()) + '_' +
    pad(date.getHours()) + pad(date.getMinutes()) + pad(date.getSeconds());
}

export async function exportSavedCsv(name, id, scope = 'master', queue) {
  try {
    const { content, filename } = await withTableWriter(() => {
      const raw = readDecks()[name];
      if (!id || raw?.deckId !== id) throw Error('Reopen the saved deck before exporting.');
      const { baselineContent, sources, meta } = normalizeDeckEntry(raw);
      const layer = V510_SOURCE_KEYS.includes(scope);
      const records = parseTableRecords(baselineContent).filter(r => scope !== 'study' || queue.has(r.id));
      const content = layer ? sources[scope]?.baselineContent : records.length && serializeTableRecords(records);
      if (!content) throw Error('No saved cards to export. Save Changes first.');
      const suffix = scope === 'study' ? '_study_queue' : layer ? '_' + scope.toUpperCase() : '';
      const base = sanitizeFilename(name) + suffix + '_' + exportStamp(new Date());
      if (!layer || scope === 'main') {
        try { localStorage.setItem('prolingo_csv_meta:' + base, JSON.stringify(meta)); }
        catch { window.alert('CSV will download, but this browser could not store the number history for re-import. Keep the original deck.'); }
      }
      return { content, filename: base + '.csv' };
    });
    downloadTextFile(content, filename);
    return true;
  } catch (error) { window.alert('Export failed. ' + error.message); return false; }
}

export const executeRemoveSourceLayerService = async ({
  key,
  isCsvDirty,
  sourcePack,
  sequenceHighWater,
  manualIdHighWater,
  importedRowCount,
  currentDeckName,
  setSourcePack,
  setTableContent,
  setCsvBaselineContent,
  setUndoStack,
  commitDeck,
  addLog
}) => {
      if (key === 'main') {
          alert('MAIN tidak bisa dilepas sendiri karena menjadi root dataset. Gunakan Import CSV Flat atau load MAIN baru.');
          return;
      }
      if (isCsvDirty) {
          alert('Simpan/Revert perubahan dulu sebelum melepas source.');
          return;
      }
      if (!confirm('Remove this layer from the saved deck? Its values will revert to MAIN and session undo will clear.')) return;
      const nextPack = { ...sourcePack, [key]: null };
      const mergedRecords = mergeSourcePackBaselines(nextPack);
      const mergedContent = serializeTableRecords(mergedRecords);
      const records = parseTableRecords(mergedContent);
      const meta = resolveExportSourceMetadata(records, sequenceHighWater, manualIdHighWater, importedRowCount);

      const entry = { content: mergedContent, baselineContent: mergedContent, sources: nextPack, meta };
      if (!await commitDeck(currentDeckName, entry)) return;
      setSourcePack(nextPack);
      setTableContent(mergedContent);
      setCsvBaselineContent(mergedContent);
      setUndoStack([]);
      addLog('Source', `${V510_SOURCE_LABELS[key]} detached.`);
};

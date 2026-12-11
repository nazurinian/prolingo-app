import { portableFilenameMatches, portableMime, portablePhysicalType } from '../../domain/text/bookPortableAudioManifestDomain.js';
import { exactRecoveryJson } from '../../domain/text/bookRecoveryIntegrityDomain.js';
import { parseProLingoTextAudioManifestJson, TEXT_AUDIO_MANIFEST_FILENAME } from '../../domain/text/textAudioManifestDomain.js';
import { validateBookAudioBytes } from '../audio/bookQaAudioBytes.js';
import { openPortableAudioZip, PORTABLE_ZIP_LIMITS } from '../audio/textStructuredAudioZipArchiveService.js';

const same = (left, right) => exactRecoveryJson(left) === exactRecoveryJson(right);
const assert = (condition, message) => { if (!condition) throw Error(message); };

export const readLegacyPortableEvidence = async files => {
  assert(files.length <= 16 && files.reduce((sum, file) => sum + file.size, 0) <= PORTABLE_ZIP_LIMITS.bytes,
    'Selected V1 Portable backups exceed the recovery limit');
  const evidence = new Map();
  let audioBytes = 0;
  for (const file of files) {
    const zip = await openPortableAudioZip(file);
    const members = new Map(zip.entries.map(entry => [entry.filename, entry]));
    const manifest = members.get(TEXT_AUDIO_MANIFEST_FILENAME);
    const index = members.get('AUDIO_INDEX.csv');
    assert(manifest && index, 'V1 Portable backup must contain its manifest and audio index');
    const parsed = parseProLingoTextAudioManifestJson(await (await zip.read(manifest, PORTABLE_ZIP_LIMITS.manifest)).text());
    assert(parsed.packageVersion === 2 && members.size === parsed.entries.length + 2
      && new Set(parsed.entries.map(row => row.filename)).size === parsed.entries.length, 'Unexpected V1 Portable manifest or members');
    await zip.read(index, PORTABLE_ZIP_LIMITS.manifest);
    for (const row of parsed.entries) {
      const member = members.get(row.filename);
      const codec = /\.wav$/iu.test(row.filename) ? 'wav' : 'mp3';
      assert(member && portablePhysicalType(row.identity, row.render)
        && portableFilenameMatches(row.filename, row.identity, row.render, codec), 'Invalid V1 Portable recording identity');
      audioBytes += member.uncompressedSize;
      assert(audioBytes <= PORTABLE_ZIP_LIMITS.bytes, 'V1 Portable recording bytes exceed the recovery limit');
      const blob = new Blob([await zip.read(member)], { type: portableMime(codec) });
      const { digest, bytes } = await validateBookAudioBytes(blob, codec);
      assert(bytes === row.size, 'V1 Portable recording byte count differs');
      const existing = evidence.get(row.identity);
      if (existing) {
        assert(existing.record.digest === digest && same(existing.record.render, row.render), 'V1 Portable copies disagree on recording bytes or render');
        existing.record.references.push(...row.references);
      } else {
        evidence.set(row.identity, { blob, record: { id: 'portable:' + row.identity, identity: row.identity, representation: row.representation,
          render: row.render, references: row.references, digest } });
      }
    }
  }
  return [...evidence.values()];
};

export const matchesLegacyPortableOwner = (portable, entry, original, variantId) => {
  if (!portable || portable.representation !== entry.kind || !same(portable.render, entry.descriptor)) return false;
  const doc = original.documents.find(row => row.id === entry.target.documentId);
  const card = original.blocks.find(row => row.id === entry.target.cardId);
  const segment = original.segments.find(row => row.id === entry.target.segmentId);
  if (!doc?.uid || !card?.uid || (entry.kind === 'split' && !segment?.uid)) return false;
  return portable.references.some(ref => ref.documentId === doc.id && ref.documentUid === doc.uid
    && ref.cardId === card.id && ref.cardUid === card.uid
    && ref.channel === entry.descriptor.channel && ref.voiceId === entry.descriptor.voiceId
    && (entry.kind === 'full' || (ref.segmentId === segment.id && ref.segmentUid === segment.uid && ref.audioVariantId === variantId)));
};

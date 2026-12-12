import { inspectPcmWav, wavFromPcm } from './audio.mjs';
import { decodePcm24k } from './hosts.mjs';
import { fixtureHash, londonPlan } from './london.mjs';

export async function composeSaved(ledger, root, input) {
  const { runId, card, unit } = input;
  const run = ledger.get('run', runId);
  if (!run || run.fixture !== fixtureHash) throw Error('Composition requires a London campaign.');
  if (unit && !card) throw Error('Select the Card for this Unit.');
  const expected = londonPlan({ scope: card || run.scope, language: run.language, representation: run.representation })
    .filter(target => !unit || target.unit === unit);
  const usable = ledger.list('item').filter(row => row.run === runId && row.clip && ['valid','cached'].includes(row.state));
  const model = input.model ?? [...new Set(usable.map(row => row.model))][0];
  const clips = expected.map(target => {
    const item = usable.find(row => row.model === model && row.target.id === target.id);
    const clip = item && ledger.get('clip', item.clip);
    if (!clip || clip.identity.fixture !== fixtureHash || clip.identity.target.text !== target.text
      || clip.identity.target.role !== target.role) throw Error(`Missing compatible original for ${target.id}.`);
    return { clip, target };
  });
  if (!clips.length) throw Error('This composition has no targets.');
  const chunks = [];
  let lastRole = null, size = 0;
  for (const { clip, target } of clips) {
    const original = ledger.original(clip.digest);
    if (!original) throw Error(`Checksum or audio lookup failed for ${target.id}.`);
    if (lastRole !== null) chunks.push(Buffer.alloc(48 * (lastRole === target.role ? 120 : 240)));
    const pcm = await decodePcm24k(original, clip.identity.codec, root, AbortSignal.timeout(15000));
    size += pcm.length;
    if (size > 22000000) throw Error('Composition exceeds its local resource limit.');
    chunks.push(pcm);
    lastRole = target.role;
  }
  const output = wavFromPcm(Buffer.concat(chunks), 24000);
  const { pcm: _pcm, ...metrics } = inspectPcmWav(output);
  const scope = unit || card || (run.scope === 'all' ? 'workspace' : run.scope);
  const identity = {
    config: model, fixture: fixtureHash, runtime: 'Saved audio composition', revision: 'composition-pcm24-v1',
    target: { id: `composition-${scope}-${run.representation}`, language: run.language,
      representation: 'composition', fixture: fixtureHash, card: card ?? null, unit: unit ?? null,
      text: clips.map(({ target }) => target.text).join(' ') },
    voice: 'ordered recorded voices', codec: 'wav', pauseMs: { sameRole: 120, differentRole: 240 },
    inputs: clips.map(({ clip, target }) => ({ clip: clip.id, digest: clip.digest, voice: clip.identity.voice, role: target.role }))
  };
  return ledger.atom(() => ledger.addAudio(output, identity, metrics, {
    redistribution: clips.every(({ clip }) => clip.redistribution)
  }));
}

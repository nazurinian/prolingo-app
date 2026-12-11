import { transferStatus } from './audio-studio-controls.mjs';
import assert from 'node:assert/strict';

const q = JSON.stringify;

export async function checkHf2Archives({ evaluate, waitFor, studio, generate, coverage, renderRate, record, result, selectMode, host, mixed, selectWorkspace, probe }) {
  await selectWorkspace(mixed);
  await selectMode('card');
  await evaluate(`window.__hf2Clean = ${host}.session.getSnapshot()`);
  const cardId = mixed.cards.find(card => card.type === 'paragraph').id;
  await generate('workspace', 37);
  await generate('card', 1, { cardId, reps: ['full-paragraph'] });
  const cardCoverage = await coverage(cardId);
  const workspaceCoverage = await coverage();
  const row = (groups, representation, channel = 'text') => groups.find(item => item.representation === representation && item.channel === channel);
  assert.equal(row(cardCoverage, 'split').statuses.ready, 8);
  assert.equal(row(cardCoverage, 'split', 'meaning').expected, 8);
  assert.equal(row(cardCoverage, 'split', 'meaning').statuses.ready ?? 0, 0);
  assert.equal(row(workspaceCoverage, 'split').statuses.ready, 37);
  assert.equal(row(workspaceCoverage, 'split', 'meaning').expected, 37);
  assert.equal(row(workspaceCoverage, 'split', 'meaning').statuses.ready ?? 0, 0);
  assert.equal(row(workspaceCoverage, 'section-composition').statuses.eligible, 3);
  assert.equal(row(workspaceCoverage, 'turn-composition').statuses.eligible, 8);
  assert.equal(row(workspaceCoverage, 'main-title').statuses.missing, 1);
  const bodyCount = (groups, status) => groups.filter(item => item.channel === 'text' &&
    (item.representation === 'split' || item.representation.startsWith('full-')))
    .reduce((total, item) => total + (item.statuses[status] || 0), 0);
  assert.equal(bodyCount(cardCoverage, 'ready'), 9);
  assert.deepEqual([bodyCount(workspaceCoverage, 'ready'), bodyCount(workspaceCoverage, 'missing')], [38, 3]);
  result.observations.coverage = { card: cardCoverage, workspace: workspaceCoverage };
  record('London fixture reproduces 9 Card Ready and 38 Workspace Ready / 3 Full Missing');

  await studio.open('transfer');
  await evaluate(`(() => {
    const audio = ${host}.audio;
    const capture = (method, kind) => {
      const run = audio[method];
      audio[method] = async (...args) => {
        const value = await run(...args);
        window.__hf2Archives[kind] = value;
        return value;
      };
    };
    window.__hf2Archives = {};
    window.__hf2ArchiveNames = [];
    document.addEventListener('click', event => {
      if (event.target instanceof HTMLAnchorElement && event.target.download) window.__hf2ArchiveNames.push(event.target.download);
    });
    capture('exportPortable', 'portable');
    capture('exportNormal', 'listening');
  })()`);
  const exportZip = async (kind, count) => {
    await studio.click(kind === 'portable' ? '[data-book-qa-portable-export-btn]' : '[data-book-qa-listening-export-btn]');
    const report = kind === 'portable' ? 'physical' : 'logical';
    const archive = kind === 'portable' ? 'Portable' : 'Listening';
    await waitFor(`${transferStatus}?.includes('Exported ${archive} Audio ZIP')`, 30000);
    assert.equal(await evaluate(`window.__hf2Archives.${kind}.report.${report}`), count);
  };
  assert.equal(await evaluate('document.querySelector("[data-book-qa-listening-profile]").value'), 'current');
  assert.equal(await evaluate('document.querySelector("[data-book-qa-portable-alternates]").checked'), true);
  await exportZip('portable', 38);
  await exportZip('listening', 49);
  const portable = await probe('module.inspectHf2Archive(window.__hf2Archives.portable.blob)');
  const listening = await probe('module.inspectHf2Archive(window.__hf2Archives.listening.blob)');
  const manifest = await evaluate(`window.__hf2Archives.portable.manifest`);
  const digestSet = files => files.filter(file => file.path.endsWith('.mp3')).map(file => file.digest).sort();
  assert.equal(manifest.packageVersion, 3);
  assert.equal(manifest.references.length, 38);
  assert.equal(portable.length, 40);
  assert.equal(listening.filter(file => file.path.endsWith('.wav') && file.sampleRate === 48000).length, 11);
  assert.deepEqual(digestSet(portable), digestSet(listening));
  for (const asset of manifest.assets) assert.equal(portable.find(item => item.path === asset.path)?.digest, asset.digest);
  assert(!listening.some(file => file.path.includes('_ID_')));
  const additive = await probe(`module.importHf2ArchiveToCleanSnapshot(window.__hf2Clean, ${q(mixed.id)}, window.__hf2Archives.portable.blob)`);
  assert.equal(additive.report.stopped, null);
  assert.equal(additive.report.logicalCommitted, 38);
  assert.equal(additive.splitReferences, 37);
  const reimport = await evaluate(`(async () => {
    const result = await ${host}.audio.importPortable([new File([window.__hf2Archives.portable.blob], 'roundtrip.zip')], { workspaceId: ${q(mixed.id)} });
    return { alreadyAvailable: result.alreadyAvailable, logicalCommitted: result.logicalCommitted, stopped: result.stopped };
  })()`);
  assert.deepEqual(reimport, { alreadyAvailable: 38, logicalCommitted: 0, stopped: null });
  const names = await evaluate('window.__hf2ArchiveNames');
  assert.match(names[0], /^PL_PORTABLE__A_Journey_to_London__\d{8}T\d{6}(?:\.\d{3})?Z\.zip$/u);
  assert.match(names[1], /^PL_LISTENING__A_Journey_to_London__\d{8}T\d{6}(?:\.\d{3})?Z\.zip$/u);
  result.observations.archives = { names, portable, listening,
    manifest: { version: manifest.packageVersion, assets: manifest.assets.length, references: manifest.references.length },
    additive: { committed: additive.report.logicalCommitted, splitReferences: additive.splitReferences }, reimport };
  record('Actual Reader ZIP downloads, matching digests, generated Unit WAVs and Portable roundtrip');

  await renderRate(20);
  await generate('sentence', 1, { cardId });
  await renderRate(0);
  await studio.open('transfer');
  await exportZip('portable', 39);
  await exportZip('listening', 49);
  await studio.click('[data-book-qa-transfer-verify]');
  await waitFor(`${transferStatus}?.includes('profiles verified')`);
  const profile = await evaluate(`Array.from(document.querySelector('[data-book-qa-listening-profile]').options)
    .find(option => /[+]20%|20% render/.test(option.textContent))?.value`);
  assert(profile);
  await studio.select('[data-book-qa-listening-profile]', profile);
  await exportZip('listening', 1);
  const exact = await probe('module.inspectHf2Archive(window.__hf2Archives.listening.blob)');
  assert.equal(exact.length, 1);
  assert.match(exact[0].path, /SG01_EN_EDGE_SONIA_R\+20Pct\.mp3$/u);
  result.observations.exactSelection = exact[0];
  record('Portable defaults to alternates while Listening defaults to current and supports exact recorded selection');
}

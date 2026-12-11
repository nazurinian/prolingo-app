import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { audioStudio, bookHost, studioProp, transferStatus } from './audio-studio-controls.mjs';

export const transitionLibrary = 'prolingo_text_library_d3b_qa_a4_transfer_transition';
export const transitionAudioDb = 'prolingo_book_qa_audio_staging_v1__' + createHash('sha256').update(transitionLibrary).digest('hex');

export async function checkA4TransferTransition({ evaluate, waitFor, navigate, chooseOptIn, clickButton, uatOrigin }) {
  const studio = audioStudio({ evaluate, waitFor });
  const verify = '[data-book-qa-transfer-verify]';
  const error = 'document.querySelector("[data-book-qa-transfer-error]")';
  const terminal = () => waitFor(`${error} || ${transferStatus}?.includes('compatible recording profiles verified')`);
  const library = 'document.querySelector("[data-book-qa-audio-studio]")?.dataset.bookQaAudioStudioSection === "library"';
  const transfer = 'document.querySelector("[data-book-qa-transfer-section]")';
  const inspect = () => evaluate(`({
    error: ${error}?.dataset.bookQaTransferError ?? null,
    message: ${error}?.textContent.trim() ?? null,
    status: ${transferStatus} ?? null,
    verifyCalls: window.transitionProbe.verifyCalls,
    catalog: window.transitionProbe.rows.map(({ settled, code, signal }) => ({ settled, code, aborted: signal.aborted }))
  })`);
  await navigate(uatOrigin, '/?qa=book-qa&db=' + transitionLibrary);
  await waitFor('document.querySelector(\'[data-book-qa-host="disconnected"]\')');
  await chooseOptIn();
  await clickButton('Initialize A2 demo library');
  await studio.connected();
  await evaluate(`(() => {
    const audio = ${bookHost}.audio;
    const catalog = audio.verifyProfileCatalog;
    const verifyCoverage = audio.verifyCoverage;
    window.transitionProbe = { rows: [], verifyCalls: 0 };
    audio.verifyCoverage = (...args) => {
      window.transitionProbe.verifyCalls++;
      return verifyCoverage(...args);
    };
    audio.verifyProfileCatalog = async args => {
      const row = { signal: args.signal, settled: false, code: null };
      window.transitionProbe.rows.push(row);
      try { return await catalog(args); }
      catch (error) { row.code = error.code; throw error; }
      finally { row.settled = true; }
    };
  })()`);
  await studio.draftGeneration({ scope: 'sentence' });
  await studio.confirm();
  await studio.generationDone();
  await studio.open('transfer');
  await studio.click(verify);
  await terminal();
  const natural = await inspect();
  assert.equal(natural.error, null, JSON.stringify(natural));
  assert.equal(natural.verifyCalls, 1);

  // Gate only the test's next actual catalog lock callback. This makes the
  // overlap deterministic without replacing the service or its error.
  await evaluate(`(() => {
    const locks = navigator.locks;
    const original = locks.request.bind(locks);
    const probe = window.transitionProbe;
    const gate = new Promise(resolve => { probe.release = resolve; });
    locks.request = (name, options, callback) => {
      if (name !== ${bookHost}.audio.name) return original(name, options, callback);
      locks.request = original;
      return original(name, options, async lock => {
        probe.held = true;
        await gate;
        return callback(lock);
      });
    };
  })()`);
  try {
    await studio.open('library');
    await waitFor('window.transitionProbe.held && !window.transitionProbe.rows.at(-1).settled');
    const transferTab = '[data-book-qa-studio-tab="transfer"]';
    await studio.click(transferTab);
    await waitFor('window.transitionProbe.rows.at(-1).signal.aborted');
    await studio.click(transferTab);
    const beforeSettings = await inspect();
    await evaluate(`${studioProp('onApplyGlobalAudio')}({ field: 'render', value: { rate: 10, pitch: 0 } }); true`);
    await evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
    const overlap = await inspect();
    assert.equal(await evaluate(`(${library}) && !${transfer} && !document.querySelector('${verify}')`), true);
    assert.equal(overlap.verifyCalls, 1);
    assert.equal(overlap.catalog.length, beforeSettings.catalog.length, 'A new catalog read started during settlement');
    assert.equal(overlap.catalog.at(-1).settled, false);
    assert.equal(overlap.catalog.at(-1).aborted, true);
    await evaluate('window.transitionProbe.release()');
    await waitFor(`${transfer} && window.transitionProbe.rows.at(-1).settled`);
    const settled = await inspect();
    assert.equal(settled.catalog.at(-1).code, 'AUDIO_CANCELLED');
    await studio.click(verify);
    await terminal();
    const firstAfterSettlement = await inspect();
    assert.equal(firstAfterSettlement.error, null, JSON.stringify(firstAfterSettlement));
    assert.equal(firstAfterSettlement.verifyCalls, 2);
    return { natural, overlap, settled, firstAfterSettlement };
  } finally {
    await evaluate('window.transitionProbe.release?.()');
  }
}

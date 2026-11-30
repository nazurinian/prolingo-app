import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { audioStudio, bookHost, transferStatus } from './audio-studio-controls.mjs';

export const transitionLibrary = 'prolingo_text_library_d3b_qa_a4_transfer_transition';
export const transitionAudioDb = 'prolingo_book_qa_audio_staging_v1__' + createHash('sha256').update(transitionLibrary).digest('hex');

export async function checkA4TransferTransition({ evaluate, waitFor, navigate, chooseOptIn, clickButton, uatOrigin }) {
  const studio = audioStudio({ evaluate, waitFor });
  const verify = '[data-book-qa-transfer-verify]';
  const error = 'document.querySelector("[data-book-qa-transfer-error]")';
  const terminal = () => waitFor(`${error} || ${transferStatus}?.includes('compatible recording profiles verified')`);
  const inspect = () => evaluate(`({
    error: ${error}?.dataset.bookQaTransferError ?? null,
    message: ${error}?.textContent.trim() ?? null,
    status: ${transferStatus} ?? null,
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
    window.transitionProbe = { rows: [] };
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
  assert.ok(natural.error === null || natural.error === 'AUDIO_BUSY', JSON.stringify(natural));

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
    await studio.open('transfer');
    await studio.click(verify);
    await terminal();
    const overlap = await inspect();
    assert.equal(overlap.error, 'AUDIO_BUSY', JSON.stringify(overlap));
    assert.equal(overlap.catalog.at(-1).settled, false);
    assert.equal(overlap.catalog.at(-1).aborted, true);
    await evaluate('window.transitionProbe.release()');
    await waitFor('window.transitionProbe.rows.at(-1).settled');
    const settled = await inspect();
    assert.equal(settled.catalog.at(-1).code, 'AUDIO_CANCELLED');
    assert.equal(await evaluate(`navigator.locks.request(${bookHost}.audio.name, { ifAvailable: true }, lock => Boolean(lock))`), true);
    await studio.click(verify);
    await terminal();
    const retry = await inspect();
    assert.equal(retry.error, null, JSON.stringify(retry));
    return { natural, overlap, settled, retry };
  } finally {
    await evaluate('window.transitionProbe.release?.()');
  }
}

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { core3Library } from './a4-core3-browser-probe.js';

export const core3Libraries = { [core3Library]: 'prolingo_book_qa_audio_staging_v1__' + createHash('sha256').update(core3Library).digest('hex') };
const indicator = '[data-book-qa-indicator]';
const connection = 'window.__bookQaProps("[data-book-qa-indicator]", "bookQaConnection", true).bookQaConnection';

export async function checkBookQaCore3({ waitFor, navigate, chooseOptIn, clickButton, probe, uatOrigin }) {
  await navigate(uatOrigin, '/?qa=book-qa&db=' + core3Library);
  await waitFor(`location.search.includes(${JSON.stringify(core3Library)}) && document.querySelector('[data-book-qa-host="disconnected"]')`);
  await chooseOptIn();
  await clickButton('Initialize A2 demo library');
  await waitFor(`document.querySelector(${JSON.stringify(indicator)})`);
  const result = await probe(`module.core3BrowserExercise(${connection})`);
  assert.equal(result.checks.length, 10);
  result.checks.forEach(label => console.log('PASS', label));
  return result;
}

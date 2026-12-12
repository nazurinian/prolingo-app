import { readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { listeningCases, vocabularyPack } from './b1-a-corpus.mjs';

if (!process.argv[2]) throw new Error('Usage: node scripts/fixtures/ai-voice/b1-a-listening.mjs <evidence-directory>');
const evidence = resolve(process.argv[2]);
const record = JSON.parse(await readFile(join(evidence, 'measurements.json'), 'utf8'));
const profiles = record.profiles.filter(profile => profile.status === 'completed');
if (!profiles.length) throw new Error('No completed profile in the evidence directory.');
const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const benchTable = targets => `
<table>
  <thead><tr><th scope="col">Text and voice</th>${profiles.map(profile => `<th scope="col">${escape(profile.profile)}</th>`).join('')}</tr></thead>
  <tbody>
    ${targets.map(target => `<tr><th scope="row">${escape(target.text)} <small>${escape(target.voiceId)}</small></th>${profiles.map(profile => {
    const clip = profile.outputs.find(output => output.id === target.id);
    return clip ? `<td><audio controls preload="none" aria-label="${escape(profile.profile)}: ${escape(target.text)}" src="${escape(clip.file)}"></audio>
      <a href="${escape(clip.file)}">WAV</a></td>` : '<td>Unavailable</td>';
  }).join('')}</tr>`).join('\n')}
  </tbody>
</table>`;

await writeFile(join(evidence, 'listen.html'), `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>ProLingo B1-A listening comparison</title>
<style>
  body { margin: 2rem auto; max-width: 90rem; padding: 0 1rem; color: #17202b; font: 16px/1.5 system-ui, sans-serif; }
  table { width: 100%; border-collapse: collapse; }
  th, td { padding: .75rem; text-align: left; border-bottom: 1px solid #dae0e8; }
  audio { width: 12rem; max-width: 100%; vertical-align: middle; }
  small { display: block; color: #495563; }
  .scroll { overflow-x: auto; }
</style>
<h1>ProLingo B1-A listening comparison</h1>
<p>Play the same row across profiles at the same volume. The clips use the same text, voice and synthesis speed.</p>
<ul>
  <li>Check British pronunciation, including vowels in <em>bath</em> and <em>class</em> and the stress in <em>advertisement</em>. Accept regional variants where appropriate.</li>
  <li>Check both meanings of <em>lead</em> and the past and present readings of <em>read</em>.</li>
  <li>Listen for natural pacing, clarity, word stress and question intonation. Check the paragraph for missing phrases and abrupt endings.</li>
  <li>Listen for buzzing, clicks, distortion, unexpected pauses and clipped speech. In the four dialogue turns, compare Emma with George and check consistency on each speaker's second turn.</li>
  <li>Mark each row Pass, Concern or Fail. For a concern or failure, note the profile, word, voice and what you heard.</li>
</ul>
<h2>Representative samples</h2>
<div class="scroll">${benchTable(listeningCases)}</div>
<details><summary>50-word pack</summary><div class="scroll">${benchTable(vocabularyPack)}</div></details>
</html>
`, 'utf8');

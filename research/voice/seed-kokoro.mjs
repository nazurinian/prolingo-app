import { lstat, writeFile } from 'node:fs/promises';
import { isAbsolute, join } from 'node:path';
import { dataRoot, databaseName } from './storage.mjs';
import { kokoroAssets } from './kokoro-assets.mjs';
import { lockStorage } from './storage-lock.mjs';

const [seed, ...flags] = process.argv.slice(2);
if (!seed || !isAbsolute(seed) || flags.some(flag => flag !== '--download-missing')) {
  throw Error('Pass an absolute directory of recovered Kokoro files, with optional --download-missing.');
}
const root = dataRoot();
if (!(await lstat(join(root, databaseName))).isFile()) throw Error('Finish the research data migration first.');
const unlock = lockStorage(root);
try {
  const assets = kokoroAssets(root);
  const results = {};
  for (const profile of ['wasm-q8', 'webgpu-fp32']) {
    results[profile] = await assets.install(profile, seed, { download: flags.includes('--download-missing') });
  }
  const report = { date: new Date().toISOString(), results };
  await writeFile(join(root, 'kokoro-provisioning.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report));
  if (Object.values(results).some(result => !result.installed)) process.exitCode = 1;
} finally {
  unlock();
}

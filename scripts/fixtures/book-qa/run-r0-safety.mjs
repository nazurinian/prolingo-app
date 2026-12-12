import { spawn } from 'node:child_process';
import { mkdtemp, unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const token = Date.now().toString(36);
const profile = await mkdtemp(join(tmpdir(), 'prolingo-r0-safety-'));
const archive = join(profile, 'r0-final-native.zip');
const runner = fileURLToPath(new URL('./check-a41-c2-browser.mjs', import.meta.url));
const run = async (phase, selectedProfile, selectedArchive) => {
  // Edge's crash can leave its previous debugger endpoint file in this test-owned profile.
  await unlink(join(selectedProfile, 'DevToolsActivePort')).catch(error => { if (error.code !== 'ENOENT') throw error; });
  await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [runner, '--r0-safety-gate'], { stdio: 'inherit', env: {
      ...process.env, PROLINGO_R0_SAFETY_PROFILE: selectedProfile, PROLINGO_R0_SAFETY_ARCHIVE: selectedArchive,
      PROLINGO_R0_SAFETY_PHASE: phase, PROLINGO_R0_SAFETY_TOKEN: token
    } });
    child.on('error', reject);
    child.on('exit', code => code === 0 ? resolve() : reject(Error(`R0 safety phase ${phase} failed (${code})`)));
  });
};

if (process.argv[2]) await run('owner', profile, resolve(process.argv[2]));
else {
  for (const phase of ['prepare', 'interrupt', 'publish', 'finish']) await run(phase, profile, archive);
  await run('cold', await mkdtemp(join(tmpdir(), 'prolingo-r0-safety-')), archive);
}

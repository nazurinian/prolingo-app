import { homedir } from 'node:os';
import { isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const repository = fileURLToPath(new URL('../../', import.meta.url));
export const historicalEvidence = join(process.env.LOCALAPPDATA || homedir(), 'Codex', 'ProLingo');
export const legacyRoot = join(historicalEvidence, 'UniversalVoiceResearch');
export const defaultRoot = join(repository, 'voice-data');
export const databaseName = 'voice-research.sqlite';
export const reserveBytes = 20 * 1024 ** 3;
export const privateDataGlob = path => path.replaceAll('\\', '/').replace(/([*?{}()[\]!])/g, '\\$1') + '/**';
export const workspaceDataGlobs = [defaultRoot, defaultRoot + '.migrating', join(repository, '.voice-data-authority')].map(privateDataGlob);

export function dataRoot(override = process.env.PROLINGO_VOICE_RESEARCH_DATA) {
  if (override && !isAbsolute(override)) throw Error('PROLINGO_VOICE_RESEARCH_DATA must be an absolute path.');
  return override ? resolve(override) : resolve(defaultRoot);
}

if (process.argv[2] === '--print-root') console.log(dataRoot());

import { DatabaseSync } from 'node:sqlite';
import { mkdir, realpath } from 'node:fs/promises';
import { join } from 'node:path';
import { defaultRoot, legacyRoot, repository } from './storage.mjs';

export const writerLockName = '.writer.sqlite';

export function lockStorage(root) {
  const lock = new DatabaseSync(join(root, writerLockName));
  try {
    // This dedicated SQLite file holds the OS lock for the server lifetime.
    // The research database remains free to transact normally.
    lock.exec('BEGIN IMMEDIATE');
    return () => lock.close();
  } catch (error) {
    lock.close();
    throw Error('The research data root already has a writer or could not be locked.', { cause: error });
  }
}

export async function lockAuthority(...roots) {
  const physicalPath = path => realpath(path).catch(error => {
    if (error.code !== 'ENOENT') throw error;
    return path;
  });
  const primary = await Promise.all([defaultRoot, legacyRoot].map(physicalPath));
  const selected = await Promise.all(roots.map(physicalPath));
  const key = path => process.platform === 'win32' ? path.toLowerCase() : path;
  if (!selected.some(path => primary.some(candidate => key(candidate) === key(path)))) return () => {};
  const directory = join(repository, '.voice-data-authority');
  await mkdir(directory, { recursive: true });
  return lockStorage(directory);
}

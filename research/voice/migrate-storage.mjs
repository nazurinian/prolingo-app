import { DatabaseSync, backup } from 'node:sqlite';
import { createReadStream } from 'node:fs';
import { copyFile, lstat, mkdir, readFile, readdir, realpath, rename, rm, rmdir, statfs, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { dataRoot, databaseName, historicalEvidence, legacyRoot, reserveBytes } from './storage.mjs';
import { audioKey, sha256 } from './audio.mjs';
import { lockAuthority, lockStorage, writerLockName } from './storage-lock.mjs';

const exists = async path => lstat(path).catch(error => {
  if (error.code !== 'ENOENT') throw error;
  return null;
});
const nested = (parent, child) => {
  const path = relative(parent, child);
  return path === '' || (!isAbsolute(path) && path !== '..' && !path.startsWith('..' + sep));
};
const sourceArg = process.argv[2] ?? legacyRoot;
if (!isAbsolute(sourceArg)) throw Error('Pass the actual stopped server data root as an absolute source path.');
const source = await realpath(sourceArg);
const requested = dataRoot();
const parent = await realpath(dirname(requested));
const destination = join(parent, relative(dirname(requested), requested));
const stage = destination + '.migrating';
if (nested(source, stage) || nested(stage, source) || nested(source, destination) || nested(destination, source)) {
  throw Error('Source, destination and staging must be separate roots.');
}
const receipt = '.r3-st-migration.json';
const workDirectory = '.r3-st-copy';
const publishing = '.r3-st-publishing.json';
const sourceDb = join(source, databaseName);
if (!(await exists(sourceDb))?.isFile()) throw Error('Source SQLite ledger is missing.');
const skip = new Set([databaseName, databaseName + '-wal', databaseName + '-shm', databaseName + '-journal',
  receipt, publishing, 'vite-cache', writerLockName, writerLockName + '-journal']);
const buildCache = new Set(['runtimes/laras-0.2.1/cargo', 'runtimes/laras-0.2.1/rustup',
  'runtimes/laras-0.2.1/source/target']);

async function files(root, folder = '') {
  const result = [];
  for (const entry of await readdir(join(root, folder), { withFileTypes: true })) {
    if (!folder && skip.has(entry.name)) continue;
    const name = join(folder, entry.name);
    if (buildCache.has(name.replaceAll(sep, '/'))) continue;
    if (entry.isDirectory()) result.push(...await files(root, name));
    else if (entry.isFile()) result.push([name, (await lstat(join(root, name))).size]);
    else throw Error('Migration requires regular files and directories: ' + name);
  }
  return result;
}

async function digest(path, size) {
  if (size < 1024 ** 2) return sha256(await readFile(path));
  const hash = createHash('sha256');
  for await (const bytes of createReadStream(path)) hash.update(bytes);
  return hash.digest('hex');
}

function inspect(db) {
  if (db.prepare('PRAGMA integrity_check').all().some(row => row.integrity_check !== 'ok')) throw Error('SQLite integrity check failed.');
  const counts = {};
  const hashes = createHash('sha256');
  const blobs = new Map();
  for (const { digest, original } of db.prepare('SELECT digest, original FROM audio ORDER BY digest').iterate()) {
    if (sha256(original) !== digest) throw Error('Audio blob checksum mismatch.');
    blobs.set(digest, original.length);
    hashes.update(digest).update('\n');
  }
  let playable = 0, compositions = 0;
  for (const row of db.prepare('SELECT kind,id,json FROM ledger ORDER BY kind,id').iterate()) {
    const item = JSON.parse(row.json);
    counts[row.kind] = (counts[row.kind] ?? 0) + 1;
    if (row.kind === 'item' && !item.archived && ['queued','running'].includes(item.state)) {
      throw Error('The source queue must be stopped and idle before migration.');
    }
    if (row.kind === 'clip') {
      if (item.id !== row.id || audioKey(item.identity) !== item.key || audioKey([item.key, item.digest]) !== item.id) {
        throw Error('Invalid saved clip identity.');
      }
      if (blobs.has(item.digest)) {
        if (blobs.get(item.digest) !== item.bytes) throw Error('Saved clip length differs from its blob.');
        playable += 1;
      }
      if (item.identity.target.representation === 'composition') compositions += 1;
    }
    hashes.update(JSON.stringify(row)).update('\n');
  }
  if (!counts.run || !counts.clip || !blobs.size) throw Error('Source has no recorded research ledger to migrate.');
  return { counts, playable, compositions, blobs: blobs.size, digest: hashes.digest('hex') };
}

function verifyDatabase(target, baseline) {
  const restored = new DatabaseSync(target, { readOnly: true });
  try {
    if (JSON.stringify(inspect(restored)) !== JSON.stringify(baseline)) throw Error('Staged SQLite copy differs from the source. Preserve it for inspection.');
  } finally { restored.close(); }
}

async function moveStagedEntry(from, to) {
  const sourceEntry = await exists(from);
  const targetEntry = await exists(to);
  if (!targetEntry) {
    try {
      await rename(from, to);
      return;
    } catch (error) {
      if (!['EPERM','EBUSY'].includes(error.code)) throw error;
      if (!sourceEntry.isDirectory()) {
        await delay(750);
        if (await exists(to)) throw Error('A publication path appeared during cutover: ' + to);
        await rename(from, to);
        return;
      }
      await mkdir(to);
    }
  } else if (!targetEntry.isDirectory() || !sourceEntry.isDirectory()) {
    throw Error('Conflicting publication path: ' + to);
  }
  for (const entry of await readdir(from)) await moveStagedEntry(join(from, entry), join(to, entry));
  await rmdir(from).catch(error => { if (!['EPERM','EBUSY'].includes(error.code)) throw error; });
}

const readReceipt = path => readFile(path, 'utf8').then(JSON.parse).catch(error => {
  if (error.code !== 'ENOENT') throw error;
  return null;
});
const ownership = JSON.stringify({ source, destination });
const ownedPublication = async () => {
  const lock = await readReceipt(join(destination, publishing));
  return Boolean(lock && JSON.stringify(lock) === ownership);
};
async function publish(report) {
  if (!(await exists(destination))) {
    try {
      await rename(stage, destination);
      console.log(JSON.stringify(report));
      return;
    } catch (error) {
      if (!['EPERM','EBUSY'].includes(error.code)) throw error;
    }
    await mkdir(destination);
    await writeFile(join(destination, publishing), ownership, { flag: 'wx' });
  } else if (!await ownedPublication()) {
    throw Error('Destination appeared during verification. Cutover stopped.');
  }
  for (const entry of await readdir(stage)) {
    if (entry !== receipt) await moveStagedEntry(join(stage, entry), join(destination, entry));
  }
  // Publishing this receipt last marks completion for the Studio startup guard.
  await moveStagedEntry(join(stage, receipt), join(destination, receipt));
  await rm(join(destination, publishing), { force: true });
  await rmdir(stage).catch(error => { if (!['EPERM','EBUSY','ENOTEMPTY'].includes(error.code)) throw error; });
  console.log(JSON.stringify(report));
}

const current = await exists(destination);
if (current && !current.isDirectory()) throw Error('Unexpected destination path.');
const completed = current && await readReceipt(join(destination, receipt));
const resumingPublication = current && await ownedPublication();
if (completed?.state === 'verified' && completed.source === source && completed.destination === destination) {
  if (!(await exists(join(destination, databaseName)))?.isFile()
    || !(await exists(join(destination, 'backups', 'pre-cutover.sqlite')))?.isFile()) {
    throw Error('A migrated database or checkpoint is missing. Preserve the destination and inspect the receipt.');
  }
  if (resumingPublication) {
    verifyDatabase(join(destination, databaseName), completed.baseline);
    verifyDatabase(join(destination, 'backups', 'pre-cutover.sqlite'), completed.baseline);
    await rm(join(destination, publishing), { force: true });
  }
  console.log(JSON.stringify({ state: 'already migrated', ...completed.baseline }));
} else {
  if (current && !resumingPublication) throw Error('Destination already exists. Preserve it and use a separate target for any independent ledger.');
  const unlockAuthority = await lockAuthority(source, destination);
  await mkdir(stage).catch(error => { if (error.code !== 'EEXIST') throw error; });
  if (!(await exists(stage))?.isDirectory() || await realpath(stage) !== stage) throw Error('Unexpected migration staging path.');
  const pending = join(stage, receipt);
  if (!(await exists(pending))) await writeFile(pending, JSON.stringify({ source, destination, state: 'copying' }), { flag: 'wx' });
  const prior = JSON.parse(await readFile(pending, 'utf8'));
  if (prior.source !== source || prior.destination !== destination) throw Error('Staging belongs to a different migration.');
  await files(stage);
  const unlockSource = await exists(join(source, writerLockName)) ? lockStorage(source) : null;
  const gate = new DatabaseSync(sourceDb);
  try {
    gate.exec('PRAGMA busy_timeout=2000; BEGIN IMMEDIATE');
    const baseline = inspect(gate);
    const stageDb = join(stage, databaseName);
    const backupPath = join(stage, 'backups', 'pre-cutover.sqlite');
    if (prior.state === 'verified') {
      if (JSON.stringify(prior.baseline) !== JSON.stringify(baseline)) throw Error('Source ledger changed after staging. Preserve both copies for inspection.');
      verifyDatabase(await exists(stageDb) ? stageDb : join(destination, databaseName), baseline);
      verifyDatabase(await exists(backupPath) ? backupPath : join(destination, 'backups', 'pre-cutover.sqlite'), baseline);
      await publish(prior);
    } else {
      if (resumingPublication) throw Error('Cannot publish files from an unverified staging directory.');
      const work = join(stage, workDirectory);
      await mkdir(work, { recursive: true });
      const entries = (await files(source)).map(([file, bytes]) => [file, bytes, join(source, file)]);
      const b1a = join(historicalEvidence, 'B1-A-20261212');
      if (source === resolve(legacyRoot) && (await exists(b1a))?.isDirectory()) {
        entries.push(...(await files(b1a)).map(([file, bytes]) => [join('evidence', 'B1-A-20261212', file), bytes, join(b1a, file)]));
      }
      entries.sort(([left], [right]) => left.localeCompare(right));
      if (entries.some(([name]) => nested(work, join(stage, name)))) throw Error('The source contains the reserved staging directory.');
      const size = entries.reduce((sum, [, bytes]) => sum + bytes, 0);
      let remaining = 0;
      for (const [file, bytes] of entries) if (!(await exists(join(stage, file)))) remaining += bytes;
      const disk = await statfs(parent);
      if (entries.some(([name]) => join(stage, name) === backupPath)) throw Error('The source already contains the reserved cutover backup name.');
      const neededCopies = Number(!await exists(stageDb)) + Number(!await exists(backupPath));
      const dbBytes = neededCopies * gate.prepare('PRAGMA page_count').get().page_count * gate.prepare('PRAGMA page_size').get().page_size;
      if (remaining + dbBytes + reserveBytes > disk.bavail * disk.bsize) throw Error('Insufficient space for a verified copy plus the 20 GiB reserve.');
      console.log(JSON.stringify({ state: 'pre-migration', files: entries.length, bytes: size, ...baseline }));

      await mkdir(dirname(backupPath), { recursive: true });
      for (const target of [stageDb, backupPath]) {
        if (!(await exists(target))) {
          const temporary = join(work, target === stageDb ? 'ledger.sqlite' : 'checkpoint.sqlite');
          await rm(temporary, { force: true });
          const reader = new DatabaseSync(sourceDb, { readOnly: true });
          try { await backup(reader, temporary); } finally { reader.close(); }
          const copied = new DatabaseSync(temporary);
          try {
            copied.exec('PRAGMA journal_mode=DELETE');
            if (inspect(copied).digest !== baseline.digest) throw Error('Staged SQLite backup differs from source.');
          } finally { copied.close(); }
          await rename(temporary, target);
        }
        verifyDatabase(target, baseline);
      }
      const tree = createHash('sha256');
      const categories = {};
      const copy = async ([file, bytes, original]) => {
        const output = join(stage, file);
        const temporary = join(work, sha256(file));
        const entry = await exists(output);
        const expected = await digest(original, bytes);
        if (!entry) {
          await mkdir(dirname(output), { recursive: true });
          await copyFile(original, temporary);
          if (await digest(temporary, bytes) !== expected) throw Error('Copied file differs from source: ' + file);
          if (await exists(output)) throw Error('Staged path appeared during migration: ' + file);
          await rename(temporary, output);
        } else if (!entry.isFile() || await digest(output, bytes) !== expected) {
          throw Error('Staged file differs from source: ' + file);
        } else {
          await rm(temporary, { force: true });
        }
        return expected;
      };
      for (let index = 0; index < entries.length; index += 12) {
        const batch = entries.slice(index, index + 12);
        const results = await Promise.allSettled(batch.map(copy));
        for (const [offset, result] of results.entries()) {
          if (result.status === 'rejected') throw result.reason;
          const [file, bytes] = batch[offset];
          tree.update(JSON.stringify([file.replaceAll(sep, '/'), bytes, result.value])).update('\n');
          const category = file.includes(sep) ? file.split(sep)[0] : 'root evidence';
          categories[category] ??= { files: 0, bytes: 0 };
          categories[category].files += 1;
          categories[category].bytes += bytes;
        }
      }
      await rmdir(work);
      await mkdir(join(stage, 'exports'), { recursive: true });
      const report = { state: 'verified', source, destination, baseline, fileCount: entries.length,
        fileBytes: size, treeSha256: tree.digest('hex'), categories };
      await writeFile(pending, JSON.stringify(report, null, 2) + '\n');
      await publish(report);
    }
  } finally { gate.close(); unlockSource?.(); unlockAuthority(); }
}

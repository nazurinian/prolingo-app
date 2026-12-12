import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { audioKey, canonical, sha256 } from './audio.mjs';

export const now = () => new Date().toISOString();
export const immutableKinds = ['attempt', 'clip', 'judgment', 'installation', 'disposition', 'importConflict'];

export function openLedger(path) {
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=4000;
    CREATE TABLE IF NOT EXISTS ledger (kind TEXT NOT NULL, id TEXT NOT NULL, json TEXT NOT NULL, PRIMARY KEY(kind,id));
    CREATE TABLE IF NOT EXISTS audio (digest TEXT PRIMARY KEY, original BLOB NOT NULL);`);
  const all = db.prepare('SELECT json FROM ledger WHERE kind = ? ORDER BY rowid');
  const find = db.prepare('SELECT json FROM ledger WHERE kind = ? AND id = ?');
  const add = db.prepare('INSERT INTO ledger VALUES (?,?,?) ON CONFLICT(kind,id) DO NOTHING');
  const upsert = db.prepare('INSERT INTO ledger VALUES (?,?,?) ON CONFLICT(kind,id) DO UPDATE SET json=excluded.json');
  const audioAdd = db.prepare('INSERT INTO audio VALUES (?,?) ON CONFLICT(digest) DO NOTHING');
  const audioFind = db.prepare('SELECT original FROM audio WHERE digest = ?');
  const audioExists = db.prepare('SELECT 1 AS present FROM audio WHERE digest = ?');
  const verified = new Set();
  const get = (kind, id) => JSON.parse(find.get(kind, id)?.json ?? 'null');
  const list = kind => all.all(kind).map(row => JSON.parse(row.json));
  const save = (kind, data) => {
    if (immutableKinds.includes(kind)) throw Error('Immutable ledger rows must be appended.');
    upsert.run(kind, data.id, canonical(data));
    return data;
  };
  const append = (kind, data) => {
    const json = canonical(data);
    if (add.run(kind, data.id, json).changes) return 'added';
    if (find.get(kind, data.id).json === json) return 'duplicate';
    const conflict = { id: audioKey([kind, data.id, json]), kind, originalId: data.id, incoming: JSON.parse(json), at: now() };
    add.run('importConflict', conflict.id, canonical(conflict));
    return 'conflict';
  };
  const atom = callback => {
    db.exec('BEGIN IMMEDIATE');
    try {
      const value = callback();
      db.exec('COMMIT');
      return value;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  };
  const original = digest => {
    const row = audioFind.get(digest);
    if (!row) return null;
    const bytes = Buffer.from(row.original);
    if (sha256(bytes) !== digest) {
      verified.delete(digest);
      return null;
    }
    verified.add(digest);
    return bytes;
  };
  const hasAudio = digest => verified.has(digest) ? Boolean(audioExists.get(digest)) : Boolean(original(digest));
  const addAudio = (bytes, identity, metrics, opts = {}) => {
    const digest = sha256(bytes), key = audioKey(identity);
    const id = audioKey([key, digest]);
    const clip = {
      id, key, digest, bytes: bytes.length, identity, metrics,
      redistribution: !!opts.redistribution, createdAt: opts.createdAt ?? now()
    };
    audioAdd.run(digest, bytes);
    const previous = get('clip', id);
    if (previous) return previous;
    append('clip', clip);
    return clip;
  };
  const attachOriginal = (digest, bytes) => {
    if (sha256(bytes) !== digest) throw Error('Audio does not match its SHA-256.');
    audioAdd.run(digest, bytes);
  };
  const event = (kind, data) => {
    const row = { ...data, id: randomUUID(), at: now() };
    append(kind, row);
    return row;
  };
  return { get, list, save, append, atom, original, hasAudio, addAudio, attachOriginal, event, close: () => db.close() };
}

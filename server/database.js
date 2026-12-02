import fs from 'node:fs';
import path from 'node:path';

let db = null;
const mem = new Map();

// SQLite bawaan Node (node:sqlite). Jika tidak tersedia, data akun hanya tersimpan selama server hidup.
export async function initDatabase(file) {
  try {
    const { DatabaseSync } = await import('node:sqlite');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    db = new DatabaseSync(file);
    db.exec('CREATE TABLE IF NOT EXISTS profiles (uuid TEXT PRIMARY KEY, name TEXT, look TEXT, last_seen INTEGER, plays INTEGER DEFAULT 0)');
    db.exec('CREATE TABLE IF NOT EXISTS accounts (nick TEXT PRIMARY KEY, name TEXT, uuid TEXT, money INTEGER NOT NULL DEFAULT 0, house INTEGER NOT NULL DEFAULT -1, look TEXT, last_seen INTEGER)');
    for (const col of ['garden TEXT', 'locked INTEGER NOT NULL DEFAULT 0']) {
      try { db.exec('ALTER TABLE accounts ADD COLUMN ' + col); } catch (e) { /* kolom sudah ada */ }
    }
    console.log('SQLite aktif:', file);
  } catch (e) {
    db = null;
    console.warn('SQLite tidak tersedia, akun TIDAK tersimpan permanen:', e.message);
  }
}

export function saveProfile(uuid, name, look) {
  if (!db || !uuid) return;
  try {
    db.prepare(
      'INSERT INTO profiles (uuid, name, look, last_seen, plays) VALUES (?, ?, ?, ?, 1) ' +
      'ON CONFLICT(uuid) DO UPDATE SET name = excluded.name, look = excluded.look, last_seen = excluded.last_seen, plays = plays + 1'
    ).run(uuid, name, JSON.stringify(look), Date.now());
  } catch (e) { /* abaikan */ }
}

// Akun dikunci oleh NICKNAME (huruf kecil), bukan oleh ID perangkat.
export function getAccountRow(nick) {
  if (db) {
    const r = db.prepare('SELECT nick, name, uuid, money, house, look, garden, locked FROM accounts WHERE nick = ?').get(nick);
    return r ? { ...r } : null;
  }
  return mem.has(nick) ? { ...mem.get(nick) } : null;
}

export function putAccountRow(a) {
  if (db) {
    db.prepare(
      'INSERT INTO accounts (nick, name, uuid, money, house, look, garden, locked, last_seen) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ' +
      'ON CONFLICT(nick) DO UPDATE SET name = excluded.name, uuid = excluded.uuid, money = excluded.money, house = excluded.house, ' +
      'look = excluded.look, garden = excluded.garden, locked = excluded.locked, last_seen = excluded.last_seen'
    ).run(a.nick, a.name, a.uuid || '', a.money, a.house, a.look || '', a.garden || '[]', a.locked ? 1 : 0, Date.now());
  } else {
    mem.set(a.nick, { ...a });
  }
}

export function ownerRows() {
  if (db) return db.prepare('SELECT nick, name, house, garden, locked FROM accounts WHERE house >= 0 ORDER BY last_seen').all().map((r) => ({ ...r }));
  return [...mem.values()].filter((a) => a.house >= 0).map((a) => ({ nick: a.nick, name: a.name, house: a.house, garden: a.garden, locked: a.locked }));
}

export function resetMemory() { mem.clear(); }

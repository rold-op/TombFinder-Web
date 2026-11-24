import fs from 'fs';
import path from 'path';
import { loadDb } from './database.js';

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, 'data');
export const BACKUP_DIR = path.resolve(process.env.BACKUP_DIR || path.join(ROOT, 'backups'));
const KEEP = Math.max(1, Number(process.env.BACKUP_KEEP) || 14);
const EXTRA_DIR = process.env.BACKUP_EXTRA_DIR ? path.resolve(process.env.BACKUP_EXTRA_DIR) : '';

export interface BackupInfo {
  name: string;
  created_at: string;
  size_bytes: number;
}

function dirSize(dir: string): number {
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    total += entry.isDirectory() ? dirSize(p) : fs.statSync(p).size;
  }
  return total;
}

function stamp(): string {
  return new Date().toISOString().replace(/[:.]/g, '-').replace('T', '_').slice(0, 19);
}

function pruneOld(base: string) {
  if (!fs.existsSync(base)) return;
  const dirs = fs
    .readdirSync(base, { withFileTypes: true })
    .filter(d => d.isDirectory() && /^backup_/.test(d.name))
    .map(d => d.name)
    .sort();
  while (dirs.length > KEEP) {
    fs.rmSync(path.join(base, dirs.shift()!), { recursive: true, force: true });
  }
}

/** Creates a full backup: JSON snapshot of every table + SQLite copy + uploaded images. */
export function runBackup(reason = 'manual'): BackupInfo {
  const name = `backup_${stamp()}`;
  const dest = path.join(BACKUP_DIR, name);
  fs.mkdirSync(dest, { recursive: true });

  // 1. Authoritative snapshot of all tables (works regardless of MySQL/SQLite engine)
  fs.writeFileSync(path.join(dest, 'database.json'), JSON.stringify(loadDb(), null, 2), 'utf8');

  // 2. Raw SQLite file (+ WAL sidecars)
  for (const f of ['tombfinder.db', 'tombfinder.db-wal', 'tombfinder.db-shm']) {
    const src = path.join(DATA_DIR, f);
    if (fs.existsSync(src)) {
      try { fs.copyFileSync(src, path.join(dest, f)); } catch { /* file locked, JSON snapshot still covers it */ }
    }
  }

  // 3. Uploaded tombstone photos
  const uploads = path.join(DATA_DIR, 'uploads');
  if (fs.existsSync(uploads)) fs.cpSync(uploads, path.join(dest, 'uploads'), { recursive: true });

  fs.writeFileSync(
    path.join(dest, 'manifest.json'),
    JSON.stringify({ name, reason, created_at: new Date().toISOString() }, null, 2)
  );

  pruneOld(BACKUP_DIR);

  // 4. Optional off-site / second-drive copy
  if (EXTRA_DIR) {
    try {
      fs.mkdirSync(EXTRA_DIR, { recursive: true });
      fs.cpSync(dest, path.join(EXTRA_DIR, name), { recursive: true });
      pruneOld(EXTRA_DIR);
    } catch (err) {
      console.error('[TombFinder Backup] Off-site copy failed:', err);
    }
  }

  const info = { name, created_at: new Date().toISOString(), size_bytes: dirSize(dest) };
  console.log(`[TombFinder Backup] ${reason} backup created: ${name} (${(info.size_bytes / 1048576).toFixed(1)} MB)`);
  return info;
}

export function listBackups(): BackupInfo[] {
  if (!fs.existsSync(BACKUP_DIR)) return [];
  return fs
    .readdirSync(BACKUP_DIR, { withFileTypes: true })
    .filter(d => d.isDirectory() && /^backup_/.test(d.name))
    .map(d => {
      const p = path.join(BACKUP_DIR, d.name);
      return { name: d.name, created_at: fs.statSync(p).mtime.toISOString(), size_bytes: dirSize(p) };
    })
    .sort((a, b) => b.name.localeCompare(a.name));
}

/** Backs up on startup and then every BACKUP_INTERVAL_HOURS (default 24). */
export function startBackupScheduler() {
  if (process.env.DISABLE_AUTO_BACKUP === 'true') return;
  const hours = Math.max(1, Number(process.env.BACKUP_INTERVAL_HOURS) || 24);
  const safe = (reason: string) => {
    try { runBackup(reason); } catch (err) { console.error('[TombFinder Backup] Failed:', err); }
  };
  const latest = listBackups()[0];
  const stale = !latest || Date.now() - new Date(latest.created_at).getTime() > hours * 3600_000;
  if (stale) safe('startup');
  setInterval(() => safe('scheduled'), hours * 3600_000).unref();
}

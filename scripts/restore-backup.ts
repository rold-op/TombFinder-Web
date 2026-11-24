/**
 * Restore TombFinder from a backup folder.
 * Usage:  npm run restore -- backups/backup_2026-11-24_10-00-00
 * Stop the server first. A safety backup of the current data is made before restoring.
 */
import fs from 'fs';
import path from 'path';
import { initDb, saveDb } from '../server/database.js';
import { runBackup } from '../server/backup.js';

const arg = process.argv[2];
if (!arg) {
  console.error('Usage: npm run restore -- <backup folder>');
  process.exit(1);
}
const src = path.resolve(arg);
const jsonFile = path.join(src, 'database.json');
if (!fs.existsSync(jsonFile)) {
  console.error(`Not a valid backup (missing database.json): ${src}`);
  process.exit(1);
}

await initDb();
const safety = runBackup('pre-restore');
console.log(`Safety copy of current data: ${safety.name}`);

saveDb(JSON.parse(fs.readFileSync(jsonFile, 'utf8')));

const uploads = path.join(src, 'uploads');
if (fs.existsSync(uploads)) {
  fs.cpSync(uploads, path.join(process.cwd(), 'data', 'uploads'), { recursive: true });
}
console.log(`Restored database and images from ${path.basename(src)}. Start the server again.`);
setTimeout(() => process.exit(0), 1500); // let async MySQL persist finish

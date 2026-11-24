import { initDb } from '../server/database.js';
import { runBackup } from '../server/backup.js';

await initDb();
const info = runBackup('manual-cli');
console.log(`Backup complete: backups/${info.name}`);
process.exit(0);

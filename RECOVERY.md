# TombFinder Recovery Plan

## What is protected
| Data | Where it lives | Backed up as |
|---|---|---|
| All tables (users, records, OCR tasks, plots, audit logs, cemeteries) | MySQL `tombfinder` + `data/tombfinder.db` | `database.json` + SQLite copy |
| Tombstone photos | `data/uploads/` | `uploads/` folder |
| Source code | GitHub `rold-op/TombFinder-Web` | git history |
| Secrets (`.env`, API tokens) | Local only (never in git) | **Back up manually** to a password manager |

## Automatic backups
- The server backs up on startup (if the last backup is older than 24 h) and every 24 h while running.
- Backups go to `backups/backup_<date>_<time>/`; the newest 14 are kept.
- **Off-site copy:** set `BACKUP_EXTRA_DIR` in `.env` to an external drive or a cloud-synced folder (OneDrive/Google Drive). Every backup is copied there too.
- Manual backup anytime: `npm run backup`, or `POST http://localhost:3000/api/backups/run` from this PC.
- List backups: `GET http://localhost:3000/api/backups` (only works from the server PC).

## Restore procedure
1. Stop the server.
2. Pick a backup: `dir backups`.
3. Run `npm run restore -- backups/backup_2026-11-24_10-00-00`
   (a safety backup of the current data is made first).
4. Start the server (`npm start`) and check the Dashboard counts.

## Full disaster recovery (new PC / dead disk)
1. Install Node.js and MySQL 8; clone the repo from GitHub; `npm install`.
2. Recreate `.env` (MySQL credentials, API keys) from your password manager.
3. Copy a backup folder from the off-site location into `backups/`.
4. Run the restore command above, then `npm run setup-ocr` to re-download OCR models.
5. Update the mobile app's server address to the new PC's IP.

## Test it
Restore once into a spare database at least every few months. An untested backup is only a hope.

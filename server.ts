import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { apiRouter } from './server/routes/api.js';
import { tilesRouter } from './server/mapTiles.js';
import { warmUpLocalOcr, stopLocalOcr } from './server/localOcr.js';
import { initDb, loadDb, saveDb } from './server/database.js';
import { startBackupScheduler } from './server/backup.js';

dotenv.config({ path: ['.env.local', '.env'], quiet: true });

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '25mb' }));
  app.use(express.urlencoded({ extended: true, limit: '25mb' }));

  // Enable CORS for mobile apps, external clients, and field devices
  app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
    if (req.method === 'OPTIONS') {
      res.sendStatus(200);
      return;
    }
    next();
  });

  // Connect to MySQL database (with automatic SQLite backup fallback) and start offline OCR
  await initDb();

  // One-time cleanup: mobile-registered accounts keep the username exactly as typed (no @tombfinder.local suffix)
  try {
    const db = loadDb();
    let changed = false;
    for (const u of db.users as any[]) {
      if (typeof u.email === 'string' && u.email.toLowerCase().endsWith('@tombfinder.local')) {
        u.email = u.username || u.email.slice(0, -'@tombfinder.local'.length);
        changed = true;
      }
    }
    if (changed) saveDb(db);
  } catch (err) {
    console.warn('[TombFinder] Username cleanup skipped:', err);
  }
  startBackupScheduler();
  if (process.env.DISABLE_LOCAL_OCR !== 'true') warmUpLocalOcr();

  // Mount separated backend REST APIs
  app.use('/api', apiRouter);

  // Direct root health & ping checks
  app.get('/ping', (_req, res) => res.json({ ok: true, status: 'online' }));
  app.get('/health', (_req, res) => res.json({ ok: true, status: 'online' }));

  // Serve uploaded images statically from disk with CORS support
  const uploadsDir = path.join(process.cwd(), 'data', 'uploads');
  fs.mkdirSync(path.join(uploadsDir, 'tombstones'), { recursive: true });
  app.use(
    '/uploads',
    express.static(uploadsDir, {
      setHeaders: res => {
        res.setHeader('Access-Control-Allow-Origin', '*');
      }
    })
  );

  // Offline map tiles (OpenStreetMap cache)
  app.use('/tiles', tilesRouter);

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TombFinder Full-Stack Server running:`);
    console.log(`  > Local:   http://localhost:${PORT}`);
    const nets = os.networkInterfaces();
    for (const name of Object.keys(nets)) {
      for (const net of nets[name] || []) {
        if (net.family === 'IPv4' && !net.internal) {
          console.log(`  > Network: http://${net.address}:${PORT}`);
        }
      }
    }
  });

  const shutdown = () => {
    stopLocalOcr();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer();

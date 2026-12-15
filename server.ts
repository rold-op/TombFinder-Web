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
import { hashPassword, isPasswordHashed } from './server/security.js';
import { AVATAR_PRESETS, DEFAULT_USER_AVATAR } from './server/assets.js';

dotenv.config({ path: ['.env.local', '.env'], quiet: true });

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '25mb' }));
  app.use(express.urlencoded({ extended: true, limit: '25mb' }));

  // CORS configuration: allow explicit ALLOWED_ORIGINS in production, plus local/Capacitor origins
  const configuredOrigins = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map(o => o.trim())
    .filter(Boolean);
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    const isLocalOrCapacitor =
      !origin ||
      origin.startsWith('http://localhost') ||
      origin.startsWith('https://localhost') ||
      origin.startsWith('http://127.0.0.1') ||
      origin.startsWith('http://192.168.') ||
      origin.startsWith('capacitor://');

    if (configuredOrigins.length === 0 || (origin && configuredOrigins.includes(origin)) || isLocalOrCapacitor) {
      res.header('Access-Control-Allow-Origin', origin || '*');
    }
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization, x-admin-email');
    if (req.method === 'OPTIONS') {
      res.sendStatus(200);
      return;
    }
    next();
  });

  // Connect to MySQL database (with automatic SQLite backup fallback) and start offline OCR
  await initDb();

  // One-time cleanup: keep mobile usernames exact & hash any legacy plaintext passwords
  try {
    const db = loadDb();
    let changed = false;
    const presetAvatars = new Set(Object.values(AVATAR_PRESETS));
    for (const u of db.users as any[]) {
      if (typeof u.email === 'string' && u.email.toLowerCase().endsWith('@tombfinder.local')) {
        u.email = u.username || u.email.slice(0, -'@tombfinder.local'.length);
        changed = true;
      }
      if (typeof u.password === 'string' && u.password.length > 0 && !isPasswordHashed(u.password)) {
        u.password = hashPassword(u.password);
        changed = true;
      }
      if (!u.avatar_url || String(u.avatar_url).includes('unsplash.com') || (presetAvatars.has(u.avatar_url) && u.avatar_url !== DEFAULT_USER_AVATAR)) {
        u.avatar_url = DEFAULT_USER_AVATAR;
        changed = true;
      }
    }
    // Deduplicate existing deceased records by ocr_task_id or normalized name + dates
    const seenTasks = new Set<number>();
    const seenKeys = new Set<string>();
    const dedupedRecords = [];
    for (const r of db.deceased_records) {
      const nameKey = (r.full_name || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
      const key = `${nameKey}|${r.birth_date || ''}|${r.death_date || ''}`;
      if ((r.ocr_task_id && seenTasks.has(r.ocr_task_id)) || (nameKey && seenKeys.has(key))) {
        changed = true;
        continue;
      }
      if (r.ocr_task_id) seenTasks.add(r.ocr_task_id);
      if (nameKey) seenKeys.add(key);
      dedupedRecords.push(r);
    }
    if (dedupedRecords.length !== db.deceased_records.length) {
      db.deceased_records = dedupedRecords;
    }
    if (changed) saveDb(db);
  } catch (err) {
    console.warn('[TombFinder] Startup security/username migration skipped:', err);
  }
  startBackupScheduler();
  if (process.env.DISABLE_LOCAL_OCR !== 'true') warmUpLocalOcr();

  // Mount separated backend REST APIs
  app.use('/api', apiRouter);

  // Direct root health & ping checks
  app.get('/ping', (_req, res) => res.json({ ok: true, status: 'online' }));
  app.get('/health', (_req, res) => res.json({ ok: true, status: 'online' }));

  const resolvePublicBaseUrl = (req: express.Request): string => {
    const envUrl = process.env.APP_URL?.trim();
    if (envUrl && /^https?:\/\//i.test(envUrl) && !envUrl.includes('MY_APP_URL')) {
      return envUrl.replace(/\/+$/, '');
    }
    const host = req.get('x-forwarded-host') || req.get('host') || `localhost:${PORT}`;
    const proto = (req.get('x-forwarded-proto') || req.protocol || 'http').split(',')[0].trim();
    return `${proto}://${host}`;
  };

  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = resolvePublicBaseUrl(req);
    res.type('application/xml').send(
      `<?xml version="1.0" encoding="UTF-8"?>\n` +
        `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
        `  <url>\n` +
        `    <loc>${baseUrl}/</loc>\n` +
        `    <changefreq>weekly</changefreq>\n` +
        `    <priority>1.0</priority>\n` +
        `  </url>\n` +
        `</urlset>\n`
    );
  });

  app.get('/robots.txt', (req, res) => {
    const baseUrl = resolvePublicBaseUrl(req);
    res.type('text/plain').send(
      `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${baseUrl}/sitemap.xml\n`
    );
  });

  app.get('/downloads/TombFinder-Mobile.apk', (_req, res, next) => {
    const prodApk = path.join(process.cwd(), 'dist', 'downloads', 'TombFinder-Mobile.apk');
    const publicApk = path.join(process.cwd(), 'public', 'downloads', 'TombFinder-Mobile.apk');
    const apkPath = fs.existsSync(prodApk) ? prodApk : publicApk;
    if (!fs.existsSync(apkPath)) {
      next();
      return;
    }
    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    res.download(apkPath, 'TombFinder-Mobile.apk');
  });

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
    app.use(express.static(distPath, { index: false }));
    app.get('*', (req, res) => {
      const indexPath = path.join(distPath, 'index.html');
      const baseUrl = resolvePublicBaseUrl(req);
      let html = fs.readFileSync(indexPath, 'utf-8');
      html = html
        .replace('<meta property="og:url" content="/" />', `<meta property="og:url" content="${baseUrl}/" />`)
        .replace(/content="\/og-image\.jpg"/g, `content="${baseUrl}/og-image.jpg"`);
      res.type('html').send(html);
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

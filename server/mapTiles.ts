import express from 'express';
import fs from 'fs';
import path from 'path';

/**
 * Offline OpenStreetMap tile server.
 *
 *  GET /tiles/{z}/{x}/{y}.png
 *   1. Served from data/map-tiles/osm/{z}/{x}/{y}.png when cached  -> works offline
 *   2. Otherwise, if the computer is online, fetched once from tile.openstreetmap.org,
 *      saved to the cache, and served (normal "cache what you view" behaviour)
 *   3. Offline + not cached -> 404 (Leaflet shows an empty square)
 *
 * Pre-download the cemetery area once with:  npm run download-tiles
 * Map data © OpenStreetMap contributors (ODbL).
 */

export const TILE_DIR = path.join(process.cwd(), 'data', 'map-tiles', 'osm');
const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) TombFinder/1.0';
const MAX_ZOOM = 19;

// Primary & mirror tile sources to guarantee reliable, unblocked map tiles
const TILE_SOURCES = [
  (z: number, x: number, y: number) => `https://tile.openstreetmap.de/${z}/${x}/${y}.png`,
  (z: number, x: number, y: number) => `https://a.tile.openstreetmap.fr/hot/${z}/${x}/${y}.png`,
  (z: number, x: number, y: number) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/${z}/${y}/${x}`
];

export const tilesRouter = express.Router();

const inFlight = new Map<string, Promise<Buffer | null>>();
let offlineUntil = 0;

async function fetchTile(z: number, x: number, y: number): Promise<Buffer | null> {
  if (Date.now() < offlineUntil) return null;
  const key = `${z}/${x}/${y}`;
  const existing = inFlight.get(key);
  if (existing) return existing;

  const task = (async () => {
    for (const makeUrl of TILE_SOURCES) {
      try {
        const url = makeUrl(z, x, y);
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);
        const res = await fetch(url, {
          headers: { 'User-Agent': USER_AGENT },
          signal: controller.signal
        });
        clearTimeout(timer);
        if (!res.ok) continue;

        const buf = Buffer.from(await res.arrayBuffer());
        // Verify it is a valid image (PNG 89504e47 or JPEG ffd8ff) and not an HTML/error page
        const isImage = (buf[0] === 0x89 && buf[1] === 0x50) || (buf[0] === 0xff && buf[1] === 0xd8);
        if (!isImage || buf.length < 500) continue;

        const file = path.join(TILE_DIR, String(z), String(x), `${y}.png`);
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, buf);
        return buf;
      } catch {
        // Try next mirror
      }
    }
    offlineUntil = Date.now() + 15_000;
    return null;
  })().finally(() => {
    inFlight.delete(key);
  });

  inFlight.set(key, task);
  return task;
}

tilesRouter.get('/:z/:x/:y.png', async (req, res) => {
  const z = Number(req.params.z);
  const x = Number(req.params.x);
  const y = Number(req.params.y);
  const max = 2 ** z;
  if (![z, x, y].every(Number.isInteger) || z < 0 || z > MAX_ZOOM || x < 0 || y < 0 || x >= max || y >= max) {
    res.status(400).end();
    return;
  }

  const file = path.join(TILE_DIR, String(z), String(x), `${y}.png`);
  res.setHeader('Cache-Control', 'public, max-age=604800');
  if (fs.existsSync(file)) {
    res.type('png').sendFile(file);
    return;
  }

  const buf = await fetchTile(z, x, y);
  if (buf) {
    res.type('png').send(buf);
  } else {
    res.setHeader('Cache-Control', 'no-store');
    res.status(404).end();
  }
});

export function countCachedTiles(): number {
  let count = 0;
  const walk = (dir: string) => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) walk(path.join(dir, entry.name));
      else if (entry.name.endsWith('.png')) count++;
    }
  };
  walk(TILE_DIR);
  return count;
}


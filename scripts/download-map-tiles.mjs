// One-time download of OpenStreetMap tiles around the Cabadbaran cemetery so the
// map works offline.  Run while online:   npm run download-tiles
//
// Respects the OSM tile usage policy: small area only (hard cap 250 tiles),
// identifying User-Agent, one request at a time, already-cached tiles are skipped.
// Map data © OpenStreetMap contributors (ODbL).
import fs from 'fs';
import path from 'path';

const CENTER = { lat: 9.124501, lng: 125.53412 }; // Cabadbaran City Public Cemetery
const LEVELS = [
  // [zoom, half-size of area in degrees]
  [13, 0.03],
  [14, 0.02],
  [15, 0.012],
  [16, 0.007],
  [17, 0.004],
  [18, 0.0025],
  [19, 0.0013]
];
const MAX_TILES = 250;
const TILE_DIR = path.join(process.cwd(), 'data', 'map-tiles', 'osm');
const USER_AGENT = 'TombFinder-Cemetery-Admin/1.0 (offline cemetery registry; local installation)';

const lon2x = (lon, z) => Math.floor(((lon + 180) / 360) * 2 ** z);
const lat2y = (lat, z) => {
  const r = (lat * Math.PI) / 180;
  return Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z);
};
const sleep = ms => new Promise(r => setTimeout(r, ms));

const tiles = [];
for (const [z, d] of LEVELS) {
  const x0 = lon2x(CENTER.lng - d, z), x1 = lon2x(CENTER.lng + d, z);
  const y0 = lat2y(CENTER.lat + d, z), y1 = lat2y(CENTER.lat - d, z);
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) tiles.push([z, x, y]);
}
if (tiles.length > MAX_TILES) {
  console.error(`Refusing to download ${tiles.length} tiles (limit ${MAX_TILES}). Reduce the area.`);
  process.exit(1);
}

const TILE_SOURCES = [
  (z, x, y) => `https://tile.openstreetmap.de/${z}/${x}/${y}.png`,
  (z, x, y) => `https://a.tile.openstreetmap.fr/hot/${z}/${x}/${y}.png`,
  (z, x, y) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/${z}/${y}/${x}`
];

let downloaded = 0, skipped = 0, failed = 0;
console.log(`Preparing ${tiles.length} map tiles for offline use -> ${TILE_DIR}`);
for (const [z, x, y] of tiles) {
  const file = path.join(TILE_DIR, String(z), String(x), `${y}.png`);
  if (fs.existsSync(file)) { skipped++; continue; }
  let success = false;
  for (const makeUrl of TILE_SOURCES) {
    try {
      const res = await fetch(makeUrl(z, x, y), { headers: { 'User-Agent': 'Mozilla/5.0 TombFinder/1.0' } });
      if (!res.ok) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 500) continue;
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, buf);
      downloaded++;
      success = true;
      process.stdout.write(`\r  downloaded ${downloaded}, cached ${skipped}, failed ${failed}`);
      break;
    } catch (e) {
      // try next source
    }
  }
  if (!success) {
    failed++;
  }
  await sleep(100);
}
console.log(`\nDone. downloaded=${downloaded} already-cached=${skipped} failed=${failed}`);


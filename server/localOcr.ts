import { spawn, ChildProcessWithoutNullStreams } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import readline from 'readline';

/**
 * Bridge between the Node API and the offline PaddleOCR Python worker (backend/ocr_worker.py).
 * The worker is started once and kept alive, so the models are loaded only one time.
 */

export interface LocalOcrLine {
  text: string;
  conf: number; // 0..1
  box: number[][]; // 4 points [x, y] in pixels
}

export interface LocalOcrResult {
  width: number;
  height: number;
  lines: LocalOcrLine[];
}

const PREFIX = '@@TF@@';
const BACKEND_DIR = path.join(process.cwd(), 'backend');
const WORKER_SCRIPT = path.join(BACKEND_DIR, 'ocr_worker.py');
const INIT_TIMEOUT_MS = 180_000; // first start may need to load models
const REQUEST_TIMEOUT_MS = 120_000;
const RETRY_AFTER_FAILURE_MS = 60_000;

function resolvePython(): string {
  if (process.env.TOMBFINDER_PYTHON) return process.env.TOMBFINDER_PYTHON;
  const venvPython =
    process.platform === 'win32'
      ? path.join(BACKEND_DIR, 'venv', 'Scripts', 'python.exe')
      : path.join(BACKEND_DIR, 'venv', 'bin', 'python');
  if (fs.existsSync(venvPython)) return venvPython;
  return process.platform === 'win32' ? 'python' : 'python3';
}

type Pending = {
  resolve: (r: LocalOcrResult) => void;
  reject: (e: Error) => void;
  timer: NodeJS.Timeout;
};

let worker: ChildProcessWithoutNullStreams | null = null;
let readyPromise: Promise<void> | null = null;
let lastFailureAt = 0;
let lastError = '';
let isReady = false;
let nextId = 1;
const pending = new Map<number, Pending>();

function failAll(err: Error) {
  for (const [id, p] of pending) {
    clearTimeout(p.timer);
    p.reject(err);
    pending.delete(id);
  }
}

function startWorker(): Promise<void> {
  if (readyPromise) return readyPromise;

  readyPromise = new Promise<void>((resolve, reject) => {
    if (!fs.existsSync(WORKER_SCRIPT)) {
      reject(new Error(`OCR worker script not found: ${WORKER_SCRIPT}`));
      return;
    }
    const python = resolvePython();
    let settled = false;
    const settle = (err?: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(initTimer);
      if (err) reject(err);
      else resolve();
    };

    const child = spawn(python, ['-u', WORKER_SCRIPT], {
      cwd: BACKEND_DIR,
      env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUNBUFFERED: '1' },
      windowsHide: true
    });
    worker = child;

    const initTimer = setTimeout(() => {
      settle(new Error('PaddleOCR worker did not start in time.'));
      child.kill();
    }, INIT_TIMEOUT_MS);

    const rl = readline.createInterface({ input: child.stdout });
    rl.on('line', line => {
      const idx = line.indexOf(PREFIX);
      if (idx === -1) return;
      let msg: any;
      try {
        msg = JSON.parse(line.slice(idx + PREFIX.length));
      } catch {
        return;
      }
      if (msg.type === 'init') {
        if (msg.ok) {
          isReady = true;
          console.log('[TombFinder OCR] Local PaddleOCR Server engine ready (offline).');
          settle();
        } else {
          settle(new Error(msg.error || 'PaddleOCR failed to initialise.'));
        }
        return;
      }
      const p = pending.get(msg.id);
      if (!p) return;
      clearTimeout(p.timer);
      pending.delete(msg.id);
      if (msg.ok) p.resolve({ width: msg.width || 0, height: msg.height || 0, lines: msg.lines || [] });
      else p.reject(new Error(msg.error || 'OCR failed.'));
    });

    let stderrTail = '';
    child.stderr.on('data', chunk => {
      stderrTail = (stderrTail + chunk.toString()).slice(-2000);
    });

    child.on('error', err => {
      settle(new Error(`Could not start Python (${python}): ${err.message}`));
    });

    child.on('exit', code => {
      const err = new Error(`PaddleOCR worker exited (code ${code}). ${stderrTail.split('\n').slice(-5).join(' ').trim()}`);
      settle(err);
      failAll(err);
      worker = null;
      readyPromise = null;
      isReady = false;
    });
  }).catch(err => {
    lastFailureAt = Date.now();
    lastError = err instanceof Error ? err.message : String(err);
    console.warn(`[TombFinder OCR] Local PaddleOCR unavailable: ${lastError}`);
    readyPromise = null;
    throw err;
  });

  return readyPromise;
}

/** Start the worker in the background so the first OCR request is fast. */
export function warmUpLocalOcr(): void {
  startWorker().catch(() => {
    /* reported via getLocalOcrStatus */
  });
}

export async function getLocalOcrStatus(): Promise<{ available: boolean; detail: string }> {
  if (isReady) return { available: true, detail: 'PaddleOCR PP-OCRv4 Server worker running.' };
  if (readyPromise) return { available: false, detail: 'PaddleOCR worker is starting...' };
  return { available: false, detail: lastError || 'PaddleOCR worker not started yet.' };
}

/** Run OCR on a data URL image. Throws if the local engine is unavailable. */
export async function runLocalOcr(imageDataUrl: string): Promise<LocalOcrResult> {
  if (!isReady && !readyPromise && lastFailureAt && Date.now() - lastFailureAt < RETRY_AFTER_FAILURE_MS) {
    throw new Error(lastError || 'Local PaddleOCR unavailable.');
  }

  const match = imageDataUrl.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/);
  if (!match) throw new Error('Unsupported image data.');
  const ext = match[1].toLowerCase().includes('png') ? 'png' : match[1].toLowerCase().includes('webp') ? 'webp' : 'jpg';

  await startWorker();
  if (!worker) throw new Error('PaddleOCR worker not running.');

  const tmpFile = path.join(os.tmpdir(), `tombfinder_ocr_${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`);
  fs.writeFileSync(tmpFile, Buffer.from(match[2], 'base64'));

  const id = nextId++;
  try {
    return await new Promise<LocalOcrResult>((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error('PaddleOCR request timed out.'));
      }, REQUEST_TIMEOUT_MS);
      pending.set(id, { resolve, reject, timer });
      worker!.stdin.write(JSON.stringify({ id, image: tmpFile }) + '\n');
    });
  } finally {
    fs.promises.unlink(tmpFile).catch(() => {});
  }
}

export function stopLocalOcr(): void {
  if (worker) worker.kill();
}


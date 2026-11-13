import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { DatabaseSchema, OCRTask } from './database.js';

export const TOMBSTONE_UPLOADS_DIR = path.join(process.cwd(), 'data', 'uploads', 'tombstones');

if (!fs.existsSync(TOMBSTONE_UPLOADS_DIR)) {
  fs.mkdirSync(TOMBSTONE_UPLOADS_DIR, { recursive: true });
}

export function formatImageName(index: number): string {
  return `img_${String(index).padStart(3, '0')}.jpg`;
}

export function extractImageIndex(str?: string): number | null {
  if (!str) return null;
  const match = str.match(/img_(\d+)\.(jpg|jpeg|png|webp)/i);
  return match ? parseInt(match[1], 10) : null;
}

export function getNextImageIndex(db: DatabaseSchema): number {
  if (!Array.isArray(db.ocr_tasks) || db.ocr_tasks.length === 0) return 1;
  const maxIdx = Math.max(
    db.ocr_tasks.length,
    ...db.ocr_tasks.map(t => extractImageIndex(t.filename) || 0)
  );
  return maxIdx + 1;
}

export function saveNextTombstoneImage(
  db: DatabaseSchema,
  imageDataUrl?: string
): { filename: string; imageUrl: string } {
  // First ensure existing images are continuous
  recompactAndRenumberAllImages(db);

  const nextIndex = getNextImageIndex(db);
  const filename = formatImageName(nextIndex);
  const targetPath = path.join(TOMBSTONE_UPLOADS_DIR, filename);

  if (imageDataUrl && imageDataUrl.startsWith('data:image/')) {
    const match = imageDataUrl.match(/^data:image\/[a-zA-Z0-9+.-]+;base64,(.+)$/);
    if (match) {
      try {
        fs.writeFileSync(targetPath, Buffer.from(match[1], 'base64'));
      } catch (err) {
        console.warn(`[ImageManager] Failed to write new image ${filename}:`, err);
      }
    }
  }

  const imageUrl = `/uploads/tombstones/${filename}`;
  return { filename, imageUrl };
}

export function recompactAndRenumberAllImages(db: DatabaseSchema): void {
  if (!Array.isArray(db.ocr_tasks) || db.ocr_tasks.length === 0) return;

  // Chronological order: oldest id to newest id
  const sortedTasks = [...db.ocr_tasks].sort((a, b) => a.id - b.id);
  const tempRenames: { taskId: number; tempPath: string }[] = [];
  const timestamp = Date.now();

  // Phase 1: Move any files that need renaming to a unique temp name to prevent collisions
  sortedTasks.forEach((task, index) => {
    const targetFilename = formatImageName(index + 1);
    const oldFilename = task.filename || '';
    const oldDiskName = (task.image_url || '').replace('/uploads/tombstones/', '');

    let currentDiskFile: string | null = null;
    if (oldDiskName && fs.existsSync(path.join(TOMBSTONE_UPLOADS_DIR, oldDiskName))) {
      currentDiskFile = oldDiskName;
    } else if (oldFilename && fs.existsSync(path.join(TOMBSTONE_UPLOADS_DIR, oldFilename))) {
      currentDiskFile = oldFilename;
    }

    if (currentDiskFile && currentDiskFile !== targetFilename) {
      const srcPath = path.join(TOMBSTONE_UPLOADS_DIR, currentDiskFile);
      const tempPath = path.join(TOMBSTONE_UPLOADS_DIR, `temp_renumber_${timestamp}_${index}_${task.id}.jpg`);
      try {
        fs.renameSync(srcPath, tempPath);
        tempRenames.push({ taskId: task.id, tempPath });
      } catch (err) {
        console.warn(`[ImageManager] Failed to move ${currentDiskFile} to temp:`, err);
      }
    }
  });

  // Phase 2: Move files into their final sequential names and update database records
  sortedTasks.forEach((task, index) => {
    const targetFilename = formatImageName(index + 1);
    const targetPath = path.join(TOMBSTONE_UPLOADS_DIR, targetFilename);
    const oldImageUrl = task.image_url;

    const tempEntry = tempRenames.find(tr => tr.taskId === task.id);
    if (tempEntry) {
      try {
        if (fs.existsSync(targetPath)) {
          fs.unlinkSync(targetPath);
        }
        fs.renameSync(tempEntry.tempPath, targetPath);
      } catch (err) {
        console.warn(`[ImageManager] Failed to rename temp file to ${targetFilename}:`, err);
      }
    } else if (!fs.existsSync(targetPath)) {
      if (task.image_url && task.image_url.startsWith('data:image/')) {
        const match = task.image_url.match(/^data:image\/[a-zA-Z0-9+.-]+;base64,(.+)$/);
        if (match) {
          try {
            fs.writeFileSync(targetPath, Buffer.from(match[1], 'base64'));
          } catch (err) {
            console.warn(`[ImageManager] Failed to write base64 image to ${targetFilename}:`, err);
          }
        }
      }
    }

    const newImageUrl = `/uploads/tombstones/${targetFilename}`;
    task.filename = targetFilename;
    task.image_url = newImageUrl;

    // Update any deceased_records referencing this image
    if (Array.isArray(db.deceased_records)) {
      for (const rec of db.deceased_records) {
        if (rec.tombstone_image_url && (rec.tombstone_image_url === oldImageUrl || rec.tombstone_image_url.includes(targetFilename))) {
          rec.tombstone_image_url = newImageUrl;
        }
      }
    }
  });
}

export function deleteOcrTask(db: DatabaseSchema, taskId: number): boolean {
  const index = db.ocr_tasks.findIndex(t => t.id === taskId);
  if (index === -1) return false;

  const task = db.ocr_tasks[index];
  const diskFilename = (task.image_url || '').replace('/uploads/tombstones/', '') || task.filename;
  if (diskFilename) {
    const diskPath = path.join(TOMBSTONE_UPLOADS_DIR, diskFilename);
    if (fs.existsSync(diskPath)) {
      try {
        fs.unlinkSync(diskPath);
      } catch (err) {
        console.warn(`[ImageManager] Failed to delete file ${diskPath}:`, err);
      }
    }
  }

  // Remove task from array
  db.ocr_tasks.splice(index, 1);

  // Re-compact and renumber remaining images
  recompactAndRenumberAllImages(db);
  return true;
}

export function getTaskBuffer(task: OCRTask): Buffer | null {
  const diskName = (task.image_url || '').replace('/uploads/tombstones/', '') || task.filename;
  if (diskName) {
    const p = path.join(TOMBSTONE_UPLOADS_DIR, diskName);
    if (fs.existsSync(p)) {
      try {
        return fs.readFileSync(p);
      } catch {
        return null;
      }
    }
  }
  if (task.image_url && task.image_url.startsWith('data:image/')) {
    const match = task.image_url.match(/^data:image\/[a-zA-Z0-9+.-]+;base64,(.+)$/);
    if (match) return Buffer.from(match[1], 'base64');
  }
  return null;
}

export function computeBufferHash(buf: Buffer): string {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

export function findDuplicateCapture(
  db: DatabaseSchema,
  incomingBuffer?: Buffer | null,
  details?: { name?: string; cemetery_name?: string; latitude?: number; longitude?: number }
): OCRTask | null {
  if (!Array.isArray(db.ocr_tasks) || db.ocr_tasks.length === 0) return null;

  const incomingHash = incomingBuffer ? computeBufferHash(incomingBuffer) : null;
  const normName = (details?.name || '').toLowerCase().replace(/[^a-z0-9]/g, '').trim();
  const normCem = (details?.cemetery_name || '').toLowerCase().trim();

  for (const existing of db.ocr_tasks) {
    // 1. Exact image hash match
    if (incomingHash) {
      const existingBuf = getTaskBuffer(existing);
      if (existingBuf) {
        const existingHash = computeBufferHash(existingBuf);
        if (existingHash === incomingHash) {
          return existing;
        }
      }
    }

    // 2. Exact same details match (Name + Cemetery or GPS)
    if (normName && normName.length >= 3) {
      const existingName = (existing.suggested_name || '').toLowerCase().replace(/[^a-z0-9]/g, '').trim();
      if (existingName && existingName === normName) {
        const existingCem = (existing.cemetery_name || '').toLowerCase().trim();
        if (normCem && existingCem && normCem === existingCem) {
          return existing;
        }
        if (details?.latitude && details?.longitude && existing.latitude && existing.longitude) {
          const latDiff = Math.abs(details.latitude - existing.latitude);
          const lngDiff = Math.abs(details.longitude - existing.longitude);
          if (latDiff < 0.0005 && lngDiff < 0.0005) {
            return existing;
          }
        }
      }
    }
  }

  return null;
}

export function deleteDuplicateTasks(db: DatabaseSchema): { removedCount: number; remainingCount: number } {
  if (!Array.isArray(db.ocr_tasks) || db.ocr_tasks.length === 0) {
    return { removedCount: 0, remainingCount: 0 };
  }

  // Preserve oldest/original captures (sort by id ASC)
  const sorted = [...db.ocr_tasks].sort((a, b) => a.id - b.id);
  const seenHashes = new Set<string>();
  const seenDetails = new Set<string>();

  const duplicatesToDelete: OCRTask[] = [];

  for (const task of sorted) {
    let isDup = false;

    // Check image hash
    const buf = getTaskBuffer(task);
    if (buf) {
      const hash = computeBufferHash(buf);
      if (seenHashes.has(hash)) {
        isDup = true;
      } else {
        seenHashes.add(hash);
      }
    }

    // Check details key
    const nameKey = (task.suggested_name || '').toLowerCase().replace(/[^a-z0-9]/g, '').trim();
    if (nameKey && nameKey.length >= 3) {
      const detailsKey = `${nameKey}|${(task.cemetery_name || '').toLowerCase().trim()}`;
      if (seenDetails.has(detailsKey)) {
        isDup = true;
      } else {
        seenDetails.add(detailsKey);
      }
    }

    if (isDup) {
      duplicatesToDelete.push(task);
    }
  }

  if (duplicatesToDelete.length === 0) {
    return { removedCount: 0, remainingCount: db.ocr_tasks.length };
  }

  // Delete duplicate files from disk and remove from array
  for (const dup of duplicatesToDelete) {
    const diskFilename = (dup.image_url || '').replace('/uploads/tombstones/', '') || dup.filename;
    if (diskFilename) {
      const p = path.join(TOMBSTONE_UPLOADS_DIR, diskFilename);
      if (fs.existsSync(p)) {
        try {
          fs.unlinkSync(p);
        } catch (e) {
          console.warn(`[ImageManager] Failed to delete duplicate file ${p}:`, e);
        }
      }
    }
    const idx = db.ocr_tasks.findIndex(t => t.id === dup.id);
    if (idx !== -1) {
      db.ocr_tasks.splice(idx, 1);
    }
  }

  // Re-compact and renumber remaining clean captures continuously
  recompactAndRenumberAllImages(db);

  return {
    removedCount: duplicatesToDelete.length,
    remainingCount: db.ocr_tasks.length
  };
}


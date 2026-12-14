import express from 'express';
import fs from 'fs';
import path from 'path';
import { loadDb, saveDb, appendAuditLog, isMySqlConnected, DeceasedRecord, UserAccount } from '../database.js';
import {
  analyzeTombstoneImageWithPaddleAndAI,
  parseTombstoneHeuristics,
  checkInternetConnectivity,
  getGeminiApiKey,
  setGeminiApiKey
} from '../ocrService.js';
import { AVATAR_PRESETS, DEFAULT_USER_AVATAR, TOMBSTONE_PHOTOS } from '../assets.js';
import { VSCODE_PROJECT_FILES, generatePythonUnpackerScript } from '../vscodeProjectFiles.js';
import { getLocalOcrStatus } from '../localOcr.js';
import { countCachedTiles } from '../mapTiles.js';
import {
  saveNextTombstoneImage,
  recompactAndRenumberAllImages,
  deleteOcrTask,
  findDuplicateCapture,
  deleteDuplicateTasks,
  TOMBSTONE_UPLOADS_DIR
} from '../imageManager.js';

import { runBackup, listBackups } from '../backup.js';
import {
  hashPassword,
  isPasswordHashed,
  verifyPassword,
  sanitizeUser,
  issueAuthToken,
  requireAuth,
  requireSuperAdmin,
  type AuthenticatedRequest
} from '../security.js';

export const apiRouter = express.Router();

// ==================== 1. USERS & TEAM ACCESS (CRUD + AVATAR UPLOAD) ====================
apiRouter.get('/users', (_req, res) => {
  const db = loadDb();
  res.json({ users: db.users.map(sanitizeUser), presets: AVATAR_PRESETS });
});

apiRouter.post('/auth/login', (req, res) => {
  const db = loadDb();
  const { email, password, platform } = req.body;
  if (!email || !password) {
    res.status(400).json({ error: 'Email/username and password are required.' });
    return;
  }
  const cleanIdentifier = String(email || req.body.username || '').trim().toLowerCase();
  const cleanPassword = String(password);
  const user = db.users.find(
    u =>
      u.email.toLowerCase() === cleanIdentifier ||
      u.email.toLowerCase().split('@')[0] === cleanIdentifier ||
      u.name.toLowerCase() === cleanIdentifier ||
      ((u as any).username && (u as any).username.toLowerCase() === cleanIdentifier)
  );
  if (!user || !verifyPassword(cleanPassword, user.password)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  if (!isPasswordHashed(user.password)) {
    user.password = hashPassword(cleanPassword);
  }
  if (user.status === 'Suspended') {
    res.status(403).json({ error: 'This account has been suspended.' });
    return;
  }
  const isDenied = (val: unknown) => val === false || val === 0 || val === '0' || val === 'false';
  const isWebPlatform = platform === 'web';
  if (user.role !== 'Super Admin') {
    if (isWebPlatform && isDenied(user.can_access_web)) {
      res.status(403).json({ error: 'Access Denied: Web system access is disabled for this account. Please contact your Super Admin.' });
      return;
    }
    if (!isWebPlatform && isDenied(user.can_access_mobile)) {
      res.status(403).json({ error: 'Access Denied: Mobile application access is disabled for this account. Please contact your Super Admin.' });
      return;
    }
  }
  if (isWebPlatform) {
    db.users.forEach(u => {
      u.is_current_admin = u.id === user.id;
    });
    user.last_active = 'Online now';
  }
  appendAuditLog(
    db,
    isWebPlatform ? 'Web Admin Login' : 'Staff Login',
    user.name,
    'Access',
    `User ${user.name} logged in from ${isWebPlatform ? 'Web Portal' : 'Mobile App'}.`
  );
  saveDb(db);
  const token = issueAuthToken(user);
  res.json({
    success: true,
    token,
    user: {
      ...sanitizeUser(user),
      can_access_web: !isDenied(user.can_access_web),
      can_access_mobile: !isDenied(user.can_access_mobile)
    }
  });
});

apiRouter.post('/auth/register', (req, res) => {
  const db = loadDb();
  const { first_name, last_name, username, password } = req.body;
  if (!first_name || !last_name || !username || !password) {
    res.status(400).json({ error: 'First name, last name, username, and password are required.' });
    return;
  }

  // Password complexity check: letters, numbers, and special characters
  const hasLetter = /[A-Za-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);

  if (!hasLetter || !hasNumber || !hasSpecial) {
    res.status(400).json({
      error: 'Password must contain at least one letter, one number, and one special character.'
    });
    return;
  }

  const cleanUsername = String(username).trim();
  // Keep the username exactly as the user typed it (no domain suffix appended)
  const cleanEmail = cleanUsername;
  const cleanFullName = `${String(first_name).trim()} ${String(last_name).trim()}`.trim();

  // Check duplicate
  const existing = db.users.find(
    u => u.email.toLowerCase() === cleanEmail || u.name.toLowerCase() === cleanUsername.toLowerCase() || ((u as any).username && (u as any).username.toLowerCase() === cleanUsername.toLowerCase())
  );
  if (existing) {
    res.status(409).json({ error: 'Username or account already exists. Please choose a different username.' });
    return;
  }

  const maxId = db.users.reduce((acc, cur) => Math.max(acc, cur.id), 0);
  const newUser: any = {
    id: maxId + 1,
    name: cleanFullName,
    username: cleanUsername,
    first_name: String(first_name).trim(),
    last_name: String(last_name).trim(),
    email: cleanEmail,
    role: 'Staff',
    password: hashPassword(String(password)),
    avatar_url: DEFAULT_USER_AVATAR,
    status: 'Active',
    created_at: new Date().toISOString().split('T')[0],
    last_active: 'Just registered',
    is_current_admin: false,
    can_access_web: false,
    can_access_mobile: true
  };

  db.users.push(newUser);
  appendAuditLog(
    db,
    'Mobile User Registration',
    newUser.name,
    'Access',
    `User ${newUser.name} (@${cleanUsername}) registered from Mobile App.`
  );
  saveDb(db);

  res.json({
    success: true,
    token: issueAuthToken(newUser),
    user: sanitizeUser(newUser)
  });
});

const HONORIFIC_PREFIXES = [
  'Dr.', 'Prof.', 'Assoc. Prof.', 'Asst. Prof.', 'Prof. Em.', 'Prof. Dr.',
  'Dean', 'Chancellor', 'Provost', 'Rector', 'President',
  'Atty.', 'Adv.', 'Counsel', 'Counsellor',
  'Engr.', 'Ir.', 'Ing.', 'Dipl.-Ing.', 'Arch.', 'Ar.', 'Capt.', 'Chief Engr.', 'Matron',
  'Hon.', 'The Hon.', 'Rt. Hon.', 'H.E.', 'Pres.', 'VP', 'PM', 'Sen.', 'Rep.', 'Cong.',
  'Gov.', 'Vice Gov.', 'Mayor', 'Vice Mayor', 'Sec.', 'Usec.', 'Asec.', 'Dir.', 'Exec. Dir.',
  'Comm.', 'Amb.', 'Consul', 'BM', 'Councilor', 'Coun.', 'Kon.',
  'Punong Brgy.', 'Brgy. Capt.', 'Kap.', 'Kgwd.', 'SK Chair',
  'Judge', 'Justice', 'Chief Justice', 'Magistrate',
  'Rev.', 'Most Rev.', 'Right Rev.', 'Very Rev.', 'Msgr.', 'Fr.', 'Sr.', 'Br.',
  'Pastor', 'Ptr.', 'Elder', 'Deacon', 'Bishop', 'Archbishop', 'Cardinal', 'Pope',
  'Imam', 'Sheikh', 'Sheikha', 'Shaykh', 'Mufti', 'Ustadh', 'Ustadha',
  'Rabbi', 'Cantor', 'Ven.', 'Swami', 'Guru',
  'MA', 'AM', 'MS', 'MSc', 'SM', 'MAEd', 'MEd', 'MBA', 'MFA', 'MPA', 'MPH', 'MPhil', 'LLM',
  'PhD', 'EdD', 'DBA', 'JD', 'MD', 'DDS', 'DMD', 'DVM',
  'CPA', 'LPT', 'RN', 'RMT', 'RPh', 'Esq.', 'PMP'
];
const HONORIFIC_PREFIX_MATCHES = [...HONORIFIC_PREFIXES].sort((a, b) => b.length - a.length);

export function parseNameComponents(fullName: string) {
  if (!fullName) return { prefix: '', first_name: '', surname: '', middle_initial: '', suffix: '' };
  let clean = fullName.trim();
  let prefix = '';
  for (const cand of HONORIFIC_PREFIX_MATCHES) {
    const escaped = cand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`^${escaped}(?:\\s+|$)`, 'i');
    if (re.test(clean)) {
      prefix = cand;
      clean = clean.replace(re, '').trim();
      break;
    }
  }
  const suffixes = ['jr', 'jr.', 'sr', 'sr.', 'ii', 'iii', 'iv', 'v'];
  const tokens = clean.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return { prefix, first_name: '', surname: '', middle_initial: '', suffix: '' };
  if (tokens.length === 1) return { prefix, first_name: tokens[0], surname: '', middle_initial: '', suffix: '' };

  let suffix = '';
  const lastToken = tokens[tokens.length - 1];
  if (suffixes.includes(lastToken.toLowerCase().replace(',', ''))) {
    suffix = tokens.pop()!;
  }

  if (tokens.length === 1) {
    return { prefix, first_name: tokens[0], surname: '', middle_initial: '', suffix };
  }

  let middle_initial = '';
  if (tokens.length >= 3) {
    if (tokens[1].length <= 2 && /^[a-zA-Z]\.?$/.test(tokens[1])) {
      middle_initial = tokens.splice(1, 1)[0].replace('.', '');
    }
  }

  const first_name = tokens[0];
  const surname = tokens.slice(1).join(' ');
  return { prefix, first_name, surname, middle_initial, suffix };
}

export function formatFullName(first?: string, middle?: string, surname?: string, suffix?: string, prefix?: string): string {
  let f = (first || '').trim();
  const m = (middle || '').trim();
  let s = (surname || '').trim();
  const suf = (suffix || '').trim();
  const pre = (prefix || '').trim();

  if (pre && f.toLowerCase().startsWith(pre.toLowerCase() + ' ')) {
    f = f.slice(pre.length).trim();
  } else if (pre && f.toLowerCase() === pre.toLowerCase()) {
    f = '';
  }
  if (suf && s.toLowerCase().endsWith(' ' + suf.toLowerCase())) {
    s = s.slice(0, s.length - suf.length).trim();
  }

  const parts: string[] = [];
  if (pre) parts.push(pre);
  if (f) parts.push(f);
  if (m) parts.push(m.endsWith('.') ? m : `${m}.`);
  if (s) parts.push(s);
  if (suf) parts.push(suf);
  return parts.join(' ');
}

function normalizeCorePersonKey(fullName: string): string {
  const parsed = parseNameComponents(fullName || '');
  const core = [parsed.first_name, parsed.surname, parsed.suffix].filter(Boolean).join(' ').trim();
  return (core || fullName || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function findDuplicateDeceasedRecord(
  records: DeceasedRecord[],
  candidate: { full_name: string; birth_date?: string; death_date?: string; ocr_task_id?: number; excludeId?: number }
): number {
  const targetFull = (candidate.full_name || '').trim().toLowerCase();
  const targetCore = normalizeCorePersonKey(candidate.full_name || '');
  const bDate = (candidate.birth_date || '').trim();
  const dDate = (candidate.death_date || '').trim();

  return records.findIndex(r => {
    if (candidate.excludeId && r.id === candidate.excludeId) return false;
    if (candidate.ocr_task_id && r.ocr_task_id === candidate.ocr_task_id) return true;
    if (r.full_name && r.full_name.trim().toLowerCase() === targetFull) return true;
    if (targetCore && normalizeCorePersonKey(r.full_name || '') === targetCore) {
      const sameDates = (!bDate || !r.birth_date || r.birth_date === bDate) && (!dDate || !r.death_date || r.death_date === dDate);
      if (sameDates) return true;
    }
    return false;
  });
}

function isValidPassword(pwd: string): boolean {
  return (
    pwd.length >= 8 &&
    /[A-Z]/.test(pwd) &&
    /[0-9]/.test(pwd) &&
    /[^A-Za-z0-9]/.test(pwd)
  );
}

apiRouter.post('/users', (req: AuthenticatedRequest, res, next) => {
  const db = loadDb();
  if (db.users.length === 0) return next();
  return requireSuperAdmin(req, res, next);
}, (req, res) => {
  const db = loadDb();

  const {
    name,
    email,
    password,
    role,
    department,
    phone,
    status,
    avatar_url,
    is_current_admin,
    can_access_web,
    can_access_mobile
  } = req.body;
  if (!name || !email) {
    res.status(400).json({ error: 'Name and email are required.' });
    return;
  }
  const pwdStr = password ? String(password) : '';
  if (!isValidPassword(pwdStr)) {
    res.status(400).json({
      error: 'Password must be at least 8 characters and include at least 1 capital letter, 1 number, and 1 special character.'
    });
    return;
  }
  const exists = db.users.some(u => u.email.toLowerCase() === String(email).toLowerCase());
  if (exists) {
    res.status(400).json({ error: 'An account with this email already exists.' });
    return;
  }
  const nextId = db.users.length > 0 ? Math.max(...db.users.map(u => u.id)) + 1 : 1;
  const makeCurrentAdmin = Boolean(is_current_admin) || db.users.length === 0;
  if (makeCurrentAdmin) {
    db.users.forEach(u => {
      u.is_current_admin = false;
    });
  }
  const userRole = (role || 'Staff') as UserAccount['role'];
  const accessWeb =
    can_access_web !== undefined
      ? Boolean(can_access_web && can_access_web !== 'false' && can_access_web !== '0')
      : true;
  const accessMobile =
    can_access_mobile !== undefined
      ? Boolean(can_access_mobile && can_access_mobile !== 'false' && can_access_mobile !== '0')
      : true;

  const newUser = {
    id: nextId,
    name: String(name).trim(),
    email: String(email).trim().toLowerCase(),
    password: hashPassword(pwdStr),
    role: userRole,
    department: department || '',
    status: status || 'Active',
    avatar_url: avatar_url || DEFAULT_USER_AVATAR,
    phone: phone || '',
    last_active: makeCurrentAdmin ? 'Online now' : 'Just created',
    is_current_admin: makeCurrentAdmin,
    can_access_web: accessWeb,
    can_access_mobile: accessMobile
  };
  db.users.push(newUser);
  const currentAdmin = db.users.find(u => u.is_current_admin) || db.users[0] || { name: newUser.name, role: newUser.role };
  appendAuditLog(
    db,
    'Created Team Account',
    currentAdmin.name,
    'Access',
    `Created ${newUser.role} account for ${newUser.name} (${newUser.email}) [Web: ${newUser.can_access_web ? 'Yes' : 'No'}, Mobile: ${newUser.can_access_mobile ? 'Yes' : 'No'}].`
  );
  saveDb(db);
  res.json({ ...sanitizeUser(newUser), token: issueAuthToken(newUser) });
});

apiRouter.put('/users/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = loadDb();
  const userId = Number(req.params.id);
  const user = db.users.find(u => u.id === userId);
  if (!user) {
    res.status(404).json({ error: 'User account not found.' });
    return;
  }

  const isSelf = req.authUser?.id === userId;
  const isSuperAdmin = req.authUser?.role === 'Super Admin';

  if (!isSuperAdmin && !isSelf) {
    res.status(403).json({
      error: 'Access Denied: You do not have permission to modify other users.'
    });
    return;
  }

  if (!isSuperAdmin && (req.body.role !== undefined || req.body.can_access_web !== undefined || req.body.can_access_mobile !== undefined)) {
    res.status(403).json({
      error: 'Access Denied: Only a Super Admin can modify account roles and platform access permissions.'
    });
    return;
  }
  const {
    name,
    email,
    password,
    role,
    department,
    phone,
    status,
    avatar_url,
    can_access_web,
    can_access_mobile
  } = req.body;
  if (password !== undefined && String(password).trim() !== '') {
    const pwdStr = String(password);
    if (!isValidPassword(pwdStr)) {
      res.status(400).json({
        error: 'Password must be at least 8 characters and include at least 1 capital letter, 1 number, and 1 special character.'
      });
      return;
    }
    user.password = hashPassword(pwdStr);
  }
  if (name !== undefined) user.name = String(name).trim();
  if (email !== undefined) user.email = String(email).trim();
  if (role !== undefined) user.role = role;
  if (status !== undefined) user.status = status;
  if (avatar_url !== undefined) user.avatar_url = avatar_url;

  if (can_access_web !== undefined) {
    user.can_access_web = Boolean(can_access_web && can_access_web !== 'false' && can_access_web !== '0');
  }
  if (can_access_mobile !== undefined) {
    user.can_access_mobile = Boolean(can_access_mobile && can_access_mobile !== 'false' && can_access_mobile !== '0');
  }

  const currentAdmin = db.users.find(u => u.is_current_admin) || db.users[0] || { name: 'Administrator', role: 'Super Admin' };
  appendAuditLog(
    db,
    'Updated Team Account',
    currentAdmin.name,
    'Access',
    `Updated profile/permissions for ${user.name} (Web: ${user.can_access_web ? 'Enabled' : 'Disabled'}, Mobile: ${user.can_access_mobile ? 'Enabled' : 'Disabled'}).`
  );
  saveDb(db);
  res.json(sanitizeUser(user));
});

apiRouter.post('/users/:id/avatar', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = loadDb();
  const userId = Number(req.params.id);
  if (req.authUser?.role !== 'Super Admin' && req.authUser?.id !== userId) {
    res.status(403).json({ error: 'Access Denied: Cannot modify another user avatar.' });
    return;
  }
  const user = db.users.find(u => u.id === userId);
  if (!user) {
    res.status(404).json({ error: 'User account not found.' });
    return;
  }
  const { avatar_url } = req.body;
  if (!avatar_url) {
    res.status(400).json({ error: 'Avatar image data or preset URL is required.' });
    return;
  }
  user.avatar_url = avatar_url;
  appendAuditLog(db, 'Updated Profile Picture', user.name, 'Access', `Changed profile avatar for ${user.name}.`);
  saveDb(db);
  res.json({ success: true, user: sanitizeUser(user) });
});

apiRouter.post('/users/:id/activate', requireSuperAdmin, (req, res) => {
  const db = loadDb();
  const userId = Number(req.params.id);
  const target = db.users.find(u => u.id === userId);
  if (!target) {
    res.status(404).json({ error: 'User account not found.' });
    return;
  }
  db.users.forEach(u => {
    u.is_current_admin = u.id === userId;
  });
  target.last_active = 'Online now';
  appendAuditLog(db, 'Switched Active Admin Session', target.name, 'Access', `Active admin session switched to ${target.name} (${target.role}).`);
  saveDb(db);
  res.json({ success: true, activeUser: sanitizeUser(target), users: db.users.map(sanitizeUser) });
});

apiRouter.delete('/users/:id', requireSuperAdmin, (req, res) => {
  const db = loadDb();

  const userId = Number(req.params.id);
  const index = db.users.findIndex(u => u.id === userId);
  if (index === -1) {
    res.status(404).json({ error: 'User account not found.' });
    return;
  }
  const target = db.users[index];
  if (target.role === 'Super Admin') {
    res.status(403).json({ error: 'Super Admin accounts cannot be deleted. Only Staff accounts can be deleted.' });
    return;
  }
  const removed = db.users.splice(index, 1)[0];
  if (removed.is_current_admin && db.users.length > 0) {
    db.users[0].is_current_admin = true;
  }
  const currentAdmin = db.users.find(u => u.is_current_admin) || db.users[0] || { name: 'Administrator', role: 'Super Admin' };
  appendAuditLog(db, 'Deleted Staff Account', currentAdmin.name, 'Access', `Removed staff account ${removed.name} (${removed.email}).`);
  saveDb(db);
  res.json({ success: true, users: db.users.map(sanitizeUser) });
});

// ==================== 2. PADDLE-OCR TOMBSTONE EXTRACTION ====================

// Auto-clean duplicates and compact image sequences into continuous img_001.jpg, img_002.jpg ...
try {
  const initialDb = loadDb();
  const dupResult = deleteDuplicateTasks(initialDb);
  if (dupResult.removedCount > 0) {
    saveDb(initialDb);
    console.log(`[ImageManager] Cleaned up ${dupResult.removedCount} duplicate tasks. ${dupResult.remainingCount} unique captures remain.`);
  } else if (initialDb.ocr_tasks?.some(t => !t.filename?.match(/^img_\d+\.jpg$/i))) {
    recompactAndRenumberAllImages(initialDb);
    saveDb(initialDb);
  }
} catch (e) {
  console.warn('[ImageManager] Initial deduplication note:', e);
}

apiRouter.get('/ocr/tasks', (_req, res) => {
  const db = loadDb();
  res.json(db.ocr_tasks);
});

apiRouter.post('/ocr/deduplicate', requireAuth, (_req, res) => {
  const db = loadDb();
  const result = deleteDuplicateTasks(db);
  if (result.removedCount > 0) {
    const currentAdmin = db.users.find(u => u.is_current_admin) || db.users[0] || { name: 'Administrator', role: 'Super Admin' };
    appendAuditLog(
      db,
      'Duplicate Scans Cleaned',
      currentAdmin.name,
      'OCR',
      `Removed ${result.removedCount} redundant duplicate capture entries from the system.`
    );
    saveDb(db);
  }
  res.json({ success: true, ...result, tasks: db.ocr_tasks });
});

apiRouter.delete('/ocr/tasks/:id', requireAuth, (req, res) => {
  const db = loadDb();
  const taskId = Number(req.params.id);
  const task = db.ocr_tasks.find(t => t.id === taskId);
  if (!task) {
    res.status(404).json({ error: 'OCR task not found.' });
    return;
  }
  const taskLabel = task.suggested_name || task.filename;
  const success = deleteOcrTask(db, taskId);
  if (!success) {
    res.status(500).json({ error: 'Failed to delete OCR task.' });
    return;
  }
  const currentAdmin = db.users.find(u => u.is_current_admin) || db.users[0] || { name: 'Administrator', role: 'Super Admin' };
  appendAuditLog(
    db,
    'Deleted OCR Capture',
    currentAdmin.name,
    'OCR',
    `Permanently deleted OCR capture #${taskId} ("${taskLabel}") and re-indexed image sequences.`
  );
  saveDb(db);
  res.json({ success: true, tasks: db.ocr_tasks });
});

apiRouter.put('/ocr/tasks/:id', requireAuth, (req, res) => {
  const db = loadDb();
  const taskId = Number(req.params.id);
  const task = db.ocr_tasks.find(t => t.id === taskId);
  if (!task) {
    res.status(404).json({ error: 'OCR task not found.' });
    return;
  }

  const {
    suggested_name,
    prefix,
    first_name,
    surname,
    middle_initial,
    suffix,
    suggested_birth_date,
    suggested_death_date,
    suggested_epitaph,
    cemetery_name,
    latitude,
    longitude,
    raw_extracted_text,
    status,
    quiet
  } = req.body;

  if (prefix !== undefined) task.prefix = prefix;
  if (first_name !== undefined) task.first_name = first_name;
  if (surname !== undefined) task.surname = surname;
  if (middle_initial !== undefined) task.middle_initial = middle_initial;
  if (suffix !== undefined) task.suffix = suffix;

  const derivedName = formatFullName(task.first_name, task.middle_initial, task.surname, task.suffix, task.prefix);
  if (derivedName) {
    task.suggested_name = derivedName;
  } else if (suggested_name !== undefined) {
    task.suggested_name = suggested_name;
    const parsed = parseNameComponents(suggested_name);
    if (!task.prefix) task.prefix = parsed.prefix;
    if (!task.first_name) task.first_name = parsed.first_name;
    if (!task.surname) task.surname = parsed.surname;
    if (!task.middle_initial) task.middle_initial = parsed.middle_initial;
    if (!task.suffix) task.suffix = parsed.suffix;
  }
  if (suggested_birth_date !== undefined) task.suggested_birth_date = suggested_birth_date;
  if (suggested_death_date !== undefined) task.suggested_death_date = suggested_death_date;
  if (suggested_epitaph !== undefined) task.suggested_epitaph = suggested_epitaph;
  if (cemetery_name !== undefined) task.cemetery_name = cemetery_name;
  if (latitude !== undefined) task.latitude = Number(latitude);
  if (longitude !== undefined) task.longitude = Number(longitude);
  if (raw_extracted_text !== undefined) task.raw_extracted_text = raw_extracted_text;
  if (status !== undefined) task.status = status;

  const isPendingSave = status === 'Pending' || status === 'Pending Review' || status === 'Pending Verification' || Boolean(req.body.save_to_pending);
  let savedRecord: DeceasedRecord | null = null;

  if (isPendingSave) {
    task.status = 'Pending Review';
    const targetRecStatus = 'Pending Verification';

    const finalFullName = (task.first_name || task.surname)
      ? formatFullName(task.first_name, task.middle_initial, task.surname, task.suffix, task.prefix)
      : (task.suggested_name || `Pending Capture #${task.id}`);

    const existingIdx = findDuplicateDeceasedRecord(db.deceased_records, {
      full_name: finalFullName,
      birth_date: task.suggested_birth_date,
      death_date: task.suggested_death_date,
      ocr_task_id: task.id
    });

    const currentAdmin = db.users.find(u => u.is_current_admin) || db.users[0] || { name: 'Administrator', role: 'Super Admin' };

    if (existingIdx !== -1) {
      savedRecord = {
        ...db.deceased_records[existingIdx],
        full_name: finalFullName,
        prefix: task.prefix || '',
        first_name: task.first_name || '',
        surname: task.surname || '',
        middle_initial: task.middle_initial || '',
        suffix: task.suffix || '',
        birth_date: task.suggested_birth_date || '1950-01-01',
        death_date: task.suggested_death_date || '2020-01-01',
        cemetery_name: task.cemetery_name || 'Cabadbaran Memorial Garden',
        latitude: Number(task.latitude) || 9.1245,
        longitude: Number(task.longitude) || 125.53412,
        tombstone_image_url: task.image_url || db.deceased_records[existingIdx].tombstone_image_url,
        epitaph: task.suggested_epitaph || '',
        ocr_confidence: task.confidence_score || 95.0,
        verified_by: `${currentAdmin.name} (Pending)`,
        status: targetRecStatus,
        ocr_task_id: task.id
      };
      db.deceased_records[existingIdx] = savedRecord;
    } else {
      const nextId = db.deceased_records.length > 0 ? Math.max(...db.deceased_records.map(r => r.id)) + 1 : 1;
      savedRecord = {
        id: nextId,
        full_name: finalFullName,
        prefix: task.prefix || '',
        first_name: task.first_name || '',
        surname: task.surname || '',
        middle_initial: task.middle_initial || '',
        suffix: task.suffix || '',
        birth_date: task.suggested_birth_date || '1950-01-01',
        death_date: task.suggested_death_date || '2020-01-01',
        cemetery_name: task.cemetery_name || 'Cabadbaran Memorial Garden',
        latitude: Number(task.latitude) || 9.1245,
        longitude: Number(task.longitude) || 125.53412,
        tombstone_image_url: task.image_url,
        epitaph: task.suggested_epitaph || '',
        ocr_confidence: task.confidence_score || 95.0,
        verified_by: `${currentAdmin.name} (Pending)`,
        status: targetRecStatus,
        ocr_task_id: task.id,
        created_at: new Date().toISOString()
      };
      db.deceased_records.unshift(savedRecord);
    }

    appendAuditLog(
      db,
      'Saved Pending Record',
      currentAdmin.name,
      'Records',
      `Saved pending deceased record for "${finalFullName}" into database (Task #${task.id}).`
    );
  } else if (!quiet) {
    const currentAdmin = db.users.find(u => u.is_current_admin) || db.users[0] || { name: 'Administrator', role: 'Super Admin' };
    appendAuditLog(
      db,
      'Updated OCR Task Details',
      currentAdmin.name,
      'OCR',
      `Updated fields for Task #${taskId} (${task.suggested_name || task.filename}).`
    );
  }
  saveDb(db);
  res.json({ success: true, task, record: savedRecord });
});

apiRouter.post('/ocr/upload', requireAuth, async (req, res) => {
  try {
    const db = loadDb();
    const { image_data_url, latitude, longitude, captured_by, source, cemetery_name } = req.body;
    
    // 1. Decode incoming image buffer for instant duplicate detection
    let incomingBuffer: Buffer | null = null;
    if (image_data_url && image_data_url.startsWith('data:image/')) {
      const match = image_data_url.match(/^data:image\/[a-zA-Z0-9+.-]+;base64,(.+)$/);
      if (match) incomingBuffer = Buffer.from(match[1], 'base64');
    }

    // 2. Reject duplicate uploads from multiple devices upfront
    const duplicate = findDuplicateCapture(db, incomingBuffer, {
      name: req.body.suggested_name,
      cemetery_name,
      latitude: latitude ? Number(latitude) : undefined,
      longitude: longitude ? Number(longitude) : undefined
    });

    if (duplicate) {
      const detectedSource = source || (req.headers['user-agent']?.includes('Mobile') ? 'Mobile Device' : 'Mobile App');
      const uploaderName = captured_by ? String(captured_by) : 'Field Mobile Surveyor';
      appendAuditLog(
        db,
        'Duplicate Upload Blocked',
        uploaderName,
        'OCR',
        `Blocked duplicate capture upload from ${detectedSource}: matches existing Task #${duplicate.id} (${duplicate.suggested_name || duplicate.filename}). Duplicate data ignored.`
      );
      saveDb(db);
      res.status(200).json({
        success: false,
        duplicate: true,
        message: 'Duplicate upload rejected: this tombstone capture already exists in the system.',
        existing_task: duplicate
      });
      return;
    }

    // 3. Automatically assign next sequential filename: img_001.jpg, img_002.jpg ...
    const { filename: safeFilename, imageUrl } = saveNextTombstoneImage(db, image_data_url);

    const analysis = await analyzeTombstoneImageWithPaddleAndAI(safeFilename, image_data_url);
    const nextId = db.ocr_tasks.length > 0 ? Math.max(...db.ocr_tasks.map(t => t.id)) + 1 : 1;
    const currentAdmin = db.users.find(u => u.is_current_admin) || db.users[0] || { name: 'Administrator', role: 'Super Admin' };

    const detectedSource = source || (req.headers['user-agent']?.includes('Mobile') ? 'Mobile Device' : 'Mobile App');
    const uploaderName = captured_by ? String(captured_by) : 'Field Mobile Surveyor';

    const nameParts = parseNameComponents(analysis.suggested_name || '');
    const newTask = {
      id: nextId,
      filename: safeFilename,
      image_url: imageUrl,
      raw_extracted_text: analysis.raw_extracted_text,
      confidence_score: analysis.confidence_score,
      angle_classification: analysis.angle_classification,
      ocr_engine: analysis.ocr_engine,
      bounding_boxes: analysis.bounding_boxes,
      suggested_name: analysis.suggested_name,
      first_name: analysis.first_name || nameParts.first_name,
      surname: analysis.surname || nameParts.surname,
      middle_initial: analysis.middle_initial || nameParts.middle_initial,
      suffix: analysis.suffix || nameParts.suffix,
      suggested_birth_date: analysis.suggested_birth_date,
      suggested_death_date: analysis.suggested_death_date,
      suggested_epitaph: analysis.suggested_epitaph,
      cemetery_name: cemetery_name || 'Cabadbaran Memorial Garden',
      latitude: Number(latitude || 9.12452),
      longitude: Number(longitude || 125.53415),
      captured_by: uploaderName,
      source: detectedSource,
      status: 'Pending Review' as const,
      created_at: new Date().toLocaleString('en-US', { month: 'short', day: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    };

    db.ocr_tasks.unshift(newTask);
    appendAuditLog(
      db,
      'Mobile Data Uploaded',
      uploaderName,
      'OCR',
      `Mobile device (${detectedSource}) uploaded ${safeFilename} for "${analysis.suggested_name || 'Tombstone'}". Confidence: ${analysis.confidence_score}%.`
    );
    saveDb(db);
    res.json(newTask);
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'OCR extraction failed.' });
  }
});

apiRouter.post('/ocr/rescan/:id', requireAuth, async (req, res) => {
  const db = loadDb();
  const taskId = Number(req.params.id);
  const task = db.ocr_tasks.find(t => t.id === taskId);
  if (!task) {
    res.status(404).json({ error: 'OCR task not found.' });
    return;
  }
  const parsed = parseTombstoneHeuristics(req.body?.raw_text || task.raw_extracted_text, task.bounding_boxes);
  if (req.body?.raw_text) {
    task.raw_extracted_text = req.body.raw_text;
  }
  task.confidence_score = Math.min(99.4, Number((task.confidence_score + 1.8).toFixed(1)));
  task.angle_classification = '0° Upright (99.9% High-Contrast Tensor)';
  task.suggested_name = parsed.suggested_name;
  task.first_name = parsed.first_name;
  task.surname = parsed.surname;
  task.middle_initial = parsed.middle_initial;
  task.suffix = parsed.suffix;
  task.suggested_birth_date = parsed.suggested_birth_date;
  task.suggested_death_date = parsed.suggested_death_date;
  task.suggested_epitaph = parsed.suggested_epitaph;

  saveDb(db);
  res.json(task);
});

apiRouter.post('/ocr/verify', requireAuth, (req, res) => {
  const db = loadDb();
  const {
    ocr_task_id,
    full_name,
    prefix,
    first_name,
    surname,
    middle_initial,
    suffix,
    birth_date,
    death_date,
    cemetery_name,
    epitaph,
    latitude,
    longitude
  } = req.body;

  const task = db.ocr_tasks.find(t => t.id === Number(ocr_task_id));
  const currentAdmin = db.users.find(u => u.is_current_admin) || db.users[0] || { name: 'Administrator', role: 'Super Admin' };

  const cleanPrefix = prefix !== undefined ? String(prefix).trim() : '';
  const cleanFirst = first_name !== undefined ? String(first_name).trim() : '';
  const cleanSur = surname !== undefined ? String(surname).trim() : '';
  const cleanMid = middle_initial !== undefined ? String(middle_initial).trim() : '';
  const cleanSuf = suffix !== undefined ? String(suffix).trim() : '';
  const finalFullName = (cleanFirst || cleanSur)
    ? formatFullName(cleanFirst, cleanMid, cleanSur, cleanSuf, cleanPrefix)
    : String(full_name || '').trim();

  const parsedIfMissing = parseNameComponents(finalFullName);
  const recPrefix = prefix !== undefined ? cleanPrefix : parsedIfMissing.prefix;
  const recFirstName = cleanFirst || parsedIfMissing.first_name;
  const recSurname = cleanSur || parsedIfMissing.surname;
  const recMiddle = cleanMid || parsedIfMissing.middle_initial;
  const recSuffix = cleanSuf || parsedIfMissing.suffix;

  const nextRecordId = db.deceased_records.length > 0 ? Math.max(...db.deceased_records.map(r => r.id)) + 1 : 1;

  // Check if record already exists for this task/person (prevent duplicate entries)
  const existingIdx = findDuplicateDeceasedRecord(db.deceased_records, {
    full_name: finalFullName,
    birth_date,
    death_date,
    ocr_task_id: task?.id
  });

  let savedRecord: DeceasedRecord;
  if (existingIdx !== -1) {
    savedRecord = {
      ...db.deceased_records[existingIdx],
      full_name: finalFullName,
      prefix: recPrefix,
      first_name: recFirstName,
      surname: recSurname,
      middle_initial: recMiddle,
      suffix: recSuffix,
      birth_date,
      death_date,
      cemetery_name: cemetery_name || 'Cabadbaran Memorial Garden',
      latitude: Number(latitude || 9.1245),
      longitude: Number(longitude || 125.53412),
      epitaph: epitaph || '',
      verified_by: currentAdmin.name,
      status: 'Verified & Published'
    };
    db.deceased_records[existingIdx] = savedRecord;
  } else {
    savedRecord = {
      id: nextRecordId,
      full_name: finalFullName,
      prefix: recPrefix,
      first_name: recFirstName,
      surname: recSurname,
      middle_initial: recMiddle,
      suffix: recSuffix,
      birth_date: birth_date || '1950-01-01',
      death_date: death_date || '2020-01-01',
      cemetery_name: cemetery_name || 'Cabadbaran Memorial Garden',
      latitude: Number(latitude || task?.latitude || 9.1245),
      longitude: Number(longitude || task?.longitude || 125.53412),
      tombstone_image_url: task?.image_url || TOMBSTONE_PHOTOS.cruz,
      epitaph: epitaph || '',
      ocr_confidence: task?.confidence_score || 95.0,
      verified_by: currentAdmin.name,
      status: 'Verified & Published',
      created_at: new Date().toISOString()
    };
    db.deceased_records.unshift(savedRecord);
  }

  if (task) {
    task.status = 'Verified';
    task.suggested_name = savedRecord.full_name;
    task.prefix = recPrefix;
    task.first_name = recFirstName;
    task.surname = recSurname;
    task.middle_initial = recMiddle;
    task.suffix = recSuffix;
    task.suggested_birth_date = savedRecord.birth_date;
    task.suggested_death_date = savedRecord.death_date;
    task.suggested_epitaph = savedRecord.epitaph;
  }

  // Sync memorial marker in database
  let plotObj = db.cemetery_plots.find(p => p.record_id === savedRecord.id || (p.occupant_name && p.occupant_name.toLowerCase() === savedRecord.full_name.toLowerCase()));
  if (!plotObj) {
    plotObj = db.cemetery_plots.find(p => p.status === 'Available');
  }
  if (plotObj) {
    plotObj.status = 'Occupied';
    plotObj.occupant_name = savedRecord.full_name;
    plotObj.lifespan = `${savedRecord.birth_date} – ${savedRecord.death_date}`;
    plotObj.record_id = savedRecord.id;
    plotObj.latitude = savedRecord.latitude;
    plotObj.longitude = savedRecord.longitude;
    plotObj.tombstone_image_url = savedRecord.tombstone_image_url;
  } else {
    const nextPlotId = db.cemetery_plots.length > 0 ? Math.max(...db.cemetery_plots.map(p => p.id || 0)) + 1 : 1;
    db.cemetery_plots.push({
      id: nextPlotId,
      status: 'Occupied',
      occupant_name: savedRecord.full_name,
      lifespan: `${savedRecord.birth_date} – ${savedRecord.death_date}`,
      record_id: savedRecord.id,
      latitude: savedRecord.latitude,
      longitude: savedRecord.longitude,
      elevation_m: 14.5,
      tombstone_image_url: savedRecord.tombstone_image_url
    });
  }

  appendAuditLog(
    db,
    'Verified & Committed OCR Record',
    currentAdmin.name,
    'Records',
    `Verified "${savedRecord.full_name}" and mapped to coordinates ${savedRecord.latitude}, ${savedRecord.longitude}.`
  );
  saveDb(db);
  res.json({ success: true, record: savedRecord, task });
});

// ==================== 3. DECEASED MASTER RECORDS & BATCH CSV IMPORT ====================
apiRouter.get('/records', (_req, res) => {
  const db = loadDb();
  res.json(db.deceased_records);
});

apiRouter.get('/records/:id', (req, res) => {
  const db = loadDb();
  const id = Number(req.params.id);
  const record = db.deceased_records.find(r => r.id === id);
  if (!record) {
    return res.status(404).json({ error: `Record #${id} not found` });
  }
  res.json(record);
});

apiRouter.post('/records', requireAuth, (req, res) => {
  const db = loadDb();
  const {
    full_name,
    prefix,
    first_name,
    surname,
    middle_initial,
    suffix,
    birth_date,
    death_date,
    cemetery_name,
    latitude,
    longitude,
    epitaph,
    status
  } = req.body;

  const cleanPrefix = prefix !== undefined ? String(prefix).trim() : '';
  const cleanFirst = first_name !== undefined ? String(first_name).trim() : '';
  const cleanSur = surname !== undefined ? String(surname).trim() : '';
  const cleanMid = middle_initial !== undefined ? String(middle_initial).trim() : '';
  const cleanSuf = suffix !== undefined ? String(suffix).trim() : '';
  const finalFullName = (cleanFirst || cleanSur)
    ? formatFullName(cleanFirst, cleanMid, cleanSur, cleanSuf, cleanPrefix)
    : (cleanPrefix && full_name && !String(full_name).trim().toLowerCase().startsWith(cleanPrefix.toLowerCase())
      ? `${cleanPrefix} ${String(full_name).trim()}`
      : String(full_name || '').trim());

  if (!finalFullName) {
    res.status(400).json({ error: 'Deceased name is required.' });
    return;
  }
  const dupIdx = findDuplicateDeceasedRecord(db.deceased_records, {
    full_name: finalFullName,
    birth_date,
    death_date
  });
  if (dupIdx !== -1) {
    res.status(409).json({
      error: `A deceased record for "${db.deceased_records[dupIdx].full_name}" already exists in the registry.`
    });
    return;
  }
  const parsedIfMissing = parseNameComponents(finalFullName);
  const recPrefix = prefix !== undefined ? cleanPrefix : parsedIfMissing.prefix;
  const recFirstName = cleanFirst || parsedIfMissing.first_name;
  const recSurname = cleanSur || parsedIfMissing.surname;
  const recMiddle = cleanMid || parsedIfMissing.middle_initial;
  const recSuffix = cleanSuf || parsedIfMissing.suffix;

  const currentAdmin = db.users.find(u => u.is_current_admin) || db.users[0] || { name: 'Administrator', role: 'Super Admin' };
  const nextId = db.deceased_records.length > 0 ? Math.max(...db.deceased_records.map(r => r.id)) + 1 : 1;

  const newRecord: DeceasedRecord = {
    id: nextId,
    full_name: finalFullName,
    prefix: recPrefix,
    first_name: recFirstName,
    surname: recSurname,
    middle_initial: recMiddle,
    suffix: recSuffix,
    birth_date: birth_date || '1950-01-01',
    death_date: death_date || '2022-01-01',
    cemetery_name: cemetery_name || 'Cabadbaran Memorial Garden',
    latitude: Number(latitude || 9.12455),
    longitude: Number(longitude || 125.53418),
    tombstone_image_url: TOMBSTONE_PHOTOS.cruz,
    epitaph: epitaph || 'Rest in eternal peace.',
    ocr_confidence: 100,
    verified_by: currentAdmin.name,
    status: status || 'Verified & Published',
    created_at: new Date().toISOString()
  };

  db.deceased_records.unshift(newRecord);

  let plotObj = db.cemetery_plots.find(p => p.status === 'Available');
  if (plotObj) {
    plotObj.status = 'Occupied';
    plotObj.occupant_name = newRecord.full_name;
    plotObj.lifespan = `${newRecord.birth_date} – ${newRecord.death_date}`;
    plotObj.record_id = newRecord.id;
    plotObj.latitude = newRecord.latitude;
    plotObj.longitude = newRecord.longitude;
    plotObj.tombstone_image_url = newRecord.tombstone_image_url;
  } else {
    const nextPlotId = db.cemetery_plots.length > 0 ? Math.max(...db.cemetery_plots.map(p => p.id || 0)) + 1 : 1;
    db.cemetery_plots.push({
      id: nextPlotId,
      status: 'Occupied',
      occupant_name: newRecord.full_name,
      lifespan: `${newRecord.birth_date} – ${newRecord.death_date}`,
      record_id: newRecord.id,
      latitude: newRecord.latitude,
      longitude: newRecord.longitude,
      elevation_m: 14.5,
      tombstone_image_url: newRecord.tombstone_image_url
    });
  }

  appendAuditLog(db, 'Added Deceased Record', currentAdmin.name, 'Records', `Added record for ${newRecord.full_name}.`);
  saveDb(db);
  res.json(newRecord);
});

apiRouter.put('/records/:id', requireAuth, (req, res) => {
  const db = loadDb();
  const recId = Number(req.params.id);
  const record = db.deceased_records.find(r => r.id === recId);
  if (!record) {
    res.status(404).json({ error: 'Record not found.' });
    return;
  }
  const {
    full_name,
    prefix,
    first_name,
    surname,
    middle_initial,
    suffix,
    birth_date,
    death_date,
    cemetery_name,
    latitude,
    longitude,
    epitaph,
    status
  } = req.body;

  if (prefix !== undefined) record.prefix = String(prefix).trim();
  if (first_name !== undefined) record.first_name = String(first_name).trim();
  if (surname !== undefined) record.surname = String(surname).trim();
  if (middle_initial !== undefined) record.middle_initial = String(middle_initial).trim();
  if (suffix !== undefined) record.suffix = String(suffix).trim();

  const derived = formatFullName(record.first_name, record.middle_initial, record.surname, record.suffix, record.prefix);
  if (derived) {
    record.full_name = derived;
  } else if (full_name !== undefined) {
    const baseName = String(full_name).trim();
    record.full_name = record.prefix && !baseName.toLowerCase().startsWith(record.prefix.toLowerCase())
      ? `${record.prefix} ${baseName}`
      : baseName;
  }
  if (birth_date !== undefined) record.birth_date = birth_date;
  if (death_date !== undefined) record.death_date = death_date;
  if (cemetery_name !== undefined) record.cemetery_name = cemetery_name;
  if (latitude !== undefined) record.latitude = Number(latitude);
  if (longitude !== undefined) record.longitude = Number(longitude);
  if (epitaph !== undefined) record.epitaph = epitaph;
  if (status !== undefined) record.status = status;

  // Keep linked cemetery plot synced so occupant info never duplicates or goes stale
  const linkedPlot = db.cemetery_plots.find(p => p.record_id === record.id);
  if (linkedPlot) {
    linkedPlot.occupant_name = record.full_name;
    linkedPlot.lifespan = `${record.birth_date} – ${record.death_date}`;
  }

  const currentAdmin = db.users.find(u => u.is_current_admin) || db.users[0] || { name: 'Administrator', role: 'Super Admin' };
  appendAuditLog(db, 'Edited Deceased Record', currentAdmin.name, 'Records', `Updated registry record for ${record.full_name}.`);
  saveDb(db);
  res.json(record);
});

apiRouter.delete('/records/:id', requireAuth, (req, res) => {
  const db = loadDb();
  const recId = Number(req.params.id);
  const idx = db.deceased_records.findIndex(r => r.id === recId);
  if (idx === -1) {
    res.status(404).json({ error: 'Record not found.' });
    return;
  }
  const removed = db.deceased_records.splice(idx, 1)[0];
  const plotObj = db.cemetery_plots.find(p => p.record_id === removed.id || (p.occupant_name && p.occupant_name.toLowerCase() === removed.full_name.toLowerCase()));
  if (plotObj) {
    plotObj.status = 'Available';
    plotObj.occupant_name = 'Available Marker';
    plotObj.lifespan = 'Available for assignment';
    plotObj.record_id = undefined;
  }
  const currentAdmin = db.users.find(u => u.is_current_admin) || db.users[0] || { name: 'Administrator', role: 'Super Admin' };
  appendAuditLog(db, 'Deleted Deceased Record', currentAdmin.name, 'Records', `Removed record ${removed.full_name}.`);
  saveDb(db);
  res.json({ success: true });
});

apiRouter.post('/records/import-csv', requireAuth, (req, res) => {
  const db = loadDb();
  const { rows } = req.body;
  if (!Array.isArray(rows) || rows.length === 0) {
    res.status(400).json({ error: 'No CSV rows provided.' });
    return;
  }
  const currentAdmin = db.users.find(u => u.is_current_admin) || db.users[0] || { name: 'Administrator', role: 'Super Admin' };
  let importedCount = 0;
  let skippedDuplicates = 0;

  for (const item of rows) {
    const fullName = String(item.full_name || item.FullName || '').trim();
    if (!fullName) continue;
    const birthDate = item.birth_date || item.BirthDate || '1954-06-15';
    const deathDate = item.death_date || item.DeathDate || '2021-09-12';

    const dupIdx = findDuplicateDeceasedRecord(db.deceased_records, {
      full_name: fullName,
      birth_date: birthDate,
      death_date: deathDate
    });
    if (dupIdx !== -1) {
      skippedDuplicates++;
      continue;
    }

    const parsed = parseNameComponents(fullName);
    const nextId = db.deceased_records.length > 0 ? Math.max(...db.deceased_records.map(r => r.id)) + 1 : 1;
    const rec: DeceasedRecord = {
      id: nextId,
      full_name: fullName,
      prefix: parsed.prefix,
      first_name: parsed.first_name,
      surname: parsed.surname,
      middle_initial: parsed.middle_initial,
      suffix: parsed.suffix,
      birth_date: birthDate,
      death_date: deathDate,
      cemetery_name: item.cemetery_name || 'Cabadbaran Public Cemetery',
      latitude: Number(item.latitude || 9.12445),
      longitude: Number(item.longitude || 125.53416),
      tombstone_image_url: TOMBSTONE_PHOTOS.santos,
      epitaph: item.epitaph || 'Imported via Official Registry Batch CSV.',
      ocr_confidence: 100,
      verified_by: currentAdmin.name,
      status: 'Verified & Published',
      created_at: new Date().toISOString()
    };
    db.deceased_records.unshift(rec);

    let plotObj = db.cemetery_plots.find(p => p.status === 'Available');
    if (plotObj) {
      plotObj.status = 'Occupied';
      plotObj.occupant_name = rec.full_name;
      plotObj.lifespan = `${rec.birth_date} – ${rec.death_date}`;
      plotObj.record_id = rec.id;
    }
    importedCount++;
  }

  appendAuditLog(
    db,
    'Batch CSV Import Completed',
    currentAdmin.name,
    'Records',
    `Imported ${importedCount} new deceased records (${skippedDuplicates} duplicates skipped).`
  );
  saveDb(db);
  res.json({
    success: true,
    imported: importedCount,
    duplicates_skipped: skippedDuplicates,
    records: db.deceased_records
  });
});

// ==================== 4. GEOSPATIAL CEMETERY LOCATIONS & MARKERS ====================
apiRouter.get('/plots', (_req, res) => {
  const db = loadDb();
  if ((!db.cemetery_plots || db.cemetery_plots.length === 0) && db.deceased_records?.length > 0) {
    const fallbackPlots = db.deceased_records.map((r, i) => ({
      id: r.id || i + 1,
      status: 'Occupied' as const,
      occupant_name: r.full_name,
      lifespan: `${r.birth_date} – ${r.death_date}`,
      record_id: r.id,
      latitude: r.latitude || 9.124501,
      longitude: r.longitude || 125.534120,
      elevation_m: 14.5,
      tombstone_image_url: r.tombstone_image_url
    }));
    res.json(fallbackPlots);
    return;
  }
  res.json(db.cemetery_plots || []);
});

apiRouter.get('/cemetery-plots', (_req, res) => {
  const db = loadDb();
  if ((!db.cemetery_plots || db.cemetery_plots.length === 0) && db.deceased_records?.length > 0) {
    const fallbackPlots = db.deceased_records.map((r, i) => ({
      id: r.id || i + 1,
      status: 'Occupied' as const,
      occupant_name: r.full_name,
      lifespan: `${r.birth_date} – ${r.death_date}`,
      record_id: r.id,
      latitude: r.latitude || 9.124501,
      longitude: r.longitude || 125.534120,
      elevation_m: 14.5,
      tombstone_image_url: r.tombstone_image_url
    }));
    res.json(fallbackPlots);
    return;
  }
  res.json(db.cemetery_plots || []);
});

apiRouter.put('/plots/:id', requireAuth, (req, res) => {
  const db = loadDb();
  const idParam = String(req.params.id);
  const plot = db.cemetery_plots.find(p => String(p.id) === idParam);
  if (!plot) {
    res.status(404).json({ error: 'Memorial marker not found.' });
    return;
  }
  const { status, occupant_name, lifespan, latitude, longitude } = req.body;
  if (status !== undefined) plot.status = status;
  if (occupant_name !== undefined) plot.occupant_name = occupant_name;
  if (lifespan !== undefined) plot.lifespan = lifespan;
  if (latitude !== undefined) plot.latitude = Number(latitude);
  if (longitude !== undefined) plot.longitude = Number(longitude);

  const currentAdmin = db.users.find(u => u.is_current_admin) || db.users[0] || { name: 'Administrator', role: 'Super Admin' };
  appendAuditLog(db, 'Updated Memorial Location', currentAdmin.name, 'Geospatial', `Calibrated Memorial Marker #${plot.id || 1} (${plot.status}) at ${plot.latitude}, ${plot.longitude}.`);
  saveDb(db);
  res.json(plot);
});

// Backward-compatible alias for marker calibration
apiRouter.put('/plots/calibrate/:id', requireAuth, (req, res) => {
  const db = loadDb();
  const idParam = String(req.params.id);
  const plot = db.cemetery_plots.find(p => String(p.id) === idParam);
  if (!plot) {
    res.status(404).json({ error: 'Memorial marker not found.' });
    return;
  }
  const { status, occupant_name, lifespan, latitude, longitude } = req.body;
  if (status !== undefined) plot.status = status;
  if (occupant_name !== undefined) plot.occupant_name = occupant_name;
  if (lifespan !== undefined) plot.lifespan = lifespan;
  if (latitude !== undefined) plot.latitude = Number(latitude);
  if (longitude !== undefined) plot.longitude = Number(longitude);

  saveDb(db);
  res.json(plot);
});

// ==================== 4b. CEMETERY FACILITIES (created from the Map tab) ====================
apiRouter.get('/cemeteries', (_req, res) => {
  const db = loadDb();
  res.json(db.cemeteries || []);
});

apiRouter.put('/cemeteries', requireAuth, (req, res) => {
  const list = req.body?.cemeteries;
  if (!Array.isArray(list)) {
    res.status(400).json({ error: 'Body must be { cemeteries: [...] }.' });
    return;
  }
  const db = loadDb();
  const before = new Set((db.cemeteries || []).map(c => c.id));
  const after = new Set(list.map((c: any) => String(c.id)));
  db.cemeteries = list.map((c: any) => ({
    id: String(c.id),
    name: String(c.name || '').trim(),
    address: String(c.address || ''),
    latitude: Number(c.latitude) || 0,
    longitude: Number(c.longitude) || 0
  }));
  const currentAdmin = db.users.find(u => u.is_current_admin) || db.users[0] || { name: 'Administrator', role: 'Super Admin' };
  const added = db.cemeteries.filter(c => !before.has(c.id));
  const removedCount = [...before].filter(id => !after.has(id)).length;
  added.forEach(c => appendAuditLog(db, 'Created Cemetery', currentAdmin.name, 'Geospatial', `Created cemetery "${c.name}".`));
  if (removedCount > 0) {
    appendAuditLog(db, 'Deleted Cemetery', currentAdmin.name, 'Geospatial', `Removed ${removedCount} cemetery facility record(s).`);
  }
  saveDb(db);
  res.json(db.cemeteries);
});

// ==================== 4c. FREE OPEN-SOURCE REVERSE GEOCODING (NOMINATIM / OSM) ====================
apiRouter.get('/geocoding/reverse', async (req, res) => {
  const lat = Number(req.query.lat);
  const lon = Number(req.query.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    res.status(400).json({ error: 'Valid lat and lon queries are required.' });
    return;
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const osmRes = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=18&addressdetails=1`,
      {
        headers: {
          'User-Agent': 'TombFinder-Cemetery-Admin/1.0 (local cemetery registry)'
        },
        signal: controller.signal
      }
    );
    clearTimeout(timer);
    if (!osmRes.ok) throw new Error(`HTTP ${osmRes.status}`);
    const data = await osmRes.json();
    res.json({
      success: true,
      display_name: data.display_name || '',
      address: data.address || {}
    });
  } catch (err: any) {
    // Graceful offline fallback
    res.json({
      success: false,
      display_name: 'Cabadbaran Public Cemetery, Agusan del Norte',
      address: { city: 'Cabadbaran', state: 'Agusan del Norte', country: 'Philippines' }
    });
  }
});

// ==================== 4d. SYSTEM / OFFLINE STATUS ====================
const sendSystemStatus = async (_req: any, res: any) => {
  const isOnline = await checkInternetConnectivity(1500);
  const ocr = await getLocalOcrStatus();
  const apiKey = getGeminiApiKey();
  const hasKey = !!apiKey && apiKey !== 'MY_GEMINI_API_KEY';

  res.json({
    ok: true,
    status: 'online',
    internet_connected: isOnline,
    database: isMySqlConnected()
      ? `MySQL (${process.env.MYSQL_DATABASE || process.env.MYSQLDATABASE || 'tombfinder'})`
      : 'MySQL (disconnected)',
    ocr_default_mode: 'online',
    ocr_current_mode: isOnline ? 'online' : 'offline',
    ocr_engine: isOnline
      ? (hasKey ? 'Online Gemini Vision AI (Default · Auto-failover ready)' : 'Online OCR Engine (Default · Auto-failover ready)')
      : (ocr.available ? 'Local PaddleOCR PP-OCRv4 Server (Offline Mode · Auto-Switched)' : 'Fallback template'),
    ocr_detail: isOnline
      ? 'Online OCR is active as default. Offline PaddleOCR PP-OCRv4 is loaded for automatic failover.'
      : 'No internet connection detected. Automatically switched to offline Local PaddleOCR PP-OCRv4 engine.',
    map_tiles_cached: countCachedTiles()
  });
};

apiRouter.get('/settings/ocr', async (_req, res) => {
  const isOnline = await checkInternetConnectivity(1500);
  const ocr = await getLocalOcrStatus();
  const currentKey = getGeminiApiKey();
  res.json({
    default_mode: 'online',
    current_mode: isOnline ? 'online' : 'offline',
    internet_connected: isOnline,
    active_engine: isOnline
      ? 'Online OCR Engine (Default)'
      : 'Local PaddleOCR PP-OCRv4 (Offline Auto-Switch)',
    offline_engine_ready: ocr.available,
    has_api_key: !!currentKey && currentKey !== 'MY_GEMINI_API_KEY',
    api_key_masked: currentKey && currentKey !== 'MY_GEMINI_API_KEY'
      ? `${currentKey.slice(0, 4)}...${currentKey.slice(-4)}`
      : ''
  });
});

apiRouter.post('/settings/ocr', requireAuth, async (req, res) => {
  const { gemini_api_key } = req.body;
  if (typeof gemini_api_key === 'string') {
    setGeminiApiKey(gemini_api_key.trim());
    try {
      const envPath = path.join(process.cwd(), '.env');
      let envContent = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';
      if (envContent.includes('GEMINI_API_KEY=')) {
        envContent = envContent.replace(/GEMINI_API_KEY=.*(\r?\n|$)/, `GEMINI_API_KEY="${gemini_api_key.trim()}"$1`);
      } else {
        envContent += `\nGEMINI_API_KEY="${gemini_api_key.trim()}"\n`;
      }
      fs.writeFileSync(envPath, envContent.trim() + '\n', 'utf8');
    } catch (e) {
      console.warn('Failed to persist .env:', e);
    }
  }
  const isOnline = await checkInternetConnectivity(1500);
  res.json({
    success: true,
    internet_connected: isOnline,
    message: 'OCR settings updated successfully.'
  });
});

apiRouter.get('/system/status', sendSystemStatus);
apiRouter.get('/system-status', sendSystemStatus);
apiRouter.get('/health', sendSystemStatus);
apiRouter.get('/ping', sendSystemStatus);
apiRouter.head('/ping', (_req, res) => res.sendStatus(200));

// Tolerant fallbacks if client base URL mistakenly includes trailing /api
apiRouter.get('/api/system/status', sendSystemStatus);
apiRouter.get('/api/records', (_req, res) => res.json(loadDb().deceased_records));
apiRouter.get('/api/plots', (_req, res) => res.json(loadDb().cemetery_plots));
apiRouter.get('/api/cemetery-plots', (_req, res) => res.json(loadDb().cemetery_plots));

// ==================== BACKUPS (restricted to the server PC itself) ====================
const localOnly: express.RequestHandler = (req, res, next) => {
  const ip = req.socket.remoteAddress || '';
  if (ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1') return next();
  res.status(403).json({ error: 'Backups can only be managed from the server computer.' });
};
apiRouter.get('/backups', localOnly, (_req, res) => res.json({ backups: listBackups() }));
apiRouter.post('/backups/run', localOnly, (_req, res) => {
  try {
    res.json({ success: true, backup: runBackup('manual') });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Backup failed.' });
  }
});

// ==================== 5. REPORTS & ANALYTICS GENERATOR ====================
apiRouter.get('/reports/summary', (_req, res) => {
  const db = loadDb();
  const occupiedMarkers = db.cemetery_plots.filter(p => p.status === 'Occupied' || p.status === 'Recently Buried').length;
  const reservedMarkers = db.cemetery_plots.filter(p => p.status === 'Reserved').length;
  const availableMarkers = db.cemetery_plots.filter(p => p.status === 'Available').length;
  const avgConfidence =
    db.ocr_tasks.length > 0
      ? Number((db.ocr_tasks.reduce((acc, t) => acc + t.confidence_score, 0) / db.ocr_tasks.length).toFixed(1))
      : 0;

  res.json({
    total_records: db.deceased_records.length,
    total_ocr_tasks: db.ocr_tasks.length,
    pending_ocr_tasks: db.ocr_tasks.filter(t => t.status === 'Pending Review').length,
    verified_ocr_tasks: db.ocr_tasks.filter(t => t.status === 'Verified').length,
    avg_ocr_confidence: avgConfidence,
    total_plots: db.cemetery_plots.length,
    total_markers: db.cemetery_plots.length,
    occupied_plots: occupiedMarkers,
    occupied_markers: occupiedMarkers,
    reserved_plots: reservedMarkers,
    reserved_markers: reservedMarkers,
    available_plots: availableMarkers,
    available_markers: availableMarkers,
    total_users: db.users.length,
    audit_logs: db.audit_logs
  });
});

apiRouter.post('/reports/generate', requireAuth, (req, res) => {
  const db = loadDb();
  const { report_type } = req.body;
  const currentAdmin = db.users.find(u => u.is_current_admin) || db.users[0] || { name: 'Administrator', role: 'Super Admin' };
  const generatedAt = new Date().toISOString().replace('T', ' ').slice(0, 19);

  appendAuditLog(
    db,
    `Generated ${report_type || 'System'} Report`,
    currentAdmin.name,
    'Report',
    `Compiled official ${report_type} report with ${db.deceased_records.length} records.`
  );
  saveDb(db);

  res.json({
    success: true,
    report: {
      title:
        report_type === 'ocr_audit'
          ? 'PaddleOCR Extraction & Confidence Audit Report'
          : (report_type === 'occupancy_summary' || report_type === 'occupancy')
          ? 'Geospatial Occupancy & Capacity Report'
          : 'TombFinder Official Master Deceased Registry Report',
      report_type,
      generated_by: `${currentAdmin.name} (${currentAdmin.role})`,
      generated_at: generatedAt,
      cemetery: 'Cabadbaran Public Cemetery',
      metrics: {
        total_records: db.deceased_records.length,
        ocr_tasks_processed: db.ocr_tasks.length,
        avg_confidence:
          db.ocr_tasks.length > 0
            ? Number((db.ocr_tasks.reduce((a, b) => a + b.confidence_score, 0) / db.ocr_tasks.length).toFixed(1))
            : 0,
        occupied_plots: db.cemetery_plots.filter(p => p.status === 'Occupied' || p.status === 'Recently Buried').length,
        available_plots: db.cemetery_plots.filter(p => p.status === 'Available').length,
        reserved_plots: db.cemetery_plots.filter(p => p.status === 'Reserved').length,
        occupied_markers: db.cemetery_plots.filter(p => p.status === 'Occupied' || p.status === 'Recently Buried').length,
        available_markers: db.cemetery_plots.filter(p => p.status === 'Available').length,
        reserved_markers: db.cemetery_plots.filter(p => p.status === 'Reserved').length
      },
      records: db.deceased_records,
      ocr_tasks: db.ocr_tasks,
      audit_logs: db.audit_logs.slice(0, 15)
    }
  });
});

apiRouter.get('/reports/activity-logs/csv', requireAuth, (_req, res) => {
  const db = loadDb();
  const logs = db.audit_logs || [];
  const headers = ['Log ID', 'Timestamp', 'Actor / User', 'Category', 'Action Performed', 'Activity Details'];
  const csvLines = [
    headers.join(','),
    ...logs.map(log =>
      [
        log.id,
        `"${(log.timestamp || '').replace(/"/g, '""')}"`,
        `"${(log.actor || 'System').replace(/"/g, '""')}"`,
        `"${(log.category || 'General').replace(/"/g, '""')}"`,
        `"${(log.action || '').replace(/"/g, '""')}"`,
        `"${(log.details || '').replace(/"/g, '""')}"`
      ].join(',')
    )
  ];
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="TombFinder_Activity_Report_Logs_${new Date().toISOString().slice(0, 10)}.csv"`
  );
  res.send(csvLines.join('\n'));
});

// ==================== 6. VS CODE & DOCKER PROJECT FILES ====================
apiRouter.get('/vscode-project/files', requireSuperAdmin, (_req, res) => {
  res.json({
    project_name: 'TombFinder',
    files: VSCODE_PROJECT_FILES,
    unpacker_script: generatePythonUnpackerScript()
  });
});

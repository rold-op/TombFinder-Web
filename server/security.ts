import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { Request, Response, NextFunction } from 'express';
import type { UserAccount } from './database.js';

const SECRET_FILE = path.join(process.cwd(), 'data', '.auth_secret');
const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

let cachedSecret: string | null = null;

function getAuthSecret(): string {
  if (cachedSecret) return cachedSecret;
  if (process.env.AUTH_SECRET && process.env.AUTH_SECRET.trim().length >= 16) {
    cachedSecret = process.env.AUTH_SECRET.trim();
    return cachedSecret;
  }
  try {
    if (fs.existsSync(SECRET_FILE)) {
      const existing = fs.readFileSync(SECRET_FILE, 'utf8').trim();
      if (existing.length >= 32) {
        cachedSecret = existing;
        return cachedSecret;
      }
    }
    fs.mkdirSync(path.dirname(SECRET_FILE), { recursive: true });
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(SECRET_FILE, generated, { mode: 0o600 });
    cachedSecret = generated;
    return cachedSecret;
  } catch {
    cachedSecret = crypto.randomBytes(32).toString('hex');
    return cachedSecret;
  }
}

export function isPasswordHashed(stored?: string | null): boolean {
  return typeof stored === 'string' && stored.startsWith('scrypt:');
}

export function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(plain: string, stored?: string | null): boolean {
  if (!stored || !plain) return false;
  if (!isPasswordHashed(stored)) {
    // Legacy plaintext fallback (upgraded to scrypt immediately after login)
    const a = Buffer.from(plain, 'utf8');
    const b = Buffer.from(stored, 'utf8');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  const parts = stored.split(':');
  if (parts.length !== 3) return false;
  const [, salt, hashHex] = parts;
  try {
    const derived = crypto.scryptSync(plain, salt, 64);
    const expected = Buffer.from(hashHex, 'hex');
    return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function sanitizeUser<T extends Partial<UserAccount> & Record<string, any>>(user: T): Omit<T, 'password'> {
  const { password: _removed, ...safe } = user;
  return safe;
}

export interface AuthTokenPayload {
  id: number;
  email: string;
  role: UserAccount['role'];
  name: string;
  exp: number;
}

export function issueAuthToken(user: Pick<UserAccount, 'id' | 'email' | 'role' | 'name'>): string {
  const payload: AuthTokenPayload = {
    id: user.id,
    email: user.email,
    role: user.role,
    name: user.name,
    exp: Date.now() + TOKEN_TTL_MS
  };
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getAuthSecret()).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function verifyAuthToken(token?: string | null): AuthTokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expected = crypto.createHmac('sha256', getAuthSecret()).update(body).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as AuthTokenPayload;
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export interface AuthenticatedRequest extends Request {
  authUser?: AuthTokenPayload;
}

function extractBearer(req: Request): string | null {
  const header = req.headers.authorization;
  if (typeof header === 'string' && header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  return null;
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const token = extractBearer(req);
  const payload = verifyAuthToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Authentication required. Please log in again.' });
    return;
  }
  req.authUser = payload;
  next();
}

export function requireSuperAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const token = extractBearer(req);
  const payload = verifyAuthToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Authentication required. Please log in again.' });
    return;
  }
  if (payload.role !== 'Super Admin') {
    res.status(403).json({ error: 'Access Denied: Super Admin privileges required.' });
    return;
  }
  req.authUser = payload;
  next();
}

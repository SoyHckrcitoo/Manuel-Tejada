import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { getDb } from './db';

const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  return process.env.SESSION_SECRET?.trim() || EPHEMERAL_SESSION_SECRET;
}

export interface AuthStatus {
  mode: 'env_passcode' | 'claimed_passcode' | 'needs_setup';
  isConfigured: boolean;
}

export function getAdminAuthStatus(): AuthStatus {
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (envPass) {
    return { mode: 'env_passcode', isConfigured: true };
  }
  const db = getDb();
  const row = db
    .prepare('SELECT id FROM admin_auth WHERE id = 1')
    .get() as { id: number } | undefined;
  if (row) {
    return { mode: 'claimed_passcode', isConfigured: true };
  }
  return { mode: 'needs_setup', isConfigured: false };
}

export function claimInitialAdminPasscode(passcode: string): boolean {
  const status = getAdminAuthStatus();
  if (status.isConfigured) {
    return false;
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(passcode, salt, 64).toString('hex');
  const db = getDb();
  const res = db
    .prepare(
      'INSERT OR IGNORE INTO admin_auth (id, password_hash, salt, claimed_at) VALUES (1, ?, ?, ?)',
    )
    .run(hash, salt, new Date().toISOString());
  return Number(res.changes) > 0;
}

export function verifyAdminPasscode(candidate: string): boolean {
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (envPass) {
    const a = Buffer.from(candidate);
    const b = Buffer.from(envPass);
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }

  const db = getDb();
  const row = db
    .prepare('SELECT password_hash, salt FROM admin_auth WHERE id = 1')
    .get() as { password_hash: string; salt: string } | undefined;
  if (!row) return false;

  const derived = crypto.scryptSync(candidate, row.salt, 64);
  const stored = Buffer.from(row.password_hash, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

interface TokenPayload {
  role: 'admin';
  iat: number;
  exp: number;
}

export function issueAdminToken(): string {
  const now = Math.floor(Date.now() / 1000);
  const payload: TokenPayload = {
    role: 'admin',
    iat: now,
    exp: now + 60 * 60 * 12,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyAdminToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length) return false;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return false;

  try {
    const payload = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8'),
    ) as TokenPayload;
    const now = Math.floor(Date.now() / 1000);
    return payload.role === 'admin' && payload.exp > now;
  } catch {
    return false;
  }
}

export function requireAdminAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Administrator authentication required.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  if (!verifyAdminToken(token)) {
    res.status(401).json({ error: 'Invalid or expired administrator session.' });
    return;
  }
  next();
}

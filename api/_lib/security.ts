import crypto from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { supabaseAdmin } from './supabaseAdmin.js';

export const STUDENT_COOKIE_NAME = 'quiz_student_session';
export const ACCESS_COOKIE_NAME = 'quiz_access_granted';

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function hashToken(token: string): string {
  const secret = process.env.SESSION_SECRET || 'dev-fallback-secret-change-in-prod';
  return crypto.createHmac('sha256', secret).update(token).digest('hex');
}

export function generateSecureToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function verifyScryptPassword(password: string, storedHash: string): boolean {
  if (!storedHash) return false;
  // Support scrypt format: salt:hash
  if (storedHash.includes(':')) {
    const [salt, keyHex] = storedHash.split(':');
    if (!salt || !keyHex) return false;
    const keyBuffer = Buffer.from(keyHex, 'hex');
    const derived = crypto.scryptSync(password, salt, keyBuffer.length);
    return crypto.timingSafeEqual(keyBuffer, derived);
  }
  // Support sha256 hex fallback if configured
  const sha = crypto.createHash('sha256').update(password).digest('hex');
  const a = Buffer.from(sha, 'utf8');
  const b = Buffer.from(storedHash, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function setCookie(
  res: VercelResponse,
  name: string,
  value: string,
  maxAgeSeconds: number
) {
  const isProd = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isProd) {
    parts.push('Secure');
  }
  const existing = res.getHeader('Set-Cookie');
  const next = Array.isArray(existing)
    ? [...existing, parts.join('; ')]
    : existing
      ? [String(existing), parts.join('; ')]
      : [parts.join('; ')];
  res.setHeader('Set-Cookie', next);
}

export function clearCookie(res: VercelResponse, name: string) {
  setCookie(res, name, '', 0);
}

export function parseCookies(req: VercelRequest): Record<string, string> {
  const header = req.headers.cookie;
  if (!header) return {};
  const result: Record<string, string> = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    result[k] = decodeURIComponent(v);
  }
  return result;
}

export function getClientIp(req: VercelRequest): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

export async function checkRateLimit(
  key: string,
  maxAttempts: number,
  windowSeconds: number
): Promise<{ allowed: boolean; remaining: number }> {
  const now = new Date();
  const { data: existing } = await supabaseAdmin
    .from('rate_limits')
    .select('count, reset_at')
    .eq('key', key)
    .maybeSingle();

  if (!existing || new Date(existing.reset_at) <= now) {
    const resetAt = new Date(now.getTime() + windowSeconds * 1000).toISOString();
    await supabaseAdmin.from('rate_limits').upsert({ key, count: 1, reset_at: resetAt });
    return { allowed: true, remaining: maxAttempts - 1 };
  }

  if (existing.count >= maxAttempts) {
    return { allowed: false, remaining: 0 };
  }

  await supabaseAdmin
    .from('rate_limits')
    .update({ count: existing.count + 1 })
    .eq('key', key);

  return { allowed: true, remaining: Math.max(0, maxAttempts - (existing.count + 1)) };
}

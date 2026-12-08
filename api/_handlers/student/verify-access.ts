import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import {
  ACCESS_COOKIE_NAME,
  checkRateLimit,
  getClientIp,
  hashToken,
  setCookie,
  verifyScryptPassword,
} from '../../_lib/security.js';

const schema = z.object({
  password: z.string().min(1, 'Password is required'),
});

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const ip = getClientIp(req);
  const rate = await checkRateLimit(`verify_access:${ip}`, 100, 300);
  if (!rate.allowed) {
    return res.status(429).json({
      error: 'Too many failed attempts. Please wait 5 minutes before trying again.',
    });
  }

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Password is required' });
  }

  const storedHash = process.env.STUDENT_ACCESS_PASSWORD_HASH || '';
  if (!storedHash) {
    return res.status(500).json({ error: 'Server access password is not configured.' });
  }

  const isValid = verifyScryptPassword(parsed.data.password, storedHash);
  if (!isValid) {
    return res.status(401).json({ error: 'Invalid access password' });
  }

  // Set signed access cookie valid for 12 hours
  const accessToken = hashToken(`access_granted:${new Date().toISOString().slice(0, 10)}`);
  setCookie(res, ACCESS_COOKIE_NAME, accessToken, 60 * 60 * 12);

  return res.status(200).json({ ok: true });
}

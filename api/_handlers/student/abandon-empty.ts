import type { VercelRequest, VercelResponse } from '@vercel/node';
import { STUDENT_COOKIE_NAME, clearCookie } from '../../_lib/security.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  clearCookie(res, STUDENT_COOKIE_NAME);
  return res.status(200).json({ ok: true });
}

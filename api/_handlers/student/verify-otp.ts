import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import { supabaseAdmin } from '../../_lib/supabaseAdmin.js';
import { ACCESS_COOKIE_NAME, hashToken, normalizeEmail, parseCookies } from '../../_lib/security.js';

const schema = z.object({
  email: z.string().trim().email(),
  code: z.string().trim().length(6),
});

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const cookies = parseCookies(req);
  if (!cookies[ACCESS_COOKIE_NAME]) {
    return res.status(401).json({ error: 'Access password verification required' });
  }

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Valid email and 6-digit code required' });

  const normalized = normalizeEmail(parsed.data.email);
  const { data: record } = await supabaseAdmin
    .from('email_otps')
    .select('otp_hash, expires_at')
    .eq('normalized_email', normalized)
    .maybeSingle();

  if (!record || new Date(record.expires_at) <= new Date()) {
    return res.status(400).json({ error: 'OTP expired or not found. Request a new code.' });
  }

  if (record.otp_hash !== hashToken(`${normalized}:${parsed.data.code}`)) {
    return res.status(401).json({ error: 'Invalid verification code' });
  }

  await supabaseAdmin
    .from('email_otps')
    .update({ verified: true })
    .eq('normalized_email', normalized);

  return res.status(200).json({ ok: true });
}

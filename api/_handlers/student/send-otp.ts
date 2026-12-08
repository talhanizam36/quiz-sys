import crypto from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import nodemailer from 'nodemailer';
import { z } from 'zod';
import { supabaseAdmin } from '../../_lib/supabaseAdmin.js';
import { ACCESS_COOKIE_NAME, hashToken, normalizeEmail, parseCookies } from '../../_lib/security.js';

const schema = z.object({
  email: z.string().trim().email(),
});

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const cookies = parseCookies(req);
  if (!cookies[ACCESS_COOKIE_NAME]) {
    return res.status(401).json({ error: 'Access password verification required' });
  }

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Valid email is required' });

  const { data: settingsRows } = await supabaseAdmin.from('platform_settings').select('key, value');
  const map = new Map((settingsRows || []).map((r) => [r.key, r.value]));

  if (map.get('enable_email_otp') !== 'true') {
    return res.status(200).json({ otpRequired: false });
  }

  const smtpHost = map.get('smtp_host') || process.env.SMTP_HOST || '';
  const smtpPort = Number(map.get('smtp_port') || process.env.SMTP_PORT || 465);
  const smtpUser = map.get('smtp_user') || process.env.SMTP_USER || '';
  const smtpPass = map.get('smtp_pass') || process.env.SMTP_PASS || '';

  if (!smtpHost || !smtpUser || !smtpPass) {
    return res.status(500).json({ error: 'Email OTP is enabled but SMTP is not configured.' });
  }

  const normalized = normalizeEmail(parsed.data.email);
  const code = String(crypto.randomInt(100000, 999999));
  const otpHash = hashToken(`${normalized}:${code}`);
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

  await supabaseAdmin.from('email_otps').upsert({
    normalized_email: normalized,
    otp_hash: otpHash,
    expires_at: expiresAt,
    verified: false,
  });

  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpPort === 465,
    auth: { user: smtpUser, pass: smtpPass },
  });

  await transporter.sendMail({
    from: smtpUser,
    to: normalized,
    subject: 'Your DevQuest.arena Verification Code',
    text: `Your 6-digit verification code is: ${code}\n\nThis code expires in 10 minutes.`,
  });

  return res.status(200).json({ otpRequired: true });
}

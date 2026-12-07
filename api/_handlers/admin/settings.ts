import crypto from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireAdmin } from '../../_lib/adminAuth.js';
import { supabaseAdmin } from '../../_lib/supabaseAdmin.js';

const PUBLIC_KEYS = ['smtp_host', 'smtp_port', 'smtp_user', 'enable_email_otp', 'email_subject', 'email_body'];
const SECRET_KEYS = ['student_access_password_hash', 'gemini_api_key', 'groq_api_key', 'smtp_pass'];

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const admin = await requireAdmin(req, res);
  if (!admin) return;

  if (req.method === 'GET') {
    const { data, error } = await supabaseAdmin.from('platform_settings').select('key, value');
    if (error) {
      return res.status(200).json({
        settings: {
          smtp_host: process.env.SMTP_HOST || 'smtp.hostinger.com',
          smtp_port: process.env.SMTP_PORT || '465',
          smtp_user: process.env.SMTP_USER || '',
          enable_email_otp: 'false',
        },
        configured: {
          student_access_password_hash: Boolean(process.env.STUDENT_ACCESS_PASSWORD_HASH),
          gemini_api_key: Boolean(process.env.GEMINI_API_KEY),
          groq_api_key: Boolean(process.env.GROQ_API_KEY),
          smtp_pass: Boolean(process.env.SMTP_PASS),
        },
      });
    }

    const map = new Map((data || []).map((r) => [r.key, r.value]));
    const settings: Record<string, string> = {};
    for (const k of PUBLIC_KEYS) {
      settings[k] = map.get(k) || '';
    }
    if (!settings.smtp_host) settings.smtp_host = process.env.SMTP_HOST || 'smtp.hostinger.com';
    if (!settings.smtp_port) settings.smtp_port = process.env.SMTP_PORT || '465';
    if (!settings.smtp_user) settings.smtp_user = process.env.SMTP_USER || '';

    const configured: Record<string, boolean> = {};
    for (const k of SECRET_KEYS) {
      configured[k] = Boolean(map.get(k)) || Boolean(process.env[k.toUpperCase()]);
    }

    return res.status(200).json({ settings, configured });
  }

  if (req.method === 'POST') {
    const body = (req.body || {}) as Record<string, string>;
    const upserts: Array<{ key: string; value: string; updated_at: string }> = [];
    const now = new Date().toISOString();

    for (const k of PUBLIC_KEYS) {
      if (typeof body[k] === 'string') {
        upserts.push({ key: k, value: body[k].trim(), updated_at: now });
      }
    }

    if (typeof body.student_access_password === 'string' && body.student_access_password.trim()) {
      const salt = crypto.randomBytes(16).toString('hex');
      const hash =
        salt + ':' + crypto.scryptSync(body.student_access_password.trim(), salt, 64).toString('hex');
      upserts.push({ key: 'student_access_password_hash', value: hash, updated_at: now });
    }

    for (const k of ['gemini_api_key', 'groq_api_key', 'smtp_pass']) {
      if (typeof body[k] === 'string' && body[k].trim()) {
        upserts.push({ key: k, value: body[k].trim(), updated_at: now });
      }
    }

    if (upserts.length > 0) {
      const { error } = await supabaseAdmin.from('platform_settings').upsert(upserts);
      if (error) return res.status(500).json({ error: error.message });
    }

    await supabaseAdmin.from('audit_logs').insert({
      admin_id: admin.id,
      action: 'update_platform_settings',
      entity_type: 'settings',
      details: { updatedKeys: upserts.map((u) => u.key) },
    });

    return res.status(200).json({ ok: true });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

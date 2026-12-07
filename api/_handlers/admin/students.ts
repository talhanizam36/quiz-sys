import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireAdmin } from '../../_lib/adminAuth.js';
import { supabaseAdmin } from '../../_lib/supabaseAdmin.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const admin = await requireAdmin(req, res);
  if (!admin) return;

  if (req.method === 'GET') {
    const { data: sessions, error } = await supabaseAdmin
      .from('quiz_sessions')
      .select(
        'id, quiz_id, student_name, normalized_email, status, started_at, submitted_at, created_at, quizzes(title), quiz_results(id, total_marks, obtained_marks, percentage, evaluation_status)'
      )
      .order('created_at', { ascending: false });

    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json({ sessions: sessions || [] });
  }

  if (req.method === 'DELETE') {
    const sessionId = typeof req.query.sessionId === 'string' ? req.query.sessionId : '';
    if (!sessionId) return res.status(400).json({ error: 'sessionId is required' });

    const { error } = await supabaseAdmin.from('quiz_sessions').delete().eq('id', sessionId);
    if (error) return res.status(500).json({ error: error.message });

    await supabaseAdmin.from('audit_logs').insert({
      admin_id: admin.id,
      action: 'void_attempt',
      entity_type: 'quiz_session',
      entity_id: sessionId,
    });

    return res.status(200).json({ ok: true });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireAdmin } from '../../_lib/adminAuth.js';
import { supabaseAdmin } from '../../_lib/supabaseAdmin.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const admin = await requireAdmin(req, res);
  if (!admin) return;

  const { data: sessions, error } = await supabaseAdmin
    .from('quiz_sessions')
    .select(
      'id, quiz_id, student_name, normalized_email, status, started_at, submitted_at, created_at, quizzes(title), quiz_results(id, total_marks, obtained_marks, percentage, evaluation_status)'
    )
    .order('created_at', { ascending: false });

  if (error) return res.status(500).json({ error: error.message });
  return res.status(200).json({ sessions: sessions || [] });
}

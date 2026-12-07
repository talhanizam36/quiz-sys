import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireAdmin } from '../../_lib/adminAuth.js';
import { supabaseAdmin } from '../../_lib/supabaseAdmin.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const admin = await requireAdmin(req, res);
  if (!admin) return;

  const { data, error } = await supabaseAdmin
    .from('quiz_results')
    .select(
      'id, session_id, total_marks, obtained_marks, percentage, evaluation_status, reviewed_at, created_at, quiz_sessions(id, student_name, normalized_email, status, submitted_at, quiz_id, quizzes(title, passing_percentage))'
    )
    .order('created_at', { ascending: false });

  if (error) return res.status(500).json({ error: error.message });
  return res.status(200).json({ results: data || [] });
}

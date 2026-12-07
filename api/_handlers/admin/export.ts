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
      'total_marks, obtained_marks, percentage, evaluation_status, reviewed_at, created_at, quiz_sessions(student_name, normalized_email, status, submitted_at, quizzes(title, category))'
    )
    .order('created_at', { ascending: false });

  if (error) return res.status(500).json({ error: error.message });

  const rows = (data || []).map((r: any) => ({
    student_name: r.quiz_sessions?.student_name || '',
    student_email: r.quiz_sessions?.normalized_email || '',
    quiz_title: r.quiz_sessions?.quizzes?.title || '',
    category: r.quiz_sessions?.quizzes?.category || '',
    status: r.quiz_sessions?.status || '',
    submitted_at: r.quiz_sessions?.submitted_at || '',
    total_marks: r.total_marks,
    obtained_marks: r.obtained_marks,
    percentage: r.percentage,
    evaluation_status: r.evaluation_status,
  }));

  return res.status(200).json({ rows });
}

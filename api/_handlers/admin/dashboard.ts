import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireAdmin } from '../../_lib/adminAuth.js';
import { supabaseAdmin } from '../../_lib/supabaseAdmin.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const admin = await requireAdmin(req, res);
  if (!admin) return;

  const [
    { count: totalQuizzes },
    { count: totalAttempts },
    { count: completedAttempts },
    { count: pendingReviews },
    { data: results },
    { data: recentSessions },
  ] = await Promise.all([
    supabaseAdmin.from('quizzes').select('*', { count: 'exact', head: true }),
    supabaseAdmin.from('quiz_sessions').select('*', { count: 'exact', head: true }),
    supabaseAdmin
      .from('quiz_sessions')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'submitted'),
    supabaseAdmin
      .from('quiz_results')
      .select('*', { count: 'exact', head: true })
      .eq('evaluation_status', 'pending_review'),
    supabaseAdmin
      .from('quiz_results')
      .select('percentage, total_marks, evaluation_status'),
    supabaseAdmin
      .from('quiz_sessions')
      .select('id, student_name, normalized_email, status, submitted_at, created_at, quizzes(title)')
      .order('created_at', { ascending: false })
      .limit(8),
  ]);

  const { data: uniqueEmails } = await supabaseAdmin
    .from('quiz_sessions')
    .select('normalized_email');
  const totalStudents = new Set((uniqueEmails || []).map((r) => r.normalized_email)).size;

  const validResults = (results || []).filter((r: any) => Number(r.total_marks) > 0);
  const percentages = validResults.map((r: any) => Number(r.percentage) || 0);
  const averageScore =
    percentages.length > 0
      ? Number((percentages.reduce((a, b) => a + b, 0) / percentages.length).toFixed(1))
      : 0;

  return res.status(200).json({
    stats: {
      totalQuizzes: totalQuizzes || 0,
      totalStudents,
      totalAttempts: totalAttempts || 0,
      completedAttempts: completedAttempts || 0,
      pendingReviews: pendingReviews || 0,
      averageScore,
    },
    recentSubmissions: recentSessions || [],
  });
}

import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireAdmin } from '../../../_lib/adminAuth.js';
import { supabaseAdmin } from '../../../_lib/supabaseAdmin.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const admin = await requireAdmin(req, res);
  if (!admin) return;

  const id = typeof req.query.id === 'string' ? req.query.id : '';
  if (!id) return res.status(400).json({ error: 'Result or Session ID required' });

  // Support lookup by result id or session id
  let { data: result } = await supabaseAdmin
    .from('quiz_results')
    .select('*, quiz_sessions(*, quizzes(*))')
    .eq('id', id)
    .maybeSingle();

  if (!result) {
    const bySession = await supabaseAdmin
      .from('quiz_results')
      .select('*, quiz_sessions(*, quizzes(*))')
      .eq('session_id', id)
      .maybeSingle();
    result = bySession.data;
  }

  if (!result) return res.status(404).json({ error: 'Submission not found' });

  const sessionId = result.session_id;
  const quizId = result.quiz_sessions?.quiz_id;

  const [{ data: questions }, { data: answers }] = await Promise.all([
    supabaseAdmin
      .from('questions')
      .select('*')
      .eq('quiz_id', quizId)
      .order('display_order', { ascending: true }),
    supabaseAdmin.from('student_answers').select('*').eq('session_id', sessionId),
  ]);

  return res.status(200).json({
    result,
    questions: questions || [],
    answers: answers || [],
  });
}

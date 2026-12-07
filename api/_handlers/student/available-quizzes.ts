import type { VercelRequest, VercelResponse } from '@vercel/node';
import { supabaseAdmin } from '../../_lib/supabaseAdmin.js';
import { ACCESS_COOKIE_NAME, normalizeEmail, parseCookies } from '../../_lib/security.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const cookies = parseCookies(req);
  if (!cookies[ACCESS_COOKIE_NAME]) {
    return res.status(401).json({ error: 'Access password verification required' });
  }

  const rawEmail = typeof req.query.email === 'string' ? req.query.email : '';
  const email = rawEmail ? normalizeEmail(rawEmail) : '';

  const { data: quizzes, error } = await supabaseAdmin
    .from('quizzes')
    .select('id, title, description, category, difficulty, duration_minutes, status, start_at, end_at')
    .in('status', ['published', 'scheduled'])
    .order('created_at', { ascending: false });

  if (error) {
    return res.status(500).json({ error: 'Failed to load quizzes', details: error.message, code: error.code });
  }

  const quizIds = (quizzes || []).map((q) => q.id);

  // Fetch question counts
  const { data: questionRows } = await supabaseAdmin
    .from('questions')
    .select('quiz_id')
    .in('quiz_id', quizIds.length ? quizIds : ['00000000-0000-0000-0000-000000000000']);

  const countMap: Record<string, number> = {};
  for (const row of questionRows || []) {
    countMap[row.quiz_id] = (countMap[row.quiz_id] || 0) + 1;
  }

  // Fetch student's existing attempts if email provided
  const attemptMap: Record<string, string> = {};
  if (email && quizIds.length > 0) {
    const { data: sessions } = await supabaseAdmin
      .from('quiz_sessions')
      .select('quiz_id, status')
      .eq('normalized_email', email)
      .in('quiz_id', quizIds);

    for (const s of sessions || []) {
      attemptMap[s.quiz_id] = s.status;
    }
  }

  const now = new Date();
  const result = (quizzes || [])
    .filter((q) => (countMap[q.id] || 0) > 0)
    .map((q) => {
    let attempt_status: 'available' | 'upcoming' | 'completed' | 'in_progress' = 'available';
    const existing = attemptMap[q.id];
    if (existing === 'submitted' || existing === 'expired') {
      attempt_status = 'completed';
    } else if (existing === 'in_progress') {
      attempt_status = 'in_progress';
    } else if (q.status === 'scheduled' || (q.start_at && new Date(q.start_at) > now)) {
      attempt_status = 'upcoming';
    } else if (q.end_at && new Date(q.end_at) < now) {
      attempt_status = 'completed';
    }

    return {
      ...q,
      question_count: countMap[q.id] || 0,
      attempt_status,
    };
  });

  return res.status(200).json({ quizzes: result });
}

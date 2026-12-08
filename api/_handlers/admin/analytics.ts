import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireAdmin } from '../../_lib/adminAuth.js';
import { supabaseAdmin } from '../../_lib/supabaseAdmin.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  const admin = await requireAdmin(req, res);
  if (!admin) return;

  const quizId = typeof req.query.quizId === 'string' ? req.query.quizId : '';
  if (!quizId) return res.status(400).json({ error: 'quizId is required' });

  const [{ data: questions }, { data: sessions }] = await Promise.all([
    supabaseAdmin
      .from('questions')
      .select('id, title, question_type, marks, display_order')
      .eq('quiz_id', quizId)
      .order('display_order', { ascending: true }),
    supabaseAdmin
      .from('quiz_sessions')
      .select('id')
      .eq('quiz_id', quizId)
      .eq('status', 'submitted'),
  ]);

  const sessionIds = (sessions || []).map((s) => s.id);
  if (sessionIds.length === 0) {
    return res.status(200).json({
      questions: (questions || []).map((q) => ({
        id: q.id,
        title: q.title,
        question_type: q.question_type,
        marks: q.marks,
        attempts: 0,
        accuracy_pct: 0,
      })),
    });
  }

  const { data: answers } = await supabaseAdmin
    .from('student_answers')
    .select('question_id, marks_awarded')
    .in('session_id', sessionIds);

  const byQuestion = new Map<string, number[]>();
  for (const a of answers || []) {
    const arr = byQuestion.get(a.question_id) || [];
    arr.push(Number(a.marks_awarded) || 0);
    byQuestion.set(a.question_id, arr);
  }

  const summary = (questions || []).map((q) => {
    const scores = byQuestion.get(q.id) || [];
    const maxM = Number(q.marks) || 1;
    const avg = scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
    const pct = Math.min(100, Math.max(0, Math.round((avg / maxM) * 100)));
    return {
      id: q.id,
      title: q.title,
      question_type: q.question_type,
      marks: q.marks,
      attempts: scores.length,
      accuracy_pct: pct,
    };
  });

  return res.status(200).json({ questions: summary });
}

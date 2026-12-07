import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireAdmin } from '../../../../_lib/adminAuth.js';
import { supabaseAdmin } from '../../../../_lib/supabaseAdmin.js';
import { gradePracticalWithAi } from '../../../../_lib/aiGrader.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const admin = await requireAdmin(req, res);
  if (!admin) return;

  const id = typeof req.query.id === 'string' ? req.query.id : '';
  if (!id) return res.status(400).json({ error: 'Result ID required' });

  if (!process.env.GEMINI_API_KEY && !process.env.GROQ_API_KEY && !process.env.GROK_API_KEY) {
    return res.status(400).json({ error: 'No AI API key configured (GEMINI_API_KEY, GROQ_API_KEY, or GROK_API_KEY).' });
  }

  const { data: result } = await supabaseAdmin
    .from('quiz_results')
    .select('id, session_id, total_marks, quiz_sessions(quiz_id)')
    .eq('id', id)
    .single();

  if (!result) return res.status(404).json({ error: 'Result not found' });

  const quizId = (result as any).quiz_sessions?.quiz_id;
  const [{ data: questions }, { data: answers }] = await Promise.all([
    supabaseAdmin.from('questions').select('*').eq('quiz_id', quizId),
    supabaseAdmin.from('student_answers').select('*').eq('session_id', result.session_id),
  ]);

  const ansMap = new Map((answers || []).map((a) => [a.question_id, a]));
  const aiErrors: string[] = [];

  for (const q of questions || []) {
    if (q.question_type.startsWith('mcq')) continue;
    const ans = ansMap.get(q.id);
    if (!ans?.submitted_code?.trim()) continue;

    const qMarks = Number(q.marks) || 0;
    const { result: aiGrade, error: aiErr } = await gradePracticalWithAi({
      title: q.title,
      description: q.description || '',
      explanation: q.explanation || '',
      maxMarks: qMarks,
      studentCode: ans.submitted_code,
    });

    if (aiGrade) {
      await supabaseAdmin
        .from('student_answers')
        .update({
          marks_awarded: aiGrade.marks,
          execution_result: {
            ai_graded: true,
            ai_provider: aiGrade.provider,
            ai_feedback: aiGrade.feedback,
          },
          updated_at: new Date().toISOString(),
        })
        .eq('id', ans.id);
    } else if (aiErr) {
      aiErrors.push(aiErr);
    }
  }

  const { data: allAnswers } = await supabaseAdmin
    .from('student_answers')
    .select('marks_awarded')
    .eq('session_id', result.session_id);

  const obtainedMarks = (allAnswers || []).reduce(
    (sum, a) => sum + (Number(a.marks_awarded) || 0),
    0
  );
  const totalMarks = Number(result.total_marks) || 0;
  const percentage = totalMarks > 0 ? Number(((obtainedMarks / totalMarks) * 100).toFixed(2)) : 0;

  const { data: updated } = await supabaseAdmin
    .from('quiz_results')
    .update({ obtained_marks: obtainedMarks, percentage })
    .eq('id', id)
    .select('*')
    .single();

  return res.status(200).json({ result: updated, aiErrors });
}

import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireAdmin } from '../../../../_lib/adminAuth.js';
import { supabaseAdmin } from '../../../../_lib/supabaseAdmin.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const admin = await requireAdmin(req, res);
  if (!admin) return;

  const id = typeof req.query.id === 'string' ? req.query.id : '';
  if (!id) return res.status(400).json({ error: 'Result ID required' });

  const geminiKey = process.env.GEMINI_API_KEY;
  if (!geminiKey) {
    return res.status(400).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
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
    try {
      const prompt = `You are grading a web development student's practical/code answer.
Question: ${q.title}
Instructions: ${q.description || ''}
Expected Criteria/Notes: ${q.explanation || ''}
Max Marks: ${qMarks}
Student Code:
\`\`\`
${ans.submitted_code.slice(0, 4000)}
\`\`\`
Respond ONLY with valid JSON: {"marks": <number between 0 and ${qMarks}>, "feedback": "<short 1-2 sentence review>"}`;

      const models = ['gemini-3-flash-preview', 'gemini-2.5-flash', 'gemini-2.0-flash'];
      let aiRes: Response | null = null;
      for (const model of models) {
        const resp = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: { responseMimeType: 'application/json' },
            }),
          }
        );
        aiRes = resp;
        if (resp.ok) break;
      }

      if (aiRes && aiRes.ok) {
        const aiData = await aiRes.json();
        const rawText = aiData?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
        const parsed = JSON.parse(rawText);
        const suggested = Math.min(qMarks, Math.max(0, Number(parsed.marks) || 0));
        await supabaseAdmin
          .from('student_answers')
          .update({
            marks_awarded: suggested,
            execution_result: { ai_graded: true, ai_feedback: String(parsed.feedback || '') },
            updated_at: new Date().toISOString(),
          })
          .eq('id', ans.id);
      } else {
        const errTxt = await aiRes.text().catch(() => '');
        aiErrors.push(`Gemini ${aiRes.status}: ${errTxt.slice(0, 120)}`);
      }
    } catch (e: any) {
      aiErrors.push(e?.message || 'AI request failed');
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

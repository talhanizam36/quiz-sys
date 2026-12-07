import type { VercelRequest, VercelResponse } from '@vercel/node';
import { supabaseAdmin } from '../../_lib/supabaseAdmin.js';
import {
  STUDENT_COOKIE_NAME,
  clearCookie,
  hashToken,
  parseCookies,
} from '../../_lib/security.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const cookies = parseCookies(req);
  const rawToken = cookies[STUDENT_COOKIE_NAME];
  if (!rawToken) {
    return res.status(401).json({ error: 'No active quiz session' });
  }

  const tokenHash = hashToken(rawToken);
  const { data: session } = await supabaseAdmin
    .from('quiz_sessions')
    .select('id, quiz_id, status')
    .eq('session_token_hash', tokenHash)
    .maybeSingle();

  if (!session) {
    return res.status(401).json({ error: 'Invalid session' });
  }

  if (session.status !== 'in_progress') {
    return res.status(409).json({ error: 'Assessment already submitted' });
  }

  // Lock the session
  const { error: lockError } = await supabaseAdmin
    .from('quiz_sessions')
    .update({ status: 'submitted', submitted_at: new Date().toISOString() })
    .eq('id', session.id);

  if (lockError) {
    return res.status(500).json({ error: 'Failed to lock assessment' });
  }

  // Grade MCQs server-side
  const { data: questions } = await supabaseAdmin
    .from('questions')
    .select('id, question_type, title, description, correct_answer, marks, explanation')
    .eq('quiz_id', session.quiz_id);

  const { data: answers } = await supabaseAdmin
    .from('student_answers')
    .select('id, question_id, selected_answer, submitted_code')
    .eq('session_id', session.id);

  const answerMap = new Map((answers || []).map((a) => [a.question_id, a]));

  let totalMarks = 0;
  let obtainedMarks = 0;
  let hasManualReview = false;

  for (const q of questions || []) {
    const qMarks = Number(q.marks) || 0;
    totalMarks += qMarks;
    const ans = answerMap.get(q.id);

    if (q.question_type === 'mcq_single') {
      const isCorrect = ans && ans.selected_answer === q.correct_answer;
      const awarded = isCorrect ? qMarks : 0;
      obtainedMarks += awarded;
      if (ans) {
        await supabaseAdmin
          .from('student_answers')
          .update({ marks_awarded: awarded })
          .eq('id', ans.id);
      }
    } else if (q.question_type === 'mcq_multi') {
      const expected = Array.isArray(q.correct_answer) ? [...q.correct_answer].sort() : [];
      const given =
        ans && Array.isArray(ans.selected_answer) ? [...ans.selected_answer].sort() : [];
      const isCorrect =
        expected.length === given.length && expected.every((v, i) => v === given[i]);
      const awarded = isCorrect ? qMarks : 0;
      obtainedMarks += awarded;
      if (ans) {
        await supabaseAdmin
          .from('student_answers')
          .update({ marks_awarded: awarded })
          .eq('id', ans.id);
      }
    } else {
      // code / practical questions: optional Gemini AI pre-grading, still flagged pending_review for instructor
      hasManualReview = true;
      const geminiKey = process.env.GEMINI_API_KEY;
      if (geminiKey && ans?.submitted_code?.trim()) {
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

          const aiRes = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${geminiKey}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                contents: [{ parts: [{ text: prompt }] }],
                generationConfig: { responseMimeType: 'application/json' },
              }),
            }
          );
          if (aiRes.ok) {
            const aiData = await aiRes.json();
            const rawText = aiData?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
            const parsed = JSON.parse(rawText);
            const suggested = Math.min(qMarks, Math.max(0, Number(parsed.marks) || 0));
            obtainedMarks += suggested;
            await supabaseAdmin
              .from('student_answers')
              .update({
                marks_awarded: suggested,
                execution_result: { ai_graded: true, ai_feedback: String(parsed.feedback || '') },
              })
              .eq('id', ans.id);
          }
        } catch {
          // Fallback silently to manual review if AI call fails
        }
      }
    }
  }

  const percentage = totalMarks > 0 ? Number(((obtainedMarks / totalMarks) * 100).toFixed(2)) : 0;

  await supabaseAdmin.from('quiz_results').insert({
    session_id: session.id,
    total_marks: totalMarks,
    obtained_marks: obtainedMarks,
    percentage,
    evaluation_status: hasManualReview ? 'pending_review' : 'auto_graded',
  });

  clearCookie(res, STUDENT_COOKIE_NAME);

  // Neutral confirmation ONLY — never return score or answers
  return res.status(200).json({
    success: true,
    message:
      'Your assessment has been submitted successfully. Your results will be reviewed by the instructor.',
  });
}

import type { VercelRequest, VercelResponse } from '@vercel/node';
import { supabaseAdmin } from '../../_lib/supabaseAdmin.js';
import { STUDENT_COOKIE_NAME, hashToken, parseCookies } from '../../_lib/security.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const cookies = parseCookies(req);
  const rawToken = cookies[STUDENT_COOKIE_NAME];
  if (!rawToken) {
    return res.status(401).json({ error: 'No active quiz session' });
  }

  const tokenHash = hashToken(rawToken);
  const { data: session, error: sessionError } = await supabaseAdmin
    .from('quiz_sessions')
    .select('id, quiz_id, student_name, normalized_email, status, started_at')
    .eq('session_token_hash', tokenHash)
    .maybeSingle();

  if (sessionError || !session) {
    return res.status(401).json({ error: 'Invalid or expired session' });
  }

  if (session.status !== 'in_progress') {
    return res.status(409).json({ error: 'This assessment has already been submitted.' });
  }

  const { data: quiz } = await supabaseAdmin
    .from('quizzes')
    .select('id, title, description, category, difficulty, duration_minutes, randomize_questions, randomize_options')
    .eq('id', session.quiz_id)
    .single();

  if (!quiz) {
    return res.status(404).json({ error: 'Quiz not found' });
  }

  // Fetch questions WITHOUT correct_answer, hiddenTests, or explanation
  const { data: questions } = await supabaseAdmin
    .from('questions')
    .select('id, quiz_id, question_type, title, description, image_url, code_snippet, options, starter_code, programming_language, marks, difficulty, evaluation_config, display_order')
    .eq('quiz_id', session.quiz_id)
    .order('display_order', { ascending: true });

  const sanitizedQuestions = (questions || []).map((q) => {
    const evalCfg = (q.evaluation_config || {}) as Record<string, unknown>;
    return {
      id: q.id,
      quiz_id: q.quiz_id,
      question_type: q.question_type,
      title: q.title,
      description: q.description,
      image_url: q.image_url,
      code_snippet: q.code_snippet,
      options: q.options || [],
      starter_code: q.starter_code || '',
      programming_language: q.programming_language || 'html',
      marks: q.marks,
      difficulty: q.difficulty,
      public_tests: Array.isArray(evalCfg.publicTests) ? evalCfg.publicTests : [],
      criteria: Array.isArray(evalCfg.criteria) ? evalCfg.criteria : [],
      display_order: q.display_order,
    };
  });

  // Fetch saved answers
  const { data: answers } = await supabaseAdmin
    .from('student_answers')
    .select('question_id, selected_answer, submitted_code')
    .eq('session_id', session.id);

  return res.status(200).json({
    session: {
      session_id: session.id,
      quiz_id: session.quiz_id,
      student_name: session.student_name,
      normalized_email: session.normalized_email,
      status: session.status,
      started_at: session.started_at,
      duration_minutes: quiz.duration_minutes,
    },
    quiz,
    questions: sanitizedQuestions,
    answers: answers || [],
  });
}

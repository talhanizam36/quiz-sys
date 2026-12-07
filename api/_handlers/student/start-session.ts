import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import { supabaseAdmin } from '../../_lib/supabaseAdmin.js';
import {
  ACCESS_COOKIE_NAME,
  STUDENT_COOKIE_NAME,
  generateSecureToken,
  hashToken,
  normalizeEmail,
  parseCookies,
  setCookie,
} from '../../_lib/security.js';

const schema = z.object({
  quizId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i),
  studentName: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
});

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const cookies = parseCookies(req);
  if (!cookies[ACCESS_COOKIE_NAME]) {
    return res.status(401).json({ error: 'Access password verification required' });
  }

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Valid quizId, studentName, and email are required' });
  }

  const { quizId, studentName, email } = parsed.data;
  const normalizedEmail = normalizeEmail(email);

  // Verify quiz is published and active
  const { data: quiz, error: quizError } = await supabaseAdmin
    .from('quizzes')
    .select('id, status, start_at, end_at, duration_minutes')
    .eq('id', quizId)
    .single();

  if (quizError || !quiz || quiz.status !== 'published') {
    return res.status(404).json({ error: 'Quiz is not available' });
  }

  const now = new Date();
  if (quiz.start_at && new Date(quiz.start_at) > now) {
    return res.status(403).json({ error: 'Quiz has not started yet' });
  }
  if (quiz.end_at && new Date(quiz.end_at) < now) {
    return res.status(403).json({ error: 'Quiz has already ended' });
  }

  // Block starting a quiz with 0 questions
  const { count: qCount } = await supabaseAdmin
    .from('questions')
    .select('*', { count: 'exact', head: true })
    .eq('quiz_id', quizId);

  if (!qCount || qCount === 0) {
    return res.status(400).json({ error: 'This assessment has no questions configured yet.' });
  }

  // Check existing attempt for (quiz_id, normalized_email)
  const { data: existing } = await supabaseAdmin
    .from('quiz_sessions')
    .select('id, status')
    .eq('quiz_id', quizId)
    .eq('normalized_email', normalizedEmail)
    .maybeSingle();

  if (existing) {
    if (existing.status === 'submitted' || existing.status === 'expired') {
      return res.status(409).json({
        error: 'You have already completed this assessment. Multiple attempts are not allowed.',
      });
    }

    // Restore in-progress session with a fresh rotated token
    const rawToken = generateSecureToken();
    const tokenHash = hashToken(rawToken);
    await supabaseAdmin
      .from('quiz_sessions')
      .update({ session_token_hash: tokenHash, student_name: studentName })
      .eq('id', existing.id);

    setCookie(res, STUDENT_COOKIE_NAME, rawToken, 60 * 60 * 6);
    return res.status(200).json({ sessionId: existing.id, restored: true });
  }

  // Create new session
  const rawToken = generateSecureToken();
  const tokenHash = hashToken(rawToken);

  const { data: created, error: createError } = await supabaseAdmin
    .from('quiz_sessions')
    .insert({
      quiz_id: quizId,
      student_name: studentName,
      normalized_email: normalizedEmail,
      session_token_hash: tokenHash,
      status: 'in_progress',
    })
    .select('id')
    .single();

  if (createError || !created) {
    return res.status(500).json({ error: 'Failed to start quiz session' });
  }

  setCookie(res, STUDENT_COOKIE_NAME, rawToken, 60 * 60 * 6);
  return res.status(201).json({ sessionId: created.id, restored: false });
}

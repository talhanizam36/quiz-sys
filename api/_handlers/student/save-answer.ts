import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import { supabaseAdmin } from '../../_lib/supabaseAdmin.js';
import { STUDENT_COOKIE_NAME, hashToken, parseCookies } from '../../_lib/security.js';

const schema = z.object({
  questionId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i),
  selectedAnswer: z.union([z.string(), z.array(z.string()), z.null()]).optional(),
  submittedCode: z.string().nullable().optional(),
});

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const cookies = parseCookies(req);
  const rawToken = cookies[STUDENT_COOKIE_NAME];
  if (!rawToken) {
    return res.status(401).json({ error: 'No active quiz session' });
  }

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid answer payload' });
  }

  const tokenHash = hashToken(rawToken);
  const { data: session } = await supabaseAdmin
    .from('quiz_sessions')
    .select('id, quiz_id, status')
    .eq('session_token_hash', tokenHash)
    .maybeSingle();

  if (!session || session.status !== 'in_progress') {
    return res.status(403).json({ error: 'Session is not active' });
  }

  const { questionId, selectedAnswer, submittedCode } = parsed.data;

  const { error } = await supabaseAdmin
    .from('student_answers')
    .upsert(
      {
        session_id: session.id,
        question_id: questionId,
        selected_answer: selectedAnswer ?? null,
        submitted_code: submittedCode ?? null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'session_id,question_id' }
    );

  if (error) {
    return res.status(500).json({ error: 'Failed to save answer' });
  }

  return res.status(200).json({ ok: true });
}

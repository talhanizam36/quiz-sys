import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import { requireAdmin } from '../../../../_lib/adminAuth.js';
import { supabaseAdmin } from '../../../../_lib/supabaseAdmin.js';

const reviewSchema = z.object({
  adjustments: z.array(
    z.object({
      questionId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i),
      marksAwarded: z.number().min(0),
      feedback: z.string().optional(),
    })
  ),
});

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const admin = await requireAdmin(req, res);
  if (!admin) return;

  const id = typeof req.query.id === 'string' ? req.query.id : '';
  if (!id) return res.status(400).json({ error: 'Result ID required' });

  const parsed = reviewSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid review payload' });
  }

  const { data: result } = await supabaseAdmin
    .from('quiz_results')
    .select('id, session_id, total_marks')
    .eq('id', id)
    .single();

  if (!result) return res.status(404).json({ error: 'Result not found' });

  for (const adj of parsed.data.adjustments) {
    const updatePayload: Record<string, unknown> = {
      session_id: result.session_id,
      question_id: adj.questionId,
      marks_awarded: adj.marksAwarded,
      updated_at: new Date().toISOString(),
    };
    if (adj.feedback !== undefined) {
      const { data: existingAns } = await supabaseAdmin
        .from('student_answers')
        .select('execution_result')
        .eq('session_id', result.session_id)
        .eq('question_id', adj.questionId)
        .maybeSingle();
      const prevExec = (existingAns?.execution_result || {}) as Record<string, unknown>;
      updatePayload.execution_result = { ...prevExec, instructor_feedback: adj.feedback };
    }
    await supabaseAdmin
      .from('student_answers')
      .upsert(updatePayload, { onConflict: 'session_id,question_id' });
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

  const { data: updated, error } = await supabaseAdmin
    .from('quiz_results')
    .update({
      obtained_marks: obtainedMarks,
      percentage,
      evaluation_status: 'reviewed',
      reviewed_by: admin.id,
      reviewed_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select('*')
    .single();

  if (error) return res.status(500).json({ error: error.message });

  await supabaseAdmin.from('audit_logs').insert({
    admin_id: admin.id,
    action: 'review_submission',
    entity_type: 'quiz_result',
    entity_id: id,
    details: { obtainedMarks, percentage },
  });

  return res.status(200).json({ result: updated });
}

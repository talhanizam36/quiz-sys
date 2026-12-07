import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import { requireAdmin } from '../../../_lib/adminAuth.js';
import { supabaseAdmin } from '../../../_lib/supabaseAdmin.js';

const importRowSchema = z.object({
  question_type: z.enum(['mcq_single', 'mcq_multi', 'code', 'practical']),
  title: z.string().min(2),
  description: z.string().default(''),
  options: z.array(z.string()).default([]),
  correct_answer: z.unknown().nullable().optional(),
  starter_code: z.string().default(''),
  programming_language: z.string().default('html'),
  marks: z.number().min(0).default(1),
  difficulty: z.enum(['Beginner', 'Intermediate', 'Advanced']).default('Intermediate'),
  explanation: z.string().default(''),
  display_order: z.number().int().default(0),
});

const bodySchema = z.object({
  quizId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i),
  questions: z.array(importRowSchema).min(1),
});

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const admin = await requireAdmin(req, res);
  if (!admin) return;

  const parsed = bodySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid import payload', details: parsed.error.flatten() });
  }

  const rows = parsed.data.questions.map((q, idx) => ({
    ...q,
    quiz_id: parsed.data.quizId,
    display_order: q.display_order || idx + 1,
  }));

  const { data, error } = await supabaseAdmin.from('questions').insert(rows).select('id');
  if (error) return res.status(500).json({ error: error.message });

  await supabaseAdmin.from('audit_logs').insert({
    admin_id: admin.id,
    action: 'import_questions',
    entity_type: 'quiz',
    entity_id: parsed.data.quizId,
    details: { count: data?.length || 0 },
  });

  return res.status(201).json({ importedCount: data?.length || 0 });
}

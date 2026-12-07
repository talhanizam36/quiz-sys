import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import { requireAdmin } from '../../_lib/adminAuth.js';
import { supabaseAdmin } from '../../_lib/supabaseAdmin.js';

const quizSchema = z.object({
  title: z.string().min(2).max(200),
  description: z.string().default(''),
  category: z.string().min(1).max(100).default('General'),
  difficulty: z.enum(['Beginner', 'Intermediate', 'Advanced']).default('Intermediate'),
  duration_minutes: z.number().int().min(1).max(300).default(30),
  passing_percentage: z.number().min(0).max(100).default(60),
  status: z.enum(['draft', 'published', 'scheduled', 'closed', 'archived']).default('draft'),
  start_at: z.string().nullable().optional(),
  end_at: z.string().nullable().optional(),
  randomize_questions: z.boolean().default(false),
  randomize_options: z.boolean().default(false),
});

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const admin = await requireAdmin(req, res);
  if (!admin) return;

  if (req.method === 'GET') {
    const { data, error } = await supabaseAdmin
      .from('quizzes')
      .select('*, questions(count)')
      .order('created_at', { ascending: false });

    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json({ quizzes: data || [] });
  }

  if (req.method === 'POST') {
    if (req.body?.duplicateFromId) {
      const sourceId = String(req.body.duplicateFromId);
      const { data: srcQuiz, error: srcErr } = await supabaseAdmin
        .from('quizzes')
        .select('*')
        .eq('id', sourceId)
        .single();
      if (srcErr || !srcQuiz) return res.status(404).json({ error: 'Source quiz not found' });

      const { id: _id, created_at: _ca, updated_at: _ua, ...restQuiz } = srcQuiz;
      const { data: newQuiz, error: insErr } = await supabaseAdmin
        .from('quizzes')
        .insert({
          ...restQuiz,
          title: `${srcQuiz.title} (Copy)`,
          status: 'draft',
          created_by: admin.id,
        })
        .select('*')
        .single();
      if (insErr || !newQuiz) return res.status(500).json({ error: insErr?.message || 'Duplicate failed' });

      const { data: srcQuestions } = await supabaseAdmin
        .from('questions')
        .select('*')
        .eq('quiz_id', sourceId);
      if (srcQuestions && srcQuestions.length > 0) {
        const cloned = srcQuestions.map(({ id: _qid, created_at: _qca, ...q }) => ({
          ...q,
          quiz_id: newQuiz.id,
        }));
        await supabaseAdmin.from('questions').insert(cloned);
      }
      return res.status(201).json({ quiz: newQuiz });
    }

    const parsed = quizSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid quiz data', details: parsed.error.flatten() });
    }

    const { data, error } = await supabaseAdmin
      .from('quizzes')
      .insert({ ...parsed.data, created_by: admin.id })
      .select('*')
      .single();

    if (error) return res.status(500).json({ error: error.message });

    await supabaseAdmin.from('audit_logs').insert({
      admin_id: admin.id,
      action: 'create_quiz',
      entity_type: 'quiz',
      entity_id: data.id,
      details: { title: data.title },
    });

    return res.status(201).json({ quiz: data });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import { requireAdmin } from '../../_lib/adminAuth.js';
import { supabaseAdmin } from '../../_lib/supabaseAdmin.js';

const questionSchema = z.object({
  quiz_id: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i),
  question_type: z.enum(['mcq_single', 'mcq_multi', 'code', 'practical', 'file_upload']),
  title: z.string().min(2),
  description: z.string().default(''),
  image_url: z.string().nullable().optional(),
  code_snippet: z.string().nullable().optional(),
  options: z.array(z.string()).default([]),
  correct_answer: z.unknown().nullable().optional(),
  starter_code: z.string().default(''),
  programming_language: z.string().default('html'),
  marks: z.number().min(0).default(1),
  difficulty: z.enum(['Beginner', 'Intermediate', 'Advanced']).default('Intermediate'),
  evaluation_config: z.record(z.string(), z.unknown()).default({}),
  explanation: z.string().default(''),
  display_order: z.number().int().default(0),
});

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const admin = await requireAdmin(req, res);
  if (!admin) return;

  if (req.method === 'POST') {
    const parsed = questionSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid question data', details: parsed.error.flatten() });
    }

    const { data, error } = await supabaseAdmin
      .from('questions')
      .insert(parsed.data)
      .select('*')
      .single();

    if (error) return res.status(500).json({ error: error.message });
    return res.status(201).json({ question: data });
  }

  if (req.method === 'PUT') {
    const { id, ...rest } = req.body || {};
    if (!id) return res.status(400).json({ error: 'Question ID required' });

    const { data, error } = await supabaseAdmin
      .from('questions')
      .update(rest)
      .eq('id', id)
      .select('*')
      .single();

    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json({ question: data });
  }

  if (req.method === 'DELETE') {
    const id = typeof req.query.id === 'string' ? req.query.id : '';
    if (!id) return res.status(400).json({ error: 'Question ID required' });

    const { error } = await supabaseAdmin.from('questions').delete().eq('id', id);
    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json({ ok: true });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

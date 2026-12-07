import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireAdmin } from '../../../_lib/adminAuth.js';
import { supabaseAdmin } from '../../../_lib/supabaseAdmin.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const admin = await requireAdmin(req, res);
  if (!admin) return;

  const id = typeof req.query.id === 'string' ? req.query.id : '';
  if (!id) return res.status(400).json({ error: 'Quiz ID required' });

  if (req.method === 'GET') {
    const [{ data: quiz, error }, { data: questions }] = await Promise.all([
      supabaseAdmin.from('quizzes').select('*').eq('id', id).single(),
      supabaseAdmin
        .from('questions')
        .select('*')
        .eq('quiz_id', id)
        .order('display_order', { ascending: true }),
    ]);

    if (error || !quiz) return res.status(404).json({ error: 'Quiz not found' });
    return res.status(200).json({ quiz, questions: questions || [] });
  }

  if (req.method === 'PUT') {
    if (req.body?.status === 'published') {
      const { count: qCount } = await supabaseAdmin
        .from('questions')
        .select('*', { count: 'exact', head: true })
        .eq('quiz_id', id);
      if (!qCount || qCount === 0) {
        return res.status(400).json({ error: 'Cannot publish a quiz with 0 questions.' });
      }
    }

    const { data, error } = await supabaseAdmin
      .from('quizzes')
      .update(req.body)
      .eq('id', id)
      .select('*')
      .single();

    if (error) return res.status(500).json({ error: error.message });

    await supabaseAdmin.from('audit_logs').insert({
      admin_id: admin.id,
      action: 'update_quiz',
      entity_type: 'quiz',
      entity_id: id,
    });

    return res.status(200).json({ quiz: data });
  }

  if (req.method === 'DELETE') {
    const { error } = await supabaseAdmin.from('quizzes').delete().eq('id', id);
    if (error) return res.status(500).json({ error: error.message });

    await supabaseAdmin.from('audit_logs').insert({
      admin_id: admin.id,
      action: 'delete_quiz',
      entity_type: 'quiz',
      entity_id: id,
    });

    return res.status(200).json({ ok: true });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

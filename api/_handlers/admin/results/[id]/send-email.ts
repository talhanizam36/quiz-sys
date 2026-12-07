import type { VercelRequest, VercelResponse } from '@vercel/node';
import nodemailer from 'nodemailer';
import { requireAdmin } from '../../../../_lib/adminAuth.js';
import { supabaseAdmin } from '../../../../_lib/supabaseAdmin.js';

const DEFAULT_SUBJECT = 'Your {{quiz_title}} Assessment Result';
const DEFAULT_BODY = `Hi {{student_name}},

Your assessment "{{quiz_title}}" has been reviewed.

Score: {{obtained_marks}} / {{total_marks}} ({{percentage}}%)
Result: {{result}}

Instructor Notes:
{{feedback}}

Best regards,
DevQuest.arena`;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const admin = await requireAdmin(req, res);
  if (!admin) return;

  const id = typeof req.query.id === 'string' ? req.query.id : '';
  if (!id) return res.status(400).json({ error: 'Result ID required' });

  const { data: result } = await supabaseAdmin
    .from('quiz_results')
    .select('*, quiz_sessions(student_name, normalized_email, quizzes(title, passing_percentage))')
    .eq('id', id)
    .single();

  if (!result) return res.status(404).json({ error: 'Result not found' });

  const { data: settingsRows } = await supabaseAdmin.from('platform_settings').select('key, value');
  const map = new Map((settingsRows || []).map((r) => [r.key, r.value]));

  const smtpHost = map.get('smtp_host') || process.env.SMTP_HOST || '';
  const smtpPort = Number(map.get('smtp_port') || process.env.SMTP_PORT || 465);
  const smtpUser = map.get('smtp_user') || process.env.SMTP_USER || '';
  const smtpPass = map.get('smtp_pass') || process.env.SMTP_PASS || '';

  if (!smtpHost || !smtpUser || !smtpPass) {
    return res.status(400).json({
      error: 'SMTP settings are incomplete. Configure Hostinger SMTP in Admin → Settings first.',
    });
  }

  const { data: answers } = await supabaseAdmin
    .from('student_answers')
    .select('execution_result')
    .eq('session_id', result.session_id);

  const feedbackList = (answers || [])
    .map((a: any) => a.execution_result?.instructor_feedback || a.execution_result?.ai_feedback)
    .filter(Boolean);

  const session = (result as any).quiz_sessions;
  const passMark = Number(session?.quizzes?.passing_percentage ?? 60);
  const passed = Number(result.percentage) >= passMark;

  const vars: Record<string, string> = {
    student_name: session?.student_name || 'Student',
    quiz_title: session?.quizzes?.title || 'Assessment',
    obtained_marks: String(result.obtained_marks),
    total_marks: String(result.total_marks),
    percentage: String(result.percentage),
    result: passed ? 'Pass' : 'Fail',
    feedback: feedbackList.length > 0 ? feedbackList.join('\n- ') : 'Reviewed by instructor.',
  };

  const render = (tpl: string) =>
    tpl.replace(/\{\{(\w+)\}\}/g, (_, k) => (k in vars ? vars[k] : `{{${k}}}`));

  const subject = render(map.get('email_subject') || DEFAULT_SUBJECT);
  const textBody = render(map.get('email_body') || DEFAULT_BODY);

  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpPort === 465,
    auth: { user: smtpUser, pass: smtpPass },
  });

  await transporter.sendMail({
    from: smtpUser,
    to: session.normalized_email,
    subject,
    text: textBody,
  });

  await supabaseAdmin.from('audit_logs').insert({
    admin_id: admin.id,
    action: 'send_score_email',
    entity_type: 'quiz_result',
    entity_id: id,
    details: { to: session.normalized_email },
  });

  return res.status(200).json({ ok: true, sentTo: session.normalized_email });
}

import type { VercelRequest, VercelResponse } from '@vercel/node';
import dashboard from './_handlers/admin/dashboard.js';
import quizzes from './_handlers/admin/quizzes.js';
import quizById from './_handlers/admin/quizzes/[id].js';
import questions from './_handlers/admin/questions.js';
import importQuestions from './_handlers/admin/questions/import.js';
import students from './_handlers/admin/students.js';
import results from './_handlers/admin/results.js';
import resultById from './_handlers/admin/results/[id].js';
import reviewResult from './_handlers/admin/results/[id]/review.js';
import recheckResult from './_handlers/admin/results/[id]/recheck.js';
import sendScoreEmail from './_handlers/admin/results/[id]/send-email.js';
import exportResults from './_handlers/admin/export.js';
import settingsHandler from './_handlers/admin/settings.js';
import analyticsHandler from './_handlers/admin/analytics.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const pathname = new URL(req.url || '', 'http://localhost').pathname;
  const path = pathname.replace(/^\/api\/admin\/?/, '').replace(/\/+$/, '');
  const segments = path ? path.split('/') : [];

  if (segments[0] === 'dashboard' && segments.length === 1) return dashboard(req, res);
  if (segments[0] === 'quizzes' && segments.length === 1) return quizzes(req, res);
  if (segments[0] === 'quizzes' && segments.length === 2) {
    req.query.id = segments[1];
    return quizById(req, res);
  }
  if (segments[0] === 'questions' && segments.length === 1) return questions(req, res);
  if (segments[0] === 'questions' && segments[1] === 'import' && segments.length === 2) {
    return importQuestions(req, res);
  }
  if (segments[0] === 'students' && segments.length === 1) return students(req, res);
  if (segments[0] === 'results' && segments.length === 1) return results(req, res);
  if (segments[0] === 'results' && segments.length === 2) {
    req.query.id = segments[1];
    return resultById(req, res);
  }
  if (segments[0] === 'results' && segments.length === 3 && segments[2] === 'review') {
    req.query.id = segments[1];
    return reviewResult(req, res);
  }
  if (segments[0] === 'results' && segments.length === 3 && segments[2] === 'recheck') {
    req.query.id = segments[1];
    return recheckResult(req, res);
  }
  if (segments[0] === 'results' && segments.length === 3 && segments[2] === 'send-email') {
    req.query.id = segments[1];
    return sendScoreEmail(req, res);
  }
  if (segments[0] === 'export' && segments.length === 1) return exportResults(req, res);
  if (segments[0] === 'settings' && segments.length === 1) return settingsHandler(req, res);
  if (segments[0] === 'analytics' && segments.length === 1) return analyticsHandler(req, res);

  return res.status(404).json({ error: 'Admin endpoint not found' });
}

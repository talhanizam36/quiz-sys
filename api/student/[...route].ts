import type { VercelRequest, VercelResponse } from '@vercel/node';
import verifyAccess from '../_handlers/student/verify-access.js';
import availableQuizzes from '../_handlers/student/available-quizzes.js';
import startSession from '../_handlers/student/start-session.js';
import session from '../_handlers/student/session.js';
import saveAnswer from '../_handlers/student/save-answer.js';
import submitQuiz from '../_handlers/student/submit-quiz.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const routeParam = req.query.route;
  const segments = Array.isArray(routeParam)
    ? routeParam
    : typeof routeParam === 'string'
      ? routeParam.split('/').filter(Boolean)
      : [];
  const path = segments.join('/');

  switch (path) {
    case 'verify-access':
      return verifyAccess(req, res);
    case 'available-quizzes':
      return availableQuizzes(req, res);
    case 'start-session':
      return startSession(req, res);
    case 'session':
      return session(req, res);
    case 'save-answer':
      return saveAnswer(req, res);
    case 'submit-quiz':
      return submitQuiz(req, res);
    default:
      return res.status(404).json({ error: 'Student endpoint not found' });
  }
}

import type { VercelRequest, VercelResponse } from '@vercel/node';
import verifyAccess from './_handlers/student/verify-access.js';
import availableQuizzes from './_handlers/student/available-quizzes.js';
import startSession from './_handlers/student/start-session.js';
import session from './_handlers/student/session.js';
import saveAnswer from './_handlers/student/save-answer.js';
import submitQuiz from './_handlers/student/submit-quiz.js';
import abandonEmpty from './_handlers/student/abandon-empty.js';
import sendOtp from './_handlers/student/send-otp.js';
import verifyOtp from './_handlers/student/verify-otp.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const pathname = new URL(req.url || '', 'http://localhost').pathname;
  const path = pathname.replace(/^\/api\/student\/?/, '').replace(/\/+$/, '');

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
    case 'abandon-empty':
      return abandonEmpty(req, res);
    case 'send-otp':
      return sendOtp(req, res);
    case 'verify-otp':
      return verifyOtp(req, res);
    default:
      return res.status(404).json({ error: 'Student endpoint not found' });
  }
}

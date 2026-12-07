import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  FileQuestion,
  KeyRound,
  Lock,
  Play,
  Sparkles,
  Trophy,
  UserCheck,
} from 'lucide-react';
import { Navbar } from '../components/Navbar';
import type { PublicQuiz } from '../types/quiz';

export function StudentAccessPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<'password' | 'info' | 'dashboard'>('password');
  const [password, setPassword] = useState('');
  const [studentName, setStudentName] = useState('');
  const [email, setEmail] = useState('');
  const [quizzes, setQuizzes] = useState<PublicQuiz[]>([]);
  const [selectedQuiz, setSelectedQuiz] = useState<PublicQuiz | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Check if student already has an active session or saved dashboard state on mount
  useEffect(() => {
    fetch('/api/student/session')
      .then((r) => {
        if (r.ok) {
          navigate('/quiz');
          return;
        }
        const savedName = sessionStorage.getItem('dq_student_name');
        const savedEmail = sessionStorage.getItem('dq_student_email');
        if (savedName && savedEmail) {
          setStudentName(savedName);
          setEmail(savedEmail);
          fetch(`/api/student/available-quizzes?email=${encodeURIComponent(savedEmail)}`)
            .then(async (res) => {
              if (res.ok) {
                const data = await res.json();
                setQuizzes(data.quizzes || []);
                setStep('dashboard');
              }
            })
            .catch(() => {});
        }
      })
      .catch(() => {});
  }, [navigate]);

  async function handleVerifyPassword(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/student/verify-access', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Invalid password');
      } else {
        setStep('info');
      }
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function handleLoadDashboard(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch(
        `/api/student/available-quizzes?email=${encodeURIComponent(email.trim())}`
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to load quizzes');
      } else {
        sessionStorage.setItem('dq_student_name', studentName.trim());
        sessionStorage.setItem('dq_student_email', email.trim());
        setQuizzes(data.quizzes || []);
        setStep('dashboard');
      }
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function handleStartQuiz(quizId: string) {
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/student/start-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          quizId,
          studentName: studentName.trim(),
          email: email.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to start quiz');
        setSelectedQuiz(null);
      } else {
        navigate('/quiz');
      }
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  const difficultyColor: Record<string, string> = {
    Beginner: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    Intermediate: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    Advanced: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  };

  return (
    <div className="min-h-screen bg-[#0b0e14] text-slate-100">
      <Navbar studentName={step === 'dashboard' ? studentName : undefined} />

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        {step === 'password' && (
          <div className="mx-auto mt-10 max-w-md">
            <div className="gaming-card rounded-2xl p-8">
              <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600/30 to-cyan-500/30 border border-violet-500/30">
                <KeyRound className="h-7 w-7 text-cyan-400" />
              </div>
              <h1 className="text-2xl font-bold text-white">Student Arena Access</h1>
              <p className="mt-2 text-sm text-slate-400">
                Enter the common assessment access password provided by your instructor.
              </p>

              {error && (
                <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
                  {error}
                </div>
              )}

              <form onSubmit={handleVerifyPassword} className="mt-6 space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Access Password
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-500" />
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter access password"
                      className="w-full rounded-xl border border-white/10 bg-[#0b0e14] py-3 pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="glow-btn flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold text-white disabled:opacity-50"
                >
                  <span>{loading ? 'Verifying...' : 'Unlock Assessments'}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            </div>
          </div>
        )}

        {step === 'info' && (
          <div className="mx-auto mt-10 max-w-md">
            <div className="gaming-card rounded-2xl p-8">
              <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-500/30 to-violet-600/30 border border-cyan-500/30">
                <UserCheck className="h-7 w-7 text-cyan-400" />
              </div>
              <h1 className="text-2xl font-bold text-white">Student Details</h1>
              <p className="mt-2 text-sm text-slate-400">
                Enter your full name and email address to view available quizzes.
              </p>

              {error && (
                <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
                  {error}
                </div>
              )}

              <form onSubmit={handleLoadDashboard} className="mt-6 space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder="e.g. Alex Rivera"
                    className="w-full rounded-xl border border-white/10 bg-[#0b0e14] px-4 py-3 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="alex@example.com"
                    className="w-full rounded-xl border border-white/10 bg-[#0b0e14] px-4 py-3 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="glow-btn flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold text-white disabled:opacity-50"
                >
                  <span>{loading ? 'Loading...' : 'Continue to Dashboard'}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            </div>
          </div>
        )}

        {step === 'dashboard' && (
          <div>
            <div className="mb-8 flex flex-col justify-between gap-4 rounded-2xl border border-white/10 bg-gradient-to-r from-violet-900/30 via-[#161c2a] to-cyan-900/20 p-6 sm:flex-row sm:items-center">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-400">
                  <Sparkles className="h-4 w-4" />
                  <span>Welcome back, {studentName}</span>
                </div>
                <h1 className="mt-1 text-2xl font-bold text-white sm:text-3xl">
                  Available Assessments
                </h1>
                <p className="mt-1 text-sm text-slate-400">
                  Select an assessment below. Each quiz allows only one attempt per email.
                </p>
              </div>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#0b0e14]/60 px-4 py-3">
                <Trophy className="h-6 w-6 text-amber-400" />
                <div>
                  <div className="text-xs text-slate-400">Signed in as</div>
                  <div className="text-sm font-medium text-white">{email}</div>
                </div>
              </div>
            </div>

            {error && (
              <div className="mb-6 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
                {error}
              </div>
            )}

            {quizzes.length === 0 ? (
              <div className="gaming-card rounded-2xl p-12 text-center">
                <p className="text-slate-400">No assessments are currently available.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {quizzes.map((quiz) => {
                  const isCompleted = quiz.attempt_status === 'completed';
                  const isUpcoming = quiz.attempt_status === 'upcoming';
                  const isInProgress = quiz.attempt_status === 'in_progress';

                  return (
                    <div
                      key={quiz.id}
                      className="gaming-card flex flex-col justify-between rounded-2xl p-6"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded-lg bg-violet-500/15 px-2.5 py-1 text-xs font-semibold text-violet-300">
                            {quiz.category}
                          </span>
                          <span
                            className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                              difficultyColor[quiz.difficulty] || ''
                            }`}
                          >
                            {quiz.difficulty}
                          </span>
                        </div>

                        <h2 className="mt-4 text-lg font-bold text-white">{quiz.title}</h2>
                        <p className="mt-2 line-clamp-2 text-sm text-slate-400">
                          {quiz.description}
                        </p>

                        <div className="mt-5 flex items-center gap-4 text-xs text-slate-300">
                          <span className="flex items-center gap-1.5">
                            <FileQuestion className="h-4 w-4 text-cyan-400" />
                            {quiz.question_count} Questions
                          </span>
                          <span className="flex items-center gap-1.5">
                            <Clock className="h-4 w-4 text-violet-400" />
                            {quiz.duration_minutes} mins
                          </span>
                        </div>
                      </div>

                      <div className="mt-6 border-t border-white/10 pt-4">
                        {isCompleted ? (
                          <button
                            disabled
                            className="w-full cursor-not-allowed rounded-xl border border-emerald-500/30 bg-emerald-500/10 py-2.5 text-sm font-semibold text-emerald-300"
                          >
                            Completed
                          </button>
                        ) : isUpcoming ? (
                          <button
                            disabled
                            className="w-full cursor-not-allowed rounded-xl border border-white/10 bg-white/5 py-2.5 text-sm font-semibold text-slate-400"
                          >
                            Upcoming
                          </button>
                        ) : (
                          <button
                            onClick={() => setSelectedQuiz(quiz)}
                            className="glow-btn flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold text-white"
                          >
                            <Play className="h-4 w-4" />
                            <span>{isInProgress ? 'Resume Quiz' : 'Start Quiz'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {selectedQuiz && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="gaming-card w-full max-w-lg rounded-2xl p-6">
            <h3 className="text-xl font-bold text-white">{selectedQuiz.title}</h3>
            <p className="mt-2 text-sm text-slate-300">{selectedQuiz.description}</p>

            <div className="mt-5 space-y-2 rounded-xl border border-white/10 bg-[#0b0e14] p-4 text-xs text-slate-300">
              <p>• Duration: {selectedQuiz.duration_minutes} minutes</p>
              <p>• Total Questions: {selectedQuiz.question_count}</p>
              <p>• Your answers are saved automatically as you progress.</p>
              <p>• You may only submit this assessment once.</p>
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setSelectedQuiz(null)}
                className="rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-medium text-slate-300 hover:bg-white/10"
              >
                Cancel
              </button>
              <button
                onClick={() => handleStartQuiz(selectedQuiz.id)}
                disabled={loading}
                className="glow-btn rounded-xl px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
              >
                {loading ? 'Starting...' : 'Begin Assessment'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

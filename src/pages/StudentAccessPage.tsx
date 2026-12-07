import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  Code2,
  Compass,
  FileQuestion,
  Flame,
  Gamepad2,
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
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedQuiz, setSelectedQuiz] = useState<PublicQuiz | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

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

  const categories = ['All', ...Array.from(new Set(quizzes.map((q) => q.category)))];
  const filteredQuizzes =
    selectedCategory === 'All'
      ? quizzes
      : quizzes.filter((q) => q.category === selectedCategory);

  return (
    <div className="min-h-screen bg-[#07090f] text-slate-100">
      <Navbar studentName={step === 'dashboard' ? studentName : undefined} />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {(step === 'password' || step === 'info') && (
          <div className="mx-auto mt-6 grid max-w-5xl grid-cols-1 items-center gap-8 lg:grid-cols-12">
            {/* Left Gaming Showcase */}
            <div className="space-y-6 lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-500/10 px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-violet-300">
                <Gamepad2 className="h-4 w-4 text-cyan-400" />
                <span>Next-Gen Coding Arena</span>
              </div>
              <h1 className="text-4xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl">
                Level Up Your{' '}
                <span className="bg-gradient-to-r from-violet-400 via-indigo-400 to-cyan-400 bg-clip-text text-transparent">
                  Web Dev Skills
                </span>
              </h1>
              <p className="max-w-lg text-sm leading-relaxed text-slate-400">
                Enter the assessment arena to tackle interactive MCQs and real-time HTML, CSS, and
                JavaScript challenges in an isolated sandbox.
              </p>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {[
                  { icon: Code2, title: 'Live Sandbox', desc: 'Isolated code & preview' },
                  { icon: Clock, title: 'Auto-Saved', desc: 'Resume on refresh' },
                  { icon: Trophy, title: 'Fair Play', desc: 'One attempt per quiz' },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="rounded-2xl border border-white/10 bg-[#0e131f]/80 p-4"
                    >
                      <Icon className="h-5 w-5 text-cyan-400" />
                      <div className="mt-2 text-xs font-bold text-white">{item.title}</div>
                      <div className="mt-0.5 text-[11px] text-slate-400">{item.desc}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right Access / Profile Card */}
            <div className="lg:col-span-5">
              {step === 'password' ? (
                <div className="gaming-card rounded-3xl p-8">
                  <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl border border-violet-500/30 bg-gradient-to-br from-violet-600/30 to-cyan-500/30 shadow-lg shadow-violet-600/20">
                    <KeyRound className="h-7 w-7 text-cyan-400" />
                  </div>
                  <h2 className="text-2xl font-extrabold tracking-tight text-white">
                    Student Arena Access
                  </h2>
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
                          className="w-full rounded-xl border border-white/10 bg-[#07090f] py-3 pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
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
              ) : (
                <div className="gaming-card rounded-3xl p-8">
                  <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl border border-cyan-500/30 bg-gradient-to-br from-cyan-500/30 to-violet-600/30 shadow-lg shadow-cyan-500/20">
                    <UserCheck className="h-7 w-7 text-cyan-400" />
                  </div>
                  <h2 className="text-2xl font-extrabold tracking-tight text-white">
                    Player Profile
                  </h2>
                  <p className="mt-2 text-sm text-slate-400">
                    Enter your full name and email address to enter the assessment arena.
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
                        className="w-full rounded-xl border border-white/10 bg-[#07090f] px-4 py-3 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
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
                        className="w-full rounded-xl border border-white/10 bg-[#07090f] px-4 py-3 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={loading}
                      className="glow-btn flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold text-white disabled:opacity-50"
                    >
                      <span>{loading ? 'Loading...' : 'Enter Arena'}</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </form>
                </div>
              )}
            </div>
          </div>
        )}

        {step === 'dashboard' && (
          <div className="flex flex-col gap-6 lg:flex-row">
            {/* Ludora-style Left Sidebar */}
            <aside className="hidden w-60 shrink-0 flex-col justify-between rounded-3xl border border-white/10 bg-[#0e131f]/90 p-4 lg:flex">
              <div className="space-y-2">
                <div className="px-3 py-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">
                  Arena Menu
                </div>
                <button
                  onClick={() => setSelectedCategory('All')}
                  className="flex w-full items-center gap-3 rounded-2xl bg-gradient-to-r from-violet-600/25 to-cyan-500/15 px-4 py-3 text-sm font-semibold text-white border border-violet-500/30"
                >
                  <Gamepad2 className="h-4 w-4 text-cyan-400" />
                  <span>Assessments</span>
                </button>
                <div className="flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium text-slate-400">
                  <Compass className="h-4 w-4 text-violet-400" />
                  <span>{quizzes.length} Active Quests</span>
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#07090f]/80 p-4">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-400">
                  <Trophy className="h-4 w-4" />
                  <span>One-Attempt Rule</span>
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
                  Progress auto-saves. You can refresh anytime during an active quiz.
                </p>
              </div>
            </aside>

            {/* Main Content */}
            <div className="flex-1 space-y-6">
              {/* Hero Banner */}
              <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-violet-900/40 via-[#131928] to-cyan-900/30 p-6 sm:p-8">
                <div className="relative z-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div>
                    <div className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/30 bg-cyan-400/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                      <Flame className="h-3.5 w-3.5" />
                      <span>Welcome, {studentName}</span>
                    </div>
                    <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                      Choose Your Assessment Quest
                    </h1>
                    <p className="mt-1.5 max-w-xl text-sm text-slate-300">
                      Complete MCQs and live coding challenges in an isolated sandbox.
                    </p>
                  </div>
                  <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#07090f]/70 px-4 py-3 backdrop-blur-md">
                    <Sparkles className="h-5 w-5 text-violet-400" />
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-slate-400">
                        Player Email
                      </div>
                      <div className="text-xs font-semibold text-white">{email}</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Category Filter Pills */}
              <div className="flex flex-wrap items-center gap-2">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                      selectedCategory === cat
                        ? 'bg-gradient-to-r from-violet-600 to-cyan-500 text-white shadow-lg shadow-violet-600/25'
                        : 'border border-white/10 bg-[#131928] text-slate-400 hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {error && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
                  {error}
                </div>
              )}

              {filteredQuizzes.length === 0 ? (
                <div className="gaming-card rounded-3xl p-12 text-center">
                  <p className="text-slate-400">No assessments are currently available.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                  {filteredQuizzes.map((quiz) => {
                    const isCompleted = quiz.attempt_status === 'completed';
                    const isUpcoming = quiz.attempt_status === 'upcoming';
                    const isInProgress = quiz.attempt_status === 'in_progress';

                    return (
                      <div
                        key={quiz.id}
                        className="gaming-card flex flex-col justify-between overflow-hidden rounded-3xl"
                      >
                        {/* Card Top Artwork Strip */}
                        <div className="flex items-center justify-between border-b border-white/10 bg-gradient-to-r from-violet-600/20 via-indigo-600/10 to-cyan-500/20 px-5 py-4">
                          <div className="flex items-center gap-2">
                            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-cyan-300">
                              <Code2 className="h-4 w-4" />
                            </div>
                            <span className="text-xs font-bold text-violet-200">
                              {quiz.category}
                            </span>
                          </div>
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                              difficultyColor[quiz.difficulty] || ''
                            }`}
                          >
                            {quiz.difficulty}
                          </span>
                        </div>

                        <div className="flex flex-1 flex-col justify-between p-5">
                          <div>
                            <h2 className="text-lg font-bold text-white">{quiz.title}</h2>
                            <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-400">
                              {quiz.description}
                            </p>

                            <div className="mt-4 flex items-center gap-4 text-xs text-slate-300">
                              <span className="flex items-center gap-1.5 rounded-lg bg-white/5 px-2.5 py-1">
                                <FileQuestion className="h-3.5 w-3.5 text-cyan-400" />
                                {quiz.question_count} Qs
                              </span>
                              <span className="flex items-center gap-1.5 rounded-lg bg-white/5 px-2.5 py-1">
                                <Clock className="h-3.5 w-3.5 text-violet-400" />
                                {quiz.duration_minutes}m
                              </span>
                            </div>
                          </div>

                          <div className="mt-5 pt-4 border-t border-white/10">
                            {isCompleted ? (
                              <button
                                disabled
                                className="w-full cursor-not-allowed rounded-xl border border-emerald-500/30 bg-emerald-500/10 py-2.5 text-xs font-bold uppercase tracking-wider text-emerald-300"
                              >
                                Completed
                              </button>
                            ) : isUpcoming ? (
                              <button
                                disabled
                                className="w-full cursor-not-allowed rounded-xl border border-white/10 bg-white/5 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-400"
                              >
                                Upcoming
                              </button>
                            ) : (
                              <button
                                onClick={() => setSelectedQuiz(quiz)}
                                className="glow-btn flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold text-white"
                              >
                                <Play className="h-4 w-4" />
                                <span>{isInProgress ? 'Resume Quest' : 'Start Quest'}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {selectedQuiz && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="gaming-card w-full max-w-lg rounded-3xl p-6">
            <h3 className="text-xl font-bold text-white">{selectedQuiz.title}</h3>
            <p className="mt-2 text-sm text-slate-300">{selectedQuiz.description}</p>

            <div className="mt-5 space-y-2 rounded-2xl border border-white/10 bg-[#07090f] p-4 text-xs text-slate-300">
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

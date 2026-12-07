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
  const [statusFilter, setStatusFilter] = useState<'all' | 'available' | 'completed'>('all');
  const [searchQuery, setSearchQuery] = useState('');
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
    Beginner: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Intermediate: 'bg-amber-50 text-amber-700 border-amber-200',
    Advanced: 'bg-rose-50 text-rose-700 border-rose-200',
  };

  const categories = ['All', ...Array.from(new Set(quizzes.map((q) => q.category)))];
  const filteredQuizzes = quizzes.filter((q) => {
    const matchesCat = selectedCategory === 'All' || q.category === selectedCategory;
    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'available' &&
        (q.attempt_status === 'available' || q.attempt_status === 'in_progress')) ||
      (statusFilter === 'completed' && q.attempt_status === 'completed');
    const s = searchQuery.toLowerCase();
    const matchesSearch =
      !s || q.title.toLowerCase().includes(s) || q.category.toLowerCase().includes(s);
    return matchesCat && matchesStatus && matchesSearch;
  });

  const availableCount = quizzes.filter(
    (q) => q.attempt_status === 'available' || q.attempt_status === 'in_progress'
  ).length;
  const completedCount = quizzes.filter((q) => q.attempt_status === 'completed').length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar studentName={step === 'dashboard' ? studentName : undefined} />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {(step === 'password' || step === 'info') && (
          <div className="mx-auto mt-6 grid max-w-5xl grid-cols-1 items-center gap-10 lg:grid-cols-12">
            {/* Left Showcase */}
            <div className="space-y-6 lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-indigo-700">
                <Gamepad2 className="h-4 w-4 text-indigo-600" />
                <span>Interactive Coding Arena</span>
              </div>
              <h1 className="text-4xl font-extrabold leading-tight tracking-tight text-slate-900 sm:text-5xl">
                Level Up Your <span className="text-indigo-600">Web Dev Skills</span>
              </h1>
              <p className="max-w-lg text-sm leading-relaxed text-slate-600">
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
                      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                    >
                      <Icon className="h-5 w-5 text-indigo-600" />
                      <div className="mt-2 text-xs font-bold text-slate-900">{item.title}</div>
                      <div className="mt-0.5 text-[11px] text-slate-500">{item.desc}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right Access / Profile Card */}
            <div className="lg:col-span-5">
              {step === 'password' ? (
                <div className="gaming-card rounded-3xl p-8">
                  <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl border border-indigo-200 bg-indigo-50">
                    <KeyRound className="h-6 w-6 text-indigo-600" />
                  </div>
                  <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
                    Student Arena Access
                  </h2>
                  <p className="mt-2 text-sm text-slate-500">
                    Enter the common assessment access password provided by your instructor.
                  </p>

                  {error && (
                    <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                      {error}
                    </div>
                  )}

                  <form onSubmit={handleVerifyPassword} className="mt-6 space-y-4">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Access Password
                      </label>
                      <div className="relative">
                        <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                        <input
                          type="password"
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Enter access password"
                          className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-10 pr-4 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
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
                  <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl border border-indigo-200 bg-indigo-50">
                    <UserCheck className="h-6 w-6 text-indigo-600" />
                  </div>
                  <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
                    Player Profile
                  </h2>
                  <p className="mt-2 text-sm text-slate-500">
                    Enter your full name and email address to enter the assessment arena.
                  </p>

                  {error && (
                    <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                      {error}
                    </div>
                  )}

                  <form onSubmit={handleLoadDashboard} className="mt-6 space-y-4">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Full Name
                      </label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        value={studentName}
                        onChange={(e) => setStudentName(e.target.value)}
                        placeholder="e.g. Alex Rivera"
                        className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Email Address
                      </label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="alex@example.com"
                        className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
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
            {/* Light Sidebar */}
            <aside className="hidden w-60 shrink-0 flex-col justify-between rounded-3xl border border-slate-200 bg-white p-4 shadow-sm lg:flex">
              <div className="space-y-1.5">
                <div className="px-3 py-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
                  Workspace
                </div>
                <button
                  onClick={() => setStatusFilter('all')}
                  className={`flex w-full items-center justify-between rounded-2xl px-4 py-2.5 text-sm font-semibold transition ${
                    statusFilter === 'all'
                      ? 'border border-indigo-200 bg-indigo-50 text-indigo-700'
                      : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Gamepad2 className="h-4 w-4" />
                    All Quizzes
                  </span>
                  <span className="text-xs">{quizzes.length}</span>
                </button>
                <button
                  onClick={() => setStatusFilter('available')}
                  className={`flex w-full items-center justify-between rounded-2xl px-4 py-2.5 text-sm font-semibold transition ${
                    statusFilter === 'available'
                      ? 'border border-indigo-200 bg-indigo-50 text-indigo-700'
                      : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Compass className="h-4 w-4" />
                    Available
                  </span>
                  <span className="text-xs">{availableCount}</span>
                </button>
                <button
                  onClick={() => setStatusFilter('completed')}
                  className={`flex w-full items-center justify-between rounded-2xl px-4 py-2.5 text-sm font-semibold transition ${
                    statusFilter === 'completed'
                      ? 'border border-indigo-200 bg-indigo-50 text-indigo-700'
                      : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Trophy className="h-4 w-4" />
                    Completed
                  </span>
                  <span className="text-xs">{completedCount}</span>
                </button>
              </div>

              <div className="space-y-3">
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-600">
                    <Trophy className="h-4 w-4" />
                    <span>One-Attempt Rule</span>
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
                    Progress auto-saves. You can refresh anytime during an active quiz.
                  </p>
                </div>
                <button
                  onClick={() => {
                    sessionStorage.removeItem('dq_student_name');
                    sessionStorage.removeItem('dq_student_email');
                    setStep('info');
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-white py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Switch Student
                </button>
              </div>
            </aside>

            {/* Main Content: 2-Column Layout (Quests Left + Your Stats Right) */}
            <div className="flex-1 grid grid-cols-1 gap-6 xl:grid-cols-12">
              {/* Left 8 cols: Hero + Filter + Cards + Active Strip */}
              <div className="space-y-6 xl:col-span-8">
                {/* Hero Banner */}
                <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                      <div className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                        <Flame className="h-3.5 w-3.5" />
                        <span>Welcome, {studentName}</span>
                      </div>
                      <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-slate-900">
                        Assessment Quests
                      </h1>
                      <p className="mt-1 text-xs text-slate-500">
                        Complete MCQs and live coding challenges in an isolated sandbox.
                      </p>
                    </div>
                    <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5">
                      <Sparkles className="h-4 w-4 text-indigo-600" />
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-slate-400">
                          Player
                        </div>
                        <div className="text-xs font-semibold text-slate-800">{email}</div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Category Filter Pills & Search */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {categories.map((cat) => (
                      <button
                        key={cat}
                        onClick={() => setSelectedCategory(cat)}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                          selectedCategory === cat
                            ? 'bg-slate-900 text-white shadow-sm'
                            : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search assessments..."
                    className="w-full sm:w-48 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                {error && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                    {error}
                  </div>
                )}

                {filteredQuizzes.length === 0 ? (
                  <div className="gaming-card rounded-3xl p-10 text-center">
                    <p className="text-sm text-slate-500">No assessments match your filter.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {filteredQuizzes.map((quiz) => {
                      const isCompleted = quiz.attempt_status === 'completed';
                      const isUpcoming = quiz.attempt_status === 'upcoming';
                      const isInProgress = quiz.attempt_status === 'in_progress';

                      return (
                        <div
                          key={quiz.id}
                          className="gaming-card flex flex-col justify-between overflow-hidden rounded-3xl p-5"
                        >
                          <div>
                            <div className="flex items-center justify-between">
                              <button
                                disabled={isCompleted || isUpcoming}
                                onClick={() => setSelectedQuiz(quiz)}
                                className={`flex h-10 w-10 items-center justify-center rounded-full transition ${
                                  isCompleted
                                    ? 'bg-emerald-50 text-emerald-600'
                                    : isUpcoming
                                      ? 'bg-slate-100 text-slate-400'
                                      : 'bg-slate-900 text-white hover:bg-indigo-600 shadow-sm'
                                }`}
                              >
                                <Play className="h-4 w-4 ml-0.5" />
                              </button>
                              <span
                                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                                  difficultyColor[quiz.difficulty] || ''
                                }`}
                              >
                                {quiz.difficulty}
                              </span>
                            </div>

                            <div className="mt-4">
                              <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                                {quiz.category}
                              </div>
                              <h2 className="mt-1 text-base font-bold text-slate-900">
                                {quiz.title}
                              </h2>
                              <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-500">
                                {quiz.description}
                              </p>
                            </div>
                          </div>

                          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                            <span className="flex items-center gap-1">
                              <FileQuestion className="h-3.5 w-3.5 text-indigo-500" />
                              {quiz.question_count} Qs
                            </span>
                            <span className="flex items-center gap-1">
                              <Clock className="h-3.5 w-3.5 text-emerald-500" />
                              {quiz.duration_minutes}m
                            </span>
                            <span className="font-semibold text-slate-700">
                              {isCompleted
                                ? 'Completed'
                                : isUpcoming
                                  ? 'Upcoming'
                                  : isInProgress
                                    ? 'Resume →'
                                    : 'Start →'}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Bottom Activity Strip (Downloads-style bar) */}
                {quizzes.length > 0 && (
                  <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                        <Code2 className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-slate-900">
                          {quizzes[0].title}
                        </div>
                        <div className="text-xs text-slate-500">
                          {quizzes[0].question_count} Questions • {quizzes[0].duration_minutes} mins
                        </div>
                      </div>
                    </div>
                    {quizzes[0].attempt_status !== 'completed' &&
                      quizzes[0].attempt_status !== 'upcoming' && (
                        <button
                          onClick={() => setSelectedQuiz(quizzes[0])}
                          className="glow-btn rounded-xl px-4 py-2 text-xs font-semibold text-white"
                        >
                          Quick Start
                        </button>
                      )}
                  </div>
                )}
              </div>

              {/* Right 4 cols: Your Stats Panel */}
              <div className="xl:col-span-4">
                <div className="gaming-card rounded-3xl p-6 space-y-6">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-slate-900">Your stats</h2>
                    <span className="text-xs font-semibold text-indigo-600">Live</span>
                  </div>

                  {/* Layered Radial Ring */}
                  <div className="relative mx-auto flex h-44 w-44 items-center justify-center">
                    <div className="absolute inset-2 rounded-full border-[10px] border-indigo-100" />
                    <div className="absolute inset-4 rounded-full border-[10px] border-emerald-400/30 rotate-45" />
                    <div className="flex h-32 w-32 flex-col items-center justify-center rounded-full border border-slate-200 bg-white shadow-sm">
                      <span className="text-[11px] font-medium text-slate-400">Completed</span>
                      <span className="text-3xl font-extrabold text-slate-900">
                        {completedCount}/{quizzes.length}
                      </span>
                    </div>
                  </div>

                  {/* 3 Circular Stat Pills */}
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="flex flex-col items-center">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
                        <Gamepad2 className="h-4 w-4" />
                      </div>
                      <div className="mt-2 text-sm font-bold text-slate-900">{quizzes.length}</div>
                      <div className="text-[11px] text-slate-500">Total</div>
                    </div>
                    <div className="flex flex-col items-center">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-50 text-amber-600">
                        <Compass className="h-4 w-4" />
                      </div>
                      <div className="mt-2 text-sm font-bold text-slate-900">{availableCount}</div>
                      <div className="text-[11px] text-slate-500">Available</div>
                    </div>
                    <div className="flex flex-col items-center">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                        <Trophy className="h-4 w-4" />
                      </div>
                      <div className="mt-2 text-sm font-bold text-slate-900">{completedCount}</div>
                      <div className="text-[11px] text-slate-500">Done</div>
                    </div>
                  </div>

                  {/* Weekly Activity Bars */}
                  <div className="border-t border-slate-100 pt-4">
                    <div className="mb-3 flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-700">This week</span>
                      <span className="font-semibold text-emerald-600">Active Arena</span>
                    </div>
                    <div className="grid grid-cols-7 items-end gap-2 h-16">
                      {[
                        { d: 'M', h: 'h-6', active: false },
                        { d: 'T', h: 'h-9', active: false },
                        { d: 'W', h: 'h-5', active: false },
                        { d: 'T', h: 'h-11', active: false },
                        { d: 'F', h: 'h-7', active: false },
                        { d: 'S', h: 'h-10', active: false },
                        { d: 'S', h: 'h-12', active: true },
                      ].map((bar, i) => (
                        <div key={i} className="flex flex-col items-center gap-1.5">
                          <div
                            className={`w-2.5 rounded-full ${bar.h} ${
                              bar.active ? 'bg-indigo-600' : 'bg-slate-200'
                            }`}
                          />
                          <span className="text-[10px] font-medium text-slate-400">{bar.d}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {selectedQuiz && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <div className="gaming-card w-full max-w-lg rounded-3xl p-6">
            <h3 className="text-xl font-bold text-slate-900">{selectedQuiz.title}</h3>
            <p className="mt-2 text-sm text-slate-600">{selectedQuiz.description}</p>

            <div className="mt-5 space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
              <p>• Duration: {selectedQuiz.duration_minutes} minutes</p>
              <p>• Total Questions: {selectedQuiz.question_count}</p>
              <p>• Your answers are saved automatically as you progress.</p>
              <p>• You may only submit this assessment once.</p>
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setSelectedQuiz(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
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

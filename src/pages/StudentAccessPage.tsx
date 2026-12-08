import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Clock,
  Code2,
  Compass,
  Eye,
  EyeOff,
  Gamepad2,
  KeyRound,
  Lock,
  LogOut,
  Play,
  Trophy,
  UserCheck,
} from 'lucide-react';
import { Navbar } from '../components/Navbar';
import type { PublicQuiz } from '../types/quiz';

export function StudentAccessPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<'password' | 'info' | 'otp' | 'dashboard'>('password');
  const [otpCode, setOtpCode] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [studentName, setStudentName] = useState('');
  const [email, setEmail] = useState('');
  const [quizzes, setQuizzes] = useState<PublicQuiz[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<'all' | 'available' | 'completed'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedQuiz, setSelectedQuiz] = useState<PublicQuiz | null>(null);
  const [activePreviewQuizId, setActivePreviewQuizId] = useState<string>('');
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
                const list = data.quizzes || [];
                setQuizzes(list);
                if (list[0]) setActivePreviewQuizId(list[0].id);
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

  async function fetchDashboard() {
    const res = await fetch(
      `/api/student/available-quizzes?email=${encodeURIComponent(email.trim())}`
    );
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Failed to load quizzes');
      return;
    }
    sessionStorage.setItem('dq_student_name', studentName.trim());
    sessionStorage.setItem('dq_student_email', email.trim());
    const list = data.quizzes || [];
    setQuizzes(list);
    if (list[0]) setActivePreviewQuizId(list[0].id);
    setStep('dashboard');
  }

  async function handleLoadDashboard(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const otpRes = await fetch('/api/student/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      const otpData = await otpRes.json().catch(() => ({}));
      if (!otpRes.ok) {
        setError(otpData.error || 'Failed to send verification code');
        return;
      }
      if (otpData.otpRequired) {
        setStep('otp');
        return;
      }
      await fetchDashboard();
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/student/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), code: otpCode.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Invalid verification code');
        return;
      }
      await fetchDashboard();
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

  const difficultyPill: Record<string, string> = {
    Beginner: 'bg-[#93d3e6] text-[#141414]',
    Intermediate: 'bg-[#f3c95e] text-[#141414]',
    Advanced: 'bg-[#f27b69] text-[#141414]',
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
  const pct = quizzes.length > 0 ? Math.round((completedCount / quizzes.length) * 100) : 0;
  const dashOffset = 188.5 - (188.5 * pct) / 100;

  if (step === 'password' || step === 'info' || step === 'otp') {
    return (
      <div className="min-h-screen bg-[#e7e7e7] text-[#141414]">
        <Navbar />
        <main className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
            {/* Left Dark Clozly Frame Showcase (second on mobile so form is above the fold) */}
            <div className="clozly-frame order-2 p-6 sm:p-8 lg:order-1 lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#dff164] px-3.5 py-1 text-xs font-bold text-[#141414]">
                <Gamepad2 className="h-3.5 w-3.5" />
                <span>DevQuest Arena</span>
              </div>
              <h1 className="mt-5 text-3xl font-semibold tracking-tight text-[#f3f3f1] sm:text-4xl">
                Web Development Assessment Workspace
              </h1>
              <p className="mt-3 max-w-lg text-sm text-[#a6a6a2]">
                Complete multiple-choice questions and live HTML, CSS, and JavaScript practical
                tasks inside an isolated coding sandbox.
              </p>

              <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {[
                  { icon: Code2, title: 'Live Sandbox', desc: 'Isolated preview', bg: 'bg-[#dff164] text-[#141414]' },
                  { icon: Clock, title: 'Auto-Saved', desc: 'Resume on refresh', bg: 'bg-[#b9d6ef] text-[#141414]' },
                  { icon: Trophy, title: 'One Attempt', desc: 'Email-based access', bg: 'bg-[#222223] text-[#f3f3f1]' },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.title} className={`rounded-[20px] p-4 ${item.bg}`}>
                      <Icon className="h-5 w-5" />
                      <div className="mt-3 text-xs font-bold">{item.title}</div>
                      <div className="mt-0.5 text-[11px] opacity-80">{item.desc}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right Clozly Card (first on mobile) */}
            <div className="order-1 lg:order-2 lg:col-span-5">
              {step === 'password' ? (
                <div className="gaming-card p-8">
                  <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#dff164] text-[#141414]">
                    <KeyRound className="h-6 w-6" />
                  </div>
                  <h2 className="text-2xl font-semibold text-[#141414]">Student Access</h2>
                  <p className="mt-1.5 text-sm text-[#5c5c5c]">
                    Enter the access password provided by your instructor.
                  </p>

                  {error && (
                    <div className="mt-4 rounded-xl bg-[#a8372b]/10 px-4 py-3 text-sm font-medium text-[#a8372b]">
                      {error}
                    </div>
                  )}

                  <form onSubmit={handleVerifyPassword} className="mt-6 space-y-4">
                    <div>
                      <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#5c5c5c]">
                        Access Password
                      </label>
                      <div className="relative">
                        <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-[#5c5c5c]" />
                        <input
                          type={showPassword ? 'text' : 'password'}
                          required
                          autoComplete="off"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Enter password"
                          className="w-full rounded-xl border border-[#141414]/15 bg-white py-3 pl-10 pr-10 text-sm text-[#141414] focus:border-[#141414] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-3 top-2.5 rounded-full p-1 text-[#5c5c5c] hover:bg-[#f1f1f1] hover:text-[#141414]"
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={loading}
                      className="glow-btn flex w-full items-center justify-center gap-2 py-3 text-sm disabled:opacity-50"
                    >
                      <span>{loading ? 'Verifying...' : 'Unlock Assessments'}</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </form>
                </div>
              ) : (
                <div className="gaming-card p-8">
                  <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#b9d6ef] text-[#141414]">
                    <UserCheck className="h-6 w-6" />
                  </div>
                  <h2 className="text-2xl font-semibold text-[#141414]">Student Profile</h2>
                  <p className="mt-1.5 text-sm text-[#5c5c5c]">
                    Enter your full name and email address to view your quizzes.
                  </p>

                  {error && (
                    <div className="mt-4 rounded-xl bg-[#a8372b]/10 px-4 py-3 text-sm font-medium text-[#a8372b]">
                      {error}
                    </div>
                  )}

                  <form onSubmit={step === 'otp' ? handleVerifyOtp : handleLoadDashboard} className="mt-6 space-y-4">
                    {step === 'otp' ? (
                      <>
                        <p className="text-xs text-[#5c5c5c]">
                          We sent a 6-digit verification code to <strong>{email}</strong>.
                        </p>
                        <div>
                          <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#5c5c5c]">
                            6-Digit Code
                          </label>
                          <input
                            type="text"
                            required
                            maxLength={6}
                            value={otpCode}
                            onChange={(e) => setOtpCode(e.target.value)}
                            placeholder="123456"
                            className="w-full rounded-xl border border-[#141414]/15 bg-white px-4 py-3 text-center font-mono text-lg tracking-widest text-[#141414] focus:border-[#141414] focus:outline-none"
                          />
                        </div>
                        <button
                          type="submit"
                          disabled={loading}
                          className="glow-btn flex w-full items-center justify-center gap-2 py-3 text-sm disabled:opacity-50"
                        >
                          <span>{loading ? 'Verifying...' : 'Verify & Enter'}</span>
                          <ArrowRight className="h-4 w-4" />
                        </button>
                      </>
                    ) : (
                      <>
                        <div>
                          <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#5c5c5c]">
                            Full Name
                          </label>
                          <input
                            type="text"
                            required
                            minLength={2}
                            value={studentName}
                            onChange={(e) => setStudentName(e.target.value)}
                            placeholder="e.g. Alex Rivera"
                            className="w-full rounded-xl border border-[#141414]/15 bg-white px-4 py-3 text-sm text-[#141414] focus:border-[#141414] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#5c5c5c]">
                            Email Address
                          </label>
                          <input
                            type="email"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="alex@example.com"
                            className="w-full rounded-xl border border-[#141414]/15 bg-white px-4 py-3 text-sm text-[#141414] focus:border-[#141414] focus:outline-none"
                          />
                        </div>
                        <button
                          type="submit"
                          disabled={loading}
                          className="glow-btn flex w-full items-center justify-center gap-2 py-3 text-sm disabled:opacity-50"
                        >
                          <span>{loading ? 'Loading...' : 'Enter Workspace'}</span>
                          <ArrowRight className="h-4 w-4" />
                        </button>
                      </>
                    )}
                  </form>
                </div>
              )}
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#e7e7e7] text-[#141414] lg:flex lg:h-screen lg:gap-3.5 lg:p-3">
      {/* Mobile Header */}
      <div className="lg:hidden">
        <Navbar studentName={studentName} />
      </div>

      {/* Clozly Left Floating Dark Frame (.side = .rail + .work) */}
      <aside className="clozly-frame hidden shrink-0 p-3 lg:flex lg:gap-3">
        {/* Icon Rail (58px) */}
        <div className="flex w-[54px] flex-col items-center justify-between border-r border-white/10 pr-2.5">
          <div className="flex flex-col items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#dff164] text-[#141414]">
              <Code2 className="h-5 w-5" />
            </div>
            <button
              onClick={() => setStatusFilter('all')}
              title="All Assessments"
              className={`flex h-11 w-11 items-center justify-center rounded-full transition ${
                statusFilter === 'all'
                  ? 'bg-[#dff164] text-[#141414]'
                  : 'bg-[#222223] text-[#f3f3f1] hover:bg-[#2d2d2e]'
              }`}
            >
              <Gamepad2 className="h-4 w-4" />
            </button>
            <button
              onClick={() => setStatusFilter('available')}
              title="Available"
              className={`flex h-11 w-11 items-center justify-center rounded-full transition ${
                statusFilter === 'available'
                  ? 'bg-[#dff164] text-[#141414]'
                  : 'bg-[#222223] text-[#f3f3f1] hover:bg-[#2d2d2e]'
              }`}
            >
              <Compass className="h-4 w-4" />
            </button>
            <button
              onClick={() => setStatusFilter('completed')}
              title="Completed"
              className={`flex h-11 w-11 items-center justify-center rounded-full transition ${
                statusFilter === 'completed'
                  ? 'bg-[#dff164] text-[#141414]'
                  : 'bg-[#222223] text-[#f3f3f1] hover:bg-[#2d2d2e]'
              }`}
            >
              <Trophy className="h-4 w-4" />
            </button>
          </div>

          <button
            onClick={() => {
              sessionStorage.removeItem('dq_student_name');
              sessionStorage.removeItem('dq_student_email');
              setStep('info');
            }}
            title="Switch Student"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 text-[#a6a6a2] hover:bg-[#222223] hover:text-white"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>

        {/* Worklist Drawer (280px) */}
        <div className="flex w-[270px] flex-col gap-3 overflow-y-auto pr-1">
          {/* 2x2 KPI Filter Tiles */}
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => setStatusFilter('all')}
              className={`min-h-[78px] rounded-[20px] p-3 text-left transition ${
                statusFilter === 'all'
                  ? 'border border-[#dff164] bg-[#2d2d2e]'
                  : 'bg-[#222223] hover:bg-[#2d2d2e]'
              }`}
            >
              <div className="text-[11px] text-[#a6a6a2]">All Quests</div>
              <div className="mt-1 text-xl font-bold text-[#f3f3f1]">{quizzes.length}</div>
            </button>
            <button
              onClick={() => setStatusFilter('available')}
              className={`min-h-[78px] rounded-[20px] p-3 text-left transition ${
                statusFilter === 'available'
                  ? 'border border-[#dff164] bg-[#2d2d2e]'
                  : 'bg-[#222223] hover:bg-[#2d2d2e]'
              }`}
            >
              <div className="text-[11px] text-[#93d3e6]">Available</div>
              <div className="mt-1 text-xl font-bold text-[#f3f3f1]">{availableCount}</div>
            </button>
            <button
              onClick={() => setStatusFilter('completed')}
              className={`min-h-[78px] rounded-[20px] p-3 text-left transition ${
                statusFilter === 'completed'
                  ? 'border border-[#dff164] bg-[#2d2d2e]'
                  : 'bg-[#222223] hover:bg-[#2d2d2e]'
              }`}
            >
              <div className="text-[11px] text-[#dff164]">Completed</div>
              <div className="mt-1 text-xl font-bold text-[#f3f3f1]">{completedCount}</div>
            </button>
            <div className="min-h-[78px] rounded-[20px] bg-[#222223] p-3 text-left">
              <div className="text-[11px] text-[#f3c95e]">Student</div>
              <div className="mt-1 truncate text-xs font-semibold text-[#f3f3f1]">
                {studentName}
              </div>
              <div className="truncate text-[10px] text-[#a6a6a2]">{email}</div>
            </div>
          </div>

          <div className="px-1 pt-1 text-[11px] font-bold uppercase tracking-wider text-[#a6a6a2]">
            Assessments
          </div>

          <div className="space-y-2">
            {quizzes.map((q) => {
              const isSelected = activePreviewQuizId === q.id;
              return (
                <button
                  key={q.id}
                  onClick={() => setActivePreviewQuizId(q.id)}
                  className={`w-full rounded-[22px] p-3.5 text-left transition ${
                    isSelected
                      ? 'bg-[#dff164] text-[#141414]'
                      : 'bg-[#222223] text-[#f3f3f1] hover:bg-[#2d2d2e]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-sm font-semibold leading-snug">{q.title}</div>
                    <ArrowUpRight className="h-4 w-4 shrink-0 opacity-70" />
                  </div>
                  <div className="mt-1 text-[11px] opacity-75">
                    {q.category} · {q.duration_minutes}m
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </aside>

      {/* Main Scrollable Area */}
      <main className="flex-1 overflow-y-auto px-4 py-5 lg:px-6 lg:py-4">
        <div className="mx-auto max-w-[1200px]">
          {/* Page Header (.phead) */}
          <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <h1 className="text-3xl font-semibold tracking-tight text-[#141414]">Assessments</h1>
              <p className="mt-0.5 truncate text-sm text-[#5c5c5c]">
                {studentName} · {availableCount} available · {completedCount} completed
              </p>
              <p className="truncate text-xs text-[#5c5c5c]/80">{email}</p>
            </div>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search assessments..."
              className="w-full sm:w-64 rounded-full border border-[#141414]/15 bg-[#fafafa] px-4 py-2 text-sm text-[#141414] placeholder-[#5c5c5c] focus:border-[#141414] focus:outline-none"
            />
          </div>

          {/* Underline Section Tabs (.tabs) */}
          <div className="mb-5 flex items-center gap-6 border-b border-[#141414]/15">
            {[
              { id: 'all', label: 'All', count: quizzes.length },
              { id: 'available', label: 'Available', count: availableCount },
              { id: 'completed', label: 'Completed', count: completedCount },
            ].map((t) => {
              const active = statusFilter === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setStatusFilter(t.id as any)}
                  className={`relative flex items-center gap-2 pb-3 text-sm font-semibold transition ${
                    active ? 'text-[#141414]' : 'text-[#5c5c5c] hover:text-[#141414]'
                  }`}
                >
                  <span>{t.label}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                      active ? 'bg-[#dff164] text-[#141414]' : 'bg-[#141414]/10 text-[#5c5c5c]'
                    }`}
                  >
                    {t.count}
                  </span>
                  {active && (
                    <span className="absolute bottom-0 left-0 right-0 h-[3px] rounded-full bg-[#141414]" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Category Filter Chips */}
          <div className="mb-5 flex flex-wrap items-center gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`h-[34px] rounded-full px-4 text-xs font-semibold transition ${
                  selectedCategory === cat
                    ? 'bg-[#141414] text-[#f6f6f3]'
                    : 'bg-[#fafafa] text-[#333333] ring-1 ring-[#141414]/10 hover:bg-[#f1f1f1]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {error && (
            <div className="mb-5 rounded-2xl bg-[#a8372b]/10 px-4 py-3 text-sm font-medium text-[#a8372b]">
              {error}
            </div>
          )}

          {/* Clozly 2-Column Tasks Grid (Main + 340px Sticky Side) */}
          <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
            {/* Left: Grouped Checklist-Style Cards */}
            <div className="gaming-card p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-[17px] font-semibold text-[#141414]">Your Quests</h2>
                <span className="text-xs font-medium text-[#5c5c5c]">
                  {filteredQuizzes.length} assessments
                </span>
              </div>

              {filteredQuizzes.length === 0 ? (
                <div className="py-10 text-center text-sm text-[#5c5c5c]">
                  No assessments match your filter.
                </div>
              ) : (
                <ul className="divide-y divide-[#141414]/10">
                  {filteredQuizzes.map((quiz) => {
                    const isCompleted = quiz.attempt_status === 'completed';
                    const isUpcoming = quiz.attempt_status === 'upcoming';
                    const isInProgress = quiz.attempt_status === 'in_progress';

                    return (
                      <li
                        key={quiz.id}
                        className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex items-start gap-3 min-w-0 flex-1 sm:items-center">
                          <div
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                              isCompleted
                                ? 'bg-[#dff164] text-[#141414]'
                                : 'bg-[#f1f1f1] text-[#141414]'
                            }`}
                          >
                            {isCompleted ? (
                              <Check className="h-4 w-4 stroke-[2.5]" />
                            ) : (
                              <Code2 className="h-4 w-4" />
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div
                              className={`line-clamp-2 text-sm font-semibold leading-snug ${
                                isCompleted ? 'line-through text-[#5c5c5c]' : 'text-[#141414]'
                              }`}
                            >
                              {quiz.title}
                            </div>
                            <div className="mt-0.5 text-xs text-[#5c5c5c]">
                              {quiz.category} · {quiz.question_count}{' '}
                              {quiz.question_count === 1 ? 'question' : 'questions'} ·{' '}
                              {quiz.duration_minutes} mins
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              difficultyPill[quiz.difficulty] || ''
                            }`}
                          >
                            {quiz.difficulty}
                          </span>

                          {isCompleted ? (
                            <span className="rounded-full bg-[#2f6b34]/15 px-3 py-1.5 text-xs font-semibold text-[#2f6b34]">
                              Done
                            </span>
                          ) : isUpcoming ? (
                            <span className="rounded-full bg-[#141414]/10 px-3 py-1.5 text-xs font-semibold text-[#5c5c5c]">
                              Upcoming
                            </span>
                          ) : (
                            <button
                              onClick={() => setSelectedQuiz(quiz)}
                              className="glow-btn flex items-center gap-1.5 px-4 py-1.5 text-xs"
                            >
                              <Play className="h-3 w-3" />
                              <span>{isInProgress ? 'Resume' : 'Start'}</span>
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Right Sticky 340px Panel (Progress Donut + Info Card) */}
            <div className="space-y-4 xl:sticky xl:top-4">
              <div className="gaming-card flex items-center gap-4 p-5">
                <svg className="h-[74px] w-[74px] shrink-0 -rotate-90" viewBox="0 0 74 74">
                  <circle
                    cx="37"
                    cy="37"
                    r="30"
                    fill="none"
                    stroke="rgba(20,20,20,0.09)"
                    strokeWidth="7"
                  />
                  <circle
                    cx="37"
                    cy="37"
                    r="30"
                    fill="none"
                    stroke="#141414"
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray="188.5"
                    strokeDashoffset={dashOffset}
                  />
                  <text
                    x="37"
                    y="41"
                    textAnchor="middle"
                    className="rotate-90 origin-center fill-[#141414] text-sm font-bold"
                  >
                    {completedCount}/{quizzes.length}
                  </text>
                </svg>
                <div>
                  <h3 className="text-[17px] font-semibold text-[#141414]">Progress</h3>
                  <p className="text-xs text-[#5c5c5c]">
                    {availableCount} assessments left, {completedCount} completed
                  </p>
                </div>
              </div>

              <div className="clozly-sky rounded-[22px] p-5">
                <div className="text-[11px] font-bold uppercase tracking-wider opacity-75">
                  Assessment Rules
                </div>
                <h3 className="mt-1 text-[17px] font-semibold">One Attempt Per Quiz</h3>
                <p className="mt-1.5 text-xs leading-relaxed opacity-85">
                  Your answers save automatically as you work. Refreshing the browser restores your
                  exact progress.
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      {selectedQuiz && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <div className="gaming-card w-full max-w-lg p-6">
            <h3 className="text-xl font-semibold text-[#141414]">{selectedQuiz.title}</h3>
            <p className="mt-2 text-sm text-[#5c5c5c]">{selectedQuiz.description}</p>

            <div className="mt-5 space-y-2 rounded-2xl bg-[#f1f1f1] p-4 text-xs text-[#333333]">
              <p>• Duration: {selectedQuiz.duration_minutes} minutes</p>
              <p>• Total Questions: {selectedQuiz.question_count}</p>
              <p>• Your answers are saved automatically as you progress.</p>
              <p>• You may only submit this assessment once.</p>
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setSelectedQuiz(null)}
                className="rounded-full border border-[#141414]/15 bg-white px-5 py-2 text-sm font-medium text-[#141414] hover:bg-[#f1f1f1]"
              >
                Cancel
              </button>
              <button
                onClick={() => handleStartQuiz(selectedQuiz.id)}
                disabled={loading}
                className="glow-btn px-5 py-2 text-sm disabled:opacity-50"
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

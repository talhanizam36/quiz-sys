import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Send,
  AlertTriangle,
} from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { CodeEditorPanel } from '../components/CodeEditorPanel';
import type { StudentAnswerState, StudentQuestion, StudentSessionInfo } from '../types/quiz';

export function QuizAttemptPage() {
  const navigate = useNavigate();
  const [session, setSession] = useState<StudentSessionInfo | null>(null);
  const [quizTitle, setQuizTitle] = useState('');
  const [questions, setQuestions] = useState<StudentQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, StudentAnswerState>>({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    fetch('/api/student/session')
      .then(async (res) => {
        if (!res.ok) {
          navigate('/');
          return;
        }
        const data = await res.json();
        setSession(data.session);
        setQuizTitle(data.quiz?.title || 'Assessment');
        setQuestions(data.questions || []);

        const ansMap: Record<string, StudentAnswerState> = {};
        for (const a of data.answers || []) {
          ansMap[a.question_id] = a;
        }
        setAnswers(ansMap);

        const startedMs = new Date(data.session.started_at).getTime();
        const endMs = startedMs + data.session.duration_minutes * 60 * 1000;
        const remaining = Math.max(0, Math.floor((endMs - Date.now()) / 1000));
        setSecondsLeft(remaining);
      })
      .catch(() => navigate('/'));
  }, [navigate]);

  const handleSubmit = useCallback(async () => {
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/student/submit-quiz', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Submission failed');
        setSubmitting(false);
        return;
      }
      navigate('/submitted', { state: { message: data.message } });
    } catch {
      setError('Network error while submitting.');
      setSubmitting(false);
    }
  }, [navigate]);

  useEffect(() => {
    if (secondsLeft === null) return;
    if (secondsLeft <= 0) {
      handleSubmit();
      return;
    }
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [secondsLeft, handleSubmit]);

  function persistAnswer(questionId: string, next: StudentAnswerState) {
    setSaving(true);
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(async () => {
      try {
        await fetch('/api/student/save-answer', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            questionId,
            selectedAnswer: next.selected_answer ?? null,
            submittedCode: next.submitted_code ?? null,
          }),
        });
      } finally {
        setSaving(false);
      }
    }, 350);
  }

  function updateMcqSingle(questionId: string, option: string) {
    const next: StudentAnswerState = { question_id: questionId, selected_answer: option };
    setAnswers((prev) => ({ ...prev, [questionId]: next }));
    persistAnswer(questionId, next);
  }

  function updateMcqMulti(questionId: string, option: string) {
    const current = answers[questionId]?.selected_answer;
    const arr = Array.isArray(current) ? [...current] : [];
    const idx = arr.indexOf(option);
    if (idx >= 0) arr.splice(idx, 1);
    else arr.push(option);
    const next: StudentAnswerState = { question_id: questionId, selected_answer: arr };
    setAnswers((prev) => ({ ...prev, [questionId]: next }));
    persistAnswer(questionId, next);
  }

  function updateCode(questionId: string, code: string) {
    const next: StudentAnswerState = { question_id: questionId, submitted_code: code };
    setAnswers((prev) => ({ ...prev, [questionId]: next }));
    persistAnswer(questionId, next);
  }

  if (!session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-600">
        <div className="text-sm font-medium">Loading assessment...</div>
      </div>
    );
  }

  if (questions.length === 0) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900">
        <Navbar studentName={session.student_name} />
        <div className="mx-auto mt-16 max-w-md px-4 text-center">
          <div className="gaming-card rounded-2xl p-8">
            <h2 className="text-lg font-bold text-slate-900">No Questions Available</h2>
            <p className="mt-2 text-sm text-slate-500">
              This assessment does not have any questions configured yet.
            </p>
            <button
              onClick={() => navigate('/')}
              className="glow-btn mt-6 rounded-xl px-5 py-2.5 text-sm font-semibold text-white"
            >
              Back to Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  const currentQ = questions[currentIndex];
  const currentAns = answers[currentQ.id];
  const answeredCount = questions.filter((q) => {
    const a = answers[q.id];
    if (!a) return false;
    if (q.question_type === 'mcq_single') return Boolean(a.selected_answer);
    if (q.question_type === 'mcq_multi')
      return Array.isArray(a.selected_answer) && a.selected_answer.length > 0;
    return Boolean(a.submitted_code && a.submitted_code.trim().length > 0);
  }).length;

  const progressPct = Math.round((answeredCount / questions.length) * 100);
  const mins = secondsLeft !== null ? Math.floor(secondsLeft / 60) : 0;
  const secs = secondsLeft !== null ? secondsLeft % 60 : 0;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar studentName={session.student_name} />

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {/* Top Status Bar */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div>
            <h1 className="text-lg font-bold text-slate-900">{quizTitle}</h1>
            <p className="text-xs text-slate-500">
              Question {currentIndex + 1} of {questions.length} •{' '}
              {saving ? 'Saving...' : 'All changes saved'}
            </p>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden w-44 sm:block">
              <div className="mb-1 flex justify-between text-[11px] font-medium text-slate-500">
                <span>Progress</span>
                <span>{progressPct}%</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full bg-indigo-600 transition-all"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            {secondsLeft !== null && (
              <div
                className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-mono font-semibold ${
                  secondsLeft < 300
                    ? 'border-rose-200 bg-rose-50 text-rose-700'
                    : 'border-slate-200 bg-slate-50 text-slate-700'
                }`}
              >
                <Clock className="h-4 w-4" />
                <span>
                  {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
                </span>
              </div>
            )}

            <button
              onClick={() => setShowConfirm(true)}
              className="glow-btn flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white"
            >
              <Send className="h-4 w-4" />
              <span>Submit</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
          {/* Question Navigator */}
          <aside className="gaming-card h-fit rounded-2xl p-4 lg:col-span-1">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Questions
            </h2>
            <div className="grid grid-cols-5 gap-2 lg:grid-cols-4">
              {questions.map((q, idx) => {
                const a = answers[q.id];
                const isAnswered =
                  a &&
                  (Boolean(
                    a.selected_answer &&
                      (!Array.isArray(a.selected_answer) || a.selected_answer.length > 0)
                  ) ||
                    Boolean(a.submitted_code?.trim()));
                const isCurrent = idx === currentIndex;

                return (
                  <button
                    key={q.id}
                    onClick={() => setCurrentIndex(idx)}
                    className={`flex h-10 items-center justify-center rounded-xl text-xs font-bold transition ${
                      isCurrent
                        ? 'bg-slate-900 text-white shadow-sm'
                        : isAnswered
                          ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                          : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Question Content */}
          <section className="gaming-card rounded-2xl p-6 lg:col-span-3">
            <div className="mb-4 flex items-center justify-between">
              <span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold uppercase text-indigo-700">
                {currentQ.question_type.replace('_', ' ')}
              </span>
              <span className="text-xs font-medium text-slate-500">
                {currentQ.marks} {currentQ.marks === 1 ? 'Mark' : 'Marks'}
              </span>
            </div>

            <h2 className="text-xl font-bold text-slate-900">{currentQ.title}</h2>
            {currentQ.description && (
              <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">
                {currentQ.description}
              </p>
            )}

            {currentQ.code_snippet && (
              <pre className="mt-4 overflow-x-auto rounded-xl border border-slate-200 bg-slate-900 p-4 text-xs text-slate-100">
                <code>{currentQ.code_snippet}</code>
              </pre>
            )}

            {currentQ.image_url && (
              <img
                src={currentQ.image_url}
                alt="Question reference"
                className="mt-4 max-h-64 rounded-xl border border-slate-200 object-contain"
              />
            )}

            <div className="mt-6">
              {currentQ.question_type === 'mcq_single' && (
                <div className="space-y-3">
                  {(currentQ.options || []).map((opt) => {
                    const selected = currentAns?.selected_answer === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => updateMcqSingle(currentQ.id, opt)}
                        className={`flex w-full items-center justify-between rounded-xl border px-4 py-3.5 text-left text-sm transition ${
                          selected
                            ? 'border-indigo-500 bg-indigo-50 text-indigo-900 font-semibold'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <span>{opt}</span>
                        {selected && <CheckCircle2 className="h-4 w-4 text-indigo-600" />}
                      </button>
                    );
                  })}
                </div>
              )}

              {currentQ.question_type === 'mcq_multi' && (
                <div className="space-y-3">
                  {(currentQ.options || []).map((opt) => {
                    const arr = Array.isArray(currentAns?.selected_answer)
                      ? currentAns.selected_answer
                      : [];
                    const selected = arr.includes(opt);
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => updateMcqMulti(currentQ.id, opt)}
                        className={`flex w-full items-center justify-between rounded-xl border px-4 py-3.5 text-left text-sm transition ${
                          selected
                            ? 'border-indigo-500 bg-indigo-50 text-indigo-900 font-semibold'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <span>{opt}</span>
                        {selected && <CheckCircle2 className="h-4 w-4 text-indigo-600" />}
                      </button>
                    );
                  })}
                </div>
              )}

              {(currentQ.question_type === 'code' || currentQ.question_type === 'practical') && (
                <div className="space-y-4">
                  <CodeEditorPanel
                    code={currentAns?.submitted_code ?? currentQ.starter_code ?? ''}
                    starterCode={currentQ.starter_code ?? ''}
                    language={currentQ.programming_language || 'html'}
                    onChange={(val) => updateCode(currentQ.id, val)}
                  />
                  {currentQ.criteria && currentQ.criteria.length > 0 && (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Evaluation Criteria
                      </h3>
                      <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-600">
                        {currentQ.criteria.map((c, i) => (
                          <li key={i}>{c}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="mt-8 flex items-center justify-between border-t border-slate-100 pt-5">
              <button
                type="button"
                disabled={currentIndex === 0}
                onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
                Previous
              </button>

              {currentIndex < questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))}
                  className="flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowConfirm(true)}
                  className="glow-btn flex items-center gap-1.5 rounded-xl px-5 py-2 text-sm font-semibold text-white"
                >
                  <Send className="h-4 w-4" />
                  Finish & Submit
                </button>
              )}
            </div>
          </section>
        </div>
      </div>

      {showConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <div className="gaming-card w-full max-w-md rounded-2xl p-6">
            <div className="flex items-center gap-3 text-amber-600">
              <AlertTriangle className="h-6 w-6" />
              <h3 className="text-lg font-bold text-slate-900">Confirm Submission</h3>
            </div>
            <p className="mt-3 text-sm text-slate-600">
              You have answered {answeredCount} of {questions.length} questions. Once submitted,
              you cannot modify your answers or retake this assessment.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setShowConfirm(false)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
              >
                Review Answers
              </button>
              <button
                onClick={handleSubmit}
                disabled={submitting}
                className="glow-btn rounded-xl px-5 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {submitting ? 'Submitting...' : 'Submit Assessment'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

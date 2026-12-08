import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Send,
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
  const [saving, setSaving] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [lastSavedAt, setLastSavedAt] = useState<string>('');
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [tabSwitches, setTabSwitches] = useState(0);
  const [largePastes, setLargePastes] = useState(0);
  const [integrityWarning, setIntegrityWarning] = useState('');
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

  useEffect(() => {
    const onVis = () => {
      if (document.hidden) {
        setTabSwitches((c) => {
          const next = c + 1;
          setIntegrityWarning(
            `Tab switch detected (${next}). Please stay on this assessment page.`
          );
          return next;
        });
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  const handleSubmit = useCallback(async () => {
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/student/submit-quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tabSwitches, largePastes }),
      });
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
  }, [navigate, tabSwitches, largePastes]);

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
    setSaving('saving');
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(async () => {
      try {
        const res = await fetch('/api/student/save-answer', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            questionId,
            selectedAnswer: next.selected_answer ?? null,
            submittedCode: next.submitted_code ?? null,
          }),
        });
        if (res.ok) {
          setSaving('saved');
          setLastSavedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
        } else {
          setSaving('error');
        }
      } catch {
        setSaving('error');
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
      <div className="flex min-h-screen items-center justify-center bg-[#e7e7e7] text-[#5c5c5c]">
        <div className="text-sm font-medium">Loading assessment...</div>
      </div>
    );
  }

  if (questions.length === 0) {
    return (
      <div className="min-h-screen bg-[#e7e7e7] text-[#141414]">
        <Navbar studentName={session.student_name} />
        <div className="mx-auto mt-16 max-w-md px-4 text-center">
          <div className="gaming-card p-8">
            <h2 className="text-lg font-semibold text-[#141414]">No Questions Available</h2>
            <p className="mt-2 text-sm text-[#5c5c5c]">
              This assessment does not have any questions configured yet.
            </p>
            <button
              onClick={async () => {
                await fetch('/api/student/abandon-empty', { method: 'POST' }).catch(() => {});
                navigate('/');
              }}
              className="glow-btn mt-6 px-5 py-2.5 text-sm"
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
  const dashOffset = 188.5 - (188.5 * progressPct) / 100;
  const mins = secondsLeft !== null ? Math.floor(secondsLeft / 60) : 0;
  const secs = secondsLeft !== null ? secondsLeft % 60 : 0;

  return (
    <div className="min-h-screen bg-[#e7e7e7] text-[#141414]">
      <Navbar studentName={session.student_name} />

      <div className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6">
        {/* Clozly .phead */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[#141414] sm:text-3xl">
              {quizTitle}
            </h1>
            <p className="mt-0.5 text-sm text-[#5c5c5c]">
              Question {currentIndex + 1} of {questions.length} ·{' '}
              {saving === 'saving'
                ? 'Saving…'
                : saving === 'error'
                  ? 'Save failed — check connection'
                  : saving === 'saved' && lastSavedAt
                    ? `Saved at ${lastSavedAt}`
                    : 'Ready'}
            </p>
          </div>

          <div className="flex items-center gap-3">
            {secondsLeft !== null && (
              <div
                className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-mono font-semibold ${
                  secondsLeft < 300
                    ? 'bg-[#a8372b]/15 text-[#a8372b]'
                    : 'bg-[#fafafa] text-[#141414] ring-1 ring-[#141414]/10'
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
              className="glow-btn flex h-[42px] items-center gap-2 px-5 text-sm"
            >
              <Send className="h-4 w-4" />
              <span>Submit</span>
            </button>
          </div>
        </div>

        {integrityWarning && (
          <div className="mb-4 rounded-2xl bg-[#f3c95e]/30 px-4 py-3 text-xs font-semibold text-[#7f5700]">
            {integrityWarning}
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-2xl bg-[#a8372b]/10 px-4 py-3 text-sm font-medium text-[#a8372b]">
            {error}
          </div>
        )}

        {/* Clozly /tasks 2-Column Grid */}
        <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
          {/* Left: Question Card */}
          <section className="gaming-card p-6">
            <div className="mb-4 flex items-center justify-between border-b border-[#141414]/10 pb-3">
              <span className="rounded-full bg-[#dff164] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#141414]">
                {currentQ.question_type === 'mcq_single'
                  ? 'Single choice'
                  : currentQ.question_type === 'mcq_multi'
                    ? 'Multiple choice'
                    : currentQ.question_type === 'code'
                      ? 'Code writing'
                      : currentQ.question_type === 'file_upload'
                        ? 'File upload'
                        : 'Practical coding task'}
              </span>
              <span className="text-xs font-semibold text-[#5c5c5c]">
                {currentQ.marks} {currentQ.marks === 1 ? 'Mark' : 'Marks'}
              </span>
            </div>

            <div
              className="select-none"
              onCopy={(e) => e.preventDefault()}
              onContextMenu={(e) => e.preventDefault()}
            >
              <h2 className="text-xl font-semibold text-[#141414]">{currentQ.title}</h2>
              {currentQ.description && (
                <p className="mt-2 whitespace-pre-wrap text-sm text-[#333333]">
                  {currentQ.description}
                </p>
              )}
            </div>

            {currentQ.code_snippet && (
              <pre className="mt-4 overflow-x-auto rounded-2xl bg-[#0e0e0f] p-4 text-xs text-[#f3f3f1]">
                <code>{currentQ.code_snippet}</code>
              </pre>
            )}

            {currentQ.image_url && (
              <img
                src={currentQ.image_url}
                alt="Question reference"
                className="mt-4 max-h-64 rounded-2xl border border-[#141414]/10 object-contain"
              />
            )}

            {/* Clozly Checklist-style Options */}
            <div
              className="mt-6 select-none"
              onCopy={(e) => {
                if (currentQ.question_type.startsWith('mcq')) e.preventDefault();
              }}
              onContextMenu={(e) => {
                if (currentQ.question_type.startsWith('mcq')) e.preventDefault();
              }}
              onPaste={(e) => {
                const pasted = e.clipboardData?.getData('text') || '';
                if (pasted.length > 40) {
                  setLargePastes((c) => c + 1);
                }
              }}
            >
              {currentQ.question_type === 'mcq_single' && (
                <div className="divide-y divide-[#141414]/10 rounded-2xl border border-[#141414]/10 bg-white">
                  {(currentQ.options || []).map((opt) => {
                    const selected = currentAns?.selected_answer === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => updateMcqSingle(currentQ.id, opt)}
                        className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left text-sm transition hover:bg-[#fafafa]"
                      >
                        <span
                          className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-[7px] border transition ${
                            selected
                              ? 'border-[#141414] bg-[#dff164] text-[#141414]'
                              : 'border-[#141414]/25 bg-white'
                          }`}
                        >
                          {selected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                        </span>
                        <span className={selected ? 'font-semibold text-[#141414]' : 'text-[#333333]'}>
                          {opt}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {currentQ.question_type === 'mcq_multi' && (
                <div className="divide-y divide-[#141414]/10 rounded-2xl border border-[#141414]/10 bg-white">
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
                        className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left text-sm transition hover:bg-[#fafafa]"
                      >
                        <span
                          className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-[7px] border transition ${
                            selected
                              ? 'border-[#141414] bg-[#dff164] text-[#141414]'
                              : 'border-[#141414]/25 bg-white'
                          }`}
                        >
                          {selected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                        </span>
                        <span className={selected ? 'font-semibold text-[#141414]' : 'text-[#333333]'}>
                          {opt}
                        </span>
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
                    <div className="rounded-2xl bg-[#f1f1f1] p-4">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-[#5c5c5c]">
                        Evaluation Criteria
                      </h3>
                      <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-[#333333]">
                        {currentQ.criteria.map((c, i) => (
                          <li key={i}>{c}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {currentQ.question_type === 'file_upload' && (
                <div className="rounded-2xl border border-dashed border-[#141414]/25 bg-white p-6 text-center">
                  <p className="text-sm font-semibold text-[#141414]">
                    Upload your project or solution file
                  </p>
                  <p className="mt-1 text-xs text-[#5c5c5c]">
                    Supported formats: .zip, .html, .css, .js, .jsx, .pdf, .png, .jpg (Max 2 MB)
                  </p>
                  <label className="glow-btn mt-4 inline-block cursor-pointer px-5 py-2.5 text-xs">
                    Choose File
                    <input
                      type="file"
                      accept=".zip,.html,.css,.js,.jsx,.pdf,.png,.jpg,.jpeg"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        if (file.size > 2 * 1024 * 1024) {
                          setError('File size must be 2 MB or less.');
                          return;
                        }
                        setError('');
                        const reader = new FileReader();
                        reader.onload = () => {
                          const payload = JSON.stringify({
                            name: file.name,
                            size: file.size,
                            type: file.type,
                            dataUrl: reader.result,
                          });
                          updateCode(currentQ.id, payload);
                        };
                        reader.readAsDataURL(file);
                      }}
                    />
                  </label>
                  {currentAns?.submitted_code && (
                    <div className="mt-4 rounded-xl bg-[#dff164]/40 px-4 py-2 text-xs font-semibold text-[#141414]">
                      Uploaded:{' '}
                      {(() => {
                        try {
                          return JSON.parse(currentAns.submitted_code).name;
                        } catch {
                          return 'File attached';
                        }
                      })()}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="mt-8 flex items-center justify-between border-t border-[#141414]/10 pt-5">
              <button
                type="button"
                disabled={currentIndex === 0}
                onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                className="flex items-center gap-1.5 rounded-full border border-[#141414]/15 bg-white px-5 py-2 text-sm font-semibold text-[#141414] transition hover:bg-[#f1f1f1] disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
                Previous
              </button>

              {currentIndex < questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))}
                  className="glow-btn flex items-center gap-1.5 px-5 py-2 text-sm"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowConfirm(true)}
                  className="glow-btn flex items-center gap-1.5 px-5 py-2 text-sm"
                >
                  <Send className="h-4 w-4" />
                  Finish & Submit
                </button>
              )}
            </div>
          </section>

          {/* Right Sticky 340px Sidebar (Progress Donut + Question Navigator) */}
          <aside className="space-y-4 xl:sticky xl:top-6">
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
                  {answeredCount}/{questions.length}
                </text>
              </svg>
              <div>
                <h3 className="text-[17px] font-semibold text-[#141414]">Progress</h3>
                <p className="text-xs text-[#5c5c5c]">
                  {questions.length - answeredCount} remaining · {progressPct}% done
                </p>
              </div>
            </div>

            <div className="gaming-card p-5">
              <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-[#5c5c5c]">
                Question Navigator
              </h3>
              <div className="grid grid-cols-5 gap-2">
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
                          ? 'bg-[#141414] text-[#f6f6f3]'
                          : isAnswered
                            ? 'bg-[#dff164] text-[#141414]'
                            : 'bg-[#f1f1f1] text-[#5c5c5c] hover:bg-[#e7e7e7]'
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>
        </div>
      </div>

      {showConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <div className="gaming-card w-full max-w-md p-6">
            <div className="flex items-center gap-3 text-[#7f5700]">
              <AlertTriangle className="h-6 w-6" />
              <h3 className="text-lg font-semibold text-[#141414]">Confirm Submission</h3>
            </div>
            <p className="mt-3 text-sm text-[#5c5c5c]">
              You have answered {answeredCount} of {questions.length} questions. Once submitted,
              you cannot modify your answers or retake this assessment.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setShowConfirm(false)}
                className="rounded-full border border-[#141414]/15 bg-white px-4 py-2 text-sm font-medium text-[#141414] hover:bg-[#f1f1f1]"
              >
                Review Answers
              </button>
              <button
                onClick={handleSubmit}
                disabled={submitting}
                className="glow-btn px-5 py-2 text-sm disabled:opacity-50"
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

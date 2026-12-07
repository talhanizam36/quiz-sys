import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import {
  BarChart3,
  BookOpen,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Plus,
  Search,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { Navbar } from '../components/Navbar';
import { SandboxedPreview } from '../components/SandboxedPreview';
import type { AdminQuestion, AdminQuiz, QuestionType, QuizDifficulty, QuizStatus } from '../types/quiz';

interface DashboardStats {
  totalQuizzes: number;
  totalStudents: number;
  totalAttempts: number;
  completedAttempts: number;
  pendingReviews: number;
  averageScore: number;
}

export function AdminDashboardPage() {
  const navigate = useNavigate();
  const [token, setToken] = useState<string>('');
  const [tab, setTab] = useState<'overview' | 'quizzes' | 'results'>('overview');
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recentSubmissions, setRecentSubmissions] = useState<any[]>([]);
  const [quizzes, setQuizzes] = useState<AdminQuiz[]>([]);
  const [results, setResults] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState('');

  const [showQuizModal, setShowQuizModal] = useState(false);
  const [quizForm, setQuizForm] = useState({
    id: '',
    title: '',
    description: '',
    category: 'HTML & CSS',
    difficulty: 'Intermediate' as QuizDifficulty,
    duration_minutes: 30,
    passing_percentage: 60,
    status: 'draft' as QuizStatus,
  });

  const [activeQuizForQuestions, setActiveQuizForQuestions] = useState<AdminQuiz | null>(null);
  const [quizQuestions, setQuizQuestions] = useState<AdminQuestion[]>([]);
  const [qForm, setQForm] = useState({
    question_type: 'mcq_single' as QuestionType,
    title: '',
    description: '',
    optionsText: 'Option A\nOption B\nOption C\nOption D',
    correctAnswerText: 'Option A',
    starter_code: '',
    programming_language: 'html',
    marks: 2,
    explanation: '',
  });
  const [importPreview, setImportPreview] = useState<any[]>([]);
  const [importErrors, setImportErrors] = useState<string[]>([]);

  const [reviewDetail, setReviewDetail] = useState<{
    result: any;
    questions: AdminQuestion[];
    answers: any[];
  } | null>(null);
  const [markOverrides, setMarkOverrides] = useState<Record<string, number>>({});

  const authHeaders = useCallback(
    () => ({
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    }),
    [token]
  );

  const loadAll = useCallback(
    async (accessToken: string) => {
      const headers = { Authorization: `Bearer ${accessToken}` };
      const [dashRes, quizRes, resRes] = await Promise.all([
        fetch('/api/admin/dashboard', { headers }),
        fetch('/api/admin/quizzes', { headers }),
        fetch('/api/admin/results', { headers }),
      ]);
      if (dashRes.status === 401 || dashRes.status === 403) {
        navigate('/admin/login');
        return;
      }
      if (dashRes.ok) {
        const d = await dashRes.json();
        setStats(d.stats);
        setRecentSubmissions(d.recentSubmissions || []);
      }
      if (quizRes.ok) {
        const q = await quizRes.json();
        setQuizzes(q.quizzes || []);
      }
      if (resRes.ok) {
        const r = await resRes.json();
        setResults(r.results || []);
      }
    },
    [navigate]
  );

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) {
        navigate('/admin/login');
        return;
      }
      setToken(data.session.access_token);
      loadAll(data.session.access_token);
    });
  }, [navigate, loadAll]);

  async function handleLogout() {
    await supabase.auth.signOut();
    navigate('/admin/login');
  }

  async function handleSaveQuiz(e: React.FormEvent) {
    e.preventDefault();
    const isEdit = Boolean(quizForm.id);
    const url = isEdit ? `/api/admin/quizzes/${quizForm.id}` : '/api/admin/quizzes';
    const method = isEdit ? 'PUT' : 'POST';
    const payload = {
      title: quizForm.title,
      description: quizForm.description,
      category: quizForm.category,
      difficulty: quizForm.difficulty,
      duration_minutes: Number(quizForm.duration_minutes),
      passing_percentage: Number(quizForm.passing_percentage),
      status: quizForm.status,
    };

    const res = await fetch(url, {
      method,
      headers: authHeaders(),
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      setShowQuizModal(false);
      loadAll(token);
    }
  }

  async function handleDeleteQuiz(id: string) {
    if (!confirm('Delete this quiz and all its questions?')) return;
    const res = await fetch(`/api/admin/quizzes/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (res.ok) loadAll(token);
  }

  async function openQuestionBuilder(quiz: AdminQuiz) {
    setActiveQuizForQuestions(quiz);
    setImportPreview([]);
    setImportErrors([]);
    const res = await fetch(`/api/admin/quizzes/${quiz.id}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const data = await res.json();
      setQuizQuestions(data.questions || []);
    }
  }

  async function handleAddQuestion(e: React.FormEvent) {
    e.preventDefault();
    if (!activeQuizForQuestions) return;
    const options = qForm.optionsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    let correct_answer: unknown = null;
    if (qForm.question_type === 'mcq_single') {
      correct_answer = qForm.correctAnswerText.trim();
    } else if (qForm.question_type === 'mcq_multi') {
      correct_answer = qForm.correctAnswerText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    }

    const res = await fetch('/api/admin/questions', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        quiz_id: activeQuizForQuestions.id,
        question_type: qForm.question_type,
        title: qForm.title,
        description: qForm.description,
        options: qForm.question_type.startsWith('mcq') ? options : [],
        correct_answer,
        starter_code: qForm.starter_code,
        programming_language: qForm.programming_language,
        marks: Number(qForm.marks),
        explanation: qForm.explanation,
        display_order: quizQuestions.length + 1,
      }),
    });
    if (res.ok) {
      setQForm({ ...qForm, title: '', description: '' });
      openQuestionBuilder(activeQuizForQuestions);
    }
  }

  async function handleDeleteQuestion(id: string) {
    const res = await fetch(`/api/admin/questions?id=${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (res.ok && activeQuizForQuestions) {
      openQuestionBuilder(activeQuizForQuestions);
    }
  }

  function downloadSampleCsv() {
    const csv = [
      'question_type,title,description,options,correct_answer,starter_code,programming_language,marks,difficulty,explanation',
      'mcq_single,"What does CSS stand for?","Select the full form.","Cascading Style Sheets|Creative Style System|Computer Style Sheets|Colorful Style Sheets","Cascading Style Sheets","",css,2,Beginner,"CSS stands for Cascading Style Sheets."',
      'practical,"Build a Hero Banner","Create a responsive hero section with heading and CTA button.","","","<section class=\\"hero\\"><h1>Welcome</h1></section>",html,10,Intermediate,"Check layout and semantics."',
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'question_import_template.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleFileImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportErrors([]);
    setImportPreview([]);

    const processRows = (rows: any[]) => {
      const valid: any[] = [];
      const errs: string[] = [];
      rows.forEach((row, idx) => {
        const type = String(row.question_type || '').trim();
        const title = String(row.title || '').trim();
        if (!['mcq_single', 'mcq_multi', 'code', 'practical'].includes(type)) {
          errs.push(`Row ${idx + 2}: Invalid question_type "${type}"`);
          return;
        }
        if (!title) {
          errs.push(`Row ${idx + 2}: Missing title`);
          return;
        }
        const options = row.options
          ? String(row.options)
              .split('|')
              .map((s) => s.trim())
              .filter(Boolean)
          : [];
        const correct =
          type === 'mcq_multi'
            ? String(row.correct_answer || '')
                .split('|')
                .map((s) => s.trim())
                .filter(Boolean)
            : row.correct_answer || null;

        valid.push({
          question_type: type,
          title,
          description: String(row.description || ''),
          options,
          correct_answer: correct,
          starter_code: String(row.starter_code || ''),
          programming_language: String(row.programming_language || 'html'),
          marks: Number(row.marks) || 1,
          difficulty: ['Beginner', 'Intermediate', 'Advanced'].includes(row.difficulty)
            ? row.difficulty
            : 'Intermediate',
          explanation: String(row.explanation || ''),
        });
      });
      setImportErrors(errs);
      setImportPreview(valid);
    };

    if (file.name.endsWith('.csv')) {
      Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete: (res) => processRows(res.data as any[]),
      });
    } else {
      const reader = new FileReader();
      reader.onload = (evt) => {
        const wb = XLSX.read(evt.target?.result, { type: 'binary' });
        const sheet = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json(sheet);
        processRows(rows as any[]);
      };
      reader.readAsBinaryString(file);
    }
  }

  async function confirmImport() {
    if (!activeQuizForQuestions || importPreview.length === 0) return;
    const res = await fetch('/api/admin/questions/import', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        quizId: activeQuizForQuestions.id,
        questions: importPreview,
      }),
    });
    if (res.ok) {
      setImportPreview([]);
      openQuestionBuilder(activeQuizForQuestions);
    }
  }

  async function openReviewModal(resultId: string) {
    const res = await fetch(`/api/admin/results/${resultId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const data = await res.json();
      setReviewDetail(data);
      const initial: Record<string, number> = {};
      for (const a of data.answers || []) {
        initial[a.question_id] = Number(a.marks_awarded) || 0;
      }
      setMarkOverrides(initial);
    }
  }

  async function saveReview() {
    if (!reviewDetail) return;
    const adjustments = Object.entries(markOverrides).map(([questionId, marksAwarded]) => ({
      questionId,
      marksAwarded: Number(marksAwarded) || 0,
    }));
    const res = await fetch(`/api/admin/results/${reviewDetail.result.id}/review`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ adjustments }),
    });
    if (res.ok) {
      setReviewDetail(null);
      loadAll(token);
    }
  }

  async function handleExport(format: 'csv' | 'xlsx') {
    const res = await fetch('/api/admin/export', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return;
    const { rows } = await res.json();
    const ws = XLSX.utils.json_to_sheet(rows || []);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Results');
    if (format === 'csv') {
      XLSX.writeFile(wb, 'student_assessment_results.csv', { bookType: 'csv' });
    } else {
      XLSX.writeFile(wb, 'student_assessment_results.xlsx');
    }
  }

  const filteredResults = results.filter((r) => {
    const q = searchTerm.toLowerCase();
    return (
      r.quiz_sessions?.student_name?.toLowerCase().includes(q) ||
      r.quiz_sessions?.normalized_email?.toLowerCase().includes(q) ||
      r.quiz_sessions?.quizzes?.title?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar isAdmin onLogout={handleLogout} />

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
              Instructor Command Center
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Manage assessments, review practical code submissions, and export grades.
            </p>
          </div>

          <div className="flex gap-1.5 rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
            {[
              { id: 'overview', label: 'Overview', icon: BarChart3 },
              { id: 'quizzes', label: 'Quizzes', icon: BookOpen },
              { id: 'results', label: 'Results & Review', icon: Users },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id as any)}
                  className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
                    tab === item.id
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {tab === 'overview' && stats && (
          <div className="space-y-8">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
              {[
                { label: 'Total Quizzes', value: stats.totalQuizzes },
                { label: 'Students', value: stats.totalStudents },
                { label: 'Attempts', value: stats.totalAttempts },
                { label: 'Completed', value: stats.completedAttempts },
                { label: 'Pending Review', value: stats.pendingReviews },
                { label: 'Avg Score', value: `${stats.averageScore}%` },
              ].map((s) => (
                <div key={s.label} className="gaming-card rounded-2xl p-5">
                  <div className="text-xs font-medium text-slate-500">{s.label}</div>
                  <div className="mt-2 text-2xl font-bold text-slate-900">{s.value}</div>
                </div>
              ))}
            </div>

            <div className="gaming-card rounded-2xl p-6">
              <h2 className="mb-4 text-lg font-bold text-slate-900">Recent Submissions</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="py-3">Student</th>
                      <th className="py-3">Email</th>
                      <th className="py-3">Quiz</th>
                      <th className="py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {recentSubmissions.map((s) => (
                      <tr key={s.id}>
                        <td className="py-3 font-medium text-slate-900">{s.student_name}</td>
                        <td className="py-3 text-slate-500">{s.normalized_email}</td>
                        <td className="py-3 text-slate-700">{s.quizzes?.title}</td>
                        <td className="py-3">
                          <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                            {s.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {tab === 'quizzes' && (
          <div className="space-y-6">
            <div className="flex justify-end">
              <button
                onClick={() => {
                  setQuizForm({
                    id: '',
                    title: '',
                    description: '',
                    category: 'HTML & CSS',
                    difficulty: 'Intermediate',
                    duration_minutes: 30,
                    passing_percentage: 60,
                    status: 'draft',
                  });
                  setShowQuizModal(true);
                }}
                className="glow-btn flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white"
              >
                <Plus className="h-4 w-4" />
                Create Quiz
              </button>
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {quizzes.map((q) => (
                <div key={q.id} className="gaming-card flex flex-col justify-between rounded-2xl p-6">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
                        {q.category}
                      </span>
                      <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium uppercase text-slate-600">
                        {q.status}
                      </span>
                    </div>
                    <h3 className="mt-4 text-lg font-bold text-slate-900">{q.title}</h3>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-500">{q.description}</p>
                    <p className="mt-3 text-xs font-medium text-slate-600">
                      {q.duration_minutes} mins • {q.difficulty}
                    </p>
                  </div>

                  <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                    <button
                      onClick={() => openQuestionBuilder(q)}
                      className="flex-1 rounded-lg bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                    >
                      Questions & Import
                    </button>
                    <button
                      onClick={() => {
                        setQuizForm({
                          id: q.id,
                          title: q.title,
                          description: q.description,
                          category: q.category,
                          difficulty: q.difficulty,
                          duration_minutes: q.duration_minutes,
                          passing_percentage: q.passing_percentage,
                          status: q.status,
                        });
                        setShowQuizModal(true);
                      }}
                      className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDeleteQuiz(q.id)}
                      className="rounded-lg border border-rose-200 px-2.5 py-2 text-xs text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'results' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="relative w-full max-w-sm">
                <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search student name, email, or quiz..."
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => handleExport('csv')}
                  className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
                >
                  <Download className="h-4 w-4 text-indigo-600" />
                  Export CSV
                </button>
                <button
                  onClick={() => handleExport('xlsx')}
                  className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
                >
                  <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                  Export Excel
                </button>
              </div>
            </div>

            <div className="gaming-card overflow-x-auto rounded-2xl p-6">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-3">Student</th>
                    <th className="py-3">Quiz</th>
                    <th className="py-3">Score</th>
                    <th className="py-3">Status</th>
                    <th className="py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredResults.map((r) => (
                    <tr key={r.id}>
                      <td className="py-3.5">
                        <div className="font-medium text-slate-900">{r.quiz_sessions?.student_name}</div>
                        <div className="text-xs text-slate-500">{r.quiz_sessions?.normalized_email}</div>
                      </td>
                      <td className="py-3.5 text-slate-700">{r.quiz_sessions?.quizzes?.title}</td>
                      <td className="py-3.5 font-mono font-semibold text-indigo-700">
                        {r.obtained_marks} / {r.total_marks} ({r.percentage}%)
                      </td>
                      <td className="py-3.5">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            r.evaluation_status === 'pending_review'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {r.evaluation_status}
                        </span>
                      </td>
                      <td className="py-3.5 text-right">
                        <button
                          onClick={() => openReviewModal(r.id)}
                          className="rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                        >
                          Review
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Create/Edit Quiz Modal */}
      {showQuizModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSaveQuiz}
            className="gaming-card w-full max-w-lg space-y-4 rounded-2xl p-6"
          >
            <h2 className="text-xl font-bold text-slate-900">
              {quizForm.id ? 'Edit Quiz' : 'Create New Quiz'}
            </h2>
            <input
              required
              value={quizForm.title}
              onChange={(e) => setQuizForm({ ...quizForm, title: e.target.value })}
              placeholder="Quiz Title"
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900"
            />
            <textarea
              value={quizForm.description}
              onChange={(e) => setQuizForm({ ...quizForm, description: e.target.value })}
              placeholder="Description"
              rows={2}
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                value={quizForm.category}
                onChange={(e) => setQuizForm({ ...quizForm, category: e.target.value })}
                placeholder="Category"
                className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900"
              />
              <select
                value={quizForm.difficulty}
                onChange={(e) =>
                  setQuizForm({ ...quizForm, difficulty: e.target.value as QuizDifficulty })
                }
                className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900"
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
              <input
                type="number"
                min={1}
                value={quizForm.duration_minutes}
                onChange={(e) =>
                  setQuizForm({ ...quizForm, duration_minutes: Number(e.target.value) })
                }
                placeholder="Duration (mins)"
                className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900"
              />
              <select
                value={quizForm.status}
                onChange={(e) => setQuizForm({ ...quizForm, status: e.target.value as QuizStatus })}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900"
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="scheduled">Scheduled</option>
                <option value="closed">Closed</option>
                <option value="archived">Archived</option>
              </select>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowQuizModal(false)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm text-slate-700"
              >
                Cancel
              </button>
              <button type="submit" className="glow-btn rounded-xl px-5 py-2 text-sm font-semibold text-white">
                Save Quiz
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Question Builder & Import Modal */}
      {activeQuizForQuestions && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/40 p-4 backdrop-blur-sm">
          <div className="gaming-card mx-auto my-8 max-w-4xl rounded-2xl p-6">
            <div className="mb-6 flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  Questions: {activeQuizForQuestions.title}
                </h2>
                <p className="text-xs text-slate-500">{quizQuestions.length} questions configured</p>
              </div>
              <button
                onClick={() => setActiveQuizForQuestions(null)}
                className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
            </div>

            {/* Bulk CSV/Excel Import */}
            <div className="mb-6 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-sm font-semibold text-slate-900">Bulk Import (CSV / Excel)</div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={downloadSampleCsv}
                    className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <Download className="h-3.5 w-3.5 text-indigo-600" />
                    Sample CSV
                  </button>
                  <label className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100">
                    <Upload className="h-3.5 w-3.5" />
                    Upload File
                    <input
                      type="file"
                      accept=".csv,.xlsx,.xls"
                      onChange={handleFileImport}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
              {importErrors.length > 0 && (
                <div className="mt-3 rounded-lg bg-rose-50 p-3 text-xs text-rose-700">
                  {importErrors.map((err, i) => (
                    <div key={i}>{err}</div>
                  ))}
                </div>
              )}
              {importPreview.length > 0 && (
                <div className="mt-3 flex items-center justify-between rounded-lg bg-emerald-50 p-3 text-xs text-emerald-700">
                  <span>{importPreview.length} valid questions ready to import.</span>
                  <button
                    onClick={confirmImport}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white"
                  >
                    Confirm Import
                  </button>
                </div>
              )}
            </div>

            {/* Manual Question Form */}
            <form onSubmit={handleAddQuestion} className="mb-6 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="text-sm font-semibold text-slate-900">Add Question Manually</div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <select
                  value={qForm.question_type}
                  onChange={(e) => setQForm({ ...qForm, question_type: e.target.value as QuestionType })}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                >
                  <option value="mcq_single">MCQ (Single)</option>
                  <option value="mcq_multi">MCQ (Multi-Select)</option>
                  <option value="code">Code Writing</option>
                  <option value="practical">Practical Task</option>
                </select>
                <input
                  type="number"
                  min={1}
                  value={qForm.marks}
                  onChange={(e) => setQForm({ ...qForm, marks: Number(e.target.value) })}
                  placeholder="Marks"
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                />
                <input
                  value={qForm.programming_language}
                  onChange={(e) => setQForm({ ...qForm, programming_language: e.target.value })}
                  placeholder="Language (html/css/javascript)"
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                />
              </div>
              <input
                required
                value={qForm.title}
                onChange={(e) => setQForm({ ...qForm, title: e.target.value })}
                placeholder="Question Title"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
              />
              <textarea
                value={qForm.description}
                onChange={(e) => setQForm({ ...qForm, description: e.target.value })}
                placeholder="Question Description / Instructions"
                rows={2}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
              />
              {qForm.question_type.startsWith('mcq') ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <textarea
                    value={qForm.optionsText}
                    onChange={(e) => setQForm({ ...qForm, optionsText: e.target.value })}
                    placeholder="Options (one per line)"
                    rows={3}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                  />
                  <input
                    value={qForm.correctAnswerText}
                    onChange={(e) => setQForm({ ...qForm, correctAnswerText: e.target.value })}
                    placeholder="Correct Answer (comma-separated for multi)"
                    className="h-fit rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                  />
                </div>
              ) : (
                <textarea
                  value={qForm.starter_code}
                  onChange={(e) => setQForm({ ...qForm, starter_code: e.target.value })}
                  placeholder="Starter Code"
                  rows={3}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900"
                />
              )}
              <button type="submit" className="glow-btn rounded-lg px-4 py-2 text-xs font-semibold text-white">
                Add Question
              </button>
            </form>

            {/* Existing Questions */}
            <div className="space-y-2">
              {quizQuestions.map((q, idx) => (
                <div
                  key={q.id}
                  className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3"
                >
                  <div>
                    <span className="mr-2 text-xs font-bold text-indigo-600">#{idx + 1}</span>
                    <span className="text-sm font-medium text-slate-900">{q.title}</span>
                    <span className="ml-2 rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                      {q.question_type} • {q.marks}m
                    </span>
                  </div>
                  <button
                    onClick={() => handleDeleteQuestion(q.id)}
                    className="text-rose-500 hover:text-rose-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Submission Review Modal */}
      {reviewDetail && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/40 p-4 backdrop-blur-sm">
          <div className="gaming-card mx-auto my-8 max-w-4xl rounded-2xl p-6">
            <div className="mb-6 flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  Submission Review: {reviewDetail.result.quiz_sessions?.student_name}
                </h2>
                <p className="text-xs text-slate-500">
                  {reviewDetail.result.quiz_sessions?.normalized_email} •{' '}
                  {reviewDetail.result.quiz_sessions?.quizzes?.title}
                </p>
              </div>
              <button
                onClick={() => setReviewDetail(null)}
                className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700"
              >
                Close
              </button>
            </div>

            <div className="space-y-5">
              {reviewDetail.questions.map((q, idx) => {
                const ans = reviewDetail.answers.find((a) => a.question_id === q.id);
                return (
                  <div key={q.id} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <div className="flex items-center justify-between">
                      <div className="text-sm font-bold text-slate-900">
                        #{idx + 1} {q.title}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-slate-500">Marks (max {q.marks}):</span>
                        <input
                          type="number"
                          min={0}
                          max={q.marks}
                          step={0.5}
                          value={markOverrides[q.id] ?? 0}
                          onChange={(e) =>
                            setMarkOverrides({
                              ...markOverrides,
                              [q.id]: Number(e.target.value),
                            })
                          }
                          className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900"
                        />
                      </div>
                    </div>

                    {q.question_type.startsWith('mcq') ? (
                      <div className="mt-2 text-xs text-slate-700">
                        <div>
                          Student Answer:{' '}
                          <span className="font-semibold text-indigo-700">
                            {JSON.stringify(ans?.selected_answer ?? 'No answer')}
                          </span>
                        </div>
                        <div>
                          Correct Answer:{' '}
                          <span className="font-semibold text-emerald-700">
                            {JSON.stringify(q.correct_answer)}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-3 space-y-3">
                        <pre className="overflow-x-auto rounded-lg border border-slate-200 bg-slate-900 p-3 text-xs text-slate-100">
                          <code>{ans?.submitted_code || '// No code submitted'}</code>
                        </pre>
                        {ans?.submitted_code && (
                          <SandboxedPreview
                            code={ans.submitted_code}
                            language={q.programming_language || 'html'}
                            title="Student Submission Preview"
                          />
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-6 flex justify-end gap-3 border-t border-slate-200 pt-4">
              <button
                onClick={() => setReviewDetail(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm text-slate-700"
              >
                Cancel
              </button>
              <button
                onClick={saveReview}
                className="glow-btn flex items-center gap-2 rounded-xl px-5 py-2 text-sm font-semibold text-white"
              >
                <CheckCircle2 className="h-4 w-4" />
                Save Review & Finalize
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import {
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Code2,
  Copy,
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  Globe,
  LogOut,
  Plus,
  Search,
  Settings,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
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
  const [tab, setTab] = useState<'overview' | 'quizzes' | 'results' | 'students' | 'settings'>(() => {
    const saved = sessionStorage.getItem('dq_admin_tab');
    if (saved === 'quizzes' || saved === 'results' || saved === 'students' || saved === 'settings') {
      return saved;
    }
    return 'overview';
  });

  useEffect(() => {
    sessionStorage.setItem('dq_admin_tab', tab);
  }, [tab]);
  const [settingsForm, setSettingsForm] = useState({
    student_access_password: '',
    gemini_api_key: '',
    groq_api_key: '',
    smtp_host: 'smtp.hostinger.com',
    smtp_port: '465',
    smtp_user: '',
    smtp_pass: '',
    enable_email_otp: 'false',
    email_subject: 'Your {{quiz_title}} Assessment Result',
    email_body:
      'Hi {{student_name}},\n\nYour assessment "{{quiz_title}}" has been reviewed.\n\nScore: {{obtained_marks}} / {{total_marks}} ({{percentage}}%)\nResult: {{result}}\n\nInstructor Notes:\n{{feedback}}\n\nBest regards,\nDevQuest.arena',
  });
  const [settingsConfigured, setSettingsConfigured] = useState<Record<string, boolean>>({});
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSavedMsg, setSettingsSavedMsg] = useState('');
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recentSubmissions, setRecentSubmissions] = useState<any[]>([]);
  const [quizzes, setQuizzes] = useState<AdminQuiz[]>([]);
  const [results, setResults] = useState<any[]>([]);
  const [sessions, setSessions] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [quizFilter, setQuizFilter] = useState<string>('all');
  const [savingQuiz, setSavingQuiz] = useState(false);
  const [actionError, setActionError] = useState('');

  function toLocalInputValue(iso: string | null) {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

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
    start_at: '',
    end_at: '',
    randomize_questions: false,
    randomize_options: false,
  });

  const [activeQuizForQuestions, setActiveQuizForQuestions] = useState<AdminQuiz | null>(null);
  const [previewQuizData, setPreviewQuizData] = useState<{
    quiz: AdminQuiz;
    questions: AdminQuestion[];
  } | null>(null);
  const [quizQuestions, setQuizQuestions] = useState<AdminQuestion[]>([]);
  const [editingQuestionId, setEditingQuestionId] = useState<string>('');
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

  const [loadingReview, setLoadingReview] = useState(false);
  const [savingReview, setSavingReview] = useState(false);
  const [savingQuestion, setSavingQuestion] = useState(false);
  const [importingQuestions, setImportingQuestions] = useState(false);
  const [recheckingAi, setRecheckingAi] = useState(false);
  const [unlockObjectiveMarks, setUnlockObjectiveMarks] = useState(false);
  const [reviewDetail, setReviewDetail] = useState<{
    result: any;
    questions: AdminQuestion[];
    answers: any[];
  } | null>(null);
  const [markOverrides, setMarkOverrides] = useState<Record<string, number>>({});
  const [feedbackOverrides, setFeedbackOverrides] = useState<Record<string, string>>({});
  const [selectedResultIds, setSelectedResultIds] = useState<string[]>([]);
  const [questionAnalytics, setQuestionAnalytics] = useState<
    Array<{ id: string; title: string; question_type: string; marks: number; attempts: number; accuracy_pct: number }>
  >([]);
  const [emailPreviewModal, setEmailPreviewModal] = useState<{
    resultId: string;
    to: string;
    subject: string;
    body: string;
  } | null>(null);
  const [sendingEmail, setSendingEmail] = useState(false);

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
      const [dashRes, quizRes, resRes, stuRes, setRes] = await Promise.all([
        fetch('/api/admin/dashboard', { headers }),
        fetch('/api/admin/quizzes', { headers }),
        fetch('/api/admin/results', { headers }),
        fetch('/api/admin/students', { headers }),
        fetch('/api/admin/settings', { headers }),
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
      if (stuRes.ok) {
        const s = await stuRes.json();
        setSessions(s.sessions || []);
      }
      if (setRes.ok) {
        const st = await setRes.json();
        setSettingsForm((prev) => ({
          ...prev,
          smtp_host: st.settings?.smtp_host || 'smtp.hostinger.com',
          smtp_port: st.settings?.smtp_port || '465',
          smtp_user: st.settings?.smtp_user || '',
          enable_email_otp: st.settings?.enable_email_otp || 'false',
          email_subject: st.settings?.email_subject || prev.email_subject,
          email_body: st.settings?.email_body || prev.email_body,
        }));
        setSettingsConfigured(st.configured || {});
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

  function openEmailPreview(r: any) {
    const session = r.quiz_sessions;
    const passMark = Number(session?.quizzes?.passing_percentage ?? 60);
    const passed = Number(r.percentage) >= passMark;
    const vars: Record<string, string> = {
      student_name: session?.student_name || 'Student',
      quiz_title: session?.quizzes?.title || 'Assessment',
      obtained_marks: String(r.obtained_marks),
      total_marks: String(r.total_marks),
      percentage: String(r.percentage),
      result: passed ? 'Pass' : 'Fail',
      feedback: '(Included from instructor/AI notes)',
    };
    const render = (tpl: string) =>
      tpl.replace(/\{\{(\w+)\}\}/g, (_, k) => (k in vars ? vars[k] : `{{${k}}}`));

    setEmailPreviewModal({
      resultId: r.id,
      to: session?.normalized_email || '',
      subject: render(settingsForm.email_subject),
      body: render(settingsForm.email_body),
    });
  }

  async function confirmSendScoreEmail() {
    if (!emailPreviewModal || sendingEmail) return;
    setSendingEmail(true);
    setActionError('');
    try {
      const res = await fetch(`/api/admin/results/${emailPreviewModal.resultId}/send-email`, {
        method: 'POST',
        headers: authHeaders(),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok) {
        const sentTo = d.sentTo || emailPreviewModal.to;
        setEmailPreviewModal(null);
        alert(`Score email sent to ${sentTo}!`);
      } else {
        setActionError(d.error || 'Failed to send score email');
        setEmailPreviewModal(null);
      }
    } finally {
      setSendingEmail(false);
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsSavedMsg('');
    setActionError('');
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify(settingsForm),
      });
      if (res.ok) {
        setSettingsSavedMsg('Settings saved successfully.');
        setSettingsForm((prev) => ({
          ...prev,
          student_access_password: '',
          gemini_api_key: '',
          groq_api_key: '',
          smtp_pass: '',
        }));
        loadAll(token);
      } else {
        const d = await res.json().catch(() => ({}));
        setActionError(d.error || 'Failed to save settings (ensure 002_platform_settings.sql is run).');
      }
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    navigate('/admin/login');
  }

  useEffect(() => {
    if (!token || quizFilter === 'all') {
      setQuestionAnalytics([]);
      return;
    }
    fetch(`/api/admin/analytics?quizId=${encodeURIComponent(quizFilter)}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : { questions: [] }))
      .then((d) => setQuestionAnalytics(d.questions || []))
      .catch(() => setQuestionAnalytics([]));
  }, [token, quizFilter]);

  async function handleSaveQuiz(e: React.FormEvent) {
    e.preventDefault();
    if (savingQuiz) return;
    setSavingQuiz(true);
    setActionError('');
    try {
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
        start_at: quizForm.status === 'scheduled' && quizForm.start_at ? new Date(quizForm.start_at).toISOString() : null,
        end_at: quizForm.status === 'scheduled' && quizForm.end_at ? new Date(quizForm.end_at).toISOString() : null,
        randomize_questions: quizForm.randomize_questions,
        randomize_options: quizForm.randomize_options,
      };

      const res = await fetch(url, {
        method,
        headers: authHeaders(),
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setShowQuizModal(false);
        await loadAll(token);
      } else {
        const d = await res.json().catch(() => ({}));
        setActionError(d.error || 'Failed to save quiz');
      }
    } finally {
      setSavingQuiz(false);
    }
  }

  async function handleTogglePublish(q: AdminQuiz) {
    setActionError('');
    const nextStatus: QuizStatus = q.status === 'published' ? 'draft' : 'published';
    const res = await fetch(`/api/admin/quizzes/${q.id}`, {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      loadAll(token);
    } else {
      const d = await res.json().catch(() => ({}));
      setActionError(d.error || 'Failed to update quiz status');
    }
  }

  async function handleDuplicateQuiz(id: string) {
    setActionError('');
    const res = await fetch('/api/admin/quizzes', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ duplicateFromId: id }),
    });
    if (res.ok) loadAll(token);
  }

  async function handleDeleteQuiz(id: string) {
    if (!confirm('Delete this quiz and all its questions?')) return;
    setActionError('');
    const res = await fetch(`/api/admin/quizzes/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (res.ok) {
      loadAll(token);
    } else {
      const d = await res.json().catch(() => ({}));
      setActionError(d.error || 'Failed to delete quiz');
    }
  }

  async function handleVoidAttempt(sessionId: string, studentName: string) {
    if (!confirm(`Void and remove the attempt for "${studentName}"? This will allow them to retake the quiz.`)) {
      return;
    }
    setActionError('');
    const res = await fetch(`/api/admin/students?sessionId=${encodeURIComponent(sessionId)}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (res.ok) {
      loadAll(token);
    } else {
      const d = await res.json().catch(() => ({}));
      setActionError(d.error || 'Failed to void attempt');
    }
  }

  async function openQuizPreview(quiz: AdminQuiz) {
    setLoadingReview(true);
    try {
      const res = await fetch(`/api/admin/quizzes/${quiz.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setPreviewQuizData({ quiz, questions: data.questions || [] });
      }
    } finally {
      setLoadingReview(false);
    }
  }

  async function openQuestionBuilder(quiz: AdminQuiz) {
    setActiveQuizForQuestions(quiz);
    setEditingQuestionId('');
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

  function startEditQuestion(q: AdminQuestion) {
    setEditingQuestionId(q.id);
    setQForm({
      question_type: q.question_type,
      title: q.title,
      description: q.description || '',
      optionsText: Array.isArray(q.options) ? q.options.join('\n') : '',
      correctAnswerText: Array.isArray(q.correct_answer)
        ? q.correct_answer.join(', ')
        : String(q.correct_answer || ''),
      starter_code: q.starter_code || '',
      programming_language: q.programming_language || 'html',
      marks: Number(q.marks) || 1,
      explanation: q.explanation || '',
    });
  }

  async function handleSaveQuestion(e: React.FormEvent) {
    e.preventDefault();
    if (!activeQuizForQuestions || savingQuestion) return;
    setSavingQuestion(true);
    try {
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

      const payload = {
        ...(editingQuestionId ? { id: editingQuestionId } : {}),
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
        display_order: editingQuestionId ? undefined : quizQuestions.length + 1,
      };

      const res = await fetch('/api/admin/questions', {
        method: editingQuestionId ? 'PUT' : 'POST',
        headers: authHeaders(),
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setEditingQuestionId('');
        setQForm({ ...qForm, title: '', description: '', starter_code: '', explanation: '' });
        await openQuestionBuilder(activeQuizForQuestions);
      }
    } finally {
      setSavingQuestion(false);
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
    if (!activeQuizForQuestions || importPreview.length === 0 || importingQuestions) return;
    setImportingQuestions(true);
    try {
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
        await openQuestionBuilder(activeQuizForQuestions);
      }
    } finally {
      setImportingQuestions(false);
    }
  }

  async function openReviewModal(resultOrSessionId: string) {
    setLoadingReview(true);
    try {
      const res = await fetch(`/api/admin/results/${resultOrSessionId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setReviewDetail(data);
        const initial: Record<string, number> = {};
        const initialFb: Record<string, string> = {};
        for (const a of data.answers || []) {
          initial[a.question_id] = Number(a.marks_awarded) || 0;
          if (a.execution_result?.instructor_feedback) {
            initialFb[a.question_id] = String(a.execution_result.instructor_feedback);
          }
        }
        setMarkOverrides(initial);
        setFeedbackOverrides(initialFb);
      } else {
        const d = await res.json().catch(() => ({}));
        setActionError(d.error || 'Failed to load student response');
      }
    } finally {
      setLoadingReview(false);
    }
  }

  async function handleAiRecheck() {
    if (!reviewDetail || recheckingAi) return;
    setRecheckingAi(true);
    setActionError('');
    try {
      const res = await fetch(`/api/admin/results/${reviewDetail.result.id}/recheck`, {
        method: 'POST',
        headers: authHeaders(),
      });
      if (res.ok) {
        const d = await res.json().catch(() => ({}));
        if (Array.isArray(d.aiErrors) && d.aiErrors.length > 0) {
          setActionError(`AI Notice: ${d.aiErrors[0]}`);
        }
        await openReviewModal(reviewDetail.result.id);
        loadAll(token);
      } else {
        const d = await res.json().catch(() => ({}));
        setActionError(d.error || 'AI recheck failed');
      }
    } finally {
      setRecheckingAi(false);
    }
  }

  async function saveReview() {
    if (!reviewDetail || savingReview) return;
    setSavingReview(true);
    try {
      const adjustments = reviewDetail.questions.map((q) => ({
        questionId: q.id,
        marksAwarded: Number(markOverrides[q.id]) || 0,
        feedback: feedbackOverrides[q.id] ?? '',
      }));
      const res = await fetch(`/api/admin/results/${reviewDetail.result.id}/review`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ adjustments }),
      });
      if (res.ok) {
        setReviewDetail(null);
        await loadAll(token);
      }
    } finally {
      setSavingReview(false);
    }
  }

  async function handleExport(format: 'csv' | 'xlsx' | 'pdf') {
    const targetList =
      selectedResultIds.length > 0
        ? filteredResults.filter((r) => selectedResultIds.includes(r.id))
        : filteredResults;

    const rows = targetList.map((r) => {
      const passMark = Number(r.quiz_sessions?.quizzes?.passing_percentage ?? 60);
      const passed = Number(r.percentage) >= passMark;
      return {
        Student: r.quiz_sessions?.student_name || '',
        Email: r.quiz_sessions?.normalized_email || '',
        Quiz: r.quiz_sessions?.quizzes?.title || '',
        Obtained: r.obtained_marks,
        Total: r.total_marks,
        Percentage: `${r.percentage}%`,
        Result: passed ? 'Pass' : 'Fail',
        Status: formatStatusLabel(r.evaluation_status),
      };
    });

    if (format === 'pdf') {
      const win = window.open('', '_blank');
      if (!win) return;
      const htmlRows = rows
        .map(
          (r) =>
            `<tr><td>${r.Student}</td><td>${r.Email}</td><td>${r.Quiz}</td><td>${r.Obtained}/${r.Total} (${r.Percentage})</td><td>${r.Status}</td></tr>`
        )
        .join('');
      win.document.write(
        `<html><head><title>Student Assessment Results</title><style>body{font-family:sans-serif;padding:24px;}table{width:100%;border-collapse:collapse;margin-top:16px;}th,td{border:1px solid #ddd;padding:8px;text-align:left;font-size:12px;}th{background:#f4f4f5;}</style></head><body><h2>Student Assessment Results</h2><p>Exported: ${new Date().toLocaleString()} (${rows.length} students)</p><table><thead><tr><th>Student</th><th>Email</th><th>Quiz</th><th>Score</th><th>Status</th></tr></thead><tbody>${htmlRows}</tbody></table><script>window.print();</script></body></html>`
      );
      win.document.close();
      return;
    }

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Results');
    if (format === 'csv') {
      XLSX.writeFile(wb, 'student_assessment_results.csv', { bookType: 'csv' });
    } else {
      XLSX.writeFile(wb, 'student_assessment_results.xlsx');
    }
  }

  const filteredResults = results.filter((r) => {
    const matchesQuiz = quizFilter === 'all' || r.quiz_sessions?.quiz_id === quizFilter;
    const q = searchTerm.toLowerCase();
    const matchesSearch =
      !q ||
      r.quiz_sessions?.student_name?.toLowerCase().includes(q) ||
      r.quiz_sessions?.normalized_email?.toLowerCase().includes(q) ||
      r.quiz_sessions?.quizzes?.title?.toLowerCase().includes(q);
    return matchesQuiz && matchesSearch;
  });

  const filteredSessions = sessions.filter((s) => {
    const matchesQuiz = quizFilter === 'all' || s.quiz_id === quizFilter;
    const q = searchTerm.toLowerCase();
    const matchesSearch =
      !q ||
      s.student_name?.toLowerCase().includes(q) ||
      s.normalized_email?.toLowerCase().includes(q) ||
      s.quizzes?.title?.toLowerCase().includes(q);
    return matchesQuiz && matchesSearch;
  });

  const formatStatusLabel = (s: string) => {
    switch (s) {
      case 'in_progress':
        return 'In progress';
      case 'pending_review':
        return 'Pending review';
      case 'auto_graded':
        return 'Auto-graded';
      case 'reviewed':
        return 'Reviewed';
      case 'submitted':
        return 'Submitted';
      default:
        return s;
    }
  };

  const currentReviewIdx = reviewDetail
    ? filteredResults.findIndex((r) => r.id === reviewDetail.result.id)
    : -1;

  const avgPct = stats ? Math.round(stats.averageScore) : 0;
  const avgDashOffset = 188.5 - (188.5 * avgPct) / 100;

  return (
    <div className="min-h-screen bg-[#e7e7e7] text-[#141414] lg:flex lg:h-screen lg:gap-3.5 lg:p-3">
      {/* Clozly Left Floating Dark Frame (.side = .rail + .work) */}
      <aside className="clozly-frame hidden shrink-0 p-3 lg:flex lg:gap-3">
        {/* Icon Rail */}
        <div className="flex w-[54px] flex-col items-center justify-between border-r border-white/10 pr-2.5">
          <div className="flex flex-col items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#dff164] text-[#141414] shadow-sm">
              <Code2 className="h-5 w-5" />
            </div>
            {[
              { id: 'overview', label: 'Overview', icon: BarChart3 },
              { id: 'quizzes', label: 'Quizzes', icon: BookOpen },
              { id: 'results', label: 'Responses & Review', icon: Eye },
              { id: 'students', label: 'Students', icon: Users },
              { id: 'settings', label: 'Settings', icon: Settings },
            ].map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id as any)}
                  title={item.label}
                  className={`flex h-11 w-11 items-center justify-center rounded-full transition ${
                    active
                      ? 'bg-[#dff164] text-[#141414]'
                      : 'bg-[#222223] text-[#f3f3f1] hover:bg-[#2d2d2e]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </button>
              );
            })}
          </div>

          <button
            onClick={handleLogout}
            title="Sign Out"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 text-[#a6a6a2] hover:bg-[#222223] hover:text-white"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>

        {/* Worklist Drawer */}
        <div className="flex w-[270px] flex-col gap-3 overflow-y-auto pr-1">
          {stats && (
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setTab('quizzes')}
                className="min-h-[78px] rounded-[20px] bg-[#2d2d2e] p-3 text-left"
              >
                <div className="text-[11px] text-[#dff164]">Quizzes</div>
                <div className="mt-1 text-xl font-bold text-[#f3f3f1]">{stats.totalQuizzes}</div>
              </button>
              <button
                onClick={() => setTab('students')}
                className="min-h-[78px] rounded-[20px] bg-[#222223] p-3 text-left"
              >
                <div className="text-[11px] text-[#93d3e6]">Students</div>
                <div className="mt-1 text-xl font-bold text-[#f3f3f1]">{stats.totalStudents}</div>
              </button>
              <button
                onClick={() => setTab('results')}
                className="min-h-[78px] rounded-[20px] bg-[#222223] p-3 text-left"
              >
                <div className="text-[11px] text-[#f3c95e]">Pending</div>
                <div className="mt-1 text-xl font-bold text-[#f3f3f1]">{stats.pendingReviews}</div>
              </button>
              <div className="min-h-[78px] rounded-[20px] bg-[#222223] p-3 text-left">
                <div className="text-[11px] text-[#a6a6a2]">Avg Score</div>
                <div className="mt-1 text-xl font-bold text-[#f3f3f1]">{stats.averageScore}%</div>
              </div>
            </div>
          )}

          <div className="px-1 pt-1 text-[11px] font-bold uppercase tracking-wider text-[#a6a6a2]">
            Recent Submissions
          </div>
          <div className="space-y-2">
            {recentSubmissions.slice(0, 5).map((s) => {
              const isSelected = reviewDetail?.result?.session_id === s.id;
              return (
                <button
                  key={s.id}
                  onClick={() => (s.status === 'submitted' ? openReviewModal(s.id) : setTab('students'))}
                  className={`w-full rounded-[22px] p-3.5 text-left transition ${
                    isSelected
                      ? 'bg-[#dff164] text-[#141414]'
                      : 'bg-[#222223] text-[#f3f3f1] hover:bg-[#2d2d2e]'
                  }`}
                >
                  <div className="truncate text-sm font-semibold">{s.student_name}</div>
                  <div className="mt-0.5 truncate text-[11px] opacity-75">
                    {s.quizzes?.title} · {formatStatusLabel(s.status)}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </aside>

      {/* Main Scrollable Workspace */}
      <div className="flex flex-1 flex-col min-w-0 overflow-y-auto px-4 py-5 lg:px-6 lg:py-4">
        <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-[#141414]">
              {tab === 'overview'
                ? 'Overview'
                : tab === 'quizzes'
                  ? 'Quizzes'
                  : tab === 'results'
                    ? 'Responses & Review'
                    : tab === 'students'
                      ? 'Students'
                      : 'Platform Settings'}
            </h1>
            <p className="mt-0.5 text-sm text-[#5c5c5c]">
              Manage assessments, inspect every student response, and grade practical code.
            </p>
          </div>

          <div className="flex w-full flex-wrap items-center gap-1.5 lg:hidden">
            {[
              { id: 'overview', label: 'Overview' },
              { id: 'quizzes', label: 'Quizzes' },
              { id: 'results', label: 'Responses' },
              { id: 'students', label: 'Students' },
              { id: 'settings', label: 'Settings' },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => setTab(item.id as any)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                  tab === item.id ? 'bg-[#141414] text-[#f6f6f3]' : 'bg-[#fafafa] text-[#5c5c5c]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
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
                  start_at: '',
                  end_at: '',
                  randomize_questions: false,
                  randomize_options: false,
                });
                setShowQuizModal(true);
              }}
              className="glow-btn flex h-[42px] items-center gap-1.5 px-5 text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              New Quiz
            </button>
            <button
              onClick={handleLogout}
              className="rounded-full border border-[#141414]/15 bg-[#fafafa] px-4 py-2.5 text-xs font-semibold text-[#141414] hover:bg-[#f1f1f1]"
            >
              Sign Out
            </button>
          </div>
        </header>

        <main className="flex-1 space-y-6">

        {actionError && (
          <div className="mb-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {actionError}
          </div>
        )}

        {tab === 'overview' && stats && (
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            {/* Left 8 cols: KPI Strip + Recent Submissions Table */}
            <div className="space-y-6 xl:col-span-8">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                {[
                  { label: 'Total Quizzes', value: stats.totalQuizzes },
                  { label: 'Total Students', value: stats.totalStudents },
                  { label: 'Total Attempts', value: stats.totalAttempts },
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
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-lg font-bold text-slate-900">Recent Submissions</h2>
                  <button
                    onClick={() => setTab('results')}
                    className="text-xs font-semibold text-[#141414] hover:text-[#141414]"
                  >
                    View All Responses →
                  </button>
                </div>
                <div className="mb-2 text-[11px] text-[#5c5c5c] sm:hidden">
                  Swipe table horizontally →
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[580px] text-left text-sm">
                    <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="py-3">Student</th>
                        <th className="py-3">Email</th>
                        <th className="py-3">Quiz</th>
                        <th className="py-3">Status</th>
                        <th className="py-3 text-right">Inspect</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {recentSubmissions.map((s) => (
                        <tr key={s.id}>
                          <td className="py-3 font-medium text-slate-900">{s.student_name}</td>
                          <td className="py-3 max-w-[180px] truncate text-slate-500">{s.normalized_email}</td>
                          <td className="py-3 max-w-[180px] truncate text-slate-700">{s.quizzes?.title}</td>
                          <td className="py-3 whitespace-nowrap">
                            <span className="rounded-full bg-[#dff164] px-2.5 py-0.5 text-xs font-semibold text-[#141414]">
                              {formatStatusLabel(s.status)}
                            </span>
                          </td>
                          <td className="py-3 text-right">
                            {s.status === 'submitted' && (
                              <button
                                onClick={() => openReviewModal(s.id)}
                                className="rounded-full bg-[#141414] px-3.5 py-1 text-xs font-semibold text-[#f6f6f3] hover:bg-[#2b2b2b]"
                              >
                                View Answers
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Right 4 cols: Platform Stats Ring */}
            <div className="space-y-4 xl:col-span-4">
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
                    strokeDashoffset={avgDashOffset}
                  />
                  <text
                    x="37"
                    y="41"
                    textAnchor="middle"
                    className="rotate-90 origin-center fill-[#141414] text-sm font-bold"
                  >
                    {avgPct}%
                  </text>
                </svg>
                <div>
                  <h3 className="text-[17px] font-semibold text-[#141414]">Average Score</h3>
                  <p className="text-xs text-[#5c5c5c]">
                    {stats.completedAttempts} completed · {stats.pendingReviews} pending review
                  </p>
                </div>
              </div>

              <div className="clozly-lime rounded-[22px] p-5">
                <div className="text-[11px] font-bold uppercase tracking-wider opacity-75">
                  Quick Action
                </div>
                <h3 className="mt-1 text-[17px] font-semibold">Review Responses</h3>
                <p className="mt-1 text-xs opacity-85">
                  Inspect MCQ selections and live code previews for every student submission.
                </p>
                <button
                  onClick={() => setTab('results')}
                  className="glow-btn mt-4 px-4 py-2 text-xs"
                >
                  Open Responses →
                </button>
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
                    start_at: '',
                    end_at: '',
                    randomize_questions: false,
                    randomize_options: false,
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
                      <span className="rounded-lg bg-[#f1f1f1] px-3 py-1 text-xs font-semibold text-[#141414] rounded-full">
                        {q.category}
                      </span>
                      <button
                        onClick={() => handleTogglePublish(q)}
                        title="Click to toggle Published/Draft"
                        className={`flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold uppercase ${
                          q.status === 'published'
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'border-slate-200 bg-slate-50 text-slate-600'
                        }`}
                      >
                        <Globe className="h-3 w-3" />
                        {q.status}
                      </button>
                    </div>
                    <h3 className="mt-4 text-lg font-bold text-slate-900">{q.title}</h3>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-500">{q.description}</p>
                    <p className="mt-3 text-xs font-medium text-slate-600">
                      {(() => {
                        const qc = (q as any).questions?.[0]?.count ?? 0;
                        return `${qc} ${qc === 1 ? 'question' : 'questions'}`;
                      })()}{' '}
                      · {q.duration_minutes} mins · {q.difficulty} · Pass {q.passing_percentage}%
                    </p>
                    {(q.start_at || q.end_at) && (
                      <p className="mt-1.5 text-[11px] text-[#141414] font-medium">
                        {q.start_at ? `Start: ${new Date(q.start_at).toLocaleString()}` : ''}
                        {q.start_at && q.end_at ? ' • ' : ''}
                        {q.end_at ? `End: ${new Date(q.end_at).toLocaleString()}` : ''}
                      </p>
                    )}
                  </div>

                  <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                    <button
                      onClick={() => openQuestionBuilder(q)}
                      className="flex-1 rounded-full bg-[#141414] px-4 py-2 text-xs font-semibold text-[#f6f6f3] hover:bg-[#2b2b2b]"
                    >
                      Questions & Import
                    </button>
                    <button
                      onClick={() => openQuizPreview(q)}
                      title="Preview Quiz"
                      className="rounded-full border border-[#141414]/15 px-3 py-2 text-xs font-semibold text-[#141414] hover:bg-[#f1f1f1]"
                    >
                      <Eye className="h-3.5 w-3.5" />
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
                          start_at: toLocalInputValue(q.start_at),
                          end_at: toLocalInputValue(q.end_at),
                          randomize_questions: q.randomize_questions,
                          randomize_options: q.randomize_options,
                        });
                        setShowQuizModal(true);
                      }}
                      className="rounded-full border border-[#141414]/15 px-3.5 py-2 text-xs font-semibold text-[#141414] hover:bg-[#f1f1f1]"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDuplicateQuiz(q.id)}
                      title="Duplicate Quiz"
                      className="rounded-full border border-[#141414]/15 px-2.5 py-2 text-xs text-[#141414] hover:bg-[#f1f1f1]"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => handleDeleteQuiz(q.id)}
                      title="Delete Quiz"
                      className="rounded-full border border-[#a8372b]/25 px-2.5 py-2 text-xs text-[#a8372b] hover:bg-[#a8372b]/10"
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
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative w-64">
                  <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search student or email..."
                    className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <select
                  value={quizFilter}
                  onChange={(e) => setQuizFilter(e.target.value)}
                  className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none"
                >
                  <option value="all">All Quizzes</option>
                  {quizzes.map((q) => (
                    <option key={q.id} value={q.id}>
                      {q.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => handleExport('csv')}
                  className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
                >
                  <Download className="h-4 w-4 text-[#141414]" />
                  Export CSV
                </button>
                <button
                  onClick={() => handleExport('xlsx')}
                  className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
                >
                  <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                  Export Excel
                </button>
                <button
                  onClick={() => handleExport('pdf')}
                  className="flex items-center gap-2 rounded-full bg-[#141414] px-4 py-2.5 text-xs font-semibold text-[#f6f6f3] shadow-sm hover:bg-[#2b2b2b]"
                >
                  <Download className="h-4 w-4" />
                  Export PDF {selectedResultIds.length > 0 ? `(${selectedResultIds.length})` : ''}
                </button>
              </div>
            </div>

            {/* Quiz Summary Analytics Strip */}
            {filteredResults.length > 0 && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <div className="gaming-card rounded-2xl p-4">
                  <div className="text-[11px] font-medium text-[#5c5c5c]">Submissions</div>
                  <div className="mt-1 text-xl font-bold text-[#141414]">
                    {filteredResults.length}
                  </div>
                </div>
                <div className="gaming-card rounded-2xl p-4">
                  <div className="text-[11px] font-medium text-[#5c5c5c]">Pass Rate</div>
                  <div className="mt-1 text-xl font-bold text-[#2f6b34]">
                    {Math.round(
                      (filteredResults.filter(
                        (r) =>
                          Number(r.percentage) >=
                          Number(r.quiz_sessions?.quizzes?.passing_percentage ?? 60)
                      ).length /
                        filteredResults.length) *
                        100
                    )}
                    %
                  </div>
                </div>
                <div className="gaming-card rounded-2xl p-4">
                  <div className="text-[11px] font-medium text-[#5c5c5c]">Average Score</div>
                  <div className="mt-1 text-xl font-bold text-[#141414]">
                    {(
                      filteredResults.reduce((s, r) => s + (Number(r.percentage) || 0), 0) /
                      filteredResults.length
                    ).toFixed(1)}
                    %
                  </div>
                </div>
                <div className="gaming-card rounded-2xl p-4">
                  <div className="text-[11px] font-medium text-[#5c5c5c]">Highest Score</div>
                  <div className="mt-1 text-xl font-bold text-[#2f6b34]">
                    {Math.max(...filteredResults.map((r) => Number(r.percentage) || 0))}%
                  </div>
                </div>
                <div className="gaming-card rounded-2xl p-4">
                  <div className="text-[11px] font-medium text-[#5c5c5c]">Lowest Score</div>
                  <div className="mt-1 text-xl font-bold text-[#a8372b]">
                    {Math.min(...filteredResults.map((r) => Number(r.percentage) || 0))}%
                  </div>
                </div>
              </div>
            )}

            {/* Question-by-Question Accuracy Chart (when a specific quiz is selected) */}
            {quizFilter !== 'all' && questionAnalytics.length > 0 && (
              <div className="gaming-card rounded-2xl p-6">
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="text-base font-bold text-[#141414]">
                    Question-by-Question Accuracy
                  </h3>
                  <span className="text-xs text-[#5c5c5c]">
                    {questionAnalytics.length} questions
                  </span>
                </div>
                <div className="space-y-3">
                  {questionAnalytics.map((qa, idx) => (
                    <div key={qa.id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="truncate font-medium text-[#141414] max-w-[75%]">
                          Q{idx + 1}. {qa.title}
                        </span>
                        <span className="font-mono font-bold text-[#141414]">
                          {qa.accuracy_pct}%
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#f1f1f1]">
                        <div
                          className={`h-full rounded-full transition-all ${
                            qa.accuracy_pct >= 70
                              ? 'bg-[#dff164]'
                              : qa.accuracy_pct >= 40
                                ? 'bg-[#f3c95e]'
                                : 'bg-[#f27b69]'
                          }`}
                          style={{ width: `${qa.accuracy_pct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="gaming-card overflow-x-auto rounded-2xl p-6">
              <div className="mb-2 text-[11px] text-[#5c5c5c] sm:hidden">
                Swipe table horizontally →
              </div>
              <table className="w-full min-w-[600px] text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-3 w-8">
                      <input
                        type="checkbox"
                        checked={
                          filteredResults.length > 0 &&
                          selectedResultIds.length === filteredResults.length
                        }
                        onChange={(e) =>
                          setSelectedResultIds(
                            e.target.checked ? filteredResults.map((r) => r.id) : []
                          )
                        }
                      />
                    </th>
                    <th className="py-3">Student</th>
                    <th className="py-3">Quiz</th>
                    <th className="py-3">Score</th>
                    <th className="py-3">Status</th>
                    <th className="py-3 text-right">Complete Response</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredResults.map((r) => (
                    <tr key={r.id}>
                        <td className="py-3.5">
                          <input
                            type="checkbox"
                            checked={selectedResultIds.includes(r.id)}
                            onChange={(e) =>
                              setSelectedResultIds((prev) =>
                                e.target.checked
                                  ? [...prev, r.id]
                                  : prev.filter((id) => id !== r.id)
                              )
                            }
                          />
                        </td>
                        <td className="py-3.5 max-w-[180px] truncate">
                          <div className="truncate font-medium text-slate-900">{r.quiz_sessions?.student_name}</div>
                          <div className="truncate text-xs text-slate-500">{r.quiz_sessions?.normalized_email}</div>
                        </td>
                        <td className="py-3.5 max-w-[180px] truncate text-slate-700">{r.quiz_sessions?.quizzes?.title}</td>
                        <td className="py-3.5 whitespace-nowrap font-mono font-semibold text-[#141414]">
                          {r.obtained_marks} / {r.total_marks} ({r.percentage}%)
                          <span
                            className={`ml-2 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              Number(r.percentage) >=
                              Number(r.quiz_sessions?.quizzes?.passing_percentage ?? 60)
                                ? 'bg-[#dff164] text-[#141414]'
                                : 'bg-[#a8372b]/15 text-[#a8372b]'
                            }`}
                          >
                            {Number(r.percentage) >=
                            Number(r.quiz_sessions?.quizzes?.passing_percentage ?? 60)
                              ? 'Pass'
                              : 'Fail'}
                          </span>
                        </td>
                        <td className="py-3.5 whitespace-nowrap">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              r.evaluation_status === 'pending_review'
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {formatStatusLabel(r.evaluation_status)}
                          </span>
                        </td>
                      <td className="py-3.5 text-right whitespace-nowrap space-x-2">
                        <button
                          onClick={() => openReviewModal(r.id)}
                          className="rounded-full bg-[#141414] px-3.5 py-1.5 text-xs font-semibold text-[#f6f6f3] hover:bg-[#2b2b2b]"
                        >
                          View & Grade
                        </button>
                        <button
                          onClick={() => openEmailPreview(r)}
                          className="rounded-full bg-[#dff164] px-3 py-1.5 text-xs font-semibold text-[#141414] hover:bg-[#cdde5c]"
                          title="Preview & Send Score Email"
                        >
                          Email
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filteredResults.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-sm text-slate-500">
                        No submissions found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'students' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative w-64">
                <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search student name or email..."
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <select
                value={quizFilter}
                onChange={(e) => setQuizFilter(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none"
              >
                <option value="all">All Quizzes</option>
                {quizzes.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="gaming-card overflow-x-auto rounded-2xl p-6">
              <div className="mb-2 text-[11px] text-[#5c5c5c] sm:hidden">
                Swipe table horizontally →
              </div>
              <table className="w-full min-w-[600px] text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-3 w-8">
                      <input
                        type="checkbox"
                        checked={
                          filteredResults.length > 0 &&
                          selectedResultIds.length === filteredResults.length
                        }
                        onChange={(e) =>
                          setSelectedResultIds(
                            e.target.checked ? filteredResults.map((r) => r.id) : []
                          )
                        }
                      />
                    </th>
                    <th className="py-3">Student</th>
                    <th className="py-3">Quiz</th>
                    <th className="py-3">Attempt Status</th>
                    <th className="py-3">Started</th>
                    <th className="py-3 text-right">Response</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredSessions.map((s) => (
                    <tr key={s.id}>
                      <td className="py-3.5 max-w-[180px] truncate">
                        <div className="truncate font-medium text-slate-900">{s.student_name}</div>
                        <div className="truncate text-xs text-slate-500">{s.normalized_email}</div>
                      </td>
                      <td className="py-3.5 max-w-[180px] truncate text-slate-700">{s.quizzes?.title}</td>
                      <td className="py-3.5 whitespace-nowrap">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            s.status === 'submitted'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {formatStatusLabel(s.status)}
                        </span>
                      </td>
                      <td className="py-3.5 text-xs text-slate-500">
                        {new Date(s.started_at).toLocaleString()}
                      </td>
                      <td className="py-3.5 text-right whitespace-nowrap space-x-2">
                        {s.status === 'submitted' ? (
                          <button
                            onClick={() => openReviewModal(s.id)}
                            className="rounded-full bg-[#141414] px-3.5 py-1.5 text-xs font-semibold text-[#f6f6f3] hover:bg-[#2b2b2b]"
                          >
                            View Answers
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">In progress</span>
                        )}
                        <button
                          onClick={() => handleVoidAttempt(s.id, s.student_name)}
                          className="rounded-full border border-[#a8372b]/25 px-3 py-1.5 text-xs font-semibold text-[#a8372b] hover:bg-[#a8372b]/10"
                          title="Void / Delete attempt"
                        >
                          Void
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filteredSessions.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-sm text-slate-500">
                        No student attempts found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
        {tab === 'settings' && (
          <form onSubmit={handleSaveSettings} className="max-w-3xl space-y-6">
            {settingsSavedMsg && (
              <div className="rounded-2xl bg-[#dff164] px-4 py-3 text-sm font-semibold text-[#141414]">
                {settingsSavedMsg}
              </div>
            )}

            <div className="gaming-card rounded-2xl p-6 space-y-4">
              <h2 className="text-lg font-bold text-[#141414]">Student Access Password</h2>
              <p className="text-xs text-[#5c5c5c]">
                Status:{' '}
                <span className="font-semibold text-[#141414]">
                  {settingsConfigured.student_access_password_hash ? 'Configured' : 'Not set'}
                </span>
              </p>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#5c5c5c]">
                  New Student Access Password (leave blank to keep current)
                </label>
                <input
                  type="password"
                  value={settingsForm.student_access_password}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, student_access_password: e.target.value })
                  }
                  placeholder="Enter new common password..."
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-[#141414]"
                />
              </div>
            </div>

            <div className="gaming-card rounded-2xl p-6 space-y-4">
              <h2 className="text-lg font-bold text-[#141414]">AI Grading Keys</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#5c5c5c]">
                    Gemini API Key ({settingsConfigured.gemini_api_key ? 'Configured' : 'Not set'})
                  </label>
                  <input
                    type="password"
                    value={settingsForm.gemini_api_key}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, gemini_api_key: e.target.value })
                    }
                    placeholder="AIza..."
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-[#141414]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#5c5c5c]">
                    Groq API Key ({settingsConfigured.groq_api_key ? 'Configured' : 'Not set'})
                  </label>
                  <input
                    type="password"
                    value={settingsForm.groq_api_key}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, groq_api_key: e.target.value })
                    }
                    placeholder="gsk_..."
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-[#141414]"
                  />
                </div>
              </div>
            </div>

            <div className="gaming-card rounded-2xl p-6 space-y-4">
              <h2 className="text-lg font-bold text-[#141414]">Hostinger / SMTP Email Settings</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#5c5c5c]">SMTP Host</label>
                  <input
                    type="text"
                    value={settingsForm.smtp_host}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, smtp_host: e.target.value })
                    }
                    placeholder="smtp.hostinger.com"
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-[#141414]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#5c5c5c]">SMTP Port</label>
                  <input
                    type="text"
                    value={settingsForm.smtp_port}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, smtp_port: e.target.value })
                    }
                    placeholder="465"
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-[#141414]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#5c5c5c]">SMTP Email</label>
                  <input
                    type="email"
                    value={settingsForm.smtp_user}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, smtp_user: e.target.value })
                    }
                    placeholder="quiz@yourdomain.com"
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-[#141414]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#5c5c5c]">
                    SMTP Password ({settingsConfigured.smtp_pass ? 'Configured' : 'Not set'})
                  </label>
                  <input
                    type="password"
                    value={settingsForm.smtp_pass}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, smtp_pass: e.target.value })
                    }
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-[#141414]"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs font-medium text-[#141414]">
                <input
                  type="checkbox"
                  checked={settingsForm.enable_email_otp === 'true'}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      enable_email_otp: e.target.checked ? 'true' : 'false',
                    })
                  }
                />
                Enable Email OTP Verification for Students
              </label>
            </div>

            <div className="gaming-card rounded-2xl p-6 space-y-4">
              <h2 className="text-lg font-bold text-[#141414]">Score Email Template</h2>
              <p className="text-xs text-[#5c5c5c]">
                Available variables:{' '}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px]">
                  {'{{student_name}}'}
                </code>{' '}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px]">
                  {'{{quiz_title}}'}
                </code>{' '}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px]">
                  {'{{obtained_marks}}'}
                </code>{' '}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px]">
                  {'{{total_marks}}'}
                </code>{' '}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px]">
                  {'{{percentage}}'}
                </code>{' '}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px]">
                  {'{{result}}'}
                </code>{' '}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px]">
                  {'{{feedback}}'}
                </code>
              </p>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#5c5c5c]">
                  Email Subject
                </label>
                <input
                  type="text"
                  value={settingsForm.email_subject}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, email_subject: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-[#141414]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#5c5c5c]">Email Body</label>
                <textarea
                  rows={7}
                  value={settingsForm.email_body}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, email_body: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 font-mono text-xs text-[#141414]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="glow-btn px-6 py-3 text-sm disabled:opacity-50"
            >
              {savingSettings ? 'Saving Settings...' : 'Save All Settings'}
            </button>
          </form>
        )}
        </main>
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
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-500">Quiz Title</label>
              <input
                required
                value={quizForm.title}
                onChange={(e) => setQuizForm({ ...quizForm, title: e.target.value })}
                placeholder="e.g. Modern HTML5 & CSS3"
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-500">Description</label>
              <textarea
                value={quizForm.description}
                onChange={(e) => setQuizForm({ ...quizForm, description: e.target.value })}
                placeholder="Brief instructions or topics covered"
                rows={2}
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500">Category</label>
                <input
                  value={quizForm.category}
                  onChange={(e) => setQuizForm({ ...quizForm, category: e.target.value })}
                  placeholder="Category"
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500">Difficulty</label>
                <select
                  value={quizForm.difficulty}
                  onChange={(e) =>
                    setQuizForm({ ...quizForm, difficulty: e.target.value as QuizDifficulty })
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm text-slate-900"
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500">Duration (mins)</label>
                <input
                  type="number"
                  min={1}
                  value={quizForm.duration_minutes}
                  onChange={(e) =>
                    setQuizForm({ ...quizForm, duration_minutes: Number(e.target.value) })
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500">Passing %</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={quizForm.passing_percentage}
                  onChange={(e) =>
                    setQuizForm({ ...quizForm, passing_percentage: Number(e.target.value) })
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm text-slate-900"
                />
              </div>
              <select
                value={quizForm.status}
                onChange={(e) => setQuizForm({ ...quizForm, status: e.target.value as QuizStatus })}
                className="rounded-full border border-slate-300 bg-white px-4 py-2 text-sm text-slate-900"
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="scheduled">Scheduled</option>
                <option value="closed">Closed</option>
                <option value="archived">Archived</option>
              </select>
              {quizForm.status === 'scheduled' && (
                <>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-500">Start At</label>
                    <input
                      type="datetime-local"
                      required
                      value={quizForm.start_at}
                      onChange={(e) => setQuizForm({ ...quizForm, start_at: e.target.value })}
                      className="w-full rounded-full border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-500">End At</label>
                    <input
                      type="datetime-local"
                      required
                      value={quizForm.end_at}
                      onChange={(e) => setQuizForm({ ...quizForm, end_at: e.target.value })}
                      className="w-full rounded-full border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                    />
                  </div>
                </>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={quizForm.randomize_questions}
                  onChange={(e) =>
                    setQuizForm({ ...quizForm, randomize_questions: e.target.checked })
                  }
                />
                Randomize Questions
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={quizForm.randomize_options}
                  onChange={(e) =>
                    setQuizForm({ ...quizForm, randomize_options: e.target.checked })
                  }
                />
                Randomize Options
              </label>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowQuizModal(false)}
                className="rounded-full border border-slate-200 bg-white px-5 py-2 text-sm text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingQuiz}
                className="glow-btn rounded-full px-5 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {savingQuiz ? 'Saving...' : 'Save Quiz'}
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
                    <Download className="h-3.5 w-3.5 text-[#141414]" />
                    Sample CSV
                  </button>
                  <label className="flex cursor-pointer items-center gap-1.5 rounded-full bg-[#141414] px-3.5 py-1.5 text-xs font-semibold text-[#f6f6f3] hover:bg-[#2b2b2b]">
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
                    disabled={importingQuestions}
                    className="rounded-full bg-emerald-600 px-3.5 py-1.5 font-semibold text-white disabled:opacity-50"
                  >
                    {importingQuestions ? 'Importing...' : 'Confirm Import'}
                  </button>
                </div>
              )}
            </div>

            {/* Add / Edit Question Form */}
            <form onSubmit={handleSaveQuestion} className="mb-6 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center justify-between">
                <div className="text-sm font-semibold text-slate-900">
                  {editingQuestionId ? 'Edit Question' : 'Add Question Manually'}
                </div>
                {editingQuestionId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingQuestionId('');
                      setQForm({ ...qForm, title: '', description: '', starter_code: '' });
                    }}
                    className="text-xs text-slate-500 hover:text-slate-800"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>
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
                  <option value="file_upload">File Upload (.zip, .html, .pdf, .png)</option>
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
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-600">
                      Options (select the correct answer{qForm.question_type === 'mcq_multi' ? 's' : ''})
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setQForm({
                          ...qForm,
                          optionsText: qForm.optionsText
                            ? `${qForm.optionsText}\nOption ${qForm.optionsText.split('\n').filter(Boolean).length + 1}`
                            : 'Option 1',
                        })
                      }
                      className="text-xs font-semibold text-[#141414] hover:text-indigo-800"
                    >
                      + Add Option
                    </button>
                  </div>
                  <div className="space-y-2">
                    {qForm.optionsText.split('\n').map((opt, idx, arr) => {
                      const selectedList =
                        qForm.question_type === 'mcq_multi'
                          ? qForm.correctAnswerText.split(',').map((s) => s.trim()).filter(Boolean)
                          : [qForm.correctAnswerText.trim()];
                      const isCorrect = opt.trim() !== '' && selectedList.includes(opt.trim());

                      return (
                        <div key={idx} className="flex items-center gap-2">
                          <input
                            type={qForm.question_type === 'mcq_multi' ? 'checkbox' : 'radio'}
                            name="mcq-correct"
                            checked={isCorrect}
                            onChange={() => {
                              const val = opt.trim();
                              if (!val) return;
                              if (qForm.question_type === 'mcq_single') {
                                setQForm({ ...qForm, correctAnswerText: val });
                              } else {
                                const next = isCorrect
                                  ? selectedList.filter((s) => s !== val)
                                  : [...selectedList, val];
                                setQForm({ ...qForm, correctAnswerText: next.join(', ') });
                              }
                            }}
                            className="h-4 w-4 accent-emerald-600"
                            title="Mark as correct answer"
                          />
                          <input
                            type="text"
                            value={opt}
                            onChange={(e) => {
                              const nextArr = [...arr];
                              const oldVal = nextArr[idx].trim();
                              nextArr[idx] = e.target.value;
                              let nextCorrect = qForm.correctAnswerText;
                              if (oldVal && isCorrect && qForm.question_type === 'mcq_single') {
                                nextCorrect = e.target.value;
                              }
                              setQForm({
                                ...qForm,
                                optionsText: nextArr.join('\n'),
                                correctAnswerText: nextCorrect,
                              });
                            }}
                            placeholder={`Option ${idx + 1}`}
                            className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                          />
                          {arr.length > 2 && (
                            <button
                              type="button"
                              onClick={() => {
                                const nextArr = arr.filter((_, i) => i !== idx);
                                setQForm({ ...qForm, optionsText: nextArr.join('\n') });
                              }}
                              className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs text-rose-500 hover:bg-rose-50"
                            >
                              ×
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <textarea
                    value={qForm.starter_code}
                    onChange={(e) => setQForm({ ...qForm, starter_code: e.target.value })}
                    placeholder="Starter Code"
                    rows={3}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900"
                  />
                  <textarea
                    value={qForm.explanation}
                    onChange={(e) => setQForm({ ...qForm, explanation: e.target.value })}
                    placeholder="AI Grading Hints / Rubric (e.g. Must use <section>, <h1>, <p>, and <a href='contact.html'>)"
                    rows={2}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                  />
                </div>
              )}
              <button
                type="submit"
                disabled={savingQuestion}
                className="glow-btn rounded-full px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                {savingQuestion
                  ? 'Saving...'
                  : editingQuestionId
                    ? 'Update Question'
                    : 'Add Question'}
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
                    <span className="mr-2 text-xs font-bold text-[#141414]">#{idx + 1}</span>
                    <span className="text-sm font-medium text-slate-900">{q.title}</span>
                    <span className="ml-2 rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                      {q.question_type === 'mcq_single'
                        ? 'Single choice'
                        : q.question_type === 'mcq_multi'
                          ? 'Multiple choice'
                          : q.question_type === 'code'
                            ? 'Code writing'
                            : 'Practical'}{' '}
                      · {q.marks} {Number(q.marks) === 1 ? 'mark' : 'marks'}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => startEditQuestion(q)}
                      className="text-[#141414] hover:text-indigo-800"
                      title="Edit Question"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => handleDeleteQuestion(q.id)}
                      className="text-rose-500 hover:text-rose-700"
                      title="Delete Question"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Email Preview & Confirmation Modal */}
      {emailPreviewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <div className="gaming-card w-full max-w-lg rounded-2xl p-6 space-y-4">
            <h2 className="text-xl font-bold text-[#141414]">Preview & Confirm Score Email</h2>
            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
              <div>
                <span className="font-bold text-[#5c5c5c]">To:</span>{' '}
                <span className="font-semibold text-[#141414]">{emailPreviewModal.to}</span>
              </div>
              <div>
                <span className="font-bold text-[#5c5c5c]">Subject:</span>{' '}
                <span className="font-semibold text-[#141414]">{emailPreviewModal.subject}</span>
              </div>
              <pre className="mt-2 whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-3 font-sans text-xs text-[#141414]">
                {emailPreviewModal.body}
              </pre>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEmailPreviewModal(null)}
                className="rounded-full border border-slate-200 bg-white px-5 py-2 text-sm text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={sendingEmail}
                onClick={confirmSendScoreEmail}
                className="glow-btn rounded-full px-5 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {sendingEmail ? 'Sending...' : 'Send Email Now'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quiz Preview Modal */}
      {previewQuizData && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/40 p-4 backdrop-blur-sm">
          <div className="gaming-card mx-auto my-8 max-w-3xl rounded-2xl p-6">
            <div className="mb-5 flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-xl font-bold text-[#141414]">
                  Preview: {previewQuizData.quiz.title}
                </h2>
                <p className="text-xs text-[#5c5c5c]">
                  {previewQuizData.questions.length} questions ·{' '}
                  {previewQuizData.quiz.duration_minutes} mins ·{' '}
                  {previewQuizData.quiz.difficulty}
                </p>
              </div>
              <button
                onClick={() => setPreviewQuizData(null)}
                className="rounded-full border border-[#141414]/15 px-4 py-1.5 text-xs font-semibold text-[#141414] hover:bg-[#f1f1f1]"
              >
                Close
              </button>
            </div>

            {previewQuizData.questions.length === 0 ? (
              <div className="py-10 text-center text-sm text-[#5c5c5c]">
                No questions in this quiz yet.
              </div>
            ) : (
              <div className="space-y-4">
                {previewQuizData.questions.map((q, idx) => (
                  <div key={q.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[#141414]">
                        Q{idx + 1}. {q.title}
                      </span>
                      <span className="rounded-full bg-[#dff164] px-2.5 py-0.5 text-[11px] font-bold text-[#141414]">
                        {q.marks} {Number(q.marks) === 1 ? 'mark' : 'marks'}
                      </span>
                    </div>
                    {q.description && (
                      <p className="mt-1 text-xs text-[#5c5c5c]">{q.description}</p>
                    )}
                    {q.question_type.startsWith('mcq') && Array.isArray(q.options) && (
                      <ul className="mt-2.5 space-y-1">
                        {q.options.map((opt) => {
                          const isCorrect = Array.isArray(q.correct_answer)
                            ? q.correct_answer.includes(opt)
                            : q.correct_answer === opt;
                          return (
                            <li
                              key={opt}
                              className={`rounded-lg px-3 py-1.5 text-xs ${
                                isCorrect
                                  ? 'bg-emerald-50 font-semibold text-emerald-800 border border-emerald-200'
                                  : 'bg-white text-slate-700 border border-slate-200'
                              }`}
                            >
                              {opt} {isCorrect ? '✓' : ''}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                    {!q.question_type.startsWith('mcq') && q.starter_code && (
                      <pre className="mt-2.5 overflow-x-auto rounded-xl bg-[#0e0e0f] p-3 text-xs text-[#f3f3f1]">
                        <code>{q.starter_code}</code>
                      </pre>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Loading Review Overlay */}
      {loadingReview && !reviewDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 backdrop-blur-sm">
          <div className="gaming-card px-6 py-4 text-sm font-semibold text-[#141414]">
            Loading student response...
          </div>
        </div>
      )}

      {/* Google Forms-style Individual Submission Review Modal */}
      {reviewDetail && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/40 p-4 backdrop-blur-sm">
          <div className="gaming-card mx-auto my-8 max-w-4xl rounded-2xl p-6">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  {reviewDetail.result.quiz_sessions?.student_name}
                </h2>
                <p className="text-xs text-slate-500">
                  {reviewDetail.result.quiz_sessions?.normalized_email} •{' '}
                  {reviewDetail.result.quiz_sessions?.quizzes?.title} •{' '}
                  <span className="font-semibold text-[#141414]">
                    {reviewDetail.result.obtained_marks} / {reviewDetail.result.total_marks} (
                    {reviewDetail.result.percentage}%)
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-2">
                {currentReviewIdx > 0 && (
                  <button
                    onClick={() => openReviewModal(filteredResults[currentReviewIdx - 1].id)}
                    className="flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" /> Prev
                  </button>
                )}
                {currentReviewIdx >= 0 && currentReviewIdx < filteredResults.length - 1 && (
                  <button
                    onClick={() => openReviewModal(filteredResults[currentReviewIdx + 1].id)}
                    className="flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                  >
                    Next <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  onClick={() => setReviewDetail(null)}
                  className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700"
                >
                  Close
                </button>
              </div>
            </div>

            <div className="mb-4 flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5">
              <span className="text-xs text-slate-600">
                Auto-graded MCQ marks are locked by default to prevent accidental edits.
              </span>
              <button
                type="button"
                onClick={() => setUnlockObjectiveMarks((v) => !v)}
                className="rounded-full border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                {unlockObjectiveMarks ? 'Lock MCQ Marks' : 'Unlock MCQ Override'}
              </button>
            </div>

            <div className="space-y-5">
              {reviewDetail.questions.map((q, idx) => {
                const ans = reviewDetail.answers.find((a) => a.question_id === q.id);
                const isObjective = q.question_type.startsWith('mcq');
                return (
                  <div key={q.id} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <span className="mr-2 rounded bg-[#f1f1f1] px-2 py-0.5 text-[10px] font-bold uppercase text-[#141414]">
                          {q.question_type === 'mcq_single'
                            ? 'Single choice'
                            : q.question_type === 'mcq_multi'
                              ? 'Multiple choice'
                              : q.question_type === 'code'
                                ? 'Code writing'
                                : 'Practical'}
                        </span>
                        <span className="text-sm font-bold text-slate-900">
                          #{idx + 1} {q.title}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs text-slate-500">Marks (max {q.marks}):</span>
                        <input
                          type="number"
                          min={0}
                          max={q.marks}
                          step={0.5}
                          disabled={isObjective && !unlockObjectiveMarks}
                          value={markOverrides[q.id] ?? 0}
                          onChange={(e) =>
                            setMarkOverrides({
                              ...markOverrides,
                              [q.id]: Number(e.target.value),
                            })
                          }
                          className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 disabled:bg-slate-100 disabled:text-slate-500"
                        />
                      </div>
                    </div>

                    {q.question_type.startsWith('mcq') ? (
                      <div className="mt-3 space-y-1.5">
                        {(q.options || []).map((opt) => {
                          const isSelected = Array.isArray(ans?.selected_answer)
                            ? ans.selected_answer.includes(opt)
                            : ans?.selected_answer === opt;
                          const isCorrect = Array.isArray(q.correct_answer)
                            ? q.correct_answer.includes(opt)
                            : q.correct_answer === opt;
                          return (
                            <div
                              key={opt}
                              className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs ${
                                isSelected && isCorrect
                                  ? 'border-emerald-300 bg-emerald-50 text-emerald-900 font-semibold'
                                  : isSelected && !isCorrect
                                    ? 'border-rose-300 bg-rose-50 text-rose-900 font-semibold'
                                    : isCorrect
                                      ? 'border-emerald-200 bg-white text-emerald-700'
                                      : 'border-slate-200 bg-white text-slate-600'
                              }`}
                            >
                              <span>{opt}</span>
                              <span>
                                {isSelected && isCorrect
                                  ? 'Selected (Correct)'
                                  : isSelected
                                    ? 'Selected (Wrong)'
                                    : isCorrect
                                      ? 'Correct Answer'
                                      : ''}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    ) : q.question_type === 'file_upload' ? (
                      <div className="mt-3">
                        {(() => {
                          try {
                            const f = JSON.parse(ans?.submitted_code || '{}');
                            if (!f.dataUrl) return <span className="text-xs text-[#5c5c5c]">No file uploaded.</span>;
                            return (
                              <a
                                href={f.dataUrl}
                                download={f.name || 'submission'}
                                className="inline-flex items-center gap-2 rounded-full bg-[#dff164] px-4 py-2 text-xs font-semibold text-[#141414]"
                              >
                                <Download className="h-3.5 w-3.5" />
                                Download {f.name} ({Math.round((f.size || 0) / 1024)} KB)
                              </a>
                            );
                          } catch {
                            return <span className="text-xs text-[#5c5c5c]">No file uploaded.</span>;
                          }
                        })()}
                      </div>
                    ) : (
                      <div className="mt-3 space-y-3">
                        {ans?.execution_result?.ai_feedback && (
                          <div className="rounded-xl border border-[#141414]/15 bg-[#dff164]/40 px-3.5 py-2.5 text-xs text-[#141414]">
                            <span className="font-bold">AI Pre-Grade Note:</span>{' '}
                            {ans.execution_result.ai_feedback}
                          </div>
                        )}
                        <pre className="whitespace-pre-wrap break-words rounded-lg border border-slate-200 bg-slate-900 p-3 text-xs text-slate-100">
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
                    <div className="mt-3">
                      <input
                        type="text"
                        value={feedbackOverrides[q.id] ?? ''}
                        onChange={(e) =>
                          setFeedbackOverrides({
                            ...feedbackOverrides,
                            [q.id]: e.target.value,
                          })
                        }
                        placeholder="Instructor feedback (optional)..."
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400"
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={handleAiRecheck}
                disabled={recheckingAi}
                className="rounded-full bg-[#dff164] px-4 py-2 text-xs font-bold text-[#141414] hover:bg-[#cdde5c] disabled:opacity-50"
              >
                {recheckingAi ? 'AI Checking...' : 'AI Recheck Practical'}
              </button>
              <div className="flex gap-3">
                <button
                  onClick={() => setReviewDetail(null)}
                  className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm text-slate-700"
                >
                  Cancel
                </button>
                <button
                  onClick={saveReview}
                  disabled={savingReview}
                  className="glow-btn flex items-center gap-2 rounded-full px-5 py-2 text-sm font-semibold text-white disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {savingReview ? 'Saving Review...' : 'Save Review & Finalize'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

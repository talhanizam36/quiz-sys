import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { StudentAccessPage } from './pages/StudentAccessPage';
import { QuizAttemptPage } from './pages/QuizAttemptPage';
import { SubmissionConfirmedPage } from './pages/SubmissionConfirmedPage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<StudentAccessPage />} />
        <Route path="/quiz" element={<QuizAttemptPage />} />
        <Route path="/submitted" element={<SubmissionConfirmedPage />} />
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;

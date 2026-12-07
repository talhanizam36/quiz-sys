import { CheckCircle2, Home } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { Navbar } from '../components/Navbar';

export function SubmissionConfirmedPage() {
  const location = useLocation();
  const message =
    (location.state as { message?: string } | null)?.message ||
    'Your assessment has been submitted successfully. Your results will be reviewed by the instructor.';

  return (
    <div className="min-h-screen bg-[#0b0e14] text-slate-100">
      <Navbar />
      <main className="mx-auto mt-16 max-w-lg px-4">
        <div className="gaming-card rounded-2xl p-8 text-center">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/15 border border-emerald-500/30">
            <CheckCircle2 className="h-9 w-9 text-emerald-400" />
          </div>
          <h1 className="text-2xl font-bold text-white">Assessment Submitted</h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">{message}</p>
          <Link
            to="/"
            className="glow-btn mt-8 inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold text-white"
          >
            <Home className="h-4 w-4" />
            Return to Home
          </Link>
        </div>
      </main>
    </div>
  );
}

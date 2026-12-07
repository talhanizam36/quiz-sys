import { Code2, ShieldCheck, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';

interface NavbarProps {
  studentName?: string;
  isAdmin?: boolean;
  onLogout?: () => void;
}

export function Navbar({ studentName, isAdmin, onLogout }: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0b0e14]/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
        <Link to="/" className="flex items-center gap-3 group">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-cyan-500 shadow-lg shadow-violet-600/30 transition-transform group-hover:scale-105">
            <Code2 className="h-5 w-5 text-white" />
          </div>
          <div>
            <span className="text-lg font-bold tracking-tight text-white">
              DevQuest<span className="text-cyan-400">.arena</span>
            </span>
            <p className="text-[11px] uppercase tracking-widest text-slate-400">
              Web Dev Assessment
            </p>
          </div>
        </Link>

        <div className="flex items-center gap-3">
          {studentName && (
            <div className="hidden sm:flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-500/10 px-3.5 py-1.5 text-xs font-medium text-violet-200">
              <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
              <span>{studentName}</span>
            </div>
          )}

          {isAdmin ? (
            <button
              onClick={onLogout}
              className="rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-300"
            >
              Sign Out
            </button>
          ) : (
            <Link
              to="/admin/login"
              className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-violet-500/40 hover:text-white"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-violet-400" />
              <span>Instructor</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

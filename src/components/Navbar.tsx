import { Code2, ShieldCheck, Sparkles, Zap } from 'lucide-react';
import { Link } from 'react-router-dom';

interface NavbarProps {
  studentName?: string;
  isAdmin?: boolean;
  onLogout?: () => void;
}

export function Navbar({ studentName, isAdmin, onLogout }: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#07090f]/80 backdrop-blur-2xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
        <Link to="/" className="group flex items-center gap-3">
          <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 via-indigo-600 to-cyan-500 shadow-lg shadow-violet-600/35 transition-transform group-hover:scale-105">
            <Code2 className="h-5 w-5 text-white" />
            <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#07090f] bg-emerald-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-lg font-extrabold tracking-tight text-white">
                DevQuest<span className="bg-gradient-to-r from-violet-400 to-cyan-400 bg-clip-text text-transparent">.arena</span>
              </span>
              <span className="hidden sm:inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                <Zap className="h-2.5 w-2.5" />
                Live
              </span>
            </div>
            <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-slate-400">
              Interactive Coding Arena
            </p>
          </div>
        </Link>

        <div className="flex items-center gap-3">
          {studentName && (
            <div className="hidden sm:flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-500/10 px-4 py-1.5 text-xs font-semibold text-violet-200 shadow-inner">
              <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
              <span>{studentName}</span>
            </div>
          )}

          {isAdmin ? (
            <button
              onClick={onLogout}
              className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-200 transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300"
            >
              Sign Out
            </button>
          ) : (
            <Link
              to="/admin/login"
              className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-300 transition hover:border-violet-500/40 hover:bg-violet-500/10 hover:text-white"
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

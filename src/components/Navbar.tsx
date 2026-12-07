import { Code2, Sparkles, Zap } from 'lucide-react';
import { Link } from 'react-router-dom';

interface NavbarProps {
  studentName?: string;
  isAdmin?: boolean;
  onLogout?: () => void;
}

export function Navbar({ studentName, isAdmin, onLogout }: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
        <Link to="/" className="group flex items-center gap-3">
          <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 shadow-sm transition-transform group-hover:scale-105">
            <Code2 className="h-5 w-5 text-white" />
            <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-lg font-extrabold tracking-tight text-slate-900">
                DevQuest<span className="text-indigo-600">.arena</span>
              </span>
              <span className="hidden sm:inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                <Zap className="h-2.5 w-2.5" />
                Live
              </span>
            </div>
            <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-slate-500">
              Interactive Coding Arena
            </p>
          </div>
        </Link>

        <div className="flex items-center gap-3">
          {studentName && (
            <div className="hidden sm:flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-4 py-1.5 text-xs font-semibold text-indigo-700">
              <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
              <span>{studentName}</span>
            </div>
          )}

          {isAdmin && (
            <button
              onClick={onLogout}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
            >
              Sign Out
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

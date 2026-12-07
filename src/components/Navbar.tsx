import { Code2, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';

interface NavbarProps {
  studentName?: string;
  isAdmin?: boolean;
  onLogout?: () => void;
}

export function Navbar({ studentName, isAdmin, onLogout }: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0e0e0f] text-[#f3f3f1]">
      <div className="mx-auto flex max-w-[1500px] items-center justify-between px-4 py-3 sm:px-6">
        <Link to="/" className="group flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#dff164] text-[#141414] transition-transform group-hover:scale-105">
            <Code2 className="h-5 w-5" />
          </div>
          <div>
            <span className="text-lg font-bold tracking-tight text-[#f3f3f1]">
              DevQuest<span className="text-[#dff164]">.arena</span>
            </span>
            <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#a6a6a2]">
              Web Dev Assessment
            </p>
          </div>
        </Link>

        <div className="flex items-center gap-3">
          {studentName && (
            <div className="hidden sm:flex items-center gap-2 rounded-full bg-[#222223] px-4 py-1.5 text-xs font-semibold text-[#dff164]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>{studentName}</span>
            </div>
          )}

          {isAdmin && (
            <button
              onClick={onLogout}
              className="rounded-full bg-[#222223] px-4 py-2 text-xs font-semibold text-[#f3f3f1] transition hover:bg-[#2d2d2e]"
            >
              Sign Out
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

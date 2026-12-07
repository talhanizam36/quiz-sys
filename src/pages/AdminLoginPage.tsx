import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail, ShieldCheck } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { Navbar } from '../components/Navbar';

export function AdminLoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (authError || !data.session) {
        setError(authError?.message || 'Invalid credentials');
        setLoading(false);
        return;
      }

      const res = await fetch('/api/admin/dashboard', {
        headers: { Authorization: `Bearer ${data.session.access_token}` },
      });
      if (!res.ok) {
        await supabase.auth.signOut();
        setError('Access denied: Admin privileges required.');
        setLoading(false);
        return;
      }

      navigate('/admin/dashboard');
    } catch {
      setError('Network error during login.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#e7e7e7] text-[#141414]">
      <Navbar />
      <main className="mx-auto mt-14 max-w-md px-4">
        <div className="gaming-card p-8">
          <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#dff164] text-[#141414]">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold text-[#141414]">Instructor Login</h1>
          <p className="mt-1.5 text-sm text-[#5c5c5c]">
            Sign in with your authorized administrator account.
          </p>

          {error && (
            <div className="mt-4 rounded-xl bg-[#a8372b]/10 px-4 py-3 text-sm font-medium text-[#a8372b]">
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#5c5c5c]">
                Admin Email
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-3.5 h-4 w-4 text-[#5c5c5c]" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@example.com"
                  className="w-full rounded-xl border border-[#141414]/15 bg-white py-2.5 pl-10 pr-4 text-sm text-[#141414] placeholder-[#5c5c5c]/60 focus:border-[#141414] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#5c5c5c]">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-[#5c5c5c]" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-[#141414]/15 bg-white py-2.5 pl-10 pr-10 text-sm text-[#141414] placeholder-[#5c5c5c]/60 focus:border-[#141414] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-2.5 rounded-full p-1 text-[#5c5c5c] hover:bg-[#f1f1f1] hover:text-[#141414]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="glow-btn w-full py-3 text-sm font-semibold disabled:opacity-50"
            >
              {loading ? 'Signing in...' : 'Sign In to Dashboard'}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}

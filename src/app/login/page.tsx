'use client';

import { useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Lock, UserPlus, ArrowRight, ShieldCheck, User } from 'lucide-react';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialMode = searchParams.get('mode') === 'signup' ? 'signup' : 'login';
  const urlError = searchParams.get('error') || '';

  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(urlError);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const endpoint =
        mode === 'login' ? '/api/v1/auth/login' : '/api/v1/auth/signup';
      const payload =
        mode === 'login' ? { email, password } : { fullName, email, password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Authentication failed.');
        setLoading(false);
        return;
      }

      if (data.user?.role === 'admin') {
        router.push('/admin');
      } else {
        router.push('/dashboard');
      }
      router.refresh();
    } catch {
      setError('Network error. Please try again.');
      setLoading(false);
    }
  }

  function fillDemo(role: 'customer' | 'admin') {
    setMode('login');
    if (role === 'admin') {
      setEmail('admin@digitalheroes.co.in');
      setPassword('Admin@2026!');
    } else {
      setEmail('customer@digitalheroes.co.in');
      setPassword('Customer@2026!');
    }
  }

  return (
    <div className="max-w-md mx-auto px-4 py-14">
      <div className="bg-white border border-[#E2E4E8] rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
        <div className="space-y-1">
          <div className="font-mono text-xs uppercase tracking-widest text-[#D95D39] font-semibold">
            {mode === 'login' ? 'Account Access' : 'New Customer'}
          </div>
          <h1 className="font-display text-2xl font-bold text-[#141619]">
            {mode === 'login'
              ? 'Sign in to Pressline'
              : 'Create your print account'}
          </h1>
          <p className="text-xs text-neutral-500">
            Save designs, approve proofs, track production, and reorder in one click.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 p-1 bg-[#F7F6F2] rounded-lg border border-[#E2E4E8]">
          <button
            type="button"
            onClick={() => setMode('login')}
            className={`py-2 rounded-md text-xs font-semibold transition-colors ${
              mode === 'login'
                ? 'bg-white text-[#141619] shadow-sm'
                : 'text-neutral-500'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setMode('signup')}
            className={`py-2 rounded-md text-xs font-semibold transition-colors ${
              mode === 'signup'
                ? 'bg-white text-[#141619] shadow-sm'
                : 'text-neutral-500'
            }`}
          >
            Sign Up
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'signup' && (
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Alex Mercer"
                className="w-full rounded-lg border border-[#E2E4E8] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#141619]"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              className="w-full rounded-lg border border-[#E2E4E8] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#141619]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-neutral-700">
                Password
              </label>
              {mode === 'login' && (
                <Link
                  href="/forgot-password"
                  className="text-[11px] font-semibold text-[#D95D39] hover:underline"
                >
                  Forgot password / Magic link?
                </Link>
              )}
            </div>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-lg border border-[#E2E4E8] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#141619]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#D95D39] text-white font-semibold text-sm hover:bg-[#c04e2d] transition-colors disabled:opacity-60"
          >
            {mode === 'login' ? (
              <>
                <Lock className="w-4 h-4" />
                {loading ? 'Signing in...' : 'Sign In'}
              </>
            ) : (
              <>
                <UserPlus className="w-4 h-4" />
                {loading ? 'Creating account...' : 'Create Account'}
              </>
            )}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-[#E2E4E8]" />
          <span className="mx-3 font-mono text-[10px] uppercase tracking-wider text-neutral-400">
            or
          </span>
          <div className="flex-grow border-t border-[#E2E4E8]" />
        </div>

        <a
          href="/api/v1/auth/google"
          className="w-full inline-flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-xl border border-[#E2E4E8] bg-white text-[#141619] text-xs font-semibold hover:border-[#141619] hover:bg-[#F7F6F2] transition-colors"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
            />
          </svg>
          Continue with Google
        </a>

        {/* Evaluator Quick-Fill Credentials */}
        <div className="pt-5 border-t border-[#E2E4E8] space-y-2.5">
          <div className="font-mono text-[10px] uppercase tracking-wider text-neutral-500">
            Evaluator Test Credentials (One-Click Fill)
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => fillDemo('customer')}
              className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-[#E2E4E8] bg-[#F7F6F2] text-xs font-semibold hover:border-[#141619] transition-colors"
            >
              <User className="w-3.5 h-3.5 text-[#D95D39]" />
              Test Customer
            </button>
            <button
              type="button"
              onClick={() => fillDemo('admin')}
              className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-[#E2E4E8] bg-[#F7F6F2] text-xs font-semibold hover:border-[#1F4E43] transition-colors"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#1F4E43]" />
              Test Admin
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm">Loading...</div>}>
      <LoginForm />
    </Suspense>
  );
}


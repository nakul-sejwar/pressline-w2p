'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { KeyRound, ArrowRight } from 'lucide-react';
import { useToast } from '@/components/ToastProvider';

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();
  const token = searchParams.get('token') || '';

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 6) {
      toast.error('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      toast.error('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/v1/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to update password.');
        setLoading(false);
        return;
      }
      toast.success('New password created! Signing you in...');
      router.push(data.role === 'admin' ? '/admin' : '/dashboard');
      router.refresh();
    } catch {
      toast.error('Network error.');
      setLoading(false);
    }
  }

  if (!token) {
    return (
      <div className="max-w-md mx-auto px-4 py-14 text-center space-y-3">
        <p className="text-sm text-red-600 font-semibold">
          Missing or invalid password reset token.
        </p>
        <Link href="/forgot-password" className="text-xs font-semibold text-[#D95D39] underline">
          Request a new link
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-4 py-14">
      <div className="bg-white border border-[#E2E4E8] rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
        <div className="space-y-1">
          <div className="font-mono text-xs uppercase tracking-widest text-[#D95D39] font-semibold">
            Account Security
          </div>
          <h1 className="font-display text-2xl font-bold text-[#141619]">
            Create New Password
          </h1>
          <p className="text-xs text-neutral-500">
            Set a new password for your Pressline account.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              New Password (min 6 chars)
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-lg border border-[#E2E4E8] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#141619]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Confirm Password
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-lg border border-[#E2E4E8] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#141619]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#D95D39] text-white font-semibold text-sm hover:bg-[#c04e2d] transition-colors disabled:opacity-60"
          >
            <KeyRound className="w-4 h-4" />
            {loading ? 'Updating Password...' : 'Save New Password'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm">Loading...</div>}>
      <ResetPasswordForm />
    </Suspense>
  );
}


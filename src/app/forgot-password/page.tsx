'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Mail, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { useToast } from '@/components/ToastProvider';

export default function ForgotPasswordPage() {
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/v1/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to send magic link.');
      } else {
        setSent(true);
        toast.success('Magic link & password reset email sent!');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-md mx-auto px-4 py-14">
      <div className="bg-white border border-[#E2E4E8] rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
        <div className="space-y-1">
          <div className="font-mono text-xs uppercase tracking-widest text-[#D95D39] font-semibold">
            Passwordless &amp; Recovery
          </div>
          <h1 className="font-display text-2xl font-bold text-[#141619]">
            Magic Link &amp; Reset Password
          </h1>
          <p className="text-xs text-neutral-500">
            Enter your email to receive a one-click Magic Sign-In link or create a new password.
          </p>
        </div>

        {sent ? (
          <div className="p-4 rounded-xl bg-[#1F4E43]/10 border border-[#1F4E43]/30 text-xs text-[#1F4E43] space-y-2">
            <div className="flex items-center gap-2 font-bold">
              <CheckCircle2 className="w-4 h-4" />
              Check your inbox ({email})
            </div>
            <p>
              We&apos;ve sent a Pressline email with both a <strong>Magic Sign-In</strong> button and a <strong>Create New Password</strong> link (valid for 15 minutes).
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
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

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#D95D39] text-white font-semibold text-sm hover:bg-[#c04e2d] transition-colors disabled:opacity-60"
            >
              <Mail className="w-4 h-4" />
              {loading ? 'Sending Link...' : 'Send Magic Link / Reset Email'}
            </button>
          </form>
        )}

        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-600 hover:text-[#141619]"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
        </Link>
      </div>
    </div>
  );
}


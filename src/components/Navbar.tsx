'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  ShieldCheck,
  LogOut,
  Menu,
  X,
  User,
} from 'lucide-react';
import PresslineLogo from './PresslineLogo';
import { SessionUser } from '@/types';

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    fetch('/api/v1/auth/me')
      .then((r) => r.json())
      .then((d) => setUser(d.user ?? null))
      .catch(() => setUser(null));
  }, [pathname]);

  async function handleLogout() {
    await fetch('/api/v1/auth/logout', { method: 'POST' });
    setUser(null);
    router.push('/');
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-40 border-b border-[#E2E4E8] bg-[#F7F6F2]/90 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2.5 group">
          <PresslineLogo className="w-9 h-9 shrink-0 transition-transform group-hover:scale-105" />
          <div className="leading-tight">
            <div className="font-display font-bold text-sm sm:text-base tracking-tight text-[#141619]">
              PRESSLINE
            </div>
            <div className="font-mono text-[10px] uppercase tracking-widest text-neutral-500">
              Web-to-Print · 6 Divisions
            </div>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
          <Link
            href="/#divisions"
            className="text-neutral-600 hover:text-[#141619] transition-colors"
          >
            Divisions
          </Link>
          <Link
            href="/#calculator"
            className="text-neutral-600 hover:text-[#141619] transition-colors"
          >
            Instant Quote
          </Link>
          <Link
            href="/#gallery"
            className="text-neutral-600 hover:text-[#141619] transition-colors"
          >
            Live Work
          </Link>

          {user ? (
            <div className="flex items-center gap-3 pl-3 border-l border-[#E2E4E8]">
              <Link
                href="/dashboard"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${pathname.startsWith('/dashboard')
                    ? 'bg-[#141619] text-white'
                    : 'bg-white border border-[#E2E4E8] text-[#141619] hover:border-[#141619]'
                  }`}
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                Customer Portal
              </Link>
              {user.role === 'admin' && (
                <Link
                  href="/admin"
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${pathname.startsWith('/admin')
                      ? 'bg-[#1F4E43] text-white'
                      : 'bg-[#1F4E43]/10 text-[#1F4E43] hover:bg-[#1F4E43] hover:text-white'
                    }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Production Console
                </Link>
              )}
              <button
                onClick={handleLogout}
                title="Sign out"
                className="p-1.5 rounded-md text-neutral-500 hover:text-[#D95D39] hover:bg-white transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 pl-3 border-l border-[#E2E4E8]">
              <Link
                href="/login"
                className="px-3 py-1.5 text-xs font-semibold text-neutral-700 hover:text-[#141619]"
              >
                Sign In
              </Link>
              <Link
                href="/login?mode=signup"
                className="px-3.5 py-2 rounded-lg bg-[#D95D39] text-white text-xs font-semibold hover:bg-[#c04e2d] transition-colors"
              >
                Create Account
              </Link>
            </div>
          )}
        </nav>

        {/* Mobile Toggle */}
        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="md:hidden p-2 rounded-lg border border-[#E2E4E8] bg-white"
          aria-label="Toggle Menu"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#E2E4E8] bg-white px-4 py-4 space-y-3 text-sm">
          <Link
            href="/#divisions"
            onClick={() => setMobileOpen(false)}
            className="block py-1.5 font-medium"
          >
            6 Print Divisions
          </Link>
          <Link
            href="/#calculator"
            onClick={() => setMobileOpen(false)}
            className="block py-1.5 font-medium"
          >
            Instant Price Calculator
          </Link>
          <Link
            href="/#gallery"
            onClick={() => setMobileOpen(false)}
            className="block py-1.5 font-medium"
          >
            Live Work Gallery
          </Link>
          <div className="pt-2 border-t border-[#E2E4E8] flex flex-col gap-2">
            {user ? (
              <>
                <Link
                  href="/dashboard"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2 py-2 px-3 rounded-lg bg-[#141619] text-white font-semibold"
                >
                  <User className="w-4 h-4" />
                  Customer Portal ({user.full_name})
                </Link>
                {user.role === 'admin' && (
                  <Link
                    href="/admin"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-2 py-2 px-3 rounded-lg bg-[#1F4E43] text-white font-semibold"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    Production Console
                  </Link>
                )}
                <button
                  onClick={handleLogout}
                  className="text-left py-2 px-3 text-xs font-semibold text-[#D95D39]"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className="block text-center py-2.5 rounded-lg bg-[#D95D39] text-white font-semibold"
              >
                Sign In / Create Account
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}


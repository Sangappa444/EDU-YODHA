'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Loader2,
  LogOut,
  Package,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import GoogleSignInButton from '@/components/GoogleSignInButton';

interface StudentUser {
  id: string;
  name: string;
  email: string;
  picture?: string;
}

function getSafeNextPath(rawNext: string | null): string {
  if (!rawNext) return '/notes';
  if (rawNext.startsWith('/') && !rawNext.startsWith('//')) {
    return rawNext;
  }
  return '/notes';
}

function StudentLoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = getSafeNextPath(searchParams.get('next'));

  const [checkingSession, setCheckingSession] = useState(true);
  const [user, setUser] = useState<StudentUser | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetch('/api/auth/me')
      .then((r) => r.json())
      .then((d: { authenticated?: boolean; user?: StudentUser | null }) => {
        if (!cancelled && d.authenticated && d.user) {
          setUser(d.user);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setCheckingSession(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleGoogleCredential(credential: string) {
    setError('');
    setSigningIn(true);
    try {
      const res = await fetch('/api/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential }),
      });
      const data = (await res.json()) as {
        success?: boolean;
        user?: StudentUser;
        error?: string;
      };
      if (data.success && data.user) {
        setUser(data.user);
        window.dispatchEvent(new Event('eduyodha-auth-changed'));
        router.push(nextPath);
        router.refresh();
      } else {
        setError(data.error || 'Google sign-in failed. Please try again.');
      }
    } catch {
      setError('Network error while signing in. Please try again.');
    } finally {
      setSigningIn(false);
    }
  }

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    setUser(null);
    window.dispatchEvent(new Event('eduyodha-auth-changed'));
    try {
      window.google?.accounts?.id?.disableAutoSelect?.();
    } catch {
      // ignore
    }
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-gradient-to-b from-[#0f172a] via-[#0f172a] to-slate-900 flex items-center justify-center px-4 py-14">
      <div className="w-full max-w-md">
        {/* EDU YODHA Logo & Brand Header */}
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex flex-col items-center group">
            <div className="w-20 h-20 rounded-2xl bg-white p-2 shadow-xl shadow-blue-950/50 border border-white/20 mb-4 flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/eduyodha-logo.jpg"
                alt="EDU YODHA LLP"
                className="w-full h-full object-contain rounded-xl"
              />
            </div>
            <div className="text-2xl font-extrabold tracking-tight text-white">
              EDU <span className="text-cyan-400">YODHA</span>
            </div>
          </Link>
          <p className="text-slate-300 text-sm mt-1">
            Student Portal · Notes &amp; Orders
          </p>
        </div>

        {/* Main Card */}
        <div className="bg-white rounded-2xl p-7 sm:p-8 shadow-2xl border border-slate-200/80">
          {checkingSession ? (
            <div className="py-10 text-center text-slate-500 text-sm flex flex-col items-center gap-3">
              <Loader2 className="w-6 h-6 animate-spin text-[#1e40af]" />
              Checking your session…
            </div>
          ) : user ? (
            <div className="text-center">
              <div className="flex flex-col items-center mb-5">
                {user.picture ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.picture}
                    alt={user.name}
                    className="w-16 h-16 rounded-full border-2 border-[#1e40af]/20 shadow-sm mb-3 object-cover"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-full bg-[#1e40af] text-white font-bold text-xl flex items-center justify-center mb-3">
                    {(user.name || user.email).slice(0, 2).toUpperCase()}
                  </div>
                )}
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full mb-2">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Signed in with Google
                </span>
                <h1 className="text-xl font-bold text-[#0f172a]">{user.name}</h1>
                <p className="text-sm text-slate-500">{user.email}</p>
              </div>

              <div className="space-y-2.5">
                <Link
                  href="/notes"
                  className="w-full inline-flex items-center justify-center gap-2 bg-[#1e40af] hover:bg-[#1e3a8a] text-white font-semibold py-3 px-4 rounded-xl text-sm transition-colors"
                >
                  <BookOpen className="w-4 h-4" /> Browse Study Notes
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/my-orders"
                  className="w-full inline-flex items-center justify-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold py-3 px-4 rounded-xl text-sm transition-colors"
                >
                  <Package className="w-4 h-4" /> View My Orders &amp; Drive Links
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full inline-flex items-center justify-center gap-2 border border-slate-200 hover:bg-red-50 hover:border-red-200 hover:text-red-600 text-slate-600 font-medium py-2.5 px-4 rounded-xl text-sm transition-colors"
                >
                  <LogOut className="w-4 h-4" /> Sign Out
                </button>
              </div>
            </div>
          ) : (
            <div>
              <div className="text-center mb-6">
                <h1 className="text-xl font-bold text-[#0f172a]">
                  Sign in to EDU YODHA
                </h1>
                <p className="text-slate-500 text-sm mt-1">
                  Use the Google account you want for your study notes &amp; Google Drive access.
                </p>
              </div>

              {error && (
                <div className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-700 mb-5">
                  <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div className="py-2">
                <GoogleSignInButton
                  onCredential={handleGoogleCredential}
                  onError={(msg) => setError(msg)}
                  loading={signingIn}
                  text="continue_with"
                />
              </div>

              <div className="mt-6 pt-5 border-t border-slate-100 space-y-2.5">
                {[
                  {
                    icon: <Zap className="w-4 h-4 text-emerald-600 shrink-0" />,
                    text: 'Auto-fills your Gmail at checkout—no typos on Drive access',
                  },
                  {
                    icon: <Package className="w-4 h-4 text-[#1e40af] shrink-0" />,
                    text: 'One-click access to all your purchased notes in My Orders',
                  },
                  {
                    icon: <ShieldCheck className="w-4 h-4 text-slate-600 shrink-0" />,
                    text: 'Verified securely with Google OAuth—no password needed',
                  },
                ].map((item, idx) => (
                  <div key={idx} className="flex items-start gap-2.5 text-xs text-slate-600">
                    {item.icon}
                    <span>{item.text}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <p className="text-center text-slate-400 text-xs mt-6">
          EDU YODHA LLP · Official Student Portal ·{' '}
          <Link href="/notes" className="text-cyan-400 hover:underline">
            Browse Notes
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function StudentLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[calc(100vh-4rem)] bg-[#0f172a] flex items-center justify-center text-slate-300 text-sm">
          Loading…
        </div>
      }
    >
      <StudentLoginContent />
    </Suspense>
  );
}

'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, CheckCircle2, KeyRound, Lock } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { ReefTrackLogo } from '@/components/icons/AnimatedIcons';

function ResetPasswordInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialToken = searchParams.get('token') || '';

  const [token, setToken] = useState(initialToken);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const redirectTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current !== null) {
        window.clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Unable to reset password.');
        return;
      }
      setDone(true);
      toast.success(data.message);
      redirectTimerRef.current = window.setTimeout(() => router.push('/login'), 1800);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#eef5f7] dark:bg-[#08151f] flex flex-col">
      <div
        className="h-1.5 w-full bg-gradient-to-r from-[#132b3a] via-[#1d6f82] to-[#5f95a3]"
        aria-hidden="true"
      />
      <div className="flex flex-1 items-center justify-center px-4 py-8 sm:px-6">
        <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0b1b26] shadow-[0_18px_50px_rgba(12,34,47,0.12)] border border-border overflow-hidden">
          <div className="flex h-16 items-center justify-between border-b border-border px-6">
            <Link href="/">
              <ReefTrackLogo />
            </Link>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/login">
                <ArrowLeft className="h-4 w-4" /> Login
              </Link>
            </Button>
          </div>

          <div className="p-6 sm:p-8">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#e4f3f6] dark:bg-[#143444] text-[#1d6f82] dark:text-[#7dd3e8]">
              <KeyRound className="h-5 w-5" />
            </div>
            <h1 className="mt-3 font-display text-xl font-extrabold text-foreground">
              Complete Password Reset
            </h1>
            <p className="mt-1 text-xs text-muted-foreground">
              Enter your one-time reset token (valid for 1 hour) and choose a strong new password.
            </p>

            {done ? (
              <div className="mt-6 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 p-5 text-center space-y-2">
                <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" />
                <div className="font-semibold text-sm text-emerald-900 dark:text-emerald-200">
                  Password Reset Successful
                </div>
                <p className="text-xs text-emerald-800 dark:text-emerald-300">
                  Redirecting you to the ReefTrack login page...
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                <div className="space-y-1">
                  <Label htmlFor="reset-token">One-Time Reset Token</Label>
                  <Input
                    id="reset-token"
                    required
                    value={token}
                    onChange={(e) => setToken(e.target.value)}
                    placeholder="Paste token from reset link"
                    className="font-mono text-xs"
                  />
                </div>

                <div className="space-y-1">
                  <Label htmlFor="new-pw">New Password (min 8 chars)</Label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="new-pw"
                      type="password"
                      required
                      minLength={8}
                      className="pl-9"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="confirm-pw">Confirm New Password</Label>
                  <Input
                    id="confirm-pw"
                    type="password"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                </div>

                <Button type="submit" className="w-full" disabled={submitting}>
                  {submitting ? 'Updating Password...' : 'Set New Password'}
                </Button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#eef5f7] dark:bg-[#08151f] flex items-center justify-center text-[#132b3a] dark:text-white text-sm">
          Loading password reset...
        </div>
      }
    >
      <ResetPasswordInner />
    </Suspense>
  );
}

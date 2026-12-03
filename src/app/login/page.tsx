'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  FlaskConical,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  UserPlus,
  Wrench,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input, Label, Textarea } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/primitives';
import { ReefTrackLogo } from '@/components/icons/AnimatedIcons';

type RoleKey = 'FACULTY_RESEARCHER' | 'STUDENT_TECHNICIAN' | 'BFAR_LGU_OFFICIAL';

const SHOW_DEMO_PANEL = process.env.NEXT_PUBLIC_DEMO_MODE === 'true';

const ROLES: {
  key: RoleKey;
  label: string;
  desc: string;
  demoEmail: string;
  headerBg: string;
  badgeText: string;
  Icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    key: 'FACULTY_RESEARCHER',
    label: 'Faculty / Researcher',
    desc: 'Validate batches, optimize rules, manage accounts & export research analytics.',
    demoEmail: 'faculty@dorsu.edu.ph',
    headerBg: 'bg-[#1d6f82]',
    badgeText: 'Admin & Research Oversight',
    Icon: FlaskConical,
  },
  {
    key: 'STUDENT_TECHNICIAN',
    label: 'Student Technician',
    desc: 'Encode batches, update curing/QC, scan QR labels, log GPS & field photos.',
    demoEmail: 'technician@dorsu.edu.ph',
    headerBg: 'bg-[#216e75]',
    badgeText: 'Mobile Production & Field Ops',
    Icon: Wrench,
  },
  {
    key: 'BFAR_LGU_OFFICIAL',
    label: 'BFAR / LGU Officials',
    desc: 'Read-only access to validated records, GIS sites & immutable compliance audits.',
    demoEmail: 'bfar@davaooriental.gov.ph',
    headerBg: 'bg-[#df583b]',
    badgeText: 'Regulatory Compliance Auditor',
    Icon: ShieldCheck,
  },
];

function LoginPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialRole = (searchParams.get('role') as RoleKey) || 'FACULTY_RESEARCHER';
  const initialTab = searchParams.get('tab') === 'register' ? 'register' : 'login';
  const nextPath = searchParams.get('next');

  const [selectedRole, setSelectedRole] = useState<RoleKey>(
    ROLES.some((r) => r.key === initialRole) ? initialRole : 'FACULTY_RESEARCHER'
  );
  const [mode, setMode] = useState<'login' | 'register'>(initialTab);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [fullName, setFullName] = useState('');
  const [organization, setOrganization] = useState('DOrSU ACRPF');
  const [submitting, setSubmitting] = useState(false);

  // Forgot Password modal
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotNote, setForgotNote] = useState('');
  const [forgotSending, setForgotSending] = useState(false);

  const activeRoleMeta = ROLES.find((r) => r.key === selectedRole) ?? ROLES[0];

  const handleDemoFill = (role: RoleKey) => {
    const meta = ROLES.find((r) => r.key === role)!;
    setSelectedRole(role);
    setMode('login');
    setEmail(meta.demoEmail);
    setPassword('ReefTrack2026!');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (mode === 'login') {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password, selectedRole, rememberMe }),
        });
        const data = await res.json();
        if (!res.ok) {
          toast.error(data.error || 'Unable to sign in.');
          return;
        }
        toast.success(`Welcome back, ${data.user.fullName}`);
        const isSafeNext = (p: string | null): p is string =>
          Boolean(p && p.startsWith('/') && !p.startsWith('//') && !p.startsWith('/\\'));
        const target = isSafeNext(nextPath) ? nextPath : data.redirectTo;
        router.push(target);
        router.refresh();
      } else {
        const res = await fetch('/api/auth/register-request', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fullName,
            email,
            password,
            role: selectedRole,
            organization,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          toast.error(data.error || 'Unable to submit request.');
          return;
        }
        toast.success(data.message);
        setMode('login');
        setPassword('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotSending(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: forgotEmail, note: forgotNote }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Unable to submit request.');
        return;
      }
      toast.success(data.message);
      setForgotOpen(false);
      setForgotEmail('');
      setForgotNote('');
    } finally {
      setForgotSending(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#eef5f7] dark:bg-[#08151f] flex flex-col">
      <div
        className="h-1.5 w-full bg-gradient-to-r from-[#132b3a] via-[#1d6f82] to-[#5f95a3]"
        aria-hidden="true"
      />
      <div className="flex flex-1 items-center justify-center px-4 py-6 sm:px-6 lg:px-10">
        <div className="w-full max-w-[1240px] overflow-hidden rounded-2xl bg-white dark:bg-[#0b1b26] shadow-[0_18px_50px_rgba(12,34,47,0.12)] border border-border">
        {/* Top Minimal Bar */}
        <div className="flex h-16 items-center justify-between border-b border-border px-5 sm:px-8">
          <Link href="/">
            <ReefTrackLogo />
          </Link>
          <Button variant="ghost" size="sm" asChild>
            <Link href="/">
              <ArrowLeft className="h-4 w-4" />
              Back to Overview
            </Link>
          </Button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left Column: Role Selection (matches Fig. 12!) */}
          <div className="lg:col-span-7 p-6 sm:p-10 bg-[#f6fafc] dark:bg-[#0e212e] border-b lg:border-b-0 lg:border-r border-border">
            <Badge variant="teal" className="mb-3">
              <Lock className="h-3 w-3" /> Secure NIST RBAC Gateway
            </Badge>

            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#132b3a] dark:text-white">
              Sign in to your ReefTrack Workspace
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Select your facility role first, then enter your assigned credentials or submit an access request for Faculty approval.
            </p>

            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {ROLES.map((r) => {
                const Icon = r.Icon;
                const active = selectedRole === r.key;
                return (
                  <button
                    key={r.key}
                    type="button"
                    onClick={() => setSelectedRole(r.key)}
                    className={`relative rounded-xl border p-4 text-left transition-all cursor-pointer ${
                      active
                        ? 'border-[#1d6f82] bg-white dark:bg-[#122b3b] ring-2 ring-[#1d6f82]/25 shadow-sm'
                        : 'border-border bg-white/70 dark:bg-[#0c1e2a] hover:bg-white dark:hover:bg-[#112736]'
                    }`}
                  >
                    <div
                      className={`inline-flex h-9 w-9 items-center justify-center rounded-lg text-white ${r.headerBg}`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="mt-3 font-display text-sm font-bold text-foreground">
                      {r.label}
                    </div>
                    <p className="mt-1 text-[11px] text-muted-foreground leading-relaxed">
                      {r.desc}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Defense Demo Panel — Strictly gated behind NEXT_PUBLIC_DEMO_MODE=true */}
            {SHOW_DEMO_PANEL && (
              <div className="mt-7 rounded-xl border border-dashed border-[#9cc2cf] dark:border-[#24495e] bg-white/80 dark:bg-[#0b1b26] p-4">
                <div className="flex items-center gap-2 text-xs font-bold text-[#132b3a] dark:text-white">
                  <KeyRound className="h-3.5 w-3.5 text-[#df583b]" />
                  Capstone Defense Demo Accounts (Password:{' '}
                  <code className="font-mono">ReefTrack2026!</code>)
                </div>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {ROLES.map((r) => (
                    <Button
                      key={r.key}
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => handleDemoFill(r.key)}
                      className="text-xs"
                    >
                      Fill {r.label.split(' / ')[0]}
                    </Button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Auth Card */}
          <div className="lg:col-span-5 p-6 sm:p-10 flex flex-col justify-center">
            <motion.div
              key={selectedRole}
              initial={{ opacity: 0.7, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              className={`rounded-t-xl px-5 py-4 text-white ${activeRoleMeta.headerBg}`}
            >
              <div className="text-[10px] font-semibold uppercase tracking-[0.18em] opacity-85">
                Selected Role
              </div>
              <div className="mt-0.5 font-display text-lg font-bold">
                {activeRoleMeta.label}
              </div>
              <div className="text-[11px] opacity-90">{activeRoleMeta.badgeText}</div>
            </motion.div>

            <div className="rounded-b-xl border border-t-0 border-border bg-card p-5">
              <div className="grid grid-cols-2 rounded-lg bg-muted p-1 mb-5">
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className={`rounded-md py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    mode === 'login'
                      ? 'bg-card text-foreground shadow-xs'
                      : 'text-muted-foreground'
                  }`}
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => setMode('register')}
                  className={`rounded-md py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    mode === 'register'
                      ? 'bg-card text-foreground shadow-xs'
                      : 'text-muted-foreground'
                  }`}
                >
                  Request Access
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === 'register' && (
                  <>
                    <div className="space-y-1.5">
                      <Label htmlFor="fullName">Full Name</Label>
                      <Input
                        id="fullName"
                        required
                        placeholder="e.g., Maria Clara Santos"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="org">Office / Unit</Label>
                      <Input
                        id="org"
                        required
                        placeholder="DOrSU ACRPF / BFAR XI / Mati ENRO"
                        value={organization}
                        onChange={(e) => setOrganization(e.target.value)}
                      />
                    </div>
                  </>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="email">Institutional Email</Label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="email"
                      type="email"
                      required
                      className="pl-9"
                      placeholder={activeRoleMeta.demoEmail}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="password">Password</Label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="password"
                      type="password"
                      required
                      minLength={mode === 'register' ? 8 : 6}
                      className="pl-9"
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </div>
                </div>

                {mode === 'login' && (
                  <div className="flex items-center justify-between text-xs">
                    <label className="inline-flex items-center gap-2 text-muted-foreground cursor-pointer">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="accent-[#1d6f82]"
                      />
                      Remember me (7d)
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotEmail(email);
                        setForgotOpen(true);
                      }}
                      className="font-semibold text-[#1d6f82] hover:underline cursor-pointer"
                    >
                      Forgot Password?
                    </button>
                  </div>
                )}

                {mode === 'register' && (
                  <p className="rounded-md bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-900 p-2.5 text-[11px] text-amber-800 dark:text-amber-300 leading-relaxed">
                    New accounts enter a <strong>Pending Approval</strong> queue and require Faculty/Researcher activation before sign-in is allowed.
                  </p>
                )}

                <Button
                  type="submit"
                  disabled={submitting}
                  className="w-full"
                  variant={selectedRole === 'BFAR_LGU_OFFICIAL' ? 'coral' : 'default'}
                >
                  {mode === 'register' && <UserPlus className="h-4 w-4" />}
                  {submitting
                    ? 'Processing...'
                    : mode === 'login'
                      ? `Login as ${activeRoleMeta.label}`
                      : 'Submit Access Request'}
                </Button>
              </form>
            </div>
          </div>
        </div>
      </div>

      {/* Forgot Password Modal */}
      <Dialog open={forgotOpen} onOpenChange={setForgotOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-[#1d6f82]" />
              Request Password Reset
            </DialogTitle>
            <DialogDescription>
              Submit a password recovery request. Your DOrSU Faculty/Researcher administrator will issue a 1-hour single-use reset link.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleForgotSubmit} className="space-y-3.5">
            <div className="space-y-1">
              <Label htmlFor="forgot-email">Registered Email</Label>
              <Input
                id="forgot-email"
                type="email"
                required
                placeholder="name@dorsu.edu.ph"
                value={forgotEmail}
                onChange={(e) => setForgotEmail(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="forgot-note">Optional Note for Administrator</Label>
              <Textarea
                id="forgot-note"
                placeholder="e.g., Locked out on field tablet during Pujada Bay survey"
                value={forgotNote}
                onChange={(e) => setForgotNote(e.target.value)}
              />
            </div>
            <div className="flex items-center justify-between pt-1">
              <Link
                href="/reset-password"
                className="text-xs font-semibold text-[#1d6f82] hover:underline"
              >
                Already have a reset token?
              </Link>
              <Button type="submit" size="sm" disabled={forgotSending}>
                {forgotSending ? 'Submitting...' : 'Submit Request'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#eef5f7] dark:bg-[#08151f] flex items-center justify-center text-[#132b3a] dark:text-white text-sm">
          Loading ReefTrack authentication...
        </div>
      }
    >
      <LoginPageInner />
    </Suspense>
  );
}

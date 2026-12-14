'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, ArrowRight, Layers } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { FormField, Input } from '@/components/ui/FormControls';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { ApiClientError } from '@/lib/api';

const DEMO_ACCOUNTS = [
  { name: 'Alex Mercer', role: 'Owner', email: 'alex.owner@devflow.demo' },
  { name: 'Maya Lin', role: 'Admin', email: 'maya.admin@devflow.demo' },
  { name: 'Liam Patel', role: 'Member', email: 'liam.member@devflow.demo' },
  { name: 'Sophia Alvarez', role: 'Viewer', email: 'sophia.viewer@devflow.demo' },
];

export default function LoginPage() {
  const router = useRouter();
  const { user, loading, login } = useAuth();
  const { showToast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && user) {
      router.replace('/dashboard');
    }
  }, [loading, user, router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError('Email and password are required.');
      return;
    }

    setSubmitting(true);
    try {
      await login(email.trim(), password);
      showToast({ variant: 'success', title: 'Welcome back to DevFlow' });
      router.push('/dashboard');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to sign in');
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemoCredentials(demoEmail: string) {
    setEmail(demoEmail);
    setPassword('DemoPass123!');
    setError(null);
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-canvas px-4 py-12 text-foreground">
      <div className="absolute right-4 top-4 sm:right-6 sm:top-6">
        <ThemeToggle compact />
      </div>

      <div className="w-full max-w-md space-y-6 rounded-2xl border border-border bg-surface p-7 shadow-card sm:p-8">
        <div className="text-center">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white shadow-xs">
              <Layers className="h-4 w-4" aria-hidden="true" />
            </div>
            <span className="text-xl font-bold tracking-tight text-foreground">DevFlow</span>
          </Link>
          <h1 className="mt-5 text-2xl font-bold tracking-tight text-foreground">
            Sign in to your account
          </h1>
          <p className="mt-1 text-sm text-foreground-subtle">
            Access your workspaces, Kanban boards, and live project metrics.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-700 dark:border-rose-900/70 dark:bg-rose-950/50 dark:text-rose-300"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField id="email" label="Email address">
            <Input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="alex.owner@devflow.demo"
            />
          </FormField>

          <FormField id="password" label="Password">
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </FormField>

          <Button type="submit" loading={submitting} className="w-full">
            Sign In
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </form>

        <div className="rounded-xl border border-border bg-surface-muted/70 p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-foreground-subtle">
            Seeded Demo Accounts (DemoPass123!)
          </p>
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            {DEMO_ACCOUNTS.map((acct) => (
              <button
                key={acct.email}
                type="button"
                onClick={() => fillDemoCredentials(acct.email)}
                className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-left text-xs transition-colors hover:border-brand-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                <span className="block font-semibold text-foreground">{acct.name}</span>
                <span className="text-foreground-subtle">{acct.role}</span>
              </button>
            ))}
          </div>
        </div>

        <p className="text-center text-sm text-foreground-muted">
          Don&apos;t have an account?{' '}
          <Link
            href="/register"
            className="font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400 dark:hover:text-brand-300"
          >
            Create one
          </Link>
        </p>
      </div>
    </div>
  );
}

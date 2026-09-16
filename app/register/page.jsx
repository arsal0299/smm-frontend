'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { api } from '@/lib/client';
import { VaultMark } from '@/components/AppShell';

function RegisterForm() {
  const router = useRouter();
  const params = useSearchParams();
  const ref = params.get('ref') || '';
  const [form, setForm] = useState({ full_name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const res = await api('/api/auth/register', { method: 'POST', body: { ...form, ref } });
    setBusy(false);
    if (res.error) return setError(res.error);
    if (res.needsEmailConfirm) return setError('Account created! Please confirm your email, then sign in.');
    router.push('/dashboard');
    router.refresh();
  };

  return (
    <div className="w-full max-w-md animate-riseIn">
      <Link href="/" className="focus-ring mb-7 flex items-center justify-center gap-2.5">
        <VaultMark size={34} />
        <span className="font-display text-3xl font-bold">Vaultline</span>
      </Link>
      <div className="vault-card p-7 shadow-lift">
        <h1 className="font-display text-2xl font-bold">Open your vault</h1>
        <p className="mt-1 text-sm text-[var(--c-dim)]">
          {ref ? <>Invited with code <b className="text-brass">{ref}</b> — you both earn when your first order completes.</> : 'Free to join. Top up only when you are ready to buy.'}
        </p>
        <form onSubmit={submit} className="mt-6 space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--c-dim)]">Full name</span>
            <input required value={form.full_name} onChange={set('full_name')} className="field" placeholder="Ali Khan" />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--c-dim)]">Email</span>
            <input type="email" required value={form.email} onChange={set('email')} className="field" placeholder="you@example.com" autoComplete="email" />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--c-dim)]">Password</span>
            <input type="password" required minLength={6} value={form.password} onChange={set('password')} className="field" placeholder="At least 6 characters" autoComplete="new-password" />
          </label>
          {error && <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-300">{error}</div>}
          <button type="submit" disabled={busy} className="btn btn-brass w-full !py-3">{busy ? 'Creating…' : 'Create account'}</button>
        </form>
        <p className="mt-5 text-center text-sm text-[var(--c-dim)]">
          Already have an account? <Link href="/login" className="font-semibold text-brass hover:underline">Sign in</Link>
        </p>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <Suspense fallback={null}><RegisterForm /></Suspense>
    </div>
  );
}

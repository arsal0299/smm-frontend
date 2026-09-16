'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/client';
import { VaultMark } from '@/components/AppShell';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const res = await api('/api/auth/login', { method: 'POST', body: { email, password } });
    setBusy(false);
    if (res.error) return setError(res.error);
    router.push('/dashboard');
    router.refresh();
  };

  const quick = (e, p) => { setEmail(e); setPassword(p); };

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md animate-riseIn">
        <Link href="/" className="focus-ring mb-7 flex items-center justify-center gap-2.5">
          <VaultMark size={34} />
          <span className="font-display text-3xl font-bold">Vaultline</span>
        </Link>
        <div className="vault-card p-7 shadow-lift">
          <h1 className="font-display text-2xl font-bold">Welcome back</h1>
          <p className="mt-1 text-sm text-[var(--c-dim)]">Sign in to your vault.</p>
          <form onSubmit={submit} className="mt-6 space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--c-dim)]">Email</span>
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="field" placeholder="you@example.com" autoComplete="email" />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--c-dim)]">Password</span>
              <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="field" placeholder="••••••••" autoComplete="current-password" />
            </label>
            {error && <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-300">{error}</div>}
            <button type="submit" disabled={busy} className="btn btn-brass w-full !py-3">{busy ? 'Signing in…' : 'Sign in'}</button>
          </form>
          <p className="mt-5 text-center text-sm text-[var(--c-dim)]">
            New here? <Link href="/register" className="font-semibold text-brass hover:underline">Create an account</Link>
          </p>
          <div className="mt-5 rounded-xl border border-dashed border-[var(--c-line)] p-3.5 text-center text-xs text-[var(--c-dim)]">
            Demo access:
            <button type="button" onClick={() => quick('demo@vaultline.app', 'demo123')} className="mx-1 font-semibold text-brass hover:underline">user demo</button>·
            <button type="button" onClick={() => quick('admin@vaultline.app', 'admin123')} className="mx-1 font-semibold text-brass hover:underline">admin demo</button>
          </div>
        </div>
      </div>
    </div>
  );
}

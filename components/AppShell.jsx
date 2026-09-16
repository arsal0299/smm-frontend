'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import ThemeToggle from './ThemeToggle';
import Bell from './Bell';

const NAV = [
  { href: '/dashboard', label: 'Dashboard', icon: 'M3 13h8V3H3v10zm10 8h8V11h-8v10zM3 21h8v-6H3v6zM13 9h8V3h-8v6z' },
  { href: '/dashboard/buy', label: 'Buy Number', icon: 'M12 5v14m7-7H5' },
  { href: '/dashboard/orders', label: 'My Orders', icon: 'M4 6h16M4 12h16M4 18h10' },
  { href: '/dashboard/wallet', label: 'Wallet', icon: 'M3 7h18v10H3zM3 10h18M7 14h3' },
  { href: '/dashboard/referral', label: 'Invite & Earn', icon: 'M8 12h8m-4-4v8m7-4a7 7 0 11-14 0 7 7 0 0114 0z' },
  { href: '/dashboard/reviews', label: 'Reviews', icon: 'M12 3l2.7 5.7 6.3.8-4.6 4.3 1.2 6.2-5.6-3.1-5.6 3.1 1.2-6.2L3 9.5l6.3-.8L12 3z' },
  { href: '/dashboard/support', label: 'Support', icon: 'M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2v10z' },
  { href: '/dashboard/profile', label: 'Profile', icon: 'M12 12a4 4 0 100-8 4 4 0 000 8zm0 2c-4 0-7 2.5-7 5.5V21h14v-1.5c0-3-3-5.5-7-5.5z' },
];

export default function AppShell({ user, siteName, children, announcement }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const logout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  };

  return (
    <div className="flex min-h-screen">
      {/* sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-[var(--c-line)] bg-[var(--c-surface)] transition-transform lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <Link href="/" className="focus-ring flex items-center gap-2.5 px-5 py-5">
          <VaultMark />
          <span className="font-display text-xl font-bold tracking-tight">{siteName}</span>
        </Link>
        <nav className="mt-1 flex-1 space-y-1 overflow-y-auto px-3">
          {NAV.map((n) => {
            const active = pathname === n.href || (n.href !== '/dashboard' && pathname.startsWith(n.href));
            return (
              <Link
                key={n.href}
                href={n.href}
                onClick={() => setOpen(false)}
                className={`focus-ring flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all ${active ? 'bg-brass/[0.13] text-brass shadow-[inset_0_0_0_1px_rgba(201,162,39,0.35)]' : 'text-[var(--c-dim)] hover:bg-white/[0.04] hover:text-[var(--c-ink)]'}`}
              >
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={n.icon} /></svg>
                {n.label}
              </Link>
            );
          })}
          {user.role !== 'user' && (
            <Link href="/admin" className="focus-ring mt-3 flex items-center gap-3 rounded-xl border border-brass/30 bg-brass/[0.08] px-3.5 py-2.5 text-sm font-semibold text-brass">
              ⚡ Admin Panel
            </Link>
          )}
        </nav>
        <div className="border-t border-[var(--c-line)] p-4">
          <button onClick={logout} className="btn btn-ghost w-full">Sign out</button>
        </div>
      </aside>

      {open && <div className="fixed inset-0 z-30 bg-black/60 lg:hidden" onClick={() => setOpen(false)} />}

      {/* main */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-[var(--c-line)] bg-[color-mix(in_srgb,var(--c-base)_86%,transparent)] px-4 py-3 backdrop-blur-md lg:px-7">
          <button className="focus-ring rounded-lg p-2 hover:bg-white/5 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
          </button>
          <div className="min-w-0 flex-1 truncate font-display text-[15px] font-semibold text-[var(--c-dim)]">
            Welcome back, <span className="text-[var(--c-ink)]">{user.full_name?.split(' ')[0]}</span>
          </div>
          <Link href="/dashboard/wallet" className="focus-ring hidden items-center gap-2 rounded-full border border-brass/40 bg-brass/10 px-3.5 py-1.5 text-sm font-bold text-brass sm:flex">
            Rs {Number(user.wallet_balance || 0).toLocaleString('en-PK')}
          </Link>
          <Bell />
          <ThemeToggle />
        </header>
        {announcement && (
          <div className="border-b border-brass/25 bg-brass/[0.08] px-5 py-2 text-center text-sm text-brass">
            📣 {announcement}
          </div>
        )}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 lg:px-7 lg:py-8">{children}</main>
      </div>
    </div>
  );
}

export function VaultMark({ size = 30 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden>
      <defs>
        <linearGradient id="vm" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#E3C566" /><stop offset="100%" stopColor="#C9A227" />
        </linearGradient>
      </defs>
      <rect x="3" y="3" width="34" height="34" rx="9" fill="none" stroke="url(#vm)" strokeWidth="2.6" />
      <circle cx="20" cy="20" r="9.5" fill="none" stroke="url(#vm)" strokeWidth="2.6" />
      <path d="M20 13v-4M20 31v-4M13 20H9M31 20h-4M15 15l-2.4-2.4M27.4 27.4L25 25" stroke="#E3C566" strokeWidth="2" strokeLinecap="round" />
      <circle cx="20" cy="20" r="2.6" fill="#E3C566" />
    </svg>
  );
}

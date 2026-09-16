'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { VaultMark } from './AppShell';
import ThemeToggle from './ThemeToggle';

const NAV = [
  { href: '/admin', label: 'Overview & Health', icon: '◎', roles: ['superadmin', 'admin', 'support'] },
  { href: '/admin/orders', label: 'Live Orders', icon: '⚡', roles: ['superadmin', 'admin'] },
  { href: '/admin/inbox', label: 'Chat & Tickets', icon: '✉', roles: ['superadmin', 'admin', 'support'] },
  { href: '/admin/users', label: 'Users', icon: '☰', roles: ['superadmin', 'admin'] },
  { href: '/admin/catalog', label: 'Services & Margins', icon: '◇', roles: ['superadmin', 'admin'] },
  { href: '/admin/payments', label: 'Payments & Reviews', icon: '₨', roles: ['superadmin', 'admin'] },
  { href: '/admin/settings', label: 'Settings & SEO', icon: '⚙', roles: ['superadmin', 'admin'] },
  { href: '/admin/audit', label: 'Audit Log', icon: '⌗', roles: ['superadmin', 'admin'] },
];

export default function AdminShell({ user, siteName, children }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const logout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  };

  const nav = NAV.filter((n) => n.roles.includes(user.role));

  return (
    <div className="flex min-h-screen">
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-[var(--c-line)] bg-[var(--c-surface)] transition-transform lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex items-center gap-2.5 px-5 py-5">
          <VaultMark />
          <div>
            <div className="font-display text-lg font-bold leading-none">{siteName}</div>
            <div className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.22em] text-brass">Control Room</div>
          </div>
        </div>
        <nav className="mt-1 flex-1 space-y-1 overflow-y-auto px-3">
          {nav.map((n) => {
            const active = pathname === n.href || (n.href !== '/admin' && pathname.startsWith(n.href));
            return (
              <Link key={n.href} href={n.href} onClick={() => setOpen(false)}
                className={`focus-ring flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all ${active ? 'bg-brass/[0.13] text-brass shadow-[inset_0_0_0_1px_rgba(201,162,39,0.35)]' : 'text-[var(--c-dim)] hover:bg-white/[0.04] hover:text-[var(--c-ink)]'}`}>
                <span className="w-4 text-center text-base leading-none">{n.icon}</span>
                {n.label}
              </Link>
            );
          })}
          <Link href="/dashboard" className="focus-ring mt-3 flex items-center gap-3 rounded-xl border border-[var(--c-line)] px-3.5 py-2.5 text-sm font-semibold text-[var(--c-dim)] hover:text-[var(--c-ink)]">
            <span className="w-4 text-center text-base leading-none">↩</span> User view
          </Link>
        </nav>
        <div className="border-t border-[var(--c-line)] p-4">
          <div className="mb-2.5 px-1 text-xs text-[var(--c-dim)]">Signed in as <b className="text-[var(--c-ink)]">{user.full_name}</b> ({user.role})</div>
          <button onClick={logout} className="btn btn-ghost w-full">Sign out</button>
        </div>
      </aside>

      {open && <div className="fixed inset-0 z-30 bg-black/60 lg:hidden" onClick={() => setOpen(false)} />}

      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-[var(--c-line)] bg-[color-mix(in_srgb,var(--c-base)_86%,transparent)] px-4 py-3 backdrop-blur-md lg:px-7">
          <button className="focus-ring rounded-lg p-2 hover:bg-white/5 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
          </button>
          <div className="flex-1 font-display text-[15px] font-semibold text-[var(--c-dim)]">{siteName} · Admin</div>
          <ThemeToggle />
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 lg:px-7 lg:py-8">{children}</main>
      </div>
    </div>
  );
}

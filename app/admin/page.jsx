'use client';
import Link from 'next/link';
import { useState } from 'react';
import { api, useLive } from '@/lib/client';
import { fmtPKR, timeAgo } from '@/lib/format';
import Loader from '@/components/Loader';
import { Card, StatCard, Badge, Toggle, Toast } from '@/components/ui';

const HEALTH_META = {
  mrf_api: { label: 'Provider API', desc: 'Reachable · balance healthy' },
  supabase_db: { label: 'Database (Supabase)', desc: 'Read/write round-trip' },
  heroku_worker: { label: 'Background worker', desc: 'Poll-loop heartbeat' },
  stuck_orders: { label: 'Stuck orders', desc: 'Pending past expiry' },
  vercel_functions: { label: 'Web functions', desc: 'API routes responding' },
};

export default function AdminOverview() {
  const { data, loading, refresh } = useLive('/api/admin/overview', 5000);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);

  if (loading || !data) return <div className="grid place-items-center py-28"><Loader label="Reading control room…" /></div>;
  const { stats, health, announcement } = data;

  const setMaintenance = async (v) => {
    setBusy(true);
    const res = await api('/api/admin/settings', { method: 'POST', body: { maintenance_mode: v } });
    setBusy(false);
    if (res.error) return setToast({ type: 'error', msg: res.error });
    setToast({ type: 'ok', msg: v ? 'Maintenance mode ON — users now see the maintenance page.' : 'Maintenance mode OFF — site is live.' });
    refresh();
    setTimeout(() => setToast(null), 3500);
  };

  return (
    <div className="animate-riseIn space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold">Overview</h1>
        {data.maintenance && <Badge tone="rust">MAINTENANCE MODE ON</Badge>}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Users" value={stats.users} sub="registered accounts" />
        <StatCard label="Orders today" value={stats.orders_today} accent />
        <StatCard label="Revenue (completed)" value={fmtPKR(stats.revenue)} sub={`est. profit ${fmtPKR(stats.profit)}`} />
        <StatCard label="Wallet liability" value={fmtPKR(stats.wallet_liability)} sub="held in user wallets" />
      </div>

      {/* quick queues */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <QueueCard href="/admin/orders" label="Pending orders" value={stats.pending_orders} tone="brass" />
        <QueueCard href="/admin/payments" label="Top-ups awaiting approval" value={stats.pending_topups} tone="brass" />
        <QueueCard href="/admin/inbox" label="Open tickets" value={stats.open_tickets} tone="dim" />
        <QueueCard href="/admin/inbox?tab=chat" label="Unread chats" value={stats.unread_chats} tone="emerald" />
      </div>

      {/* maintenance + announcement */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h3 className="font-display text-base font-bold">Maintenance mode</h3>
          <p className="mt-1 text-xs text-[var(--c-dim)]">Blocks the site for everyone except admins. Message is editable in Settings → Maintenance.</p>
          <div className="mt-3.5 flex items-center gap-3">
            <Toggle checked={data.maintenance} onChange={setMaintenance} label={data.maintenance ? 'Site is in maintenance' : 'Site is live'} />
          </div>
        </Card>
        <BroadcastCard current={announcement} onDone={(msg) => setToast(msg)} refresh={refresh} />
      </div>

      {/* system health */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-lg font-bold">System Health</h2>
          <span className="text-xs text-[var(--c-dim)]">auto-refreshing · checks run every minute</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(health || []).map((h) => {
            const meta = HEALTH_META[h.check_type] || { label: h.check_type, desc: '' };
            const tone = h.status === 'ok' ? 'emerald' : h.status === 'warning' ? 'brass' : 'rust';
            return (
              <Card key={h.check_type} className="flex items-start gap-3.5 p-4.5 p-5">
                <span className={`mt-0.5 h-3.5 w-3.5 shrink-0 rounded-full ${h.status === 'ok' ? 'bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,.7)]' : h.status === 'warning' ? 'bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,.7)]' : 'bg-red-400 shadow-[0_0_10px_rgba(248,113,113,.7)]'}`} />
                <div className="min-w-0">
                  <div className="text-sm font-bold">{meta.label}</div>
                  <div className="truncate text-xs text-[var(--c-dim)]" title={h.message}>{h.message}</div>
                  <div className="mt-1 text-[10px] text-[var(--c-dim)]">{timeAgo(h.checked_at)}</div>
                </div>
                <Badge tone={tone}>{h.status}</Badge>
              </Card>
            );
          })}
        </div>
      </section>
      <Toast toast={toast} />
    </div>
  );
}

function QueueCard({ href, label, value, tone }) {
  return (
    <Link href={href} className="vault-card group flex items-center justify-between p-4.5 p-5 transition-transform hover:-translate-y-0.5">
      <div>
        <div className="text-xs font-semibold uppercase tracking-wider text-[var(--c-dim)]">{label}</div>
        <div className="font-display mt-1 text-2xl font-bold">{value}</div>
      </div>
      <Badge tone={tone}>view</Badge>
    </Link>
  );
}

function BroadcastCard({ current, onDone, refresh }) {
  const [msg, setMsg] = useState(current?.message || '');
  const [busy, setBusy] = useState(false);
  const push = async () => {
    setBusy(true);
    const res = await api('/api/admin/announcements', { method: 'POST', body: { message: msg, active: true } });
    setBusy(false);
    if (res.error) return onDone({ type: 'error', msg: res.error });
    onDone({ type: 'ok', msg: 'Announcement is now live for all users.' });
    refresh();
  };
  const clear = async () => {
    setBusy(true);
    await api('/api/admin/announcements', { method: 'POST', body: { message: '', active: false } });
    setBusy(false);
    onDone({ type: 'ok', msg: 'Announcement cleared.' });
    refresh();
  };
  return (
    <Card className="p-5">
      <h3 className="font-display text-base font-bold">Broadcast announcement</h3>
      <p className="mt-1 text-xs text-[var(--c-dim)]">Shows a banner on every user page instantly.</p>
      <textarea rows={2} value={msg} onChange={(e) => setMsg(e.target.value)} className="field mt-3 resize-none" placeholder="e.g. Gold tier stock restocked — order now!" />
      <div className="mt-3 flex gap-2">
        <button onClick={push} disabled={busy || !msg.trim()} className="btn btn-brass">Push banner</button>
        {current && <button onClick={clear} disabled={busy} className="btn btn-ghost">Clear</button>}
      </div>
    </Card>
  );
}

'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useLive } from '@/lib/client';
import { fmtPKR, fmtDateTime, STATUS_META } from '@/lib/format';
import Loader from '@/components/Loader';
import { Card, Badge, EmptyState } from '@/components/ui';

const FILTERS = [
  { id: '', label: 'All' },
  { id: 'pending', label: 'Waiting' },
  { id: 'active', label: 'Active' },
  { id: 'completed', label: 'Completed' },
  { id: 'expired', label: 'Expired' },
  { id: 'cancelled', label: 'Cancelled' },
];

export default function OrdersPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const q = `search=${encodeURIComponent(search)}&status=${status}`;
  const { data, loading } = useLive(`/api/orders?${q}`, search || status ? 6000 : 4000);
  const orders = data?.orders || [];

  return (
    <div className="animate-riseIn space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="font-display text-2xl font-bold">My orders</h1>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search number, service, country…"
          className="field sm:w-72"
        />
      </div>

      <div className="flex flex-wrap gap-1.5">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            onClick={() => setStatus(f.id)}
            className={`focus-ring rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors ${status === f.id ? 'border-brass/60 bg-brass/15 text-brass' : 'border-[var(--c-line)] text-[var(--c-dim)] hover:text-[var(--c-ink)]'}`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading && !data ? (
        <div className="grid place-items-center py-24"><Loader /></div>
      ) : orders.length === 0 ? (
        <EmptyState icon="🗂" title="No orders here yet" body="Buy a number and it will show up in your history instantly." action={<Link href="/dashboard/buy" className="btn btn-brass mt-3">Buy a number</Link>} />
      ) : (
        <Card className="divide-y divide-[var(--c-line)] overflow-hidden">
          {orders.map((o) => (
            <Link key={o.id} href={`/dashboard/orders/${o.id}`} className="focus-ring flex flex-wrap items-center gap-3 px-4 py-3.5 transition-colors hover:bg-white/[0.03]">
              <span className="text-xl">{o.country?.flag_emoji}</span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-bold">
                  {o.service?.service_name} <span className="font-medium text-[var(--c-dim)]">· {o.tier_rank} tier</span>
                </div>
                <div className="text-xs text-[var(--c-dim)]">{o.phone_number} · {fmtDateTime(o.created_at)}</div>
              </div>
              {o.otp_code && (
                <span className={`font-display rounded-lg px-2.5 py-1 text-sm font-bold tracking-[0.15em] ${o.status === 'completed' ? 'bg-emerald-500/10 text-emerald-300' : 'bg-white/5 text-[var(--c-dim)]'}`}>
                  {o.otp_code}
                </span>
              )}
              <Badge tone={STATUS_META[o.status]?.tone || 'dim'}>{STATUS_META[o.status]?.label || o.status}</Badge>
              <span className="w-20 text-right text-sm font-bold">{fmtPKR(o.sold_price)}</span>
            </Link>
          ))}
        </Card>
      )}
    </div>
  );
}

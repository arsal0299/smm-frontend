'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { api, useLive } from '@/lib/client';
import { fmtPKR, fmtDateTime } from '@/lib/format';
import CountdownRing from '@/components/CountdownRing';
import Loader from '@/components/Loader';
import { Card, Badge, RefundBadge, Toast } from '@/components/ui';

export default function OrderDetailPage({ params }) {
  const { id } = params;
  const { data, loading, refresh } = useLive(`/api/orders/${id}`, 2000);
  const [cancelBusy, setCancelBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const [copied, setCopied] = useState(false);

  const order = data?.order;

  const times = useMemo(() => {
    if (!order) return {};
    const total = new Date(order.expires_at) - new Date(order.created_at);
    const remaining = new Date(order.expires_at) - Date.now();
    const lockedFor = new Date(order.cancel_locked_until) - Date.now();
    return { total, remaining, lockedFor };
  }, [order]);

  if (loading && !order) return <div className="grid place-items-center py-28"><Loader label="Fetching order…" /></div>;
  if (data?.error || !order) {
    return (
      <div className="py-24 text-center">
        <p className="text-[var(--c-dim)]">Order not found.</p>
        <Link href="/dashboard/orders" className="btn btn-ghost mt-4">Back to orders</Link>
      </div>
    );
  }

  const waiting = ['pending', 'active'].includes(order.status);
  const closed = ['expired', 'cancelled'].includes(order.status);
  const arrived = order.status === 'completed' || (order.otp_code && ['active', 'completed'].includes(order.status));
  const cancelLocked = times.lockedFor > 0 && !arrived;
  const lockSecs = Math.max(0, Math.ceil(times.lockedFor / 1000));

  const cancel = async () => {
    if (cancelBusy || cancelLocked) return;
    setCancelBusy(true);
    const res = await api(`/api/orders/${id}/cancel`, { method: 'POST' });
    setCancelBusy(false);
    if (res.error) {
      setToast({ type: 'error', msg: res.error });
      setTimeout(() => setToast(null), 4000);
      return;
    }
    refresh();
  };

  const copyNumber = async () => {
    try {
      await navigator.clipboard.writeText(order.phone_number);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { /* clipboard unavailable */ }
  };

  return (
    <div className="animate-riseIn mx-auto max-w-2xl space-y-5">
      <div className="flex items-center justify-between">
        <Link href="/dashboard/orders" className="focus-ring text-sm font-semibold text-[var(--c-dim)] hover:text-[var(--c-ink)]">← All orders</Link>
        <Badge tone={waiting ? 'brass' : arrived ? 'emerald' : 'dim'}>
          {arrived ? '✓ Code received' : waiting ? 'Waiting' : order.status === 'expired' ? 'Expired · refunded' : 'Cancelled · refunded'}
        </Badge>
      </div>

      {/* main waiting card */}
      <Card glow className="p-6 sm:p-8">
        <div className="flex flex-col items-center gap-6 text-center">
          <div className="text-sm font-semibold text-[var(--c-dim)]">
            {order.service?.service_name} · {order.country?.flag_emoji} {order.country?.name} · <span className="text-brass">{order.tier_rank}</span>
          </div>

          {waiting && !arrived && (
            <CountdownRing remainingMs={Math.max(0, times.remaining)} totalMs={times.total || 1} />
          )}

          {arrived ? (
            <div className="otp-pop">
              <div className="text-xs font-semibold uppercase tracking-[0.25em] text-emerald-300">Your code</div>
              <div className="font-display mt-2 text-[52px] font-black leading-none tracking-[0.18em] text-emerald-300" style={{ textShadow: '0 0 34px rgba(47,111,98,.55)' }}>
                {order.otp_code}
              </div>
            </div>
          ) : closed ? (
            <div className="py-4">
              <div className="font-display text-3xl font-bold text-[var(--c-dim)]">{order.status === 'expired' ? 'Time expired' : 'Cancelled'}</div>
              <p className="mx-auto mt-2 max-w-sm text-sm text-[var(--c-dim)]">
                No worries — <b className="text-emerald-300">{fmtPKR(order.sold_price)}</b> was returned to your wallet automatically.
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-1.5">
              <div className="text-xs font-semibold uppercase tracking-[0.25em] text-[var(--c-dim)]">Code will be here</div>
              <div className="font-display text-[52px] font-black leading-none tracking-[0.18em] text-[var(--c-line)]">••••••</div>
            </div>
          )}

          {/* number */}
          <div className="vault-card-flat flex w-full max-w-sm items-center justify-between px-4 py-3">
            <div className="text-left">
              <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--c-dim)]">Your number</div>
              <div className="font-display text-lg font-bold tracking-wide">{order.phone_number}</div>
            </div>
            <button onClick={copyNumber} className="btn btn-ghost !px-3 !py-1.5 !text-xs">{copied ? 'Copied ✓' : 'Copy'}</button>
          </div>
        </div>
      </Card>

      {/* meta + actions */}
      <Card className="p-5">
        <div className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
          <Meta k="Paid" v={fmtPKR(order.sold_price)} />
          <Meta k="Placed" v={fmtDateTime(order.created_at)} />
          <Meta k="Expires" v={fmtDateTime(order.expires_at)} />
          <Meta k="Refunded" v={order.refunded ? 'Yes — to wallet' : '—'} green={order.refunded} />
        </div>
        {waiting && (
          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
            <RefundBadge />
            <button
              onClick={cancel}
              disabled={cancelLocked || cancelBusy || arrived}
              className={`btn ${cancelLocked ? 'btn-ghost btn-locked' : 'btn-danger'} sm:ml-auto !px-5`}
              title={cancelLocked ? `Cancel unlocks in ${lockSecs}s` : 'Cancel and refund'}
            >
              {cancelLocked ? (
                <span className="inline-flex items-center gap-2">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V7a4 4 0 018 0v4" /></svg>
                  Locked · {lockSecs}s
                </span>
              ) : cancelBusy ? 'Cancelling…' : 'Cancel & refund'}
            </button>
          </div>
        )}
      </Card>
      <Toast toast={toast} />
    </div>
  );
}

const Meta = ({ k, v, green }) => (
  <div>
    <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--c-dim)]">{k}</div>
    <div className={`mt-0.5 font-semibold ${green ? 'text-emerald-300' : ''}`}>{v}</div>
  </div>
);

'use client';
import { useState } from 'react';
import { api, useLive } from '@/lib/client';
import { fmtPKR, fmtDateTime, STATUS_META } from '@/lib/format';
import Loader from '@/components/Loader';
import { Card, Badge, Toast } from '@/components/ui';

const FILTERS = ['', 'pending', 'active', 'completed', 'expired', 'cancelled'];

export default function AdminOrders() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [selected, setSelected] = useState(new Set());
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const { data, loading, refresh } = useLive(`/api/admin/orders?search=${encodeURIComponent(search)}&status=${status}`, 3000);
  const orders = data?.orders || [];

  const flash = (type, msg) => { setToast({ type, msg }); setTimeout(() => setToast(null), 4000); };

  const toggleAll = () => {
    const cancelable = orders.filter((o) => ['pending', 'active'].includes(o.status) && !o.otp_code);
    const allOn = cancelable.length > 0 && cancelable.every((o) => selected.has(o.id));
    setSelected(allOn ? new Set() : new Set(cancelable.map((o) => o.id)));
  };
  const toggleOne = (id) => {
    const s = new Set(selected);
    s.has(id) ? s.delete(id) : s.add(id);
    setSelected(s);
  };

  const cancelOne = async (id) => {
    setBusy(true);
    const res = await api('/api/admin/orders/cancel', { method: 'POST', body: { orderId: id } });
    setBusy(false);
    if (res.error) return flash('error', res.error);
    flash('ok', 'Order cancelled & refunded.');
    refresh();
  };

  const bulkCancel = async () => {
    if (selected.size === 0) return;
    setBusy(true);
    const res = await api('/api/admin/orders/bulk-cancel', { method: 'POST', body: { ids: [...selected] } });
    setBusy(false);
    if (res.error) return flash('error', res.error);
    const okN = res.results.filter((r) => r.ok).length;
    const failN = res.results.length - okN;
    flash(failN ? 'error' : 'ok', `Bulk cancel: ${okN} succeeded${failN ? `, ${failN} failed (already closed or OTP arrived)` : ''}.`);
    setSelected(new Set());
    refresh();
  };

  const refundOne = async (id) => {
    setBusy(true);
    const res = await api('/api/admin/orders/refund', { method: 'POST', body: { orderId: id } });
    setBusy(false);
    if (res.error) return flash('error', res.error);
    flash('ok', 'Manual refund credited.');
    refresh();
  };

  return (
    <div className="animate-riseIn space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-display text-2xl font-bold">Live Orders</h1>
        <span className="flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-bold text-emerald-300">
          <span className="relative flex h-2 w-2"><span className="absolute h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" /><span className="h-2 w-2 rounded-full bg-emerald-400" /></span>
          real-time feed
        </span>
        <div className="ml-auto flex gap-2">
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search user, number…" className="field w-56" />
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="field w-36">
            {FILTERS.map((f) => <option key={f} value={f}>{f === '' ? 'All statuses' : f}</option>)}
          </select>
        </div>
      </div>

      {selected.size > 0 && (
        <div className="flex items-center gap-3 rounded-2xl border border-brass/40 bg-brass/[0.07] px-4 py-3">
          <b className="text-sm text-brass">{selected.size} selected</b>
          <button onClick={bulkCancel} disabled={busy} className="btn btn-danger !py-2">Cancel selected</button>
          <button onClick={() => setSelected(new Set())} className="btn btn-ghost !py-2">Clear</button>
        </div>
      )}

      {loading && !data ? (
        <div className="grid place-items-center py-24"><Loader /></div>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-sm">
              <thead>
                <tr className="border-b border-[var(--c-line)] text-left text-[11px] uppercase tracking-wider text-[var(--c-dim)]">
                  <th className="px-3 py-3"><input type="checkbox" checked={selected.size > 0} onChange={toggleAll} className="accent-[var(--brass)]" aria-label="Select cancelable orders" /></th>
                  <th className="px-3 py-3">User</th>
                  <th className="px-3 py-3">Order</th>
                  <th className="px-3 py-3">Number</th>
                  <th className="px-3 py-3">Tier</th>
                  <th className="px-3 py-3">Sold / Cost</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">When</th>
                  <th className="px-3 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--c-line)]">
                {orders.map((o) => {
                  const cancelable = ['pending', 'active'].includes(o.status) && !o.otp_code;
                  return (
                    <tr key={o.id} className="transition-colors hover:bg-white/[0.02]">
                      <td className="px-3 py-2.5">
                        <input type="checkbox" disabled={!cancelable} checked={selected.has(o.id)} onChange={() => toggleOne(o.id)} className="accent-[var(--brass)]" aria-label={`Select order ${o.id}`} />
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-semibold">{o.user?.full_name || '—'}</div>
                        <div className="text-[11px] text-[var(--c-dim)]">{o.user?.email}</div>
                      </td>
                      <td className="px-3 py-2.5">{o.service?.service_name?.replace(' Number', '')} <span className="text-[var(--c-dim)]">{o.country?.flag_emoji}</span></td>
                      <td className="px-3 py-2.5 font-mono text-xs">{o.phone_number}{o.otp_code && <span className="ml-1.5 rounded bg-emerald-500/10 px-1.5 py-0.5 font-bold tracking-widest text-emerald-300">{o.otp_code}</span>}</td>
                      <td className="px-3 py-2.5 text-brass">{o.tier_rank}</td>
                      <td className="px-3 py-2.5">
                        <b>{fmtPKR(o.sold_price)}</b>
                        <div className="text-[11px] text-[var(--c-dim)]">cost {fmtPKR(o.cost_price || 0)}</div>
                      </td>
                      <td className="px-3 py-2.5"><Badge tone={STATUS_META[o.status]?.tone || 'dim'}>{STATUS_META[o.status]?.label || o.status}</Badge></td>
                      <td className="px-3 py-2.5 text-xs text-[var(--c-dim)]">{fmtDateTime(o.created_at)}</td>
                      <td className="px-3 py-2.5 text-right">
                        <div className="flex justify-end gap-1.5">
                          {cancelable && <button onClick={() => cancelOne(o.id)} disabled={busy} className="btn btn-danger !px-2.5 !py-1.5 !text-xs">Cancel</button>}
                          {!o.refunded && !cancelable && <button onClick={() => refundOne(o.id)} disabled={busy} className="btn btn-ghost !px-2.5 !py-1.5 !text-xs">Refund</button>}
                          {o.refunded && <span className="text-xs text-emerald-300">refunded ✓</span>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {orders.length === 0 && (
                  <tr><td colSpan={9} className="px-4 py-10 text-center text-[var(--c-dim)]">No orders match.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      <Toast toast={toast} />
    </div>
  );
}

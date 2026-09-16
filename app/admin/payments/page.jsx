'use client';
import { useState } from 'react';
import { api, useLive } from '@/lib/client';
import { fmtPKR, timeAgo } from '@/lib/format';
import Loader from '@/components/Loader';
import { Card, Badge, Tabs, EmptyState, Toast } from '@/components/ui';

export default function AdminPayments() {
  const [tab, setTab] = useState('topups');
  const [toast, setToast] = useState(null);
  const flash = (type, msg) => { setToast({ type, msg }); setTimeout(() => setToast(null), 3800); };

  return (
    <div className="animate-riseIn space-y-4">
      <h1 className="font-display text-2xl font-bold">Payments &amp; Reviews</h1>
      <Tabs tabs={[{ id: 'topups', label: '💰 Top-up approvals' }, { id: 'reviews', label: '★ Review moderation' }]} active={tab} onChange={setTab} />
      {tab === 'topups' ? <Topups flash={flash} /> : <Reviews flash={flash} />}
      <Toast toast={toast} />
    </div>
  );
}

function Topups({ flash }) {
  const { data, loading, refresh } = useLive('/api/admin/payments', 5000);
  const [busy, setBusy] = useState(false);
  const decide = async (id, approve) => {
    setBusy(true);
    const res = await api('/api/admin/payments', { method: 'POST', body: { id, approve } });
    setBusy(false);
    if (res.error) return flash('error', res.error);
    flash('ok', approve ? 'Top-up approved & wallet credited.' : 'Top-up rejected.');
    refresh();
  };
  if (loading && !data) return <div className="grid place-items-center py-24"><Loader /></div>;
  const topups = (data?.topups || []).slice().sort((a, b) => (a.status === 'pending' ? -1 : 1) - (b.status === 'pending' ? -1 : 1));
  return (
    <Card className="overflow-hidden">
      {topups.length === 0 ? (
        <div className="p-6"><EmptyState icon="₨" title="No top-up requests" /></div>
      ) : (
        <div className="divide-y divide-[var(--c-line)]">
          {topups.map((t) => (
            <div key={t.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold">{t.user_name || 'User'} <span className="font-normal text-[var(--c-dim)]">· {t.method}</span></div>
                <div className="text-xs text-[var(--c-dim)]">Ref {t.reference} · {timeAgo(t.created_at)}</div>
              </div>
              <span className="font-display text-lg font-bold">{fmtPKR(t.amount)}</span>
              <Badge tone={t.status === 'approved' ? 'emerald' : t.status === 'rejected' ? 'rust' : 'brass'}>{t.status}</Badge>
              {t.status === 'pending' && (
                <div className="flex gap-1.5">
                  <button onClick={() => decide(t.id, true)} disabled={busy} className="btn btn-emerald !px-3 !py-1.5 !text-xs">Approve</button>
                  <button onClick={() => decide(t.id, false)} disabled={busy} className="btn btn-danger !px-3 !py-1.5 !text-xs">Reject</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

function Reviews({ flash }) {
  const { data, loading, refresh } = useLive('/api/admin/testimonials', 8000);
  const [busy, setBusy] = useState(false);
  const moderate = async (body, okMsg) => {
    setBusy(true);
    const res = await api('/api/admin/testimonials', { method: 'POST', body });
    setBusy(false);
    if (res.error) return flash('error', res.error);
    flash('ok', okMsg);
    refresh();
  };
  if (loading && !data) return <div className="grid place-items-center py-24"><Loader /></div>;
  const list = data?.testimonials || [];
  const pending = list.filter((t) => !t.approved);
  const approved = list.filter((t) => t.approved);
  return (
    <div className="space-y-4">
      {pending.length > 0 && (
        <Card className="overflow-hidden">
          <div className="border-b border-[var(--c-line)] px-5 py-3 text-sm font-bold text-brass">Awaiting approval ({pending.length})</div>
          <div className="divide-y divide-[var(--c-line)]">
            {pending.map((t) => (
              <ReviewRow key={t.id} t={t} busy={busy}
                onApprove={() => moderate({ id: t.id, approved: true }, 'Review approved & now public.')}
                onReject={() => moderate({ id: t.id, approved: false, remove: true }, 'Review rejected.')}
              />
            ))}
          </div>
        </Card>
      )}
      <Card className="overflow-hidden">
        <div className="border-b border-[var(--c-line)] px-5 py-3 text-sm font-bold">Public reviews ({approved.length})</div>
        {approved.length === 0 ? (
          <div className="p-6"><EmptyState icon="★" title="No approved reviews yet" /></div>
        ) : (
          <div className="divide-y divide-[var(--c-line)]">
            {approved.map((t) => (
              <ReviewRow key={t.id} t={t} busy={busy}
                onFeature={() => moderate({ id: t.id, featured: !t.featured }, t.featured ? 'Unpinned.' : 'Review pinned to the top.')}
                onHide={() => moderate({ id: t.id, approved: false }, 'Review hidden from public.')}
              />
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

function ReviewRow({ t, busy, onApprove, onReject, onFeature, onHide }) {
  const approve = onApprove != null;
  return (
    <div className="flex flex-wrap items-center gap-3 px-5 py-3.5">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="text-brass">{'★'.repeat(t.rating)}{'☆'.repeat(5 - t.rating)}</span>
          <b className="text-sm">{t.user_name || 'User'}</b>
          {t.featured && <Badge tone="brass">pinned</Badge>}
        </div>
        <p className="mt-1 text-sm leading-relaxed text-[var(--c-dim)]">“{t.comment}”</p>
      </div>
      <div className="flex gap-1.5">
        {approve ? (
          <>
            <button onClick={onApprove} disabled={busy} className="btn btn-emerald !px-3 !py-1.5 !text-xs">Approve</button>
            <button onClick={onReject} disabled={busy} className="btn btn-danger !px-3 !py-1.5 !text-xs">Reject</button>
          </>
        ) : (
          <>
            <button onClick={onFeature} disabled={busy} className="btn btn-ghost !px-3 !py-1.5 !text-xs">{t.featured ? 'Unpin' : 'Pin'}</button>
            <button onClick={onHide} disabled={busy} className="btn btn-danger !px-3 !py-1.5 !text-xs">Hide</button>
          </>
        )}
      </div>
    </div>
  );
}

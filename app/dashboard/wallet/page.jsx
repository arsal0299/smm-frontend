'use client';
import { useState } from 'react';
import { api, useLive } from '@/lib/client';
import { fmtPKR, fmtDateTime } from '@/lib/format';
import Loader from '@/components/Loader';
import { Card, Badge, Modal, Field, EmptyState, Toast } from '@/components/ui';

const METHODS = [
  { id: 'jazzcash', label: 'JazzCash', hint: 'Account: 0300-1234567 (Vaultline)' },
  { id: 'easypaisa', label: 'EasyPaisa', hint: 'Account: 0345-7654321 (Vaultline)' },
  { id: 'bank', label: 'Bank transfer', hint: 'Meezan Bank · PK00MEZN0001234567890' },
];

const TYPE_META = {
  purchase: { tone: 'rust', sign: '−', label: 'Purchase' },
  refund: { tone: 'emerald', sign: '+', label: 'Refund' },
  topup: { tone: 'emerald', sign: '+', label: 'Top-up' },
  admin_adjustment: { tone: 'brass', sign: '+', label: 'Adjustment' },
  referral_bonus: { tone: 'emerald', sign: '+', label: 'Referral bonus' },
  cashback: { tone: 'emerald', sign: '+', label: 'Cashback' },
};

export default function WalletPage() {
  const { data, loading, refresh } = useLive('/api/wallet', 6000);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ amount: '', method: 'jazzcash', reference: '' });
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);

  const submit = async () => {
    setBusy(true);
    const res = await api('/api/wallet/topup', { method: 'POST', body: { ...form, amount: Number(form.amount) } });
    setBusy(false);
    if (res.error) return setToast({ type: 'error', msg: res.error });
    setOpen(false);
    setForm({ amount: '', method: 'jazzcash', reference: '' });
    setToast({ type: 'ok', msg: 'Top-up request sent — usually approved within minutes.' });
    refresh();
    setTimeout(() => setToast(null), 4000);
  };

  if (loading || !data) return <div className="grid place-items-center py-28"><Loader /></div>;

  return (
    <div className="animate-riseIn space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold">Wallet</h1>
        <button onClick={() => setOpen(true)} className="btn btn-brass">+ Add money</button>
      </div>

      <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
        <Card glow className="flex flex-col justify-between gap-4 p-6">
          <div>
            <div className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--c-dim)]">Available balance</div>
            <div className="font-display mt-2 text-4xl font-black text-brass">{fmtPKR(data.balance)}</div>
          </div>
          <div className="text-xs leading-relaxed text-[var(--c-dim)]">
            Manual top-ups via JazzCash / EasyPaisa / bank transfer are approved by the team, usually within minutes.
            Refunds from cancelled or expired orders land here instantly.
          </div>
        </Card>

        <Card className="overflow-hidden">
          <div className="border-b border-[var(--c-line)] px-5 py-3.5 text-sm font-bold">Transactions</div>
          <div className="max-h-[430px] divide-y divide-[var(--c-line)] overflow-y-auto">
            {data.transactions.length === 0 && <div className="px-5 py-10 text-center text-sm text-[var(--c-dim)]">No transactions yet.</div>}
            {data.transactions.map((t) => {
              const m = TYPE_META[t.type] || { tone: 'dim', sign: '', label: t.type };
              return (
                <div key={t.id} className="flex items-center gap-3 px-5 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold">{m.label}</div>
                    <div className="text-xs text-[var(--c-dim)]">{fmtDateTime(t.created_at)}</div>
                  </div>
                  <Badge tone={m.tone}>{m.label}</Badge>
                  <span className={`w-24 text-right text-sm font-bold ${t.amount >= 0 ? 'text-emerald-300' : 'text-[var(--c-ink)]'}`}>
                    {t.amount >= 0 ? '+' : '−'} {fmtPKR(Math.abs(t.amount))}
                  </span>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {/* pending topups */}
      {data.topups?.length > 0 && (
        <Card className="overflow-hidden">
          <div className="border-b border-[var(--c-line)] px-5 py-3.5 text-sm font-bold">My top-up requests</div>
          <div className="divide-y divide-[var(--c-line)]">
            {data.topups.map((t) => (
              <div key={t.id} className="flex items-center gap-3 px-5 py-3 text-sm">
                <span className="flex-1 font-semibold">{fmtPKR(t.amount)} · {t.method}</span>
                <span className="text-xs text-[var(--c-dim)]">{t.reference}</span>
                <Badge tone={t.status === 'approved' ? 'emerald' : t.status === 'rejected' ? 'rust' : 'brass'}>{t.status}</Badge>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Request a top-up">
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2">
            {METHODS.map((m) => (
              <button key={m.id} onClick={() => setForm((f) => ({ ...f, method: m.id }))}
                className={`focus-ring rounded-xl border px-3 py-2.5 text-sm font-semibold transition-colors ${form.method === m.id ? 'border-brass bg-brass/[0.12] text-brass' : 'border-[var(--c-line)] text-[var(--c-ink)]'}`}>
                {m.label}
              </button>
            ))}
          </div>
          <div className="rounded-xl border border-[var(--c-line)] bg-[var(--c-surface-2)] px-3.5 py-2.5 text-xs text-[var(--c-dim)]">
            {METHODS.find((m) => m.id === form.method)?.hint}
          </div>
          <Field label="Amount (Rs)">
            <input type="number" min={100} value={form.amount} onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))} className="field" placeholder="e.g. 1000" />
          </Field>
          <Field label="Transaction reference (TID)">
            <input value={form.reference} onChange={(e) => setForm((f) => ({ ...f, reference: e.target.value }))} className="field" placeholder="e.g. EP-8837211" />
          </Field>
          <button onClick={submit} disabled={busy} className="btn btn-brass w-full">{busy ? 'Sending…' : 'Submit request'}</button>
        </div>
      </Modal>
      <Toast toast={toast} />
    </div>
  );
}

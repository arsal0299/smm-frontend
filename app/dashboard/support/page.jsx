'use client';
import { useState } from 'react';
import { api, useLive } from '@/lib/client';
import { fmtDateTime } from '@/lib/format';
import Loader from '@/components/Loader';
import { Card, Badge, Modal, Field, EmptyState, Toast } from '@/components/ui';

export default function SupportPage() {
  const { data, loading, refresh } = useLive('/api/tickets', 8000);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ subject: '', message: '' });
  const [viewing, setViewing] = useState(null);
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const thread = useLive(viewing ? `/api/tickets/${viewing}` : '/api/tickets/idle', viewing ? 4000 : 3600000);

  const create = async () => {
    setBusy(true);
    const res = await api('/api/tickets', { method: 'POST', body: form });
    setBusy(false);
    if (res.error) return setToast({ type: 'error', msg: res.error });
    setOpen(false);
    setForm({ subject: '', message: '' });
    setToast({ type: 'ok', msg: 'Ticket submitted — VIP members get priority.' });
    refresh();
    setTimeout(() => setToast(null), 3500);
  };

  const sendReply = async () => {
    if (!reply.trim() || !viewing) return;
    await api(`/api/tickets/${viewing}`, { method: 'POST', body: { message: reply } });
    setReply('');
    thread.refresh();
    refresh();
  };

  if (loading || !data) return <div className="grid place-items-center py-28"><Loader /></div>;

  return (
    <div className="animate-riseIn space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold">Support</h1>
          <p className="mt-1 text-sm text-[var(--c-dim)]">Prefer instant chat? Use the chat bubble — or open a ticket below.</p>
        </div>
        <button onClick={() => setOpen(true)} className="btn btn-brass">New ticket</button>
      </div>

      {data.tickets.length === 0 ? (
        <EmptyState icon="🎧" title="No tickets yet" body="Something not right? Open a ticket and the team will reply right here." />
      ) : (
        <Card className="divide-y divide-[var(--c-line)] overflow-hidden">
          {data.tickets.map((t) => (
            <button key={t.id} onClick={() => setViewing(t.id)} className="focus-ring flex w-full items-center gap-3 px-5 py-3.5 text-left transition-colors hover:bg-white/[0.03]">
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-bold">{t.subject}</div>
                <div className="text-xs text-[var(--c-dim)]">{t.messages?.length || 0} messages · {fmtDateTime(t.created_at)}</div>
              </div>
              <Badge tone={t.priority === 'high' ? 'brass' : 'dim'}>{t.priority === 'high' ? '⭐ priority' : t.priority}</Badge>
              <Badge tone={t.status === 'open' ? 'brass' : 'dim'}>{t.status}</Badge>
            </button>
          ))}
        </Card>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="New support ticket">
        <div className="space-y-3.5">
          <Field label="Subject"><input value={form.subject} onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))} className="field" placeholder="Short summary" /></Field>
          <Field label="What happened?"><textarea rows={4} value={form.message} onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))} className="field resize-none" placeholder="Describe the issue — include the order/number if related." /></Field>
          <button onClick={create} disabled={busy} className="btn btn-brass w-full">{busy ? 'Sending…' : 'Submit ticket'}</button>
        </div>
      </Modal>

      <Modal open={!!viewing} onClose={() => setViewing(null)} title={thread.data?.ticket?.subject || 'Ticket'} wide>
        <div className="max-h-[50vh] space-y-2.5 overflow-y-auto pr-1">
          {(thread.data?.ticket?.messages || []).map((m, i) => (
            <div key={i} className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm ${m.sender_type === 'user' ? 'ml-auto rounded-br-sm bg-brass/20' : 'rounded-bl-sm bg-[var(--c-surface-2)]'}`}>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--c-dim)]">{m.sender_type === 'user' ? 'You' : 'Support'} · {fmtDateTime(m.at)}</div>
              <div className="mt-1 leading-relaxed">{m.message}</div>
            </div>
          ))}
        </div>
        {thread.data?.ticket?.status !== 'closed' && (
          <div className="mt-4 flex gap-2">
            <input value={reply} onChange={(e) => setReply(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && sendReply()} className="field flex-1" placeholder="Write a reply…" />
            <button onClick={sendReply} className="btn btn-brass">Send</button>
          </div>
        )}
      </Modal>
      <Toast toast={toast} />
    </div>
  );
}

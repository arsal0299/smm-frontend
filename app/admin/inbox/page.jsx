'use client';
import { Suspense, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { api, useLive } from '@/lib/client';
import { fmtDateTime, timeAgo } from '@/lib/format';
import Loader from '@/components/Loader';
import { Card, Badge, Tabs, Toast } from '@/components/ui';

function InboxInner() {
  const params = useSearchParams();
  const [tab, setTab] = useState(params.get('tab') === 'tickets' ? 'tickets' : 'chat');

  return (
    <div className="animate-riseIn space-y-4">
      <h1 className="font-display text-2xl font-bold">Inbox</h1>
      <Tabs tabs={[{ id: 'chat', label: '💬 Live Chat' }, { id: 'tickets', label: '🎫 Support Tickets' }]} active={tab} onChange={setTab} />
      {tab === 'chat' ? <ChatInbox /> : <TicketsInbox />}
    </div>
  );
}

// ---- WhatsApp-style live chat inbox ----------------------------------------
function ChatInbox() {
  const [threadId, setThreadId] = useState(null);
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const scroller = useRef(null);
  const { data, loading, refresh } = useLive('/api/admin/chat', 3000);
  const { data: msgData, refresh: refreshMsgs } = useLive(threadId ? `/api/admin/chat?threadId=${threadId}` : '/api/admin/chat?threadId=none', threadId ? 2500 : 3600000);

  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight;
  }, [msgData?.messages?.length, threadId]);

  const threads = data?.threads || [];
  const openThread = (t) => { setThreadId(t.id); refreshMsgs(); refresh(); };

  const send = async () => {
    if (!reply.trim() || !threadId) return;
    setBusy(true);
    await api('/api/admin/chat', { method: 'POST', body: { threadId, message: reply } });
    setReply('');
    setBusy(false);
    refreshMsgs();
    refresh();
  };

  if (loading && !data) return <div className="grid place-items-center py-24"><Loader /></div>;

  return (
    <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
      {/* thread list */}
      <Card className="overflow-hidden">
        <div className="border-b border-[var(--c-line)] px-4 py-3 text-sm font-bold">Chats ({threads.length})</div>
        <div className="max-h-[560px] divide-y divide-[var(--c-line)] overflow-y-auto">
          {threads.length === 0 && <div className="px-4 py-10 text-center text-sm text-[var(--c-dim)]">No conversations yet.</div>}
          {threads.map((t) => (
            <button key={t.id} onClick={() => openThread(t)}
              className={`focus-ring flex w-full items-center gap-3 px-4 py-3 text-left transition-colors ${threadId === t.id ? 'bg-brass/[0.08]' : 'hover:bg-white/[0.03]'}`}>
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brass/10 font-display text-sm font-bold text-brass">
                {(t.user?.full_name || '?')[0]}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-bold">{t.user?.full_name || 'Unknown'}</span>
                  <span className="ml-auto shrink-0 text-[10px] text-[var(--c-dim)]">{t.last_message_at ? timeAgo(t.last_message_at) : ''}</span>
                </div>
                <div className="truncate text-xs text-[var(--c-dim)]">{t.last_message || 'No messages'}</div>
              </div>
              {t.unread_by_admin && <span className="grid h-5 min-w-[20px] shrink-0 place-items-center rounded-full bg-emerald-500 px-1 text-[10px] font-bold text-white">•</span>}
            </button>
          ))}
        </div>
      </Card>

      {/* conversation */}
      <Card className="flex max-h-[620px] min-h-[420px] flex-col overflow-hidden">
        {!threadId ? (
          <div className="grid flex-1 place-items-center text-sm text-[var(--c-dim)]">Select a conversation to reply.</div>
        ) : (
          <>
            <div className="flex items-center gap-3 border-b border-[var(--c-line)] px-4 py-3">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-brass/10 font-display text-sm font-bold text-brass">
                {(threads.find((t) => t.id === threadId)?.user?.full_name || '?')[0]}
              </span>
              <div>
                <div className="text-sm font-bold">{threads.find((t) => t.id === threadId)?.user?.full_name}</div>
                <div className="text-[11px] text-[var(--c-dim)]">{threads.find((t) => t.id === threadId)?.user?.email}</div>
              </div>
              <Badge tone="emerald" >live</Badge>
            </div>
            <div ref={scroller} className="flex-1 space-y-2 overflow-y-auto px-4 py-3">
              {(msgData?.messages || []).map((m) => (
                <div key={m.id} className={`max-w-[75%] rounded-2xl px-3.5 py-2 text-sm ${m.sender_type === 'admin' ? 'ml-auto rounded-br-sm bg-brass/20' : 'rounded-bl-sm bg-[var(--c-surface-2)]'}`}>
                  {m.message}
                  <div className="mt-0.5 text-right text-[9px] text-[var(--c-dim)]">{timeAgo(m.created_at)}</div>
                </div>
              ))}
              {(msgData?.messages || []).length === 0 && <div className="py-10 text-center text-sm text-[var(--c-dim)]">No messages in this thread yet.</div>}
            </div>
            <div className="flex gap-2 border-t border-[var(--c-line)] p-3">
              <input value={reply} onChange={(e) => setReply(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && send()} className="field flex-1" placeholder="Type a reply…" />
              <button onClick={send} disabled={busy || !reply.trim()} className="btn btn-brass">Send</button>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}

// ---- support tickets --------------------------------------------------------
function TicketsInbox() {
  const { data, loading, refresh } = useLive('/api/admin/tickets', 5000);
  const [openId, setOpenId] = useState(null);
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const { data: td, refresh: refreshT } = useLive(openId ? `/api/tickets/${openId}` : '/api/tickets/idle', openId ? 4000 : 3600000);
  const tickets = data?.tickets || [];

  const flash = (type, msg) => { setToast({ type, msg }); setTimeout(() => setToast(null), 3500); };
  const doAction = async (body, okMsg) => {
    setBusy(true);
    const res = await api('/api/admin/tickets', { method: 'POST', body });
    setBusy(false);
    if (res.error) return flash('error', res.error);
    if (okMsg) flash('ok', okMsg);
    refreshT(); refresh();
  };

  if (loading && !data) return <div className="grid place-items-center py-24"><Loader /></div>;

  return (
    <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
      <Card className="overflow-hidden">
        <div className="border-b border-[var(--c-line)] px-4 py-3 text-sm font-bold">Tickets ({tickets.filter((t) => t.status === 'open').length} open)</div>
        <div className="max-h-[560px] divide-y divide-[var(--c-line)] overflow-y-auto">
          {tickets.length === 0 && <div className="px-4 py-10 text-center text-sm text-[var(--c-dim)]">No tickets.</div>}
          {tickets.map((t) => (
            <button key={t.id} onClick={() => setOpenId(t.id)}
              className={`focus-ring flex w-full flex-col gap-1 px-4 py-3 text-left transition-colors ${openId === t.id ? 'bg-brass/[0.08]' : 'hover:bg-white/[0.03]'}`}>
              <div className="flex w-full items-center gap-2">
                <span className="truncate text-sm font-bold">{t.subject}</span>
                <span className="ml-auto shrink-0"><Badge tone={t.status === 'open' ? 'brass' : 'dim'}>{t.status}</Badge></span>
              </div>
              <div className="text-xs text-[var(--c-dim)]">{t.user_name || 'User'} · {timeAgo(t.created_at)} {t.priority === 'high' && '· ⭐ priority'}</div>
            </button>
          ))}
        </div>
      </Card>

      <Card className="flex max-h-[620px] min-h-[420px] flex-col overflow-hidden">
        {!openId ? (
          <div className="grid flex-1 place-items-center text-sm text-[var(--c-dim)]">Select a ticket.</div>
        ) : (
          <>
            <div className="flex items-center gap-3 border-b border-[var(--c-line)] px-4 py-3">
              <div className="font-display text-sm font-bold">{td?.ticket?.subject}</div>
              <button onClick={() => doAction({ id: openId, action: 'status', status: td?.ticket?.status === 'open' ? 'closed' : 'open' }, 'Ticket updated.')}
                className="btn btn-ghost ml-auto !px-3 !py-1.5 !text-xs">
                {td?.ticket?.status === 'open' ? 'Close ticket' : 'Reopen'}
              </button>
            </div>
            <div className="flex-1 space-y-2 overflow-y-auto px-4 py-3">
              {(td?.ticket?.messages || []).map((m, i) => (
                <div key={i} className={`max-w-[75%] rounded-2xl px-3.5 py-2 text-sm ${m.sender_type === 'admin' ? 'ml-auto rounded-br-sm bg-brass/20' : 'rounded-bl-sm bg-[var(--c-surface-2)]'}`}>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--c-dim)]">{m.sender_type === 'admin' ? 'Support' : td?.ticket?.user_name || 'User'} · {fmtDateTime(m.at)}</div>
                  <div className="mt-1 leading-relaxed">{m.message}</div>
                </div>
              ))}
            </div>
            <div className="flex gap-2 border-t border-[var(--c-line)] p-3">
              <input value={reply} onChange={(e) => setReply(e.target.value)} className="field flex-1" placeholder="Write a reply…"
                onKeyDown={(e) => { if (e.key === 'Enter' && reply.trim()) { doAction({ id: openId, action: 'reply', message: reply }); setReply(''); } }} />
              <button onClick={() => { doAction({ id: openId, action: 'reply', message: reply }); setReply(''); }} disabled={busy || !reply.trim()} className="btn btn-brass">Send</button>
            </div>
          </>
        )}
      </Card>
      <Toast toast={toast} />
    </div>
  );
}

export default function AdminInbox() {
  return (
    <Suspense fallback={<div className="grid place-items-center py-24"><Loader /></div>}>
      <InboxInner />
    </Suspense>
  );
}

'use client';
import { useEffect, useRef, useState } from 'react';
import { api, useLive } from '@/lib/client';

// Custom in-house live chat widget (no third-party service).
// Messages flow through our own API + Supabase Realtime / polling.
export default function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const scroller = useRef(null);
  const url = open ? '/api/chat?markRead=1' : '/api/chat';
  const { data, refresh } = useLive(url, 3500);
  const messages = data?.messages || [];
  const hasUnread = data?.thread?.unread_by_user === true;

  useEffect(() => {
    if (open && scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight;
  }, [messages.length, open]);

  const send = async () => {
    if (!text.trim() || sending) return;
    setSending(true);
    await api('/api/chat', { method: 'POST', body: { message: text } });
    setText('');
    setSending(false);
    refresh();
  };

  return (
    <>
      <button
        onClick={() => setOpen(!open)}
        aria-label="Open live chat"
        className="focus-ring fixed bottom-5 right-5 z-50 flex h-14 w-14 items-center justify-center rounded-full border border-brass/50 bg-gradient-to-br from-brass to-brass-deep text-[#14100a] shadow-brassGlow transition-transform hover:scale-105 active:scale-95"
      >
        {open ? (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
        ) : (
          <>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2v10z" /></svg>
            {hasUnread && <span className="absolute -right-0.5 -top-0.5 h-3.5 w-3.5 rounded-full border-2 border-[var(--c-base)] bg-rust" />}
          </>
        )}
      </button>

      {open && (
        <div className="vault-card fixed bottom-24 right-5 z-50 flex h-[430px] w-[min(92vw,350px)] animate-riseIn flex-col overflow-hidden shadow-lift">
          <div className="flex items-center gap-2.5 border-b border-[var(--c-line)] bg-[var(--c-surface-2)] px-4 py-3">
            <span className="relative flex h-2.5 w-2.5"><span className="absolute h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" /><span className="h-2.5 w-2.5 rounded-full bg-emerald-400" /></span>
            <div>
              <div className="text-sm font-bold">Support Team</div>
              <div className="text-[11px] text-[var(--c-dim)]">Typically replies in minutes</div>
            </div>
          </div>
          <div ref={scroller} className="flex-1 space-y-2.5 overflow-y-auto px-3.5 py-3">
            {messages.length === 0 && (
              <div className="mt-10 text-center text-sm text-[var(--c-dim)]">Assalam-o-alaikum! 👋<br />Koi sawal ho to poochein — hum hazir hain.</div>
            )}
            {messages.map((m) => (
              <div key={m.id} className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm leading-snug ${m.sender_type === 'user' ? 'ml-auto rounded-br-sm bg-brass/20 text-[var(--c-ink)]' : 'rounded-bl-sm bg-[var(--c-surface-2)] text-[var(--c-ink)]'}`}>
                {m.message}
              </div>
            ))}
          </div>
          <div className="flex items-center gap-2 border-t border-[var(--c-line)] p-2.5">
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && send()}
              placeholder="Type a message…"
              className="field flex-1 !rounded-full !py-2"
            />
            <button onClick={send} disabled={sending || !text.trim()} className="btn btn-brass !rounded-full !px-3.5 !py-2" aria-label="Send">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" /></svg>
            </button>
          </div>
        </div>
      )}
    </>
  );
}

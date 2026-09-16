'use client';
import { useState, useRef, useEffect } from 'react';
import { api, useLive } from '@/lib/client';
import { timeAgo } from '@/lib/format';

export default function Bell() {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const { data, refresh } = useLive('/api/notifications', 10000);
  const unread = data?.unread || 0;

  useEffect(() => {
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  const markRead = async () => {
    setOpen(true);
    if (unread > 0) {
      await api('/api/notifications', { method: 'POST' });
      refresh();
    }
  };

  return (
    <div className="relative" ref={ref}>
      <button onClick={markRead} className="focus-ring relative rounded-full border border-[var(--c-line)] p-2 text-[var(--c-dim)] transition-colors hover:border-brass hover:text-brass" aria-label="Notifications">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8a6 6 0 00-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.7 21a2 2 0 01-3.4 0" /></svg>
        {unread > 0 && <span className="absolute -right-1 -top-1 grid h-4.5 min-w-[18px] h-[18px] place-items-center rounded-full bg-rust px-1 text-[10px] font-bold text-white">{unread}</span>}
      </button>
      {open && (
        <div className="vault-card absolute right-0 top-11 z-50 w-80 animate-riseIn overflow-hidden shadow-lift">
          <div className="border-b border-[var(--c-line)] px-4 py-2.5 text-sm font-bold">Notifications</div>
          <div className="max-h-80 overflow-y-auto">
            {(data?.notifications || []).length === 0 && <div className="px-4 py-8 text-center text-sm text-[var(--c-dim)]">Nothing yet.</div>}
            {(data?.notifications || []).map((n) => (
              <div key={n.id} className={`border-b border-[var(--c-line)] px-4 py-3 ${!n.read ? 'bg-brass/[0.05]' : ''}`}>
                <div className="text-sm font-semibold">{n.title}</div>
                <div className="mt-0.5 text-xs leading-relaxed text-[var(--c-dim)]">{n.body}</div>
                <div className="mt-1 text-[10px] text-[var(--c-dim)]">{timeAgo(n.created_at)}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

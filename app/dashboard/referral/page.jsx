'use client';
import { useEffect, useState } from 'react';
import { useLive } from '@/lib/client';
import { fmtPKR, fmtDate } from '@/lib/format';
import Loader from '@/components/Loader';
import { Card, Badge, EmptyState } from '@/components/ui';

export default function ReferralPage() {
  const { data, loading } = useLive('/api/referrals', 10000);
  const [origin, setOrigin] = useState('');
  useEffect(() => setOrigin(window.location.origin), []);
  if (loading || !data) return <div className="grid place-items-center py-28"><Loader /></div>;

  const link = `${origin}/register?ref=${data.code}`;
  const shareText = `Join Vaultline — instant virtual numbers & OTPs. Sign up with my link and we both earn: ${link}`;
  const [copied, setCopied] = useState(false);

  const wa = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
  const tg = `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent('Join Vaultline — instant virtual numbers & OTPs')}`;

  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch { /* noop */ }
  };

  return (
    <div className="animate-riseIn space-y-5">
      <h1 className="font-display text-2xl font-bold">Invite &amp; Earn</h1>

      <Card glow className="p-6">
        <div className="grid gap-5 sm:grid-cols-3">
          <Stat label="Friends joined" value={data.total_referred} />
          <Stat label="Total earned" value={fmtPKR(data.earned)} accent />
          <Stat label="Pending (first order)" value={data.pending} />
        </div>
        <div className="mt-6 rounded-2xl border border-dashed border-brass/40 bg-brass/[0.05] p-4">
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--c-dim)]">Your referral link</div>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <code className="field flex-1 overflow-x-auto whitespace-nowrap !py-2 text-brass">{link}</code>
            <div className="flex gap-2">
              <button onClick={copy} className="btn btn-ghost !px-4">{copied ? 'Copied ✓' : 'Copy'}</button>
              <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-emerald !px-4" aria-label="Share to WhatsApp">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 00-8.6 15.1L2 22l5-1.3A10 10 0 1012 2zm5.3 13.5c-.2.6-1.3 1.2-1.8 1.3-.5 0-1 .2-3.2-.7-2.7-1-4.4-3.7-4.5-3.9-.1-.2-1-1.4-1-2.6s.7-1.8.9-2.1c.2-.3.5-.3.7-.3h.3c.1 0 .3 0 .5.4l.8 1.9c.1.1.1.3 0 .5l-.3.5c-.1.1-.2.3-.1.5.2.2.6.9 1.2 1.4.8.7 1.5 1 2.2 1.3.2.1.4.1.5-.1l.8-1c.2-.2.4-.2.6-.1l1.8.9c.3.1.4.2.5.3.1.1.1.7-.2 1.3z" /></svg>
                WhatsApp
              </a>
              <a href={tg} target="_blank" rel="noopener noreferrer" className="btn btn-ghost !px-4 !text-sky-300" aria-label="Share to Telegram">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M21.9 4.6c.2-1-.7-1.8-1.6-1.4L2.7 10.1c-1 .4-1 1.9.1 2.2l4.4 1.4 1.7 5.4c.3.9 1.4 1.1 2 .4l2.5-2.6 4.5 3.3c.8.6 1.9.2 2.1-.8l1.9-14.8zM8.5 13.9l8.7-6.8c.2-.2.5.1.3.3l-7 6.7-.3 3-1.7-3.2z" /></svg>
                Telegram
              </a>
            </div>
          </div>
          <p className="mt-3 text-xs text-[var(--c-dim)]">
            You earn <b className="text-brass">{data.commission_percent}% commission</b> on every order your invite completes — credited automatically the moment their first order succeeds.
          </p>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="border-b border-[var(--c-line)] px-5 py-3.5 text-sm font-bold">My invites</div>
        {data.list.length === 0 ? (
          <div className="p-6"><EmptyState icon="🤝" title="No invites yet" body="Share your link on WhatsApp or Telegram — earnings land straight in your wallet." /></div>
        ) : (
          <div className="divide-y divide-[var(--c-line)]">
            {data.list.map((r) => (
              <div key={r.id} className="flex items-center gap-3 px-5 py-3 text-sm">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-brass/10 font-display text-sm font-bold text-brass">{(r.who || '?')[0]}</span>
                <div className="flex-1">
                  <div className="font-semibold">{r.who}</div>
                  <div className="text-xs text-[var(--c-dim)]">Joined {fmtDate(r.created_at)}</div>
                </div>
                <Badge tone={r.status === 'credited' ? 'emerald' : 'brass'}>{r.status === 'credited' ? `+${fmtPKR(r.bonus_amount)} earned` : 'Awaiting first order'}</Badge>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

const Stat = ({ label, value, accent }) => (
  <div>
    <div className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--c-dim)]">{label}</div>
    <div className={`font-display mt-1 text-3xl font-bold ${accent ? 'text-brass' : ''}`}>{value}</div>
  </div>
);

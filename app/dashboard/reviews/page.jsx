'use client';
import { useState } from 'react';
import { api, useLive } from '@/lib/client';
import { timeAgo } from '@/lib/format';
import Loader from '@/components/Loader';
import { Card, EmptyState, Toast } from '@/components/ui';

export default function ReviewsPage() {
  const { data, loading, refresh } = useLive('/api/testimonials', 15000);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);

  const submit = async () => {
    setBusy(true);
    const res = await api('/api/testimonials', { method: 'POST', body: { rating, comment } });
    setBusy(false);
    if (res.error) return setToast({ type: 'error', msg: res.error });
    setComment('');
    setToast({ type: 'ok', msg: 'Shukriya! Your review will appear once the team approves it.' });
    setTimeout(() => { setToast(null); refresh(); }, 2500);
  };

  if (loading || !data) return <div className="grid place-items-center py-28"><Loader /></div>;

  return (
    <div className="animate-riseIn space-y-5">
      <h1 className="font-display text-2xl font-bold">Reviews</h1>

      <Card className="p-5">
        <h3 className="font-display text-base font-bold">Share your experience</h3>
        <p className="mt-1 text-xs text-[var(--c-dim)]">Reviews appear publicly only after admin approval.</p>
        <div className="mt-3 flex gap-1 text-2xl text-brass" role="radiogroup" aria-label="Star rating">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} onClick={() => setRating(n)} className={`focus-ring transition-transform hover:scale-110 ${n <= rating ? '' : 'opacity-25'}`} aria-label={`${n} stars`}>★</button>
          ))}
        </div>
        <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={3} className="field mt-3 resize-none" placeholder="How was your experience? (min 10 characters)" />
        <button onClick={submit} disabled={busy || comment.trim().length < 10} className="btn btn-brass mt-3">Submit review</button>
      </Card>

      {data.testimonials.length === 0 ? (
        <EmptyState icon="★" title="No approved reviews yet" body="Be the first — your feedback helps everyone." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {data.testimonials.map((t) => (
            <Card key={t.id} className="p-5">
              <div className="flex items-center justify-between">
                <div className="flex gap-0.5 text-brass">
                  {Array.from({ length: 5 }).map((_, s) => <span key={s} className={s < t.rating ? '' : 'opacity-25'}>★</span>)}
                </div>
                <span className="text-[11px] text-[var(--c-dim)]">{timeAgo(t.created_at)}</span>
              </div>
              <p className="mt-2 text-sm leading-relaxed">“{t.comment}”</p>
              <div className="mt-2.5 text-xs font-semibold text-[var(--c-dim)]">— {t.user_name || 'Verified buyer'}</div>
            </Card>
          ))}
        </div>
      )}
      <Toast toast={toast} />
    </div>
  );
}

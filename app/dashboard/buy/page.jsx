'use client';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, useLive } from '@/lib/client';
import { fmtPKR } from '@/lib/format';
import Loader from '@/components/Loader';
import { Card, Badge, RefundBadge, Toast } from '@/components/ui';

export default function BuyPage() {
  const router = useRouter();
  const { data, loading } = useLive('/api/catalog', 15000);
  const [service, setService] = useState(null);
  const [country, setCountry] = useState(null);
  const [tier, setTier] = useState(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);

  const services = data?.services || [];
  const selService = services.find((s) => s.id === service);
  const countries = selService?.countries || [];
  const selCountry = countries.find((c) => c.id === country);
  const tiers = selCountry?.tiers || [];
  const selTier = tiers.find((t) => t.tier_number === tier);

  const vip = data?.vip;
  const total = selTier?.price || 0;
  const cashback = selTier?.cashback || 0;
  const effective = Math.max(0, total - cashback);

  const buy = async () => {
    if (!selService || !selCountry || !selTier || busy) return;
    setBusy(true);
    const res = await api('/api/orders/create', {
      method: 'POST',
      body: { serviceType: selService.service_type, countryId: selCountry.mrf_country_id, tierNumber: selTier.tier_number },
    });
    if (res.error) {
      setBusy(false);
      setToast({ type: 'error', msg: res.error });
      setTimeout(() => setToast(null), 4200);
      return;
    }
    router.push(`/dashboard/orders/${res.order.id}`);
  };

  if (loading || !data) return <div className="grid place-items-center py-28"><Loader label="Loading live rates…" /></div>;

  return (
    <div className="animate-riseIn space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold">Buy a number</h1>
        <p className="mt-1 text-sm text-[var(--c-dim)]">Pick exactly what you want — the tier you choose is the tier you get.</p>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        <div className="space-y-5">
          {/* 1. service */}
          <Step n={1} title="Choose service" done={!!selService}>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {services.map((s) => (
                <button
                  key={s.id}
                  onClick={() => { setService(s.id); setCountry(null); setTier(null); }}
                  className={`focus-ring rounded-2xl border px-3 py-3.5 text-sm font-semibold transition-all ${service === s.id ? 'border-brass bg-brass/[0.12] text-brass shadow-brassGlow' : 'border-[var(--c-line)] bg-[var(--c-surface)] text-[var(--c-ink)] hover:border-brass/50'}`}
                >
                  <span className="block text-lg">{serviceGlyph(s.service_type)}</span>
                  {s.service_name.replace(' Number', '')}
                </button>
              ))}
            </div>
          </Step>

          {/* 2. country */}
          {selService && (
            <Step n={2} title="Choose country" done={!!selCountry}>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {countries.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => { setCountry(c.id); setTier(null); }}
                    className={`focus-ring flex items-center gap-2.5 rounded-2xl border px-3.5 py-3 text-sm font-semibold transition-all ${country === c.id ? 'border-brass bg-brass/[0.12] text-brass' : 'border-[var(--c-line)] bg-[var(--c-surface)] hover:border-brass/50'}`}
                  >
                    <span className="text-xl leading-none">{c.flag_emoji}</span>
                    <span className="min-w-0 flex-1 truncate text-left">{c.name}</span>
                    <span className="text-[11px] font-bold text-[var(--c-dim)]">{c.code}</span>
                  </button>
                ))}
                {countries.length === 0 && <p className="col-span-3 text-sm text-[var(--c-dim)]">No countries enabled for this service yet.</p>}
              </div>
            </Step>
          )}

          {/* 3. tier */}
          {selCountry && (
            <Step n={3} title="Choose your exact tier" done={!!selTier} note="No auto-substitution — you get the tier you pick.">
              <div className="grid gap-2.5 sm:grid-cols-3">
                {tiers.map((t) => (
                  <button
                    key={t.tier_number}
                    onClick={() => setTier(t.tier_number)}
                    disabled={t.price == null}
                    className={`focus-ring rounded-2xl border p-4 text-left transition-all ${tier === t.tier_number ? 'border-brass bg-brass/[0.12] shadow-brassGlow' : 'border-[var(--c-line)] bg-[var(--c-surface)] hover:border-brass/50'} disabled:opacity-40`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-display text-base font-bold">{t.tier_rank}</span>
                      {t.tier_number === 3 && <Badge tone="brass">best delivery</Badge>}
                    </div>
                    <div className="font-display mt-2 text-xl font-bold text-brass">{t.price != null ? fmtPKR(t.price) : '—'}</div>
                    {cashback > 0 && <div className="mt-0.5 text-[11px] text-emerald-300">{fmtPKR(t.cashback)} cashback back</div>}
                  </button>
                ))}
              </div>
            </Step>
          )}
        </div>

        {/* summary */}
        <div className="lg:sticky lg:top-20 lg:self-start">
          <Card glow className="p-5">
            <h3 className="font-display text-lg font-bold">Order summary</h3>
            <div className="mt-4 space-y-2.5 text-sm">
              <Row k="Service" v={selService ? selService.service_name.replace(' Number', '') : '—'} />
              <Row k="Country" v={selCountry ? `${selCountry.flag_emoji} ${selCountry.name}` : '—'} />
              <Row k="Tier" v={selTier ? selTier.tier_rank : '—'} />
              <div className="hairline my-2 border-t" />
              <Row k="Price" v={selTier ? fmtPKR(total) : '—'} bold />
              {cashback > 0 && <Row k={`${vip?.tier_name} cashback`} v={`− ${fmtPKR(cashback)}`} green />}
              <Row k="You effectively pay" v={selTier ? fmtPKR(effective) : '—'} bold />
            </div>
            <div className="mt-4"><RefundBadge /></div>
            <button onClick={buy} disabled={!selTier || busy} className="btn btn-brass mt-4 w-full !py-3 !text-[15px]">
              {busy ? 'Securing your number…' : 'Buy now'}
            </button>
            {!selTier && <p className="mt-2 text-center text-xs text-[var(--c-dim)]">Select a tier to continue</p>}
          </Card>
        </div>
      </div>
      <Toast toast={toast} />
    </div>
  );
}

function Step({ n, title, done, note, children }) {
  return (
    <Card className="p-5">
      <div className="mb-3.5 flex items-center gap-3">
        <span className={`grid h-7 w-7 place-items-center rounded-full border text-xs font-bold transition-colors ${done ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300' : 'border-[var(--c-line)] text-[var(--c-dim)]'}`}>
          {done ? '✓' : n}
        </span>
        <h3 className="font-display text-base font-bold">{title}</h3>
        {note && <span className="ml-auto text-[11px] text-[var(--c-dim)]">{note}</span>}
      </div>
      {children}
    </Card>
  );
}

const Row = ({ k, v, bold, green }) => (
  <div className="flex items-center justify-between gap-3">
    <span className="text-[var(--c-dim)]">{k}</span>
    <span className={`text-right ${bold ? 'font-bold' : ''} ${green ? 'text-emerald-300' : ''}`}>{v}</span>
  </div>
);

function serviceGlyph(type) {
  return { whatsapp: '🟢', telegram: '🔵', facebook: '🔷', instagram: '🟣', tiktok: '⚫', google: '🔴', twitter: '✖️', openai: '🟢' }[type] || '📱';
}

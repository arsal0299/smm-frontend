'use client';
import Link from 'next/link';
import { useLive } from '@/lib/client';
import { fmtPKR, STATUS_META, timeAgo } from '@/lib/format';
import VaultDial from '@/components/VaultDial';
import Loader from '@/components/Loader';
import { Card, Badge, EmptyState, RefundBadge } from '@/components/ui';

export default function DashboardHome() {
  const { data: me, loading } = useLive('/api/me', 8000);
  const { data: od } = useLive('/api/orders', 4000);

  if (loading || !me) return <div className="grid place-items-center py-28"><Loader label="Opening your vault…" /></div>;

  const { user, vip } = me;
  const orders = od?.orders || [];
  const bought = orders.filter((o) => ['completed', 'active', 'pending'].includes(o.status)).length;
  const active = orders.filter((o) => ['pending', 'active'].includes(o.status));

  return (
    <div className="animate-riseIn space-y-6">
      {/* hero row: vault dial + varied stat cards (no identical card grid) */}
      <div className="grid gap-4 lg:grid-cols-[auto_1fr]">
        <Card glow className="flex flex-col items-center justify-center gap-3 p-7">
          <VaultDial balance={user.wallet_balance} fraction={Math.min(1, Number(user.wallet_balance || 0) / Math.max(8000, Number(user.wallet_balance || 0) * 1.3))} />
          <Link href="/dashboard/wallet" className="btn btn-brass w-full">Top up wallet</Link>
        </Card>

        <div className="grid grid-cols-2 content-start gap-4">
          <Link href="/dashboard/buy" className="vault-card brass-border-glow group col-span-2 flex items-center justify-between p-6 transition-transform hover:-translate-y-0.5">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-[var(--c-dim)]">Need a code right now?</div>
              <div className="font-display mt-1 text-2xl font-bold text-brass">Buy a number</div>
              <div className="mt-1 text-xs text-[var(--c-dim)]">Live OTP in seconds — exact tier, guaranteed refund</div>
            </div>
            <span className="grid h-12 w-12 place-items-center rounded-full bg-brass/15 text-brass transition-transform group-hover:scale-110">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M12 5v14m7-7H5" /></svg>
            </span>
          </Link>

          <Card className="p-5">
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--c-dim)]">Numbers bought</div>
            <div className="font-display mt-1 text-3xl font-bold">{bought}</div>
          </Card>

          <Link href="/dashboard/referral" className="vault-card group p-5 transition-transform hover:-translate-y-0.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--c-dim)]">Referral earnings</div>
            <div className="font-display mt-1 text-3xl font-bold text-emerald-300">{fmtPKR(me.referral_earned || 0)}</div>
            <div className="mt-1 text-xs text-[var(--c-dim)]">Track invites →</div>
          </Link>

          <Card className={`col-span-2 flex items-center justify-between p-5 ${vip?.tier_name === 'Gold' ? 'brass-border-glow' : ''}`}>
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-[var(--c-dim)]">Your VIP tier</div>
              <div className="font-display mt-1 text-2xl font-bold">{vip?.tier_name || 'Bronze'}</div>
              <div className="mt-1 text-xs text-[var(--c-dim)]">
                {vip ? `${Number(vip.margin_discount_percent)}% off prices · ${Number(vip.cashback_percent)}% cashback on every order` : '—'}
              </div>
            </div>
            <Badge tone={vip?.tier_name === 'Gold' ? 'brass' : vip?.tier_name === 'Silver' ? 'sky' : 'dim'}>
              {vip?.priority_support ? '⭐ Priority support' : 'Standard support'}
            </Badge>
          </Card>
        </div>
      </div>

      <RefundBadge />

      {/* active orders */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-lg font-bold">Active orders</h2>
          <Link href="/dashboard/orders" className="focus-ring text-sm font-semibold text-brass hover:underline">View all</Link>
        </div>
        {active.length === 0 ? (
          <EmptyState icon="⏱" title="No orders in flight" body="Buy a number and watch the code arrive here live." action={<Link href="/dashboard/buy" className="btn btn-brass mt-3">Buy a number</Link>} />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {active.map((o) => (
              <Link key={o.id} href={`/dashboard/orders/${o.id}`} className="vault-card group flex items-center gap-4 p-4 transition-transform hover:-translate-y-0.5">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brass/10 font-display text-sm font-bold text-brass">{o.service?.service_type?.[0]?.toUpperCase()}</span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-bold">{o.service?.service_name} · {o.country?.flag_emoji} {o.country?.name}</div>
                  <div className="text-xs text-[var(--c-dim)]">{o.tier_rank} tier · {o.phone_number} · {timeAgo(o.created_at)}</div>
                </div>
                <Badge tone="brass">{STATUS_META[o.status]?.label || o.status}</Badge>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* recent */}
      {orders.length > 0 && (
        <section>
          <h2 className="font-display mb-3 text-lg font-bold">Recent purchases</h2>
          <div className="vault-card divide-y divide-[var(--c-line)] overflow-hidden">
            {orders.slice(0, 5).map((o) => (
              <Link key={o.id} href={`/dashboard/orders/${o.id}`} className="focus-ring flex items-center gap-3 px-4 py-3 text-sm transition-colors hover:bg-white/[0.03]">
                <span className="text-lg">{o.country?.flag_emoji}</span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{o.service?.service_name} <span className="font-normal text-[var(--c-dim)]">· {o.tier_rank}</span></div>
                  <div className="text-xs text-[var(--c-dim)]">{o.phone_number}</div>
                </div>
                {o.otp_code && <span className="font-display rounded-lg bg-emerald-500/10 px-2.5 py-1 text-sm font-bold tracking-[0.15em] text-emerald-300">{o.otp_code}</span>}
                <span className="w-24 text-right font-bold">{fmtPKR(o.sold_price)}</span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

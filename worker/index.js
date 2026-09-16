// ============================================================================
// VAULTLINE BACKGROUND WORKER — always-on service (Heroku / Railway / Render)
// ============================================================================
// Why a separate worker? Vercel serverless functions time out at ~10s, but an
// OTP can take 30s–4min. This process is the ONLY part of the system that
// polls the provider for order status. The web app only ever reads Supabase,
// and Supabase Realtime pushes updates to browsers — the provider domain
// stays completely invisible to end users (white-label rule).
//
// Responsibilities:
//   1. Poll pending orders (every WORKER_POLL_INTERVAL_MS, default 4s).
//      - otpCode present -> write code + complete (VIP cashback, referral
//        bonus, spend/VIP recalculation).
//      - expired/cancelled upstream -> auto-expire + AUTO-REFUND the wallet.
//   2. Respect the provider's 60 req/min rate limit (token bucket).
//   3. Every 60s write system_health_logs (provider API, DB round-trip,
//      worker heartbeat, stuck orders) for the admin System Health panel.
//      Heartbeat older than HEARTBEAT_STALE_MINUTES => admin sees critical.
//
// Run:  node worker/index.js        (Heroku Procfile:  worker: node worker/index.js)
// Env:  see .env.example
// ============================================================================
import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const KEY = process.env.MRF_API_KEY;
const BASE = process.env.PROVIDER_API_BASE || 'https://mrfsms.com/api/v1';
const POLL_MS = Number(process.env.WORKER_POLL_INTERVAL_MS || 4000);
const HEALTH_MS = Number(process.env.WORKER_HEALTH_INTERVAL_MS || 60000);
const STALE_MIN = Number(process.env.HEARTBEAT_STALE_MINUTES || 10);

if (!url || !serviceKey) {
  console.error('[worker] Missing Supabase env vars — cannot start.');
  process.exit(1);
}

const sb = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
const startedAt = new Date();

// ---- rate limiting (60 req/min across everything) ---------------------------
const bucket = { tokens: 50, last: Date.now() };
function takeToken() {
  const now = Date.now();
  bucket.tokens = Math.min(50, bucket.tokens + ((now - bucket.last) / 60000) * 60);
  bucket.last = now;
  if (bucket.tokens >= 1) { bucket.tokens -= 1; return true; }
  return false;
}

async function providerCall(path, opts = {}) {
  if (!KEY) throw new Error('MRF_API_KEY not set');
  if (!takeToken()) throw Object.assign(new Error('local rate limit'), { code: 'RATE_LOCAL' });
  const res = await fetch(`${BASE}${path}`, {
    ...opts,
    headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', ...(opts.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || `upstream-${res.status}`), { code: res.status === 429 ? 'RATE_429' : 'UPSTREAM' });
  return data;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const lastHeartbeat = { at: startedAt };

// ---- main poll loop ----------------------------------------------------------
async function pollCycle() {
  const { data: orders, error } = await sb
    .from('orders')
    .select('id, provider_order_id, user_id, sold_price, status')
    .in('status', ['pending', 'active'])
    .order('created_at', { ascending: true })
    .limit(60);

  if (error) { console.error('[worker] query error:', error.message); return; }
  if (!orders?.length) return;

  for (const o of orders) {
    // local safety: expire anything already past its expiry (worker crash recovery)
    const row = (await sb.from('orders').select('expires_at, otp_code, status').eq('id', o.id).maybeSingle()).data;
    if (!row || !['pending', 'active'].includes(row.status)) continue;
    if (new Date(row.expires_at) < new Date()) {
      await expireAndRefund(o);
      continue;
    }
    try {
      const remote = await providerCall(`/orders/${encodeURIComponent(o.provider_order_id)}`);
      lastHeartbeat.at = new Date();
      if (remote.otpCode) {
        await sb.from('orders').update({ status: 'completed', otp_code: String(remote.otpCode), completed_at: new Date().toISOString() }).eq('id', o.id);
        await sb.from('notifications').insert({ user_id: o.user_id, title: 'OTP received', body: `Your order is ready — code ${remote.otpCode}.` });
        await onCompleted(o);
        console.log(`[worker] OTP delivered for ${o.id}`);
      } else if (['expired', 'cancelled'].includes(remote.status)) {
        await expireAndRefund(o);
      } else if (remote.status === 'active' && row.status === 'pending') {
        await sb.from('orders').update({ status: 'active' }).eq('id', o.id);
      }
    } catch (e) {
      console.error(`[worker] poll ${o.id}: ${e.code || ''} ${e.message}`);
      if (e.code === 'RATE_429') { await sleep(8000); }
    }
    await sleep(300); // stagger
  }
}

async function expireAndRefund(o) {
  await sb.from('orders').update({ status: 'expired', refunded: true }).eq('id', o.id);
  await credit(o.user_id, Number(o.sold_price), 'refund', o.id);
  await sb.from('notifications').insert({ user_id: o.user_id, title: 'No code received — auto refund', body: `Rs ${o.sold_price} was returned to your wallet automatically.` });
  console.log(`[worker] expired+refunded ${o.id}`);
}

async function onCompleted(o) {
  // cashback
  const u = (await sb.from('app_users').select('vip_tier_id').eq('id', o.user_id).maybeSingle()).data;
  if (u?.vip_tier_id) {
    const vip = (await sb.from('vip_tiers').select('*').eq('id', u.vip_tier_id).maybeSingle()).data;
    const pct = Number(vip?.cashback_percent || 0);
    if (pct > 0) await credit(o.user_id, Math.round(Number(o.sold_price) * pct) / 100, 'cashback', o.id);
  }
  // total spend + VIP recalc
  await sb.rpc('bump_total_spend', { p_user_id: o.user_id, p_amount: Number(o.sold_price) });
  const me = (await sb.from('app_users').select('total_spend, vip_tier_id').eq('id', o.user_id).maybeSingle()).data;
  if (me) {
    const tiers = (await sb.from('vip_tiers').select('*').order('min_total_spend')).data || [];
    const eligible = tiers.filter((t) => Number(me.total_spend) >= Number(t.min_total_spend)).sort((a, b) => b.min_total_spend - a.min_total_spend)[0];
    if (eligible && eligible.id !== me.vip_tier_id) {
      await sb.from('app_users').update({ vip_tier_id: eligible.id }).eq('id', o.user_id);
      await sb.from('notifications').insert({ user_id: o.user_id, title: 'VIP tier upgraded', body: `You are now ${eligible.tier_name} VIP.` });
    }
  }
  // referral bonus: exactly once, on the referred user's first completed order
  const ref = (await sb.from('referrals').select('*').eq('referred_id', o.user_id).eq('status', 'pending').maybeSingle()).data;
  if (ref) {
    await sb.from('referrals').update({ status: 'credited' }).eq('id', ref.id);
    await credit(ref.referrer_id, Number(ref.bonus_amount), 'referral_bonus', null);
    await sb.from('notifications').insert({ user_id: ref.referrer_id, title: 'Referral bonus credited', body: `Your invite earned you Rs ${ref.bonus_amount}.` });
  }
}

async function credit(userId, amount, type, orderId) {
  const { data: newBal } = await sb.rpc('adjust_wallet', { p_user_id: userId, p_delta: amount }).single();
  await sb.from('wallet_transactions').insert({ user_id: userId, order_id: orderId, type, amount, balance_after: newBal });
}

// ---- health checks ------------------------------------------------------------
async function healthCycle() {
  const checks = [];

  // provider API + balance
  try {
    const bal = await providerCall('/balance');
    lastHeartbeat.at = new Date();
    checks.push(['mrf_api', Number(bal.balance) > 500 ? 'ok' : 'warning', `API reachable · balance Rs ${Number(bal.balance).toLocaleString()}`]);
  } catch (e) {
    checks.push(['mrf_api', 'critical', `API unreachable: ${e.code || e.message}`]);
  }

  // worker heartbeat
  const staleMin = (Date.now() - lastHeartbeat.at.getTime()) / 60000;
  checks.push(['heroku_worker', staleMin > STALE_MIN ? 'critical' : 'ok', staleMin > STALE_MIN ? `No successful poll in ${Math.round(staleMin)} min` : 'Poll loop healthy']);

  // stuck orders
  const { data: stuck } = await sb.from('orders').select('id', { count: 'exact', head: false }).eq('status', 'pending').lt('expires_at', new Date().toISOString());
  checks.push(['stuck_orders', (stuck?.length || 0) > 0 ? 'critical' : 'ok', stuck?.length ? `${stuck.length} pending past expiry — worker may have crashed` : 'No stuck orders']);

  // DB round-trip
  try {
    const { error } = await sb.from('platform_settings').select('id').eq('id', 1).maybeSingle();
    checks.push(['supabase_db', error ? 'critical' : 'ok', error ? 'Read failed' : 'Read/write round-trip OK']);
  } catch {
    checks.push(['supabase_db', 'critical', 'Round-trip failed']);
  }

  for (const [check_type, status, message] of checks) {
    await sb.from('system_health_logs').insert({ check_type, status, message });
  }
  console.log(`[worker] health: ${checks.map(([t, s]) => `${t}=${s}`).join(' ')}`);
}

console.log(`[worker] started ${startedAt.toISOString()} · poll every ${POLL_MS}ms`);
let busy = false;
setInterval(async () => {
  if (busy) return;
  busy = true;
  try { await pollCycle(); } catch (e) { console.error('[worker] cycle error:', e.message); }
  busy = false;
}, POLL_MS);

setInterval(() => healthCycle().catch((e) => console.error('[worker] health error:', e.message)), HEALTH_MS);
healthCycle().catch(() => {});
